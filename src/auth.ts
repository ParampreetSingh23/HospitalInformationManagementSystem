import NextAuth, { AuthError } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcrypt";
import { db } from "@/lib/db";
import { loginSchema } from "@/lib/login";

export const { handlers, auth, signOut } = NextAuth({
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  providers: [
    Credentials({
      credentials: { email: { type: "email" }, password: { type: "password" } },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;
        const user = await db.user.findUnique({
          where: { email },
          include: { doctor: { select: { active: true } } },
        });
        // Keep failed lookups comparable in cost to incorrect passwords.
        const matches = user
          ? await bcrypt.compare(password, user.passwordHash)
          : await bcrypt.hash(password, 12).then(() => false);
        if (!user?.active || !matches || user.doctor?.active === false)
          return null;
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
  logger: {
    error(error) {
      if (!(error instanceof AuthError && error.type === "CredentialsSignin"))
        console.error(
          "Authentication failed",
          error instanceof AuthError ? error.type : "Unknown",
        );
    },
  },
});
