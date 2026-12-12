-- Revision step 2: a DepEd MATATAG competency on every question. Nothing is deleted.
ALTER TABLE "Question" ADD COLUMN "competencyId" TEXT;
ALTER TABLE "Question" ADD COLUMN "competencyBy" TEXT;
