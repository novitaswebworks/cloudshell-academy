-- The lab's terminal shell, so a dropped connection re-attaches instead of starting a new shell
ALTER TABLE "CloudLab" ADD COLUMN "shellProcess" TEXT;
