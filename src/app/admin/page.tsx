import { prisma } from '@/lib/prisma';
import AdminDashboardClient from '@/components/AdminDashboardClient';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const coursesCount = await prisma.course.count();
  const studentsCount = await prisma.user.count({ where: { role: 'STUDENT' } });
  const lessonsCompleted = await prisma.userProgress.count({ where: { completed: true } });
  const recentCourses = await prisma.course.findMany({
    take: 5
  });

  return (
    <AdminDashboardClient 
      coursesCount={coursesCount} 
      studentsCount={studentsCount}
      lessonsCompleted={lessonsCompleted}
      recentCourses={recentCourses} 
    />
  );
}
