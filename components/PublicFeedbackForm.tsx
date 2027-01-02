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
    if (process.env.NEXT_PUBLIC_SCYP_READ_ONLY === "1") return;
    if(!db){setError("ระบบยังไม่พร้อมใช้งาน กรุณาลองใหม่ภายหลัง");return;}
    if(message.trim().length<10){setError("กรุณากรอกรายละเอียดอย่างน้อย 10 ตัวอักษร เพื่อให้สภานักเรียนเข้าใจเรื่องที่ต้องการสื่อสาร");return;}
    if(category==="แจ้งปัญหา"&&!contact.trim()){setError("กรุณาระบุช่องทางติดต่ออย่างน้อย 1 ช่องทาง เพื่อให้สภานักเรียนสอบถามรายละเอียดเพิ่มเติม");return;}
    setBusy(true);setError("");setNotice("");
    try{
      await addDoc(collection(db,"feedback"),{
        category,message:message.trim(),createdAt:serverTimestamp(),
        isAnonymous:category==="แจ้งปัญหา"?true:anonymous,...(contact.trim()?{contact:contact.trim()}:{}),
      });
      setMessage("");setContact("");setNotice("ส่งข้อเสนอแนะเรียบร้อยแล้ว ขอบคุณที่ร่วมพัฒนาโรงเรียนกับเรา");
    }catch(e){setError(e instanceof Error?e.message:"ส่งข้อมูลไม่สำเร็จ กรุณาลองใหม่");}
    finally{setBusy(false);}
  }
  if (process.env.NEXT_PUBLIC_SCYP_READ_ONLY === "1") return <p>พรีวิวแบบอ่านอย่างเดียว ปิดรับข้อความ</p>;
  return <form onSubmit={submit} className="mt-8 rounded-3xl border border-[#f0eaf2] bg-[#fcf9fc] p-7 md:p-10">
    <h2 className="text-xl font-extrabold text-[#13087d]">แบบฟอร์มรับความคิดเห็น</h2>
    <p className="mt-2 text-sm leading-7 text-[#716b7c]">ข้อความจะส่งถึงคณะกรรมการสภานักเรียนโดยตรง ไม่จำเป็นต้องเขียนยาว แต่ควรมีรายละเอียดที่เข้าใจได้</p>
    <div className="mt-6 grid gap-4">
      <label className="grid gap-2 text-sm font-semibold text-[#34283a]">หมวดหมู่
        <select value={category} onChange={e=>setCategory(e.target.value)} className="min-h-11 rounded-xl border border-[#e7dce8] bg-white px-3">
          <option>เสนอไอเดีย</option><option>แสดงความเห็นการทำงาน</option><option>แจ้งปัญหา</option>
        </select>
      </label>
      <label className="grid gap-2 text-sm font-semibold text-[#34283a]">รายละเอียด
        <textarea required minLength={10} maxLength={3000} rows={5} value={message} onChange={e=>setMessage(e.target.value)} className="rounded-xl border border-[#e7dce8] bg-white p-3 font-normal" placeholder="อธิบายข้อเสนอแนะหรือปัญหาที่ต้องการแจ้ง (อย่างน้อย 10 ตัวอักษร)..."/>
      </label>
      <label className="flex items-center gap-2 text-sm text-[#55465b]"><input type="checkbox" checked={category==="แจ้งปัญหา"?true:anonymous} disabled={category==="แจ้งปัญหา"} onChange={e=>setAnonymous(e.target.checked)}/> ส่งแบบไม่ระบุตัวตน</label>
      <label className="grid gap-2 text-sm font-semibold text-[#34283a]">ช่องทางติดต่อ {category==="แจ้งปัญหา"?"(จำเป็น)":"(ไม่บังคับ)"}<input value={contact} onChange={e=>setContact(e.target.value)} required={category==="แจ้งปัญหา"} maxLength={200} className="min-h-11 rounded-xl border border-[#e7dce8] bg-white px-3 font-normal" placeholder="อีเมล Facebook เบอร์โทรศัพท์ หรือช่องทางที่สะดวก"/></label>
      {category==="แจ้งปัญหา"&&<p className="text-xs leading-5 text-[#817584]">ระบบจะไม่แสดงชื่อผู้แจ้งต่อสาธารณะ แต่ผู้ดูแลที่ได้รับอนุญาตจะเห็นช่องทางติดต่อเพื่อสอบถามและติดตามปัญหา</p>}
      {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      <button disabled={busy} className="min-h-12 rounded-full bg-[#94007D] px-6 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?"กำลังส่ง...":"ส่งข้อเสนอแนะ"}</button>
    </div>
  </form>;
}
