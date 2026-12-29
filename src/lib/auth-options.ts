import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { blindIndex, decryptField, decryptNullable } from "@/lib/crypto";
import { verifyTotpToken, consumeBackupCode } from "@/lib/totp";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rateLimit";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        otp: { label: "One-time code", type: "text" },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null;
        const normalizedEmail = credentials.email.toLowerCase().trim();
        const loginLimits = [checkRateLimit(`login:email:${blindIndex(normalizedEmail)}`, RATE_LIMITS.login.limit, RATE_LIMITS.login.windowSeconds)];
        if (process.env.TRUST_PROXY_HEADERS === "true") {
          const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim();
          if (ip) loginLimits.push(checkRateLimit(`login:ip:${ip}`, RATE_LIMITS.perIp.limit, RATE_LIMITS.perIp.windowSeconds));
        }
        const loginResults = await Promise.all(loginLimits);
        if (loginResults.some((result) => !result.allowed)) throw new Error("LOGIN_RATE_LIMITED");

        // Email is encrypted at rest, so we look up by its blind index
        // (a keyed HMAC) rather than the ciphertext itself.
        const user = await prisma.user.findUnique({
          where: { emailHash: blindIndex(normalizedEmail) },
        });
        if (!user) return null;

        const valid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!valid) return null;

        if (user.totpEnabled && user.totpSecret) {
          const otp = credentials.otp?.trim();
          // No code submitted yet — signal the client to prompt for one
          // and resubmit, rather than failing the sign-in outright.
          if (!otp) {
            throw new Error("OTP_REQUIRED");
          }

          const email = decryptField(user.email);
          // Backup codes are longer and contain a dash; a plain 6-digit
          // TOTP code never does, so this is enough to distinguish them.
          const looksLikeBackupCode = otp.length > 6 || otp.includes("-");
          const otpValid = looksLikeBackupCode
            ? await consumeBackupCode(user.id, user.totpBackupCodes, otp)
            : verifyTotpToken(decryptField(user.totpSecret), email, otp);

          if (!otpValid) {
            throw new Error("OTP_INVALID");
          }
        }

        return {
          id: user.id,
          email: decryptField(user.email),
          name: decryptNullable(user.name) ?? undefined,
          securityStamp: user.securityStamp,
        } as never;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const u = user as { id: string; email: string; name?: string; securityStamp: string };
        token.id = u.id;
        token.email = u.email;
        token.name = u.name;
        token.securityStamp = u.securityStamp;
      }
      // If the password changed since this token was issued, the stamp on
      // record will differ — invalidate the session by forcing a re-check.
      if (token.id) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { securityStamp: true, emailVerified: true, hasCompletedOnboarding: true },
        });
        if (!dbUser || dbUser.securityStamp !== token.securityStamp) {
          return {};
        }
        // Re-read every request (this query already ran for the stamp
        // check above) so verifying an email takes effect immediately,
        // without needing to sign out and back in.
        token.emailVerified = dbUser.emailVerified;
        token.hasCompletedOnboarding = dbUser.hasCompletedOnboarding;
      }
      return token;
    },
    async session({ session, token }) {
      if (token?.id) {
        session.user.id = token.id as string;
        session.user.email = (token.email as string) ?? session.user.email;
        session.user.name = (token.name as string) ?? null;
        session.user.emailVerified = Boolean(token.emailVerified);
        session.user.hasCompletedOnboarding = Boolean(token.hasCompletedOnboarding);
      } else {
        // securityStamp mismatch upstream cleared the token — signal an
        // invalid session so the client redirects to /login.
        return { ...session, user: undefined, expires: session.expires } as never;
      }
      return session;
    },
  },
};
