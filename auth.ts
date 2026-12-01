import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { authConfig } from "./auth.config";
import Resend from "next-auth/providers/resend";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { ensureUserRewardsSetup, REFERRAL_COOKIE_NAME } from "@/lib/rewards";
import { sendWelcomeActionPlanEmail } from "@/lib/email";

export const isGoogleAuthConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
);

async function readReferralCookieSafe(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    return cookieStore.get(REFERRAL_COOKIE_NAME)?.value || null;
  } catch {
    return null;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  providers: [
    ...(isGoogleAuthConfigured
      ? [
          Google({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
    Resend({
      apiKey: process.env.RESEND_API_KEY,
      from: process.env.EMAIL_FROM || "BONUSLY <onboarding@resend.dev>",
    }),
    Credentials({
      id: "credentials",
      name: "Rychlé přihlášení",
      credentials: {
        email: { label: "E-mail", type: "email" },
      },
      async authorize(credentials) {
        if (!credentials?.email) return null;
        const email = (credentials.email as string).toLowerCase().trim();

        let user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
          user = await prisma.user.create({
            data: {
              email,
              name: email.split("@")[0],
              role: email.includes("admin") ? "ADMIN" : "USER",
            },
          });
          const refCode = await readReferralCookieSafe();
          await ensureUserRewardsSetup(user.id, {
            referralCodeFromCookie: refCode,
            grantWelcomeIfMissing: true,
          });
          await sendWelcomeActionPlanEmail({ email: user.email!, name: user.name });
        }
        return user;
      },
    }),
  ],
  events: {
    async createUser({ user }) {
      if (!user.id) return;
      const refCode = await readReferralCookieSafe();
      await ensureUserRewardsSetup(user.id, {
        referralCodeFromCookie: refCode,
        grantWelcomeIfMissing: true,
      });
      if (user.email) {
        await sendWelcomeActionPlanEmail({ email: user.email, name: user.name });
      }
    },
  },
});
