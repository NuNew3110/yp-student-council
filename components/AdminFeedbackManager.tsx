"use client";
import {useEffect,useMemo,useState} from "react";
import {collection,deleteDoc,doc,onSnapshot,orderBy,query,serverTimestamp,updateDoc,runTransaction} from "firebase/firestore";
import {db} from "@/lib/firebase";
import { useActiveAcademicYear } from "@/lib/useActiveAcademicYear";
type Feedback={id:string;category?:string;message?:string;status?:string;isAnonymous?:boolean;contact?:string;createdAt?:{toDate?:()=>Date};assignedTo?:string;internalNote?:string;linkedPolicyId?:string;linkedProjectId?:string};
const statuses=[["new","ใหม่"],["received","รับเรื่องแล้ว"],["in-progress","กำลังดำเนินการ"],["replied","ตรวจสอบแล้ว"],["closed","ปิดเรื่องแล้ว"]];
const teams=["ยังไม่มอบหมาย","ฝ่ายบริหารวิชาการ","ฝ่ายบริหารกิจการนักเรียน","ฝ่ายบริหารงบประมาณ","ฝ่ายบริหารทั่วไป"];
const input="min-h-11 w-full rounded-xl border border-[#e7dce8] bg-white px-3.5 text-sm outline-none focus:border-[#94007D]";
export default function AdminFeedbackManager(){
 const activeAcademicYear = useActiveAcademicYear();
 const [items,setItems]=useState<Feedback[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState(""),[queryText,setQueryText]=useState(""),[filter,setFilter]=useState("ทั้งหมด"),[selectedId,setSelectedId]=useState("");
 const [status,setStatus]=useState("received"),[assignedTo,setAssignedTo]=useState(teams[0]),[internalNote,setInternalNote]=useState(""),[saving,setSaving]=useState(false);
 useEffect(()=>{if(!db){setError("ยังไม่ได้เชื่อมต่อ Firebase");setLoading(false);return;}const q=query(collection(db,"feedback"),orderBy("createdAt","desc"));return onSnapshot(q,s=>{const rows=s.docs.map(d=>({id:d.id,...d.data()} as Feedback));setItems(rows);setLoading(false);setError("");},e=>{setError(e.message);setLoading(false);});},[]);
 const filtered=useMemo(()=>items.filter(x=>(filter==="ทั้งหมด"||statuses.find(s=>s[0]===x.status)?.[1]===filter)&&((x.message||"").toLowerCase().includes(queryText.toLowerCase())||(x.category||"").toLowerCase().includes(queryText.toLowerCase()))),[items,filter,queryText]);
 const selected=filtered.find(x=>x.id===selectedId)||filtered[0]||null;
 const selectedIdVal=selected?.id,selectedStatus=selected?.status,selectedAssignedTo=selected?.assignedTo,selectedNote=selected?.internalNote;
 useEffect(()=>{if(selectedIdVal){setStatus(selectedStatus||"new");setAssignedTo(selectedAssignedTo||teams[0]);setInternalNote(selectedNote||"");}},[selectedIdVal,selectedStatus,selectedAssignedTo,selectedNote]);
 function dateText(x:Feedback){return x.createdAt?.toDate?.().toLocaleString("th-TH",{dateStyle:"medium",timeStyle:"short"})||"ไม่ระบุวันเวลา";}
 async function removeFeedback(){if(!db||!selected)return;const target=selected;if(!window.confirm("ยืนยันลบข้อเสนอแนะนี้หรือไม่?\n\nข้อความและประวัติการดำเนินงานของรายการนี้จะถูกลบถาวร และไม่สามารถกู้คืนได้"))return;setSaving(true);setError("");try{await deleteDoc(doc(db,"feedback",target.id));setSelectedId("");setNotice("ลบข้อเสนอแนะแล้ว");}catch(e){setError(e instanceof Error?e.message:"ลบข้อเสนอแนะไม่สำเร็จ");}finally{setSaving(false);}}
 async function save(){if(!db||!selected)return;setSaving(true);setError("");try{await updateDoc(doc(db,"feedback",selected.id),{status,assignedTo,internalNote,updatedAt:serverTimestamp()});setNotice("บันทึกการดำเนินงานแล้ว");}catch(e){setError(e instanceof Error?e.message:"บันทึกไม่สำเร็จ");}finally{setSaving(false);}}
 async function makePolicy(){
  if(!db||!selected||saving)return;
  if(!activeAcademicYear){setError("กรุณาตั้งค่าปีการศึกษาก่อน");return;}
  const source=doc(db,"feedback",selected.id);
  const draft=doc(collection(db,"policies"));
  setSaving(true);
  try{
   await runTransaction(db,async tx=>{
    const current=(await tx.get(source)).data();
    if(!current||current.linkedProjectId||current.linkedPolicyId)throw new Error();
    tx.set(draft,{title:"ร่างนโยบาย "+draft.id.slice(0,8),description:"",owner:assignedTo,
     progress:0,status:"วางแผน",academicYear:activeAcademicYear,visible:false,
     createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
    tx.update(source,{status:"in-progress",assignedTo,linkedPolicyId:draft.id,updatedAt:serverTimestamp()});
   });
   setNotice("สร้างร่างนโยบายแล้ว กรุณาแก้ไขเนื้อหาก่อนเผยแพร่");
  }catch{setError("สร้างร่างไม่ได้ กรุณาตรวจสอบว่ารายการยังอยู่และไม่ได้เชื่อมไว้แล้ว");}
  finally{setSaving(false);}
 }
 return <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,.9fr)]">
 <section className="rounded-2xl border border-[#eee6ef] bg-white p-5"><div className="mb-4"><h2 className="font-bold text-[#211C8A]">ข้อเสนอแนะจากนักเรียน</h2><p className="mt-1 text-xs text-[#817584]">ตรวจสอบ รับเรื่อง มอบหมายฝ่าย และติดตามผลการดำเนินงาน</p></div><div className="grid gap-3"><input className={input} value={queryText} onChange={e=>setQueryText(e.target.value)} placeholder="ค้นหาข้อเสนอแนะ..."/><select className={input} value={filter} onChange={e=>setFilter(e.target.value)}>{["ทั้งหมด",...statuses.map(x=>x[1])].map(x=><option key={x}>{x}</option>)}</select></div>{loading?<p className="p-6 text-center text-sm text-[#817584]">กำลังโหลดข้อเสนอแนะ...</p>:filtered.length===0?<p className="mt-4 rounded-xl bg-[#faf6fb] p-6 text-center text-sm text-[#817584]">ยังไม่มีข้อเสนอแนะในหมวดนี้</p>:<div className="mt-4 grid gap-2">{filtered.map(x=><button key={x.id} onClick={()=>setSelectedId(x.id)} className={"rounded-xl border p-4 text-left "+((selected?.id===x.id)?"border-[#c78bc2] bg-[#fff8fd]":"border-[#eee6ef]")}><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><span className="rounded-full bg-[#f7eafa] px-3 py-1 text-xs font-semibold text-[#7d247a]">{statuses.find(s=>s[0]===x.status)?.[1]||"ใหม่"}</span><span className="text-xs text-[#817584]">{dateText(x)}</span></div><div className="line-clamp-2 text-sm font-semibold">{x.message||"ไม่มีข้อความ"}</div><div className="mt-1 text-xs text-[#817584]">{x.category||"ไม่ระบุหมวด"} · {x.isAnonymous?"ไม่ระบุตัวตน":"ระบุตัวตน"}</div></button>)}</div>}</section>
 <section className="rounded-2xl border border-[#eee6ef] bg-white p-5"><div className="text-xs font-semibold text-[#94007D]">รายละเอียดข้อเสนอแนะ</div>{selected?<><h3 className="mt-2 font-bold text-[#211C8A]">{selected.category||"ข้อเสนอแนะ"}</h3><p className="mt-3 whitespace-pre-line text-sm leading-7 text-[#55465b]">{selected.message}</p><div className="mt-3 rounded-xl bg-[#faf6fb] p-3 text-xs leading-5 text-[#817584]">ส่งเมื่อ {dateText(selected)} · {selected.isAnonymous?"ไม่เปิดเผยตัวตนต่อสาธารณะ": "ระบุตัวตน"} · ช่องทางติดต่อ: {selected.contact||"ไม่ได้ระบุ"}</div>{selected.linkedProjectId&&<p className="mt-3 text-xs text-emerald-700">เชื่อมกับโครงการแล้ว ({selected.linkedProjectId})</p>}<div className="mt-5 grid gap-3"><label className="grid gap-1.5 text-sm font-medium">สถานะ<select className={input} value={status} onChange={e=>setStatus(e.target.value)}>{statuses.map(s=><option value={s[0]} key={s[0]}>{s[1]}</option>)}</select></label><label className="grid gap-1.5 text-sm font-medium">มอบหมายฝ่าย<select className={input} value={assignedTo} onChange={e=>setAssignedTo(e.target.value)}>{teams.map(x=><option key={x}>{x}</option>)}</select></label><label className="grid gap-1.5 text-sm font-medium">บันทึกภายใน<textarea rows={3} className={input+" py-3"} value={internalNote} onChange={e=>setInternalNote(e.target.value)} placeholder="บันทึกสำหรับทีมสภาฯ เท่านั้น"/></label><button disabled={saving} onClick={save} className="min-h-10 rounded-xl bg-[#94007D] px-4 text-sm font-semibold text-white">{saving?"กำลังบันทึก...":"บันทึกการดำเนินงาน"}</button><button onClick={makePolicy} disabled={saving||!!selected.linkedProjectId||!!selected.linkedPolicyId} className="min-h-10 rounded-xl border border-[#e7dce8] px-4 text-sm font-semibold text-[#211C8A] disabled:opacity-50">{selected.linkedPolicyId?"สร้างร่างนโยบายแล้ว":selected.linkedProjectId?"เชื่อมข้อมูลเดิมแล้ว":"สร้างร่างนโยบาย"}</button><button onClick={removeFeedback} disabled={saving} className="min-h-10 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 disabled:opacity-50">ลบข้อเสนอแนะนี้</button></div></>:<p className="mt-4 rounded-xl bg-[#faf6fb] p-6 text-center text-sm text-[#817584]">เลือกข้อเสนอแนะจากรายการทางซ้าย</p>}</section>
 {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 lg:col-span-2">{notice}</p>}{error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 lg:col-span-2">{error}</p>}
 </div>;
}
