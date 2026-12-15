-- Pamingwit replaces the Match Up screen and keeps its id ("match-up"), so lessons,
-- assignments and saved rounds keep working. Pamingwit can move the level during a
-- round (like Quiz Show); the old Match Up rounds never did, so they are marked here.
ALTER TABLE "GameRound" ADD COLUMN "levelChecks" BOOLEAN NOT NULL DEFAULT true;

UPDATE "GameRound" SET "levelChecks" = false WHERE "game" = 'match-up';
