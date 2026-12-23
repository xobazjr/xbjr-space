# XBJR Space

เว็บโซเชียลภาษาไทย โทนขาวดำ สร้างด้วย Next.js App Router, TypeScript, Prisma และ PostgreSQL

## เริ่มใช้งาน

1. เปิด Docker Desktop แล้วสั่ง `docker compose up -d` เพื่อเริ่ม PostgreSQL ในเครื่อง (หรือใช้ PostgreSQL ที่ติดตั้งไว้แล้ว)
2. คัดลอก `.env.example` เป็น `.env` แล้วแก้ `DATABASE_URL` ให้ตรงกับเครื่อง
3. ติดตั้ง dependency และสร้างตาราง

```bash
npm install
npx prisma generate
npm run db:migrate
npm run dev
```

เปิด `http://localhost:3000` สมัครบัญชีเพื่อสร้างโพสต์และคอมเมนต์ รูปภาพที่อัปโหลดเก็บใน `public/uploads` (ขนาดสูงสุด 8 MB) จึงเหมาะกับการพัฒนาในเครื่องเท่านั้น

## Deploy บน Linux พร้อม Cloudflare Tunnel

Tunnel ของ `space.xobazjr.com` ชี้ไปที่ `http://localhost:3001` ให้ติดตั้งแอปเป็น systemd user service เพื่อให้เริ่มเองเมื่อบูตและเริ่มใหม่เมื่อ process ล้ม:

```bash
chmod +x scripts/install-production-service.sh
./scripts/install-production-service.sh
```

สคริปต์นี้ติดตั้ง dependencies, สร้าง Prisma Client, deploy migrations, build แอป และเปิด service แบบ auto-restart ที่พอร์ต 3001 โดยต้องมี `.env` ที่ตั้ง `DATABASE_URL` ถูกต้อง, Node.js/npm และ systemd; ครั้งแรกอาจขอ sudo เพื่อเปิด linger ให้ service ทำงานหลัง logout และหลัง reboot

ดูสถานะและ log ด้วย:

```bash
systemctl --user status xbjr-space.service
journalctl --user -u xbjr-space.service -f
```

## ฟังก์ชัน

- สมัคร เข้าสู่ระบบ ออกจากระบบ และ session cookie แบบ HTTP-only
- ฟีดเรียงตามเวลา สร้างโพสต์ข้อความ/รูป เพิ่ม alt text และคอมเมนต์
- แก้ไขหรือลบโพสต์ของตนเอง และแก้ชื่อ/คำแนะนำตัว
- หน้าฟีด Shorts อัปโหลดและแสดงวิดีโอ MP4/MOV โดยไม่จำกัดขนาดหรือความยาวในแอป การอัปโหลดขึ้นกับพื้นที่จัดเก็บและข้อจำกัดของเซิร์ฟเวอร์
- Responsive layout, keyboard focus และรองรับ reduced motion
- สำรวจสถานที่ใกล้ GPS หรือจุดที่ปักหมุดด้วยข้อมูล OpenStreetMap และแชร์สถานที่ไปกับโพสต์

## สถานที่ใกล้คุณ

ฟีเจอร์สถานที่ใช้ Photon และข้อมูล OpenStreetMap โดยไม่ต้องตั้ง API key หรือสมัคร subscription ค้นหาชื่อเมื่อกดปุ่มเท่านั้น (ไม่มี autocomplete) และใช้ GPS หลังผู้ใช้กดอนุญาต แผนที่แสดงเครดิต OpenStreetMap ตามเงื่อนไขของผู้ให้บริการ

ผลการค้นหาจาก Photon ถูกเก็บ cache ในหน่วยความจำชั่วคราวเพื่อลดคำขอ ระบบบันทึกเฉพาะข้อมูลสถานที่ที่ผู้ใช้เลือกแนบกับโพสต์ ไม่บันทึกพิกัด GPS ต้นทาง ผู้ให้บริการสาธารณะอาจจำกัดคำขอหรือขัดข้อง และไม่มี SLA; หากปริมาณใช้งานสูงควรโฮสต์บริการ Photon เองหรือเลือกบริการที่รองรับปริมาณการใช้งาน

## ข้อจำกัดก่อนใช้งานจริง

ยังต้องตั้งค่า PostgreSQL ของสภาพแวดล้อมและรัน migration ก่อนเปิดแอป ฐานข้อมูลนี้ยังไม่มี pagination UI (หน้าแรกดึง 20 รายการ) Shorts รับไฟล์ MP4/MOV โดยไม่มีเพดานขนาดหรือความยาวในแอป และบันทึกไฟล์ไว้ใน `public/uploads` โดยตรง การรับไฟล์ขนาดใหญ่ขึ้นกับพื้นที่ดิสก์และข้อจำกัดของเว็บเซิร์ฟเวอร์หรือ reverse proxy ยังไม่มี object storage หรือ worker แปลงวิดีโอ จึงควรตรวจ codec ที่เบราว์เซอร์เป้าหมายเล่นได้ก่อนเผยแพร่ ไม่มีการยืนยันอีเมล/รีเซ็ตรหัสผ่าน/rate limit/moderation และยังไม่มี automated test suite
