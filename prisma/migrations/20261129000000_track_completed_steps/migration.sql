-- Store which lesson steps a student has passed, so progress survives a page refresh
ALTER TABLE "UserProgress" ADD COLUMN "completedSteps" TEXT[] DEFAULT ARRAY[]::TEXT[];
