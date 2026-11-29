import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import fs from 'fs/promises';
import path from 'path';

const prisma = new PrismaClient();

async function main() {
  console.log('🚀 Starting course synchronization...');

  const coursesDir = path.join(process.cwd(), 'src/content/courses');
  const courseFolders = await fs.readdir(coursesDir);

  for (const folder of courseFolders) {
    const courseJsonPath = path.join(coursesDir, folder, 'course.json');

    try {
      const fileContent = await fs.readFile(courseJsonPath, 'utf8');
      const courseData = JSON.parse(fileContent);

      // Check if Course exists and is completely up to date
      const existingCourse = await prisma.course.findUnique({
        where: { slug: courseData.slug },
        include: {
          modules: {
            orderBy: { order: 'asc' },
            include: {
              lessons: {
                orderBy: { order: 'asc' }
              }
            }
          }
        }
      });

      let needsSync = false;

      if (!existingCourse) {
        needsSync = true;
      } else {
        // Compare Course properties
        if (
          existingCourse.title !== courseData.title ||
          existingCourse.description !== courseData.description ||
          existingCourse.logoUrl !== courseData.logoUrl ||
          existingCourse.published !== (courseData.published ?? false)
        ) {
          needsSync = true;
        } else {
          // Compare Modules and Lessons
          const dbModules = existingCourse.modules;
          const jsonModules = courseData.modules || [];

          if (dbModules.length !== jsonModules.length) {
            needsSync = true;
          } else {
            for (let i = 0; i < jsonModules.length; i++) {
              const jsonMod = jsonModules[i];
              const dbMod = dbModules[i];

              if (
                !dbMod ||
                dbMod.slug !== jsonMod.slug ||
                dbMod.title !== jsonMod.title ||
                dbMod.order !== jsonMod.order
              ) {
                needsSync = true;
                break;
              }

              const dbLessons = dbMod.lessons;
              const jsonLessons = jsonMod.lessons || [];

              if (dbLessons.length !== jsonLessons.length) {
                needsSync = true;
                break;
              }

              for (let j = 0; j < jsonLessons.length; j++) {
                const jsonLess = jsonLessons[j];
                const dbLess = dbLessons[j];

                if (
                  !dbLess ||
                  dbLess.slug !== jsonLess.slug ||
                  dbLess.title !== jsonLess.title ||
                  dbLess.order !== jsonLess.order ||
                  dbLess.contentPath !== jsonLess.file
                ) {
                  needsSync = true;
                  break;
                }
              }

              if (needsSync) break;
            }
          }
        }
      }

      if (!needsSync) {
        console.log(`ℹ️ Course "${courseData.title}" is already up to date. Skipping sync.`);
        continue;
      }

      console.log(`🔄 Syncing course: "${courseData.title}"...`);

      // Upsert Course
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

      // Upsert Modules & Lessons
      if (courseData.modules) {
        for (const moduleData of courseData.modules) {
          const mod = await prisma.module.upsert({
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
          console.log(`  📦 Module synced: ${moduleData.title} (${moduleData.lessons?.length || 0} lessons)`);

          if (moduleData.lessons) {
            for (const lessonData of moduleData.lessons) {
              await prisma.lesson.upsert({
                where: { slug: lessonData.slug },
                update: {
                  title: lessonData.title,
                  order: lessonData.order,
                  contentPath: lessonData.file,
                  moduleId: mod.id,
                },
                create: {
                  slug: lessonData.slug,
                  title: lessonData.title,
                  order: lessonData.order,
                  contentPath: lessonData.file,
                  moduleId: mod.id,
                },
              });
            }
          }
        }
      }

      console.log(`🎉 Done! All modules and lessons synced for "${courseData.title}"\n`);
    } catch (err) {
      console.error(`❌ Failed to sync course in ${folder}:`, err);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
