-- CreateTable
CREATE TABLE "Person" (
    "id" TEXT NOT NULL,
    "nameKo" TEXT NOT NULL,
    "nameEn" TEXT,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tmdbPersonId" INTEGER,
    "wikidataQid" TEXT,
    "popularity" DOUBLE PRECISION,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Person_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Work" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'tv',
    "titleKo" TEXT NOT NULL,
    "titleEn" TEXT,
    "year" INTEGER NOT NULL,
    "firstAirDate" TIMESTAMP(3),
    "tmdbTvId" INTEGER,
    "wikidataQid" TEXT,
    "popularity" DOUBLE PRECISION,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Work_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "job" TEXT NOT NULL,
    "slug" TEXT NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Credit" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "episodeCount" INTEGER,
    "note" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Credit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Person_tmdbPersonId_key" ON "Person"("tmdbPersonId");

-- CreateIndex
CREATE UNIQUE INDEX "Person_wikidataQid_key" ON "Person"("wikidataQid");

-- CreateIndex
CREATE UNIQUE INDEX "Work_tmdbTvId_key" ON "Work"("tmdbTvId");

-- CreateIndex
CREATE UNIQUE INDEX "Work_wikidataQid_key" ON "Work"("wikidataQid");

-- CreateIndex
CREATE UNIQUE INDEX "Role_slug_key" ON "Role"("slug");

-- CreateIndex
CREATE INDEX "Credit_workId_idx" ON "Credit"("workId");

-- CreateIndex
CREATE INDEX "Credit_personId_idx" ON "Credit"("personId");

-- CreateIndex
CREATE INDEX "Credit_roleId_idx" ON "Credit"("roleId");

-- CreateIndex
CREATE UNIQUE INDEX "Credit_personId_workId_roleId_key" ON "Credit"("personId", "workId", "roleId");

-- AddForeignKey
ALTER TABLE "Credit" ADD CONSTRAINT "Credit_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Credit" ADD CONSTRAINT "Credit_workId_fkey" FOREIGN KEY ("workId") REFERENCES "Work"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Credit" ADD CONSTRAINT "Credit_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
