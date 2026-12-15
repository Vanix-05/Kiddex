-- Terms and privacy (revision step 1b).
-- The Teacher's "I agree" to the Terms and Privacy Notice: which version and when.
ALTER TABLE "Teacher" ADD COLUMN "termsVersion" INTEGER;
ALTER TABLE "Teacher" ADD COLUMN "termsAcceptedAt" TIMESTAMP(3);

-- The Student's "I understand" on the privacy note: which version and when.
ALTER TABLE "Student" ADD COLUMN "privacyNoteVersion" INTEGER;
ALTER TABLE "Student" ADD COLUMN "privacyNoteSeenAt" TIMESTAMP(3);

-- The Teacher's record that the parent's signed consent form came back.
ALTER TABLE "Student" ADD COLUMN "parentFormAt" TIMESTAMP(3);
