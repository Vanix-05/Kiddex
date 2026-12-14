-- Admin as "game master" (revision step 7): the Admin's Activity log.
CREATE TABLE "AdminLog" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "adminId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "teacherId" TEXT,
    "teacherName" TEXT,
    "text" TEXT NOT NULL,
    "detail" TEXT,

    CONSTRAINT "AdminLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AdminLog_createdAt_idx" ON "AdminLog"("createdAt");

-- The Teacher's "The Admin opened your classes" note: when the Teacher closed it.
ALTER TABLE "Teacher" ADD COLUMN "adminVisitSeenAt" TIMESTAMP(3);
