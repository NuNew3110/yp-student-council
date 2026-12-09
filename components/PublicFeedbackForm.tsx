"use client";

import { useState, type FormEvent } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function PublicFeedbackForm(){
  const [category,setCategory]=useState("เสนอไอเดีย");
  const [message,setMessage]=useState("");
  const [anonymous,setAnonymous]=useState(true);
  const [contact,setContact]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!db){setError("ระบบยังไม่พร้อมใช้งาน กรุณาลองใหม่ภายหลัง");return;}
    if(message.trim().length<5){setError("กรุณากรอกข้อความอย่างน้อย 5 ตัวอักษร");return;}
    setBusy(true);setError("");setNotice("");
    try{
      await addDoc(collection(db,"feedback"),{
        category,message:message.trim(),createdAt:serverTimestamp(),
        isAnonymous:anonymous,...(!anonymous&&contact.trim()?{contact:contact.trim()}:{}),
      });
      setMessage("");setContact("");setNotice("ส่งข้อเสนอแนะเรียบร้อยแล้ว ขอบคุณที่ร่วมพัฒนาโรงเรียนกับเรา");
    }catch(e){setError(e instanceof Error?e.message:"ส่งข้อมูลไม่สำเร็จ กรุณาลองใหม่");}
    finally{setBusy(false);}
  }
  return <form onSubmit={submit} className="mt-8 rounded-3xl border border-[#f0eaf2] bg-[#fcf9fc] p-7 md:p-10">
    <h2 className="text-xl font-extrabold text-[#13087d]">แบบฟอร์มรับความคิดเห็น</h2>
    <p className="mt-2 text-sm leading-7 text-[#716b7c]">ข้อมูลจะถูกส่งให้คณะกรรมการสภานักเรียนตรวจสอบ โดยผู้ส่งไม่สามารถอ่านข้อมูลของผู้อื่นได้</p>
    <div className="mt-6 grid gap-4">
      <label className="grid gap-2 text-sm font-semibold text-[#34283a]">หมวดหมู่
        <select value={category} onChange={e=>setCategory(e.target.value)} className="min-h-11 rounded-xl border border-[#e7dce8] bg-white px-3">
          <option>เสนอไอเดีย</option><option>แสดงความเห็นการทำงาน</option><option>แจ้งปัญหา</option>
        </select>
      </label>
      <label className="grid gap-2 text-sm font-semibold text-[#34283a]">รายละเอียด
        <textarea required minLength={5} maxLength={3000} rows={5} value={message} onChange={e=>setMessage(e.target.value)} className="rounded-xl border border-[#e7dce8] bg-white p-3 font-normal" placeholder="เขียนข้อเสนอแนะหรือปัญหาที่ต้องการแจ้ง..."/>
      </label>
      <label className="flex items-center gap-2 text-sm text-[#55465b]"><input type="checkbox" checked={anonymous} onChange={e=>setAnonymous(e.target.checked)}/> ส่งแบบไม่ระบุตัวตน</label>
      {!anonymous&&<label className="grid gap-2 text-sm font-semibold text-[#34283a]">ช่องทางติดต่อ (ไม่บังคับ)<input value={contact} onChange={e=>setContact(e.target.value)} maxLength={200} className="min-h-11 rounded-xl border border-[#e7dce8] bg-white px-3 font-normal" placeholder="อีเมลหรือช่องทางที่สะดวก"/></label>}
      {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      <button disabled={busy} className="min-h-12 rounded-full bg-[#94007D] px-6 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?"กำลังส่ง...":"ส่งข้อเสนอแนะ"}</button>
    </div>
  </form>;
}
