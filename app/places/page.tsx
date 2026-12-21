import { requireUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { AppNavigation } from "@/src/components/app-navigation";
import { PageHeader } from "@/src/components/page-header";
import { PlacesExplorer } from "@/src/features/places/places-explorer";

export const dynamic = "force-dynamic";

export default async function PlacesPage() {
  const user = await requireUser();
  const unread = await db.notification.count({ where: { recipientId: user.id, readAt: null, type: { not: "MESSAGE" } } });
  return <AppNavigation active="places" user={user} unread={unread}>
    <main className="socialPage placesPage">
      <PageHeader title="Nearby Places" meta="สำรวจและแชร์สถานที่"/>
      <PlacesExplorer/>
      <footer className="profileFooter"><span>สถานที่และข้อมูลแผนที่จากผู้ให้บริการ</span><span>แชร์เฉพาะสถานที่ที่คุณเลือก</span></footer>
    </main>
  </AppNavigation>;
}
