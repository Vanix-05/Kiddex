-- AlterTable
ALTER TABLE "Lesson" ADD COLUMN "queuedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "AiUse" (
    "id" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiUse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiUse_teacherId_createdAt_idx" ON "AiUse"("teacherId", "createdAt");
