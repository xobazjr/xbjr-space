import Link from "next/link";
import { currentUser } from "@/src/lib/auth";
import { signUp } from "@/src/features/social/actions";
import { redirect } from "next/navigation";
import styles from "../auth.module.css";

export const dynamic = "force-dynamic";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [user, query] = await Promise.all([currentUser(), searchParams]);
  if (user) redirect("/");

  return <main className={styles.page}>
    <header className={styles.header}><Link href="/" className={styles.brand} aria-label="XBJR Space หน้าเข้าสู่ระบบ">XBJR Space</Link></header>
    <section className={styles.canvas}>
      <div className={styles.walkers} aria-hidden="true"><img src="/auth-walkers.svg" alt=""/></div>
      <div className={styles.authWrap}>
        <h1 className={styles.title}>สร้างบัญชี</h1>
        <div className={styles.card}>
          <p className={styles.description}>เริ่มต้นใช้งาน XBJR Space ด้วยบัญชีของคุณ</p>
          {query.error && <div className={styles.notice} role="alert">{query.error}</div>}
          <form action={signUp} className={styles.form}>
            <label>ชื่อที่แสดง<input name="name" placeholder="ชื่อของคุณ" required minLength={2} maxLength={60} autoComplete="name"/></label>
            <label>อีเมล<input type="email" name="email" placeholder="mail@example.com" required autoComplete="email"/></label>
            <label>รหัสผ่าน<input type="password" name="password" placeholder="อย่างน้อย 8 ตัวอักษร" required minLength={8} autoComplete="new-password"/></label>
            <button className={styles.primaryButton}>สมัครสมาชิก</button>
          </form>
          <div className={styles.registerPrompt}><span>มีบัญชีอยู่แล้ว</span><Link href="/">เข้าสู่ระบบ</Link></div>
        </div>
        <p className={styles.footerNote}>พื้นที่เรียบง่ายสำหรับเรื่องราวของคุณ</p>
      </div>
    </section>
  </main>;
}
