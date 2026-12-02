-- The Student's character name (typed on the boat ticket) and whether classmates see it in the Lobby.
-- Only ADDS two columns: nothing is deleted. Old Students get name = NULL (they type it on their next visit).
ALTER TABLE "Student" ADD COLUMN "name" TEXT;
ALTER TABLE "Student" ADD COLUMN "nameShown" BOOLEAN NOT NULL DEFAULT false;
