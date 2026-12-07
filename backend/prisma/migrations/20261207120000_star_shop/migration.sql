-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "owned" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "room" JSONB,
ADD COLUMN     "starsSpent" INTEGER NOT NULL DEFAULT 0;
