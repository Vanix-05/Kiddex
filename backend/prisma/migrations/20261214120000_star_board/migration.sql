-- Star Students board (revision step 6): the Teacher's Show to Students switch.
ALTER TABLE "Section" ADD COLUMN "boardHidden" BOOLEAN NOT NULL DEFAULT false;
