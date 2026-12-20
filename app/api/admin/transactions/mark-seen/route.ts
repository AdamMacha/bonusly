import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { ADMIN_TX_SEEN_COOKIE, parseSeenTimestamp } from "@/lib/admin-notifications";

export async function POST(request: NextRequest) {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let seenAt = new Date();
  try {
    const body = (await request.json().catch(() => null)) as { seenAt?: string } | null;
    const candidate = parseSeenTimestamp(body?.seenAt);
    if (candidate && candidate.getTime() <= Date.now()) {
      seenAt = candidate;
    }
  } catch {
    // ignore invalid body and use current timestamp
  }

  const response = NextResponse.json({ ok: true, seenAt: seenAt.toISOString() });
  response.cookies.set(ADMIN_TX_SEEN_COOKIE, seenAt.toISOString(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return response;
}
