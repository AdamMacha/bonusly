import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { getResendClient } from "@/lib/resend";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Přihlaste se prosím." }, { status: 401 });
  }

  const claims = await prisma.cashbackClaim.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 25,
    include: {
      offer: { select: { name: true, slug: true } },
    },
  });

  return NextResponse.json({ claims });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Pro podání reklamace cashbacku se prosím nejprve přihlaste." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const offerId = typeof body.offerId === "string" ? body.offerId.trim() : "";
    const orderNumber = typeof body.orderNumber === "string" ? body.orderNumber.trim() : "";
    const orderDateRaw = typeof body.orderDate === "string" ? body.orderDate.trim() : "";
    const orderAmount = Number(body.orderAmount);
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 1000) : null;

    if (!offerId) {
      return NextResponse.json({ error: "Vyberte prosím partnerský e-shop." }, { status: 400 });
    }
    if (!orderNumber || orderNumber.length < 2 || orderNumber.length > 80) {
      return NextResponse.json(
        { error: "Zadejte platné číslo objednávky (2–80 znaků)." },
        { status: 400 }
      );
    }
    const orderDate = new Date(orderDateRaw);
    if (!orderDateRaw || Number.isNaN(orderDate.getTime())) {
      return NextResponse.json({ error: "Zadejte platné datum objednávky." }, { status: 400 });
    }
    if (!Number.isFinite(orderAmount) || orderAmount <= 0 || orderAmount > 5000000) {
      return NextResponse.json(
        { error: "Zadejte platnou částku objednávky v Kč (bez DPH / bez dopravy)." },
        { status: 400 }
      );
    }

    const offer = await prisma.offer.findUnique({
      where: { id: offerId },
      select: { id: true, name: true, cashbackAllowed: true },
    });

    if (!offer || !offer.cashbackAllowed) {
      return NextResponse.json(
        { error: "Vybraný partner bohužel nepodporuje cashback." },
        { status: 400 }
      );
    }

    const existingDuplicate = await prisma.cashbackClaim.findFirst({
      where: {
        userId: session.user.id,
        offerId: offer.id,
        orderNumber,
      },
    });

    if (existingDuplicate) {
      return NextResponse.json(
        { error: "Reklamaci pro toto číslo objednávky jste už odeslali. Prověřujeme ji." },
        { status: 409 }
      );
    }

    const claim = await prisma.cashbackClaim.create({
      data: {
        userId: session.user.id,
        offerId: offer.id,
        orderDate,
        orderNumber,
        orderAmount,
        note: note || null,
      },
      include: {
        offer: { select: { name: true, slug: true } },
      },
    });

    // Notifikace administrátorovi přes Resend (neblokující)
    const resend = getResendClient();
    const adminNotifyEmail = process.env.ADMIN_NOTIFY_EMAIL || "info@bonusly.cz";
    if (resend) {
      try {
        await resend.emails.send({
          from: process.env.EMAIL_FROM || "BONUSLY <onboarding@resend.dev>",
          to: adminNotifyEmail,
          subject: `Nová reklamace cashbacku: ${offer.name} (#${orderNumber})`,
          html: `
            <div style="font-family: sans-serif; color: #0B1220;">
              <h2>Nová reklamace chybějícího cashbacku</h2>
              <p><strong>Uživatel:</strong> ${session.user.email} (${session.user.id})</p>
              <p><strong>E-shop:</strong> ${offer.name}</p>
              <p><strong>Číslo objednávky:</strong> ${orderNumber}</p>
              <p><strong>Datum objednávky:</strong> ${orderDate.toLocaleDateString("cs-CZ")}</p>
              <p><strong>Částka:</strong> ${orderAmount.toLocaleString("cs-CZ")} Kč</p>
              ${note ? `<p><strong>Poznámka:</strong> ${note}</p>` : ""}
              <p><a href="${process.env.NEXT_PUBLIC_BASE_URL || "https://bonusly.cz"}/admin/reklamace">Otevřít v administraci →</a></p>
            </div>
          `,
        });
      } catch (mailErr) {
        console.warn("[Claims API] Nepodařilo se odeslat notifikaci:", mailErr);
      }
    }

    return NextResponse.json(
      {
        success: true,
        claim,
        message: "Reklamaci jsme přijali. Prověříme ji u partnerské sítě a dáme vám vědět e-mailem.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[Claims API] Chyba:", err);
    return NextResponse.json(
      { error: "Při ukládání reklamace nastala chyba. Zkuste to prosím znovu." },
      { status: 500 }
    );
  }
}
