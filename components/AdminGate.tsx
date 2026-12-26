"use client";

import { useEffect, useState } from "react";
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db, googleProvider, isFirebaseConfigured } from "@/lib/firebase";

type GateState = "loading" | "signed-out" | "checking" | "allowed" | "denied" | "error";

export default function AdminGate({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<GateState>(isFirebaseConfigured ? "loading" : "error");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!auth) return;
    let mounted = true;
    let checkVersion = 0;
    getRedirectResult(auth).catch(() => undefined);

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      const currentVersion = ++checkVersion;
      if (!mounted) return;
      setUser(nextUser);
      setMessage("");

      if (!nextUser) {
        setState("signed-out");
        return;
      }
      if (!db) {
        setState("error");
        setMessage("ยังไม่ได้ตั้งค่าการเชื่อมต่อฐานข้อมูล");
        return;
      }

      setState("checking");
      try {
        const adminSnapshot = await getDoc(doc(db, "adminMembers", nextUser.uid));
        // Auth can change while Firestore is resolving. Ignore stale results so
        // a previous account can never unlock the admin workspace afterward.
        if (!mounted || currentVersion !== checkVersion) return;
        const admin = adminSnapshot.data();
        if (adminSnapshot.exists() && admin?.active === true) {
          setState("allowed");
          setMessage("");
        } else {
          setState("denied");
          setMessage("บัญชีนี้ยังไม่ได้รับสิทธิ์ผู้ดูแลระบบ");
        }
      } catch {
        if (!mounted || currentVersion !== checkVersion) return;
        setState("error");
        setMessage("ตรวจสอบสิทธิ์ไม่สำเร็จ โปรดตรวจสอบการเชื่อมต่อแล้วลองใหม่");
      }
    });

    return () => {
      mounted = false;
      checkVersion += 1;
      unsubscribe();
    };
  }, []);

  async function handleSignIn() {
    if (!auth) return;
    setMessage("");
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          // fall through to the generic message below
        }
      }
      setMessage(error instanceof Error ? error.message : "เข้าสู่ระบบไม่สำเร็จ");
    }
  }

  async function handleSignOut() {
    if (auth) await signOut(auth);
  }

  if (state === "allowed") return <>{children}</>;

  return (
    <main className="grid min-h-screen place-items-center bg-[#faf8fb] px-5 py-10 text-[#241b2b]">
      <section className="w-full max-w-lg rounded-3xl border border-[#eee6ef] bg-white p-7 shadow-sm sm:p-9">
        <div className="grid size-12 place-items-center rounded-2xl bg-[#FFECF5] font-black text-[#94007D]">Y.P.</div>
        <p className="mt-6 text-xs font-bold tracking-[.18em] text-[#94007D]">Y.P. STUDENT COUNCIL</p>
        <h1 className="mt-2 text-2xl font-extrabold text-[#211C8A]">เข้าสู่ระบบผู้ดูแล</h1>
        <p className="mt-3 text-sm leading-6 text-[#716b7c]">พื้นที่นี้สำหรับคณะกรรมการสภานักเรียนที่ได้รับอนุญาตเท่านั้น</p>

       {!isFirebaseConfigured ? (
  <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
    ยังไม่ได้ตั้งค่า Firebase โปรดตรวจสอบตัวแปร NEXT_PUBLIC_FIREBASE_* ใน .env.local
  </div>
        ) : state === "loading" || state === "checking" ? (
          <p className="mt-6 rounded-xl bg-[#faf6fb] p-4 text-sm text-[#716b7c]">กำลังตรวจสอบบัญชีและสิทธิ์...</p>
        ) : state === "denied" ? (
          <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
            <strong>{message}</strong>
            <p className="mt-2">บัญชี: {user?.email ?? "ไม่พบอีเมล"}</p>
            <p className="mt-1 break-all text-xs">UID: {user?.uid}</p>
            <p className="mt-2">ให้ผู้ดูแลหลักเพิ่มเอกสารใน Firestore collection adminMembers โดยใช้ UID นี้เป็น Document ID และกำหนด active เป็น true</p>
          </div>
        ) : null}

        {message && state !== "denied" && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{message}</p>
        )}

        {isFirebaseConfigured && (state === "signed-out" || state === "denied" || state === "error") && (
          <button onClick={handleSignIn} className="mt-6 flex min-h-12 w-full items-center justify-center rounded-xl bg-[#94007D] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#7b0068]">
            เข้าสู่ระบบด้วย Google
          </button>
        )}
        {user && (
          <button onClick={handleSignOut} className="mt-3 min-h-11 w-full rounded-xl border border-[#e7dce8] px-4 py-2 text-sm font-semibold text-[#211C8A]">
            ออกจากบัญชี {user.email}
          </button>
        )}
      </section>
    </main>
  );
}
