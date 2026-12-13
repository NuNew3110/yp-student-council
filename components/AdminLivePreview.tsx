"use client";
import {useEffect,useState} from "react";
import { resolvePublicImageUrl } from "@/lib/public-image-url.mjs";

type Props={title?:string;subtitle?:string;description?:string;imageUrl?:string;textOnly?:boolean;eyebrow?:string;metadata?:string;progress?:number;status?:string;};
export default function AdminLivePreview({title,subtitle,description,imageUrl,textOnly=false,eyebrow="ตัวอย่างการแสดงผลบนเว็บไซต์",metadata,progress,status}:Props){
 const [imageState,setImageState]=useState<"loading"|"loaded"|"error">("loading");
 const resolvedImageUrl=resolvePublicImageUrl(imageUrl);
 useEffect(()=>{setImageState("loading");},[resolvedImageUrl]);
 const hasImage=Boolean(resolvedImageUrl);
 return <section className="rounded-2xl border border-[#d9c6dc] bg-[#fcf9fd] p-4 sm:p-5">
  <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><p className="text-[11px] font-bold tracking-wide text-[#94007D]">LIVE PREVIEW</p><h3 className="mt-1 text-sm font-bold text-[#211C8A]">{eyebrow}</h3></div><span className="rounded-full bg-[#f2e8f4] px-3 py-1 text-[11px] font-semibold text-[#7d247a]">ยังไม่เผยแพร่</span></div>
  <article className="overflow-hidden rounded-xl border border-[#eee6ef] bg-white shadow-sm">
   {hasImage ? (<div className="relative aspect-[16/9] bg-[#f5eff6]">{imageState==="error" ? <div className="grid h-full place-items-center px-4 text-center text-sm text-red-700">ไม่สามารถโหลดภาพได้ กรุณาตรวจสอบลิงก์ภาพ</div> : <img src={resolvedImageUrl} alt={title||"ภาพตัวอย่าง"} onLoad={()=>setImageState("loaded")} onError={()=>setImageState("error")} className="h-full w-full object-cover"/>}</div>) : (!textOnly ? <div className="grid aspect-[16/9] place-items-center bg-[#f8f2f8] text-sm text-[#95869a]">ยังไม่ได้เพิ่มภาพปก</div> : null)}
   <div className="p-4">{(status||metadata)&&<div className="mb-2 flex flex-wrap items-center gap-2">{status&&<span className="inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold" style={{color:status==="สำเร็จ"?"#15803D":status==="กำลังดำเนินการ"?"#1D4ED8":status==="ระงับ"?"#B91C1C":status==="วางแผน"?"#B45309":"#94007D",borderColor:status==="สำเร็จ"?"#15803D":status==="กำลังดำเนินการ"?"#1D4ED8":status==="ระงับ"?"#B91C1C":status==="วางแผน"?"#B45309":"#94007D",backgroundColor:status==="สำเร็จ"?"#DCFCE7":status==="กำลังดำเนินการ"?"#DBEAFE":status==="ระงับ"?"#FEE2E2":status==="วางแผน"?"#FEF3C7":"#FFECF5"}}>{status}</span>}{metadata&&<span className="text-xs text-[#817584]">{metadata}</span>}</div>}<h4 className={"font-bold leading-snug text-[#211C8A] "+(textOnly?"text-2xl sm:text-3xl":"text-base")}>{title?.trim()||"หัวข้อจะแสดงที่นี่"}</h4>{subtitle&&<p className="mt-1 text-sm font-medium text-[#514456]">{subtitle}</p>}<p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#817584]">{description?.trim()||"รายละเอียดหรือคำโปรยจะแสดงที่นี่เมื่อกรอกข้อมูล"}</p>{typeof progress==="number"&&<div className="mt-4"><div className="mb-1 flex justify-between text-xs text-[#756879]"><span>ความคืบหน้า</span><strong>{progress}%</strong></div><div className="h-2 overflow-hidden rounded-full bg-[#f1eaf2]"><div className="h-full rounded-full bg-[#94007D]" style={{width:Math.max(0,Math.min(100,progress))+"%"}}/></div></div>}</div>
  </article>
  {hasImage&&<p className={"mt-2 text-xs "+(imageState==="error"?"text-red-700":imageState==="loaded"?"text-emerald-700":"text-[#817584]")}>{imageState==="loaded"?"✓ โหลดภาพสำเร็จ":imageState==="error"?"✕ ภาพไม่พร้อมใช้งาน":"กำลังตรวจสอบภาพ..."}</p>}
  <p className="mt-2 text-[11px] text-[#988c9b]">ตัวอย่างนี้อัปเดตตามข้อมูลในฟอร์ม และยังไม่เปลี่ยนแปลงหน้าเว็บไซต์จริง</p>
 </section>;
}
