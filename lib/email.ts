import { getBaseUrl } from "@/lib/seo";

interface WelcomeEmailParams {
  email: string;
  name?: string | null;
}

/**
 * Odešle automatický uvítací e-mail nově registrovanému uživateli
 * („Akční plán na prvních 4 000+ Kč“) přes Resend API.
 * Nikdy nevyhodí neošetřenou výjimku, aby nezablokoval registraci.
 */
export async function sendWelcomeActionPlanEmail({
  email,
  name,
}: WelcomeEmailParams): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !email) {
    return false;
  }

  const from = process.env.EMAIL_FROM || "BONUSLY <onboarding@resend.dev>";
  const baseUrl = getBaseUrl();
  const greetingName = name?.trim() ? ` ${name.trim()}` : "";

  const html = `<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Vítejte na BONUSLY – Akční plán na prvních 4 000+ Kč</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <!-- Header -->
          <tr>
            <td style="background-color:#0b1220;padding:28px 32px;text-align:left;">
              <div style="font-size:20px;font-weight:800;letter-spacing:0.5px;color:#ffffff;">
                BONUSLY<span style="color:#22c55e;">.cz</span>
              </div>
              <h1 style="margin:14px 0 6px 0;font-size:24px;line-height:1.25;font-weight:800;color:#ffffff;">
                Vítejte${greetingName}! Váš akční plán na prvních 4 000+ Kč
              </h1>
              <p style="margin:0;font-size:14px;line-height:1.5;color:#cbd5e1;">
                Váš účet je aktivní a v peněžence už na vás čeká <strong style="color:#4ade80;">vstupní bonus +50 Kč</strong> (odemkne se po získání prvních 50 Kč z cashbacku).
              </p>
            </td>
          </tr>

          <!-- Intro -->
          <tr>
            <td style="padding:28px 32px 12px 32px;">
              <p style="margin:0;font-size:15px;line-height:1.6;color:#334155;">
                Vybrali jsme <strong>4 nejrychlejší a nejvýdělečnější kroky</strong>, díky kterým na BONUSLY získáte první tisíce korun ještě tento týden:
              </p>
            </td>
          </tr>

          <!-- Step 1 -->
          <tr>
            <td style="padding:10px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:12px;background-color:#f8fafc;">
                <tr>
                  <td style="padding:18px 20px;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:#15803d;">
                      Krok 1 · Největší bankovní bonus
                    </div>
                    <div style="margin-top:4px;font-size:17px;font-weight:800;color:#0b1220;">
                      Raiffeisenbank Chytrý účet — až 3 000 Kč
                    </div>
                    <p style="margin:6px 0 14px 0;font-size:13px;line-height:1.5;color:#475569;">
                      Založení online za 10 minut zdarma. Stačí zaplatit 10× kartou měsíčně a získáte až 3 000 Kč přímo na účet.
                    </p>
                    <a href="${baseUrl}/nabidky/raiffeisenbank" style="display:inline-block;background-color:#22c55e;color:#0b1220;text-decoration:none;font-size:13px;font-weight:700;padding:10px 18px;border-radius:8px;">
                      Získat až 3 000 Kč →
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Step 2 -->
          <tr>
            <td style="padding:10px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:12px;background-color:#f8fafc;">
                <tr>
                  <td style="padding:18px 20px;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:#15803d;">
                      Krok 2 · Rychlá odměna od BONUSLY
                    </div>
                    <div style="margin-top:4px;font-size:17px;font-weight:800;color:#0b1220;">
                      Revolut — 500 Kč odměna po 3 platbách
                    </div>
                    <p style="margin:6px 0 14px 0;font-size:13px;line-height:1.5;color:#475569;">
                      Založte si Revolut přes náš odkaz, proveďte 3 platby min. 100 Kč a připíšeme vám 500 Kč odměnu.
                    </p>
                    <a href="${baseUrl}/nabidky/revolut" style="display:inline-block;background-color:#0b1220;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;padding:10px 18px;border-radius:8px;">
                      Zobrazit návod na 500 Kč →
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Step 3 -->
          <tr>
            <td style="padding:10px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:12px;background-color:#f8fafc;">
                <tr>
                  <td style="padding:18px 20px;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:#15803d;">
                      Krok 3 · Vánoční nákupy s cashbackem (50/50)
                    </div>
                    <div style="margin-top:4px;font-size:17px;font-weight:800;color:#0b1220;">
                      AliExpress (až 3,5 %), BAMBULE (5 %) &amp; Vivantis (až 5,5 %)
                    </div>
                    <p style="margin:6px 0 14px 0;font-size:13px;line-height:1.5;color:#475569;">
                      Proklikněte se přes BONUSLY před každým nákupem — z prvních 50 Kč cashbacku se vám navíc rovnou odemkne vstupní bonus +50 Kč.
                    </p>
                    <a href="${baseUrl}/nabidky/aliexpress" style="display:inline-block;background-color:#0b1220;color:#fbbf24;text-decoration:none;font-size:13px;font-weight:700;padding:9px 14px;border-radius:8px;margin-right:8px;margin-bottom:6px;">
                      AliExpress až 3,5 % →
                    </a>
                    <a href="${baseUrl}/nabidky/bambule" style="display:inline-block;background-color:#0b1220;color:#fbbf24;text-decoration:none;font-size:13px;font-weight:700;padding:9px 14px;border-radius:8px;margin-bottom:6px;">
                      BAMBULE.cz 5 % →
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Step 4 -->
          <tr>
            <td style="padding:10px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:12px;background-color:#f8fafc;">
                <tr>
                  <td style="padding:18px 20px;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:#15803d;">
                      Krok 4 · Pojištění auta, majetku či cestování
                    </div>
                    <div style="margin-top:4px;font-size:17px;font-weight:800;color:#0b1220;">
                      ePojištění.cz — cashback až 325 Kč (nebo 7,5 %)
                    </div>
                    <p style="margin:6px 0 14px 0;font-size:13px;line-height:1.5;color:#475569;">
                      Srovnejte si povinné ručení, havarijní nebo cestovní pojištění online a získejte k nižší ceně ještě cashback zpět do peněženky.
                    </p>
                    <a href="${baseUrl}/nabidky/epojisteni" style="display:inline-block;background-color:#0b1220;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;padding:10px 18px;border-radius:8px;">
                      Srovnat na ePojištění.cz →
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Referral & Dashboard CTA -->
          <tr>
            <td style="padding:20px 32px 28px 32px;text-align:center;">
              <p style="margin:0 0 16px 0;font-size:13px;line-height:1.6;color:#475569;">
                Tip: Ve svém účtu najdete i svůj unikátní doporučovací odkaz — za každého pozvaného kamaráda můžete získat <strong>+100 Kč navíc</strong>. Výplata na účet už od <strong>250 Kč</strong>.
              </p>
              <a href="${baseUrl}/dashboard" style="display:inline-block;background-color:#22c55e;color:#0b1220;text-decoration:none;font-size:15px;font-weight:800;padding:13px 26px;border-radius:10px;">
                Otevřít moji BONUSLY peněženku →
              </a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#f1f5f9;padding:18px 32px;text-align:center;font-size:12px;color:#64748b;line-height:1.5;">
              Tento e-mail byl odeslán po registraci na <a href="${baseUrl}" style="color:#0b1220;font-weight:600;text-decoration:none;">BONUSLY.cz</a>.<br />
              Máte dotaz? Napište nám na <a href="mailto:info@bonusly.cz" style="color:#0b1220;text-decoration:none;">info@bonusly.cz</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `Vítejte${greetingName} na BONUSLY.cz!`,
    "",
    "Váš účet je aktivní a v peněžence už na vás čeká vstupní bonus +50 Kč (odemkne se po získání prvních 50 Kč z cashbacku).",
    "",
    "Váš akční plán na prvních 4 000+ Kč:",
    `1) Raiffeisenbank Chytrý účet (až 3 000 Kč): ${baseUrl}/nabidky/raiffeisenbank`,
    `2) Revolut (500 Kč odměna po 3 platbách): ${baseUrl}/nabidky/revolut`,
    `3) Vánoční nákupy s cashbackem – AliExpress až 3,5 % (${baseUrl}/nabidky/aliexpress), BAMBULE 5 % (${baseUrl}/nabidky/bambule), Vivantis až 5,5 % (${baseUrl}/nabidky/vivantis)`,
    `4) ePojištění.cz (cashback až 325 Kč): ${baseUrl}/nabidky/epojisteni`,
    "",
    `Moje BONUSLY peněženka: ${baseUrl}/dashboard`,
  ].join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "🎁 Vítejte na BONUSLY: Akční plán na prvních 4 000+ Kč (+50 Kč bonus)",
        html,
        text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[welcome-email] Resend API error:", res.status, errText);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[welcome-email] Failed to send:", err);
    return false;
  }
}

interface PendingCashbackEmailParams {
  email: string;
  amount: number;
  offerName: string;
}

/**
 * Odešle uživateli potvrzovací e-mail ve chvíli, kdy affiliate síť (eHUB, CJ, eSpolupráce)
 * poprvé zaznamená jeho proklik/transakci ve stavu PENDING (čeká na schválení inzerentem).
 * Podporuje i 0 Kč leadové/bankovní transakce (např. Raiffeisenbank), kdy inzerent částku
 * doplní až při schválení — v takovém případě částku v e-mailu neuvádí.
 */
export async function sendPendingCashbackEmail({
  email,
  amount,
  offerName,
}: PendingCashbackEmailParams): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !email) {
    return false;
  }

  const from = process.env.EMAIL_FROM || "BONUSLY <onboarding@resend.dev>";
  const baseUrl = getBaseUrl();
  const hasAmount = amount > 0;
  const formattedAmount = amount.toLocaleString("cs-CZ");

  const subject = hasAmount
    ? `⏳ Zaznamenali jsme vaši odměnu ${formattedAmount} Kč (${offerName}) | BONUSLY`
    : `⏳ Zaznamenali jsme váš proklik u ${offerName} | BONUSLY`;

  const headerSubtext = hasAmount
    ? `Očekávaná odměna <strong style="color:#fbbf24;">+${formattedAmount} Kč</strong> je evidována ve vaší peněžence a čeká na schválení inzerentem.`
    : `Váš proklik u partnera <strong>${offerName}</strong> je v pořádku zaznamenán a čeká na schválení inzerentem.`;

  const bodyIntro = hasAmount
    ? `vše proběhlo v pořádku — právě jsme od partnera <strong>${offerName}</strong> zaznamenali vaši transakci s předběžným cashbackem <strong>${formattedAmount} Kč</strong>.`
    : `vše proběhlo v pořádku — právě jsme zaznamenali váš proklik u partnera <strong>${offerName}</strong>. Odměnu inzerent vyčíslí a schválí po ověření splnění podmínek.`;

  const html = `<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background-color:#0b1220;padding:26px 32px;text-align:left;">
              <div style="font-size:20px;font-weight:800;letter-spacing:0.5px;color:#ffffff;">
                BONUSLY<span style="color:#22c55e;">.cz</span>
              </div>
              <h1 style="margin:14px 0 6px 0;font-size:22px;line-height:1.3;font-weight:800;color:#ffffff;">
                Zaznamenali jsme váš proklik u ${offerName} ⏳
              </h1>
              <p style="margin:0;font-size:14px;line-height:1.5;color:#cbd5e1;">
                ${headerSubtext}
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:26px 32px;">
              <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#334155;">
                Dobrý den,
              </p>
              <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#334155;">
                ${bodyIntro}
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #fde68a;border-radius:12px;background-color:#fffbeb;margin-bottom:20px;">
                <tr>
                  <td style="padding:16px 20px;">
                    <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#92400e;">
                      Aktuální stav: Čeká na schválení inzerentem
                    </div>
                    <p style="margin:6px 0 0 0;font-size:13px;line-height:1.55;color:#78350f;">
                      Inzerent nyní ověřuje dokončení objednávky nebo registrace (zpravidla 14–60 dní podle typu služby). Jakmile partner transakci potvrdí, pošleme vám další e-mail a odměnu převedeme na váš schválený zůstatek k výplatě.
                    </p>
                  </td>
                </tr>
              </table>

              <a href="${baseUrl}/dashboard" style="display:inline-block;background-color:#22c55e;color:#0b1220;text-decoration:none;font-size:14px;font-weight:700;padding:12px 22px;border-radius:10px;">
                Zobrazit v BONUSLY peněžence →
              </a>

              <hr style="border:none;border-top:1px solid #e2e8f0;margin:26px 0 16px 0;" />
              <p style="margin:0;color:#94a3b8;font-size:12px;line-height:1.5;">
                Tým BONUSLY.cz · Pokud máte jakýkoli dotaz, napište nám na info@bonusly.cz.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    hasAmount
      ? `Zaznamenali jsme váš proklik u ${offerName} (+${formattedAmount} Kč čeká na schválení)`
      : `Zaznamenali jsme váš proklik u ${offerName} (čeká na schválení)`,
    "",
    "Dobrý den,",
    hasAmount
      ? `vše proběhlo v pořádku — od partnera ${offerName} jsme zaznamenali vaši transakci s předběžným cashbackem ${formattedAmount} Kč.`
      : `vše proběhlo v pořádku — zaznamenali jsme váš proklik u partnera ${offerName}. Odměnu inzerent vyčíslí a schválí po ověření splnění podmínek.`,
    "",
    "Momentálně čekáme na schválení ze strany inzerenta (obvykle 14–60 dní). Jakmile partner transakci potvrdí, pošleme vám další e-mail a připíšeme odměnu k výplatě.",
    "",
    `Moje BONUSLY peněženka: ${baseUrl}/dashboard`,
  ].join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject,
        html,
        text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[pending-cashback-email] Resend API error:", res.status, errText);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[pending-cashback-email] Failed to send:", err);
    return false;
  }
}
