"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";

type News={id:string;title?:string;type?:string;summary?:string;content?:string;coverImage?:string;eventDate?:string;link?:string;academicYear?:string};
export default function PublicNewsList({ type = "กิจกรรม" }: { type?: "ประกาศ" | "กิจกรรม" }){
 const [items,setItems]=useState<News[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState("");
 useEffect(()=>{
  if(!db){setError("ระบบข้อมูลยังไม่พร้อมใช้งาน");setLoading(false);return;}
  return onSnapshot(query(collection(db,"news"),where("visible","==",true)),snap=>{
   setItems(snap.docs.map(d=>({id:d.id,...d.data()} as News)).filter(item => type === "กิจกรรม" ? item.type === "กิจกรรม" : item.type !== "กิจกรรม").sort((a,b)=>(b.eventDate||"").localeCompare(a.eventDate||"")));
   setLoading(false);setError("");
  },e=>{setError(e.message);setLoading(false);});
 },[type]);
 return <section className="mt-8">
  {loading?<p className="rounded-3xl bg-[#fcf9fc] p-10 text-center text-sm text-[#716b7c]">กำลังโหลด{type}...</p>:error?<p role="alert" className="rounded-2xl bg-red-50 p-5 text-sm text-red-700">ไม่สามารถโหลดข้อมูลได้ในขณะนี้</p>:items.length===0?<div className="rounded-3xl bg-[#fcf9fc] px-6 py-12 text-center"><p className="font-bold text-[#13087d]">ยังไม่มี{type}ที่เผยแพร่</p><p className="mt-2 text-sm text-[#716b7c]">เมื่อมี{type}ที่ผ่านการตรวจสอบแล้ว จะนำมาแสดงในหน้านี้</p></div>:<div className="grid gap-5 md:grid-cols-2">
   {items.map(item=><article key={item.id} className="overflow-hidden rounded-3xl border border-[#f0eaf2] bg-white">
    {item.coverImage&&/^https:\/\//i.test(item.coverImage)&&(item.link&&/^https:\/\//i.test(item.link)?<a href={item.link} target="_blank" rel="noreferrer" aria-label={`เปิดรายละเอียด ${item.title||type}`}><img src={item.coverImage} alt={item.title||type} className="h-52 w-full object-cover"/></a>:<img src={item.coverImage} alt={item.title||type} className="h-52 w-full object-cover"/>)}
    <div className="p-6"><div className="flex flex-wrap gap-2 text-xs font-semibold text-[#94007d]"><span>{item.type === "กิจกรรม" ? "กิจกรรม" : "ประกาศ"}</span>{item.eventDate&&<time>{item.eventDate}</time>}</div>
     <h2 className="mt-3 text-lg font-extrabold text-[#13087d]">{item.title||type}</h2>
     <p className="mt-3 whitespace-pre-line text-sm leading-7 text-[#716b7c]">{item.summary||item.content||""}</p>
     {item.link&&/^https:\/\//i.test(item.link)&&<a href={item.link} target="_blank" rel="noreferrer" className="mt-5 inline-flex text-sm font-bold text-[#94007d]">ดูรายละเอียด →</a>}
    </div>
   </article>)}
  </div>}
 </section>;
}
