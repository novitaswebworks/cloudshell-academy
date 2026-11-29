-- Docker Cloud Sandboxes: which sandbox holds each student's lab for a course
CREATE TABLE "CloudLab" (
    "sessionId" TEXT NOT NULL,
    "sandboxName" TEXT NOT NULL,
    "terminalTokenHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CloudLab_pkey" PRIMARY KEY ("sessionId")
);
CREATE UNIQUE INDEX "CloudLab_sandboxName_key" ON "CloudLab"("sandboxName");
