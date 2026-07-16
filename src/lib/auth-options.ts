import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { blindIndex, decryptField, decryptNullable } from "@/lib/crypto";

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
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        // Email is encrypted at rest, so we look up by its blind index
        // (a keyed HMAC) rather than the ciphertext itself.
        const user = await prisma.user.findUnique({
          where: { emailHash: blindIndex(credentials.email) },
        });
        if (!user) return null;

        const valid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!valid) return null;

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
          select: { securityStamp: true },
        });
        if (!dbUser || dbUser.securityStamp !== token.securityStamp) {
          return {};
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token?.id) {
        session.user.id = token.id as string;
        session.user.email = (token.email as string) ?? session.user.email;
        session.user.name = (token.name as string) ?? null;
      } else {
        // securityStamp mismatch upstream cleared the token — signal an
        // invalid session so the client redirects to /login.
        return { ...session, user: undefined, expires: session.expires } as never;
      }
      return session;
    },
  },
};
