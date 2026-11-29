import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import fs from 'fs/promises';
import path from 'path';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export async function POST() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const coursesDir = path.join(process.cwd(), 'src/content/courses');
    const courseFolders = await fs.readdir(coursesDir);
    
    const results = [];

    for (const folder of courseFolders) {
      const courseJsonPath = path.join(coursesDir, folder, 'course.json');
      
      try {
        const fileContent = await fs.readFile(courseJsonPath, 'utf8');
        const courseData = JSON.parse(fileContent);

        // Synchronize Course
        const course = await prisma.course.upsert({
          where: { slug: courseData.slug },
          update: {
            title: courseData.title,
            description: courseData.description,
            logoUrl: courseData.logoUrl,
            published: courseData.published ?? false,
          },
          create: {
            slug: courseData.slug,
            title: courseData.title,
            description: courseData.description,
            logoUrl: courseData.logoUrl,
            published: courseData.published ?? false,
          },
        });

        // Synchronize Modules
        if (courseData.modules) {
          for (const moduleData of courseData.modules) {
            const courseModule = await prisma.module.upsert({
              where: { slug: moduleData.slug },
              update: {
                title: moduleData.title,
                order: moduleData.order,
                courseId: course.id,
              },
              create: {
                slug: moduleData.slug,
                title: moduleData.title,
                order: moduleData.order,
                courseId: course.id,
              },
            });

            // Synchronize Lessons
            if (moduleData.lessons) {
              for (const lessonData of moduleData.lessons) {
                await prisma.lesson.upsert({
                  where: { slug: lessonData.slug },
                  update: {
                    title: lessonData.title,
                    order: lessonData.order,
                    contentPath: lessonData.file,
                    moduleId: courseModule.id,
                  },
                  create: {
                    slug: lessonData.slug,
                    title: lessonData.title,
                    order: lessonData.order,
                    contentPath: lessonData.file,
                    moduleId: courseModule.id,
                  },
                });
              }
            }
          }
        }
        
        results.push({ slug: courseData.slug, status: 'success' });
      } catch (err) {
        console.error(`Failed to sync course in ${folder}:`, err);
        results.push({ folder, status: 'failed', error: (err as Error).message });
      }
    }

    return NextResponse.json({ success: true, results });
  } catch (error) {
    console.error('Global sync error:', error);
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 });
  }
}
