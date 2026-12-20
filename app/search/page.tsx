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
  const unread = await db.notification.count({ where: { recipientId: user.id, readAt: null } });
  return <AppNavigation active="search" user={user} unread={unread}><main className="socialPage"><PageHeader title="Discover" meta="ค้นหาบัญชี"/><p className="pageIntro">ค้นหาผู้คนและเปิดหน้าโปรไฟล์เพื่อเชื่อมต่อกัน</p><SearchAccounts/><footer className="profileFooter"><Link href="/">XBJR Space</Link><span>Discover · ค้นหาบัญชี</span></footer></main></AppNavigation>;
}
