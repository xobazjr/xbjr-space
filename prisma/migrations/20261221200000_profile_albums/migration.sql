CREATE TABLE "Album" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Album_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AlbumItem" (
    "id" TEXT NOT NULL,
    "albumId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AlbumItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Album_ownerId_createdAt_idx" ON "Album"("ownerId", "createdAt" DESC);
CREATE UNIQUE INDEX "AlbumItem_albumId_postId_key" ON "AlbumItem"("albumId", "postId");
CREATE INDEX "AlbumItem_albumId_sortOrder_addedAt_idx" ON "AlbumItem"("albumId", "sortOrder", "addedAt");

ALTER TABLE "Album" ADD CONSTRAINT "Album_ownerId_fkey"
  FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AlbumItem" ADD CONSTRAINT "AlbumItem_albumId_fkey"
  FOREIGN KEY ("albumId") REFERENCES "Album"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AlbumItem" ADD CONSTRAINT "AlbumItem_postId_fkey"
  FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;
