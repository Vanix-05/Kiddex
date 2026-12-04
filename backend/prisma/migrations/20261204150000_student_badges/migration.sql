-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "badges" TEXT[] DEFAULT ARRAY[]::TEXT[];
