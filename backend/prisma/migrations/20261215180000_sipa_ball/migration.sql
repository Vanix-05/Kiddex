-- The sipa ball in the Lobby's Play Corner (replaces the Class Garden).
-- The Teacher's switch: true = the ball rests in its basket and nobody can kick it.
ALTER TABLE "Section" ADD COLUMN "ballOff" BOOLEAN NOT NULL DEFAULT false;
