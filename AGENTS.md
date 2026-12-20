# AGENTS.md

## ขอบเขตโครงการ

สร้างเว็บโซเชียลแบบ Hybrid สำหรับผู้ใช้ทั่วไป รองรับบัญชีผู้ใช้ ฟีดข้อความและรูปภาพ การแสดงความคิดเห็น การแก้ไขโพสต์ของตนเอง และฟีดวิดีโอแนวตั้งแบบ Shorts แยกจากฟีดหลัก เน้นความเรียบง่ายและการใช้งานบนมือถือ

ไฟล์นี้ใช้กับทั้งโครงการ หากมีคำสั่งเฉพาะในโฟลเดอร์ย่อยให้พิจารณาตามขอบเขตของไฟล์นั้น

## ค่าเริ่มต้นที่ปรับได้

- ใช้ Next.js App Router, TypeScript แบบ strict, React และ PostgreSQL เป็นแกนหลัก
- แนะนำ Prisma เป็น ORM และ CSS Modules หรือ Tailwind CSS สำหรับ UI เลือกตามของเดิมในโครงการและใช้ให้สม่ำเสมอ
- เริ่มด้วย modular monolith แยกโมดูลตามโดเมน เพิ่ม worker สำหรับงานสื่อเบื้องหลังเมื่อจำเป็น
- ใช้ object storage สำหรับไฟล์สื่อ และบริการแปลงวิดีโอหรือ worker แยกตามสภาพแวดล้อมจริง
- เริ่มฟีดแบบเรียงตามเวลา ใช้ cursor pagination ขนาดหน้าที่กำหนดได้ ระบบแนะนำ การติดตาม และข้อความส่วนตัวอยู่นอกขอบเขตเริ่มต้น
- กำหนดระยะเวลาวิดีโอ ขนาดไฟล์ และจำนวนรูปผ่านค่าตั้งต้นที่เปลี่ยนได้ ให้ UI แสดงข้อจำกัดปัจจุบัน

## โครงสร้างและความรับผิดชอบ

ตัวอย่างโครงสร้าง ปรับให้เข้ากับไฟล์ที่มีอยู่ได้

```text
src/
  app/                  routes, layouts, loading, error, route handlers
  components/           shared UI and layout
  features/
    accounts/            account and profile flows
    posts/               post composer, feed and editing
    comments/            comment UI and domain logic
    shorts/              vertical video experience
  server/
    services/           business operations
    repositories/       database access
    media/              upload and processing orchestration
  lib/                  shared utilities and types
prisma/                 schema and migrations
tests/                  integration and end-to-end tests
```

ให้ route เป็นจุดประกอบหน้า ใช้ Server Components เป็นค่าเริ่มต้น และใช้ Client Components เฉพาะส่วนที่ต้องมีสถานะ เหตุการณ์ หรือ Web APIs แยกการเข้าถึงฐานข้อมูลและงานฝั่งเซิร์ฟเวอร์ออกจาก UI หลีกเลี่ยงการนำโมดูลฝั่งเซิร์ฟเวอร์เข้า client bundle

## UX/UI

- ใช้แนวทางเรียบง่ายแบบ Apple โทนขาว ดำ และเทากลาง ใช้สีเพิ่มเติมเท่าที่จำเป็นต่อสถานะหรือสื่อความหมาย
- ใช้ตัวอักษรระบบ ลำดับชั้นหัวข้อชัดเจน ระยะห่างสม่ำเสมอ มุมโค้งพอประมาณ เส้นขอบบาง และเงาเบา
- สร้าง design tokens สำหรับสี ระยะห่าง ขนาดตัวอักษร มุมโค้ง และสถานะ interaction ใช้คอมโพเนนต์ปุ่ม ช่องกรอก avatar และ dialog ร่วมกัน
- บนเดสก์ท็อปใช้แถบนำทางและฟีดที่อ่านง่าย บนมือถือใช้แถบนำทางด้านล่างและคอลัมน์เดียว รองรับหน้าจอหลายขนาด
- โพสต์มีผู้เขียน เวลา เนื้อหา รูป และปุ่มแสดงความคิดเห็น แสดงสถานะแก้ไขและผลการบันทึกอย่างชัดเจน
- Shorts ใช้พื้นที่วิดีโอแนวตั้ง เลื่อนทีละรายการ มีปุ่มเล่น/หยุด ปิดเสียง คำบรรยาย และทางออกจากฟีด ใช้การเล่นอัตโนมัติแบบปิดเสียงเมื่อเหมาะสม
- รองรับคีย์บอร์ด focus ที่มองเห็นได้ ชื่อปุ่มสำหรับเทคโนโลยีช่วยเหลือ contrast ที่อ่านได้ และข้อความแทนรูป ให้ผู้ใช้ใส่คำอธิบายรูปและคำบรรยายวิดีโอ
- แสดง loading, empty, error และ retry ให้ชัดเจน เคารพ reduced motion ใช้ animation สั้นและไม่ขัดจังหวะการอ่าน

## Backend และ API

- ใช้ Server Actions สำหรับการเปลี่ยนข้อมูลจาก UI และ Route Handlers สำหรับ HTTP ที่ต้องเปิดให้ client หรือบริการอื่นเรียก
- แยกการแปลงและตรวจรูปแบบข้อมูล กฎธุรกิจ และการบันทึกข้อมูล กำหนดผลลัพธ์และข้อผิดพลาดให้สม่ำเสมอ
- กำหนดสัญญาข้อมูลของโพสต์ ความคิดเห็น โปรไฟล์ และสื่อเป็น TypeScript types ที่ชัดเจน ส่งเฉพาะข้อมูลที่หน้าจอต้องใช้
- การสร้างและแก้ไขโพสต์ควรมีสถานะกำลังบันทึก ผลสำเร็จ และข้อผิดพลาดที่แก้ไขได้ ใช้ optimistic UI เมื่อสามารถคืนสถานะเดิมได้
- จัดการการเรียงฟีดและ cursor ให้คงที่ เช่น ใช้เวลาและ ID ร่วมกัน ป้องกันรายการซ้ำใน UI เมื่อโหลดหน้าถัดไป

