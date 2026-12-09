# ตั้งค่า Firebase สำหรับ Y.P. Student Council

เอกสารนี้เป็นขั้นตอนเชื่อมฐานข้อมูลและระบบเข้าสู่ระบบจริง โดยยังไม่ใส่ค่าความลับหรือข้อมูลโปรเจกต์แทนเจ้าของระบบ

## 1. สร้าง Firebase project
1. เปิด https://console.firebase.google.com/
2. สร้างโปรเจกต์สำหรับ Y.P. Student Council
3. เพิ่ม Web App ใน Project settings
4. คัดลอกค่าการตั้งค่า Web App (Firebase config)

## 2. เปิดบริการที่จำเป็น
1. Authentication > Sign-in method > เปิด Google
2. Authentication > Settings > Authorized domains เพิ่มโดเมนที่ใช้ทดสอบและโดเมนเว็บไซต์จริง
3. Firestore Database > Create database
4. Storage > Get started เพื่อสร้าง Cloud Storage bucket และตรวจสอบว่า `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` ใน `.env.local` ตรงกับ bucket จริง
5. เลือก region ที่เหมาะกับผู้ใช้หลักและนโยบายของโรงเรียน

## 3. ตั้งค่าตัวแปรใน Codespaces
1. คัดลอกไฟล์ .env.example เป็น .env.local
2. กรอกค่าจาก Firebase Web App ให้ครบทุกช่อง
3. ห้ามนำ Service Account JSON หรือ private key มาใส่ใน NEXT_PUBLIC variables
4. รีสตาร์ต dev server หลังบันทึก .env.local

## 4. เผยแพร่กฎความปลอดภัย
1. นำเนื้อหาไฟล์ `firestore.rules` ไปวางใน Firebase Console > Firestore Database > Rules แล้วกด Publish
2. เผยแพร่กฎ Storage ด้วยคำสั่ง `firebase deploy --only storage --project yp-students-council` หรือวางเนื้อหา `storage.rules` ใน Firebase Console > Storage > Rules แล้วกด Publish
3. กฎ Storage อนุญาตให้ผู้เยี่ยมชมอ่านภาพบนเว็บไซต์ได้ แต่จำกัดการอัปโหลด/แก้ไข/ลบไว้เฉพาะบัญชีที่มีเอกสาร `adminMembers/{UID}` และ `active: true` พร้อมจำกัดไฟล์ภาพไม่เกิน 10 MB
4. เมื่อบันทึกกฎ Storage ที่ตรวจสอบสิทธิ์จาก Firestore ครั้งแรก Firebase อาจแจ้งให้เปิดสิทธิ์เชื่อมต่อ Storage Rules กับ Firestore ให้ตรวจสอบและอนุญาตตามขั้นตอนของ Firebase

## 5. เพิ่มผู้ดูแลคนแรก
1. เปิดเว็บไซต์และเลือกเข้าสู่ระบบด้วย Google
2. เมื่อระบบแจ้งว่าไม่มีสิทธิ์ ให้คัดลอก UID ที่แสดง
3. ใน Firestore สร้าง collection ชื่อ adminMembers
4. สร้าง document โดยใช้ UID เป็น Document ID
5. เพิ่ม fields:
   - active: boolean = true
   - role: string = superadmin
   - email: string = อีเมลบัญชีที่อนุมัติ
6. กลับไปหน้า Admin แล้วเข้าสู่ระบบใหม่

การเพิ่มสิทธิ์ผู้ดูแลคนอื่นต้องทำโดยผู้ดูแลที่ได้รับอนุญาตเท่านั้น ห้ามเปิดสิทธิ์ให้ทุกบัญชีในโดเมนโรงเรียนโดยอัตโนมัติ

## ข้อควรทราบ
- Firebase Web config ใช้ระบุตัวโปรเจกต์ ไม่ใช่ Service Account secret แต่ Firestore Rules ยังจำเป็นต่อการป้องกันข้อมูล
- การเปิดสิทธิ์ Admin ไม่ได้ทำให้ระบบโหวตพร้อมใช้งาน ต้องพัฒนา trusted backend transaction และทดสอบการป้องกันการโหวตซ้ำก่อน
- หากอัปโหลดภาพไม่ได้ ให้ตรวจสอบก่อนว่าได้สร้าง Storage bucket แล้ว และได้เผยแพร่ `storage.rules` แล้ว\n- อย่าใส่ข้อมูลส่วนบุคคลจริงของนักเรียนจนกว่าจะกำหนดสิทธิ์และทดสอบ rules เสร็จ
