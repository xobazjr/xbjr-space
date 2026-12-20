ALTER TYPE "NotificationType" ADD VALUE 'POST_TAG';

ALTER TABLE "Notification" ADD COLUMN "postId" TEXT;

CREATE INDEX "Notification_postId_idx" ON "Notification"("postId");

ALTER TABLE "Notification" ADD CONSTRAINT "Notification_postId_fkey"
  FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;