## ฐานข้อมูล

- ตารางหลักที่แนะนำ ได้แก่ users, profiles, posts, comments, media_assets และ post_media
- profiles เชื่อม users แบบหนึ่งต่อหนึ่ง posts และ comments อ้างผู้เขียน comments อ้างโพสต์ ส่วน post_media เชื่อมโพสต์กับสื่อพร้อมลำดับ
- เก็บชนิดสื่อ ตำแหน่งไฟล์ ขนาด มิติ ระยะเวลาวิดีโอ และสถานะประมวลผลใน media_assets เก็บไฟล์จริงใน object storage
- ใช้ foreign keys, unique constraints และ indexes ตาม query ที่ใช้งานจริง เช่น posts ตามเวลาและ ID และ comments ตาม post_id
- ใช้ transaction สำหรับการเปลี่ยนข้อมูลที่ต้องสำเร็จพร้อมกัน จัดทำ migration และตรวจผลกับฐานข้อมูลทดสอบก่อนใช้งาน
- ระบุพฤติกรรมเมื่อแก้ไขหรือลบโพสต์ให้ชัดเจน รวมถึงผลต่อความคิดเห็นและสื่อที่เกี่ยวข้อง

## สื่อและวิดีโอ

- แยกการอัปโหลดออกจากการสร้างโพสต์ แสดงความคืบหน้า การยกเลิก และการลองใหม่
- ตรวจรูปแบบ ขนาด และข้อมูลไฟล์ที่ได้รับในกระบวนการรับสื่อ กำหนดเพดานที่ปรับได้ตามสภาพแวดล้อม
- ส่งงานวิดีโอไปประมวลผลเบื้องหลัง สร้างภาพตัวอย่างและไฟล์เล่นที่เหมาะกับอุปกรณ์ กำหนดสถานะ pending, processing, ready และ failed
- เผยแพร่วิดีโอเมื่อพร้อมเล่น รองรับการลองประมวลผลใหม่และการจัดการไฟล์ที่ไม่ได้ใช้งาน
- โหลดวิดีโอเฉพาะรายการใกล้หน้าจอ หยุดรายการที่พ้นจอ และหลีกเลี่ยงการโหลดไฟล์ทั้งฟีดพร้อมกัน

## บัญชีและความเป็นส่วนตัวของผลิตภัณฑ์

- ออกแบบขั้นตอนสมัคร เข้าสู่ระบบ ออกจากระบบ และแก้ไขโปรไฟล์ให้มีข้อความสถานะที่เข้าใจง่าย
- แสดงความเป็นเจ้าของโพสต์และสถานะการเผยแพร่ให้ชัดเจน ให้ผู้ใช้แก้ไขโพสต์ของตนเองได้
- กำหนดข้อมูลโปรไฟล์ที่แสดงต่อสาธารณะและข้อมูลที่ไม่แสดงในฟีดให้ชัดเจน หลีกเลี่ยงการใส่ข้อมูลส่วนตัวในตัวอย่างและข้อมูลทดสอบ
- เลือกแนวทางจัดการบัญชีและข้อกำหนดการดำเนินงานร่วมกับเจ้าของโครงการก่อนนำขึ้นใช้งานจริง

## การทดสอบ

- ทดสอบหน่วยสำหรับกฎธุรกิจ การแบ่งหน้า และการแสดงสถานะสื่อ
- ทดสอบ integration กับ PostgreSQL สำหรับโพสต์ ความคิดเห็น การแก้ไข และความสัมพันธ์ของข้อมูล
- ทดสอบ end-to-end เส้นทางสมัครหรือเข้าสู่ระบบ สร้างโพสต์พร้อมรูป แสดงความคิดเห็น แก้ไขโพสต์ และเปิด Shorts
- ตรวจการใช้งานคีย์บอร์ด ขนาดหน้าจอ สถานะโหลดและผิดพลาด รวมถึงการหยุดวิดีโอเมื่อเลื่อนออก
- ใช้ข้อมูลทดสอบแยกจากข้อมูลจริง รัน lint, typecheck และ tests ตามคำสั่งของโครงการ

## ขั้นตอนทำงาน

1. อ่านโครงสร้างและคำสั่งใน package.json ก่อนเปลี่ยนแปลง ใช้ package manager และรูปแบบที่มีอยู่
2. วางขอบเขตงานและปรับ schema หรือ migration เมื่อจำเป็น
3. ทำส่วนฝั่งเซิร์ฟเวอร์และ UI ให้ครบหนึ่งเส้นทางใช้งาน เพิ่มการทดสอบที่เกี่ยวข้อง
4. ตรวจด้วย lint, typecheck, tests และ build ตามที่โครงการรองรับ ตรวจหน้าจอจริงทั้งมือถือและเดสก์ท็อป
5. บันทึกการตัดสินใจที่เปลี่ยนได้และข้อจำกัดที่ยังเหลือ หลีกเลี่ยงการเพิ่ม dependency โดยไม่มีเหตุผล

ตั้งชื่อให้สื่อความหมาย ใช้ TypeScript types ที่ชัดเจน แยกคอมโพเนนต์เมื่อมีหน้าที่ต่างกัน และรักษาการเปลี่ยนแปลงให้ตรงกับงานที่ได้รับ

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
