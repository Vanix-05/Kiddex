-- gq-4: picture reading. Two new count columns on Lesson. Nothing is deleted.
ALTER TABLE "Lesson" ADD COLUMN "picturesRead" INTEGER;
ALTER TABLE "Lesson" ADD COLUMN "chartsRead" INTEGER;
