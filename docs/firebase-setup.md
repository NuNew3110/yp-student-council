# ตั้งค่า Firebase และ Google Drive สำหรับ Y.P. Student Council

เว็บไซต์ใช้ Firebase Authentication และ Firestore สำหรับบัญชีผู้ดูแลและฐานข้อมูล ส่วนรูปภาพจัดเก็บใน Google Drive ของสภานักเรียน โดยไม่ใช้ Firebase Storage

## 1. ตั้งค่า Firebase
1. เปิด https://console.firebase.google.com/ และเลือกโปรเจกต์ของเว็บไซต์
2. เพิ่ม Web App และตั้งค่า Firebase Authentication > Sign-in method > Google
3. เปิด Firestore Database
4. เพิ่มโดเมนทดสอบและโดเมนจริงใน Authentication > Settings > Authorized domains
5. เผยแพร่กฎ Firestore จากไฟล์ `firestore.rules`
6. เพิ่มผู้ดูแลใน collection `adminMembers` โดยใช้ UID เป็น Document ID และกำหนด `active: true`

## 2. เตรียม Google Drive ของสภานักเรียน
1. ให้ผู้รับผิดชอบบัญชีกลางของสภาสร้างโฟลเดอร์หลักชื่อ `Y.P. Student Council` ใน Google Drive
2. เปิดโฟลเดอร์หลักและคัดลอก Folder ID จาก URL (ข้อความหลัง `/folders/`)
3. ไม่จำเป็นต้องแชร์โฟลเดอร์เป็นสาธารณะ ภาพจะถูกส่งผ่าน API ของเว็บไซต์
4. เปิด https://console.cloud.google.com/ ด้วยบัญชีผู้รับผิดชอบ และเลือกหรือสร้าง Google Cloud Project
5. ไปที่ APIs & Services > Library แล้วเปิดใช้ Google Drive API
6. ตั้งค่า OAuth consent screen ให้เหมาะกับประเภทบัญชีและผู้ใช้ของโรงเรียน
7. สร้าง OAuth Client ID ประเภท Web application และกำหนด Authorized redirect URI ตามขั้นตอนใน Google OAuth Playground หากใช้ Playground เพื่อออก Refresh Token
8. ใช้ OAuth Playground ที่ https://developers.google.com/oauthplayground โดยเปิดการตั้งค่า Use your own OAuth credentials แล้วใส่ Client ID และ Client Secret ของโปรเจกต์นี้
9. ขอ scope `https://www.googleapis.com/auth/drive.file` และอนุญาตด้วยบัญชี Google กลางของสภา
10. แลก Authorization Code เป็น Tokens และเก็บ Refresh Token เป็นความลับ

หมายเหตุ: การตั้งค่า OAuth consent screen อาจต้องกำหนด Test users หรือดำเนินการยืนยันแอปตามประเภทบัญชีและนโยบาย Google Workspace ของโรงเรียน อย่าเผยแพร่ Client Secret หรือ Refresh Token ในแชทหรือ GitHub

## 3. ตั้งค่าตัวแปรแวดล้อมฝั่งเซิร์ฟเวอร์
กำหนดค่าต่อไปนี้ใน Environment Variables ของระบบที่โฮสต์เว็บไซต์ และใน `.env.local` สำหรับการทดสอบใน Codespaces:
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `GOOGLE_DRIVE_CLIENT_ID`
- `GOOGLE_DRIVE_CLIENT_SECRET`
- `GOOGLE_DRIVE_REFRESH_TOKEN`
- `GOOGLE_DRIVE_ROOT_FOLDER_ID`

ค่าที่ขึ้นต้นด้วย `GOOGLE_DRIVE_` เป็นความลับฝั่งเซิร์ฟเวอร์ ห้ามเติม prefix `NEXT_PUBLIC_` ห้าม commit ไฟล์ `.env.local` และห้ามส่งค่าเหล่านี้ให้บุคคลอื่น

## 4. วิธีทำงานของระบบภาพ
- หลังบ้านตรวจสอบ Firebase ID token และตรวจสอบเอกสาร `adminMembers/{UID}` ก่อนรับไฟล์
- API ฝั่งเซิร์ฟเวอร์อัปโหลดภาพไปยังโฟลเดอร์ย่อยที่กำหนดใน Google Drive
- Firestore เก็บ URL ของ API ภาพในรูปแบบ `/api/media/{fileId}`
- ผู้เข้าชมเรียกภาพผ่าน API ของเว็บไซต์ โดยไม่ต้องเปิดโฟลเดอร์ Drive เป็นสาธารณะ
- รองรับ JPG, PNG, WebP และ GIF ขนาดไม่เกิน 10 MB

## 5. ความปลอดภัยและการดูแล
- จำกัดการอัปโหลดให้บัญชีที่มี `adminMembers/{UID}` และ `active: true` เท่านั้น
- จำกัดประเภทและขนาดไฟล์ทั้งฝั่งหน้าเว็บและ API
- เก็บ Client Secret และ Refresh Token เฉพาะใน Environment Variables ของเซิร์ฟเวอร์
- ห้ามลบภาพเก่าโดยอัตโนมัติเมื่อเปลี่ยนภาพ เพราะอาจถูกอ้างอิงในหน้าอื่น
- ตรวจสอบพื้นที่ Google Drive และโควตา API เป็นระยะ

## ข้อควรทราบ
- ระบบนี้ไม่ต้องสร้าง Storage bucket และไม่ต้อง deploy Storage Rules
- หากเคยมีภาพเก็บใน Firebase Storage อยู่ก่อน URL เดิมจะไม่ถูกย้ายไป Drive โดยอัตโนมัติ ต้องดาวน์โหลดและอัปโหลดใหม่ก่อนถอดบริการเดิมอย่างสมบูรณ์
- อย่าใส่ข้อมูลส่วนบุคคลจริงของนักเรียนจนกว่าจะกำหนดสิทธิ์และทดสอบ rules เสร็จ
