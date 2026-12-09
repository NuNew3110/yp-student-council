"use client";
import {useEffect,useState} from "react";
import {collection,onSnapshot} from "firebase/firestore";
import {db} from "@/lib/firebase";
type Stats={news:number;projects:number;polls:number;feedback:number;scheduled:number;newFeedback:number;activeProjects:number;openPolls:number};
const empty:Stats={news:0,projects:0,polls:0,feedback:0,scheduled:0,newFeedback:0,activeProjects:0,openPolls:0};
export default function AdminDashboardManager(){
 const [stats,setStats]=useState(empty),[loading,setLoading]=useState(true),[error,setError]=useState("");
 useEffect(()=>{if(!db){setError("ยังไม่ได้เชื่อมต่อ Firebase");setLoading(false);return;}const unsubs=[
 onSnapshot(collection(db,"news"),s=>setStats(p=>({...p,news:s.docs.filter(d=>d.data().status==="published"||d.data().visible===true).length,scheduled:s.docs.filter(d=>d.data().status==="scheduled").length})),e=>setError(e.message)),
 onSnapshot(collection(db,"projects"),s=>setStats(p=>({...p,projects:s.size,activeProjects:s.docs.filter(d=>d.data().status==="in-progress").length})),e=>setError(e.message)),
 onSnapshot(collection(db,"polls"),s=>setStats(p=>({...p,polls:s.size,openPolls:s.docs.filter(d=>d.data().status==="open").length})),e=>setError(e.message)),
 onSnapshot(collection(db,"feedback"),s=>setStats(p=>({...p,feedback:s.size,newFeedback:s.docs.filter(d=>!d.data().status||d.data().status==="new").length})),e=>setError(e.message))
 ];setLoading(false);return()=>unsubs.forEach(fn=>fn());},[]);
 const cards=[["ข่าวสารเผยแพร่แล้ว",stats.news,"รายการ"],["โครงการทั้งหมด",stats.projects,"รายการ"],["โครงการกำลังดำเนินการ",stats.activeProjects,"รายการ"],["หัวข้อโหวตที่เปิดอยู่",stats.openPolls,"หัวข้อ"],["ข่าวที่รอเผยแพร่",stats.scheduled,"รายการ"],["ข้อเสนอแนะใหม่",stats.newFeedback,"เรื่อง"]];
 return <div className="grid gap-5"><section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{cards.map(([name,value,unit])=><article key={String(name)} className="rounded-2xl border border-[#eee6ef] bg-white p-5"><div className="text-sm text-[#817584]">{name}</div><div className="mt-2 text-3xl font-bold tabular-nums text-[#211C8A]">{loading?"—":value}</div><div className="mt-1 text-xs text-[#9a8e9e]">{unit} · อัปเดตจาก Firestore แบบเรียลไทม์</div></article>)}</section>{error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<section className="rounded-2xl border border-[#eee6ef] bg-white p-5"><h2 className="font-bold text-[#211C8A]">สถานะระบบ</h2><div className="mt-3 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-[#faf6fb] p-4"><div className="text-sm font-semibold">ข่าวตั้งเวลาเผยแพร่</div><p className="mt-1 text-xs leading-5 text-[#817584]">มี {stats.scheduled} รายการรอเผยแพร่ ระบบเบื้องหลังจะตรวจสอบตามเวลาที่กำหนด</p></div><div className="rounded-xl bg-[#faf6fb] p-4"><div className="text-sm font-semibold">ข้อเสนอแนะที่ต้องตรวจสอบ</div><p className="mt-1 text-xs leading-5 text-[#817584]">มี {stats.newFeedback} เรื่องใหม่ที่ยังไม่ได้รับเรื่อง</p></div></div></section><p className="text-xs text-[#817584]">ข้อมูลสถิติแสดงตามสิทธิ์ผู้ดูแลระบบและข้อมูลที่มีอยู่จริงใน Firestore</p></div>;
}
