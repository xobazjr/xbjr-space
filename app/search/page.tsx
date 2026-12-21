import Link from "next/link";
import { SearchAccounts } from "@/src/features/social/search-accounts";
import { requireUser } from "@/src/lib/auth";
import { Icon } from "@/src/components/icon";
import { db } from "@/src/lib/db";
import { AppNavigation } from "@/src/components/app-navigation";
import { PageHeader } from "@/src/components/page-header";
export const dynamic = "force-dynamic";
export default async function SearchPage() {
  const user = await requireUser();
  const unread = await db.notification.count({ where: { recipientId: user.id, readAt: null, type: { not: "MESSAGE" } } });
  return <AppNavigation active="search" user={user} unread={unread}><main className="socialPage"><PageHeader title="Discover" meta="ค้นหาผู้ใช้และเนื้อหา"/><p className="pageIntro">ค้นหาบัญชี โพสต์ และ Shorts ได้จากช่องเดียว</p><SearchAccounts/><footer className="profileFooter"><Link href="/">XBJR Space</Link><span>Discover · ค้นหาผู้ใช้และเนื้อหา</span></footer></main></AppNavigation>;
}
