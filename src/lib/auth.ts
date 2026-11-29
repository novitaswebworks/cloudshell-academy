import { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcrypt';
import { normalizeEmail } from '@/lib/credentials';
import { clientIp, rateLimit, waitMessage } from '@/lib/rateLimit';

// Compared against when the email is unknown, so a wrong email takes as long as a wrong password
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);
// How often a signed-in user's role and existence are re-read, so removed or demoted users lose access
const RECHECK_MS = 5 * 60_000;

export const authOptions: NextAuthOptions = {
  session: {
    strategy: 'jwt',
    maxAge: 7 * 24 * 60 * 60,
  },
  pages: {
    signIn: '/login',
  },
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        const email = normalizeEmail(credentials?.email);
        const password = credentials?.password;
        if (!email || !password || password.length > 200) {
          throw new Error('Invalid email or password');
        }

        // Slow down password guessing: per account, and per address across accounts
        const ip = clientIp(req?.headers);
        for (const [key, max] of [[`login:${email}`, 10], [`login-ip:${ip}`, 30]] as const) {
          const limit = await rateLimit(key, max, 15 * 60);
          if (!limit.ok) throw new Error(waitMessage(limit.retryAfterSec));
        }

        const user = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
        const isPasswordCorrect = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
        if (!user || !isPasswordCorrect) {
          throw new Error('Invalid email or password');
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.checkedAt = Date.now();
        return token;
      }
      // Re-read the account every few minutes, and right away after the settings page changes it.
      // Only the database is trusted here, never values sent with the update.
      if (trigger === 'update' || Date.now() - ((token.checkedAt as number | undefined) ?? 0) > RECHECK_MS) {
        const current = await prisma.user.findUnique({ where: { id: token.id }, select: { role: true, email: true, name: true } });
        // Returning null signs the user out (deleted account)
        if (!current) return null as unknown as typeof token;
        token.role = current.role;
        token.email = current.email;
        token.name = current.name;
        token.checkedAt = Date.now();
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
};
