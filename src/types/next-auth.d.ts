import { DefaultSession } from 'next-auth';

// Adds the id and role that src/lib/auth.ts puts on the session and JWT
declare module 'next-auth' {
  interface Session {
    user: { id: string; role: string } & DefaultSession['user'];
  }
  interface User {
    role: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    role: string;
  }
}
