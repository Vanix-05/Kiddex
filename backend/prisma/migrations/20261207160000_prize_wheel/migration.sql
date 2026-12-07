-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "wheelDay" TEXT,
ADD COLUMN     "wheelSlice" INTEGER,
ADD COLUMN     "wheelStars" INTEGER NOT NULL DEFAULT 0;
