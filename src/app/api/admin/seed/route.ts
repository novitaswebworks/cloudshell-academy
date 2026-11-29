import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcrypt';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export async function GET() {
  try {
    // In production, you might want to disable this entirely or use a secret key
    // For now, let's at least check for a session if users exist, 
    // or allow if no users exist (initial setup)
    const userCount = await prisma.user.count();
    if (userCount > 0) {
      const session = await getServerSession(authOptions);
      if (!session || session.user.role !== 'ADMIN') {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const adminEmail = 'admin@devopsacademy.com';
    const existingAdmin = await prisma.user.findUnique({
      where: { email: adminEmail },
    });

    if (!existingAdmin) {
      const seedPassword = process.env.ADMIN_SEED_PASSWORD;
      if (!seedPassword) {
        throw new Error('ADMIN_SEED_PASSWORD environment variable is not set');
      }
      const hashedPassword = await bcrypt.hash(seedPassword, 10);
      await prisma.user.create({
        data: {
          email: adminEmail,
          name: 'Admin User',
          password: hashedPassword,
          role: 'ADMIN',
        },
      });
      return NextResponse.json({ success: true, message: 'Admin user created' });
    } else {
      return NextResponse.json({ success: true, message: 'Admin user already exists' });
    }
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
