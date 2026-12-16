-- CreateTable
CREATE TABLE "GameSwitch" (
    "gameId" TEXT NOT NULL,
    "off" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameSwitch_pkey" PRIMARY KEY ("gameId")
);
