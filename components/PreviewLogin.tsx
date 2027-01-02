"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";

const host = "yp-student-council-git-review-scyp-integrated-preview-nunew3110.vercel.app";

export default function PreviewLogin() {
  const [state, setState] = useState("พรีวิวแบบอ่านอย่างเดียว");
  const [allowed, setAllowed] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const session = auth;
    if (!session || location.hostname !== host) return;
    setAllowed(true);
    return onAuthStateChanged(session, user => {
      const valid = !!user?.emailVerified && /^[^@\s]+@yantakao\.ac\.th$/i.test(user.email || "") &&
        user.providerData.some(p => p.providerId === "google.com");
      setSignedIn(valid);
      if (user && !valid) {
        setState("กรุณาใช้บัญชี Google โรงเรียนที่ยืนยันแล้ว");
        void signOut(session);
      } else if (valid) setState("ยืนยันบัญชีโรงเรียนแล้ว · อ่านอย่างเดียว");
    });
  }, []);
  return <div className="bg-indigo-950 px-3 py-2 text-center text-sm text-white">
    <span role="status">{state}</span>{" "}
    {allowed && <button className="underline" onClick={async () => {
      if (!auth) return;
      try {
        if (signedIn) { await signOut(auth); setState("พรีวิวแบบอ่านอย่างเดียว"); }
        else await signInWithPopup(auth, googleProvider);
      } catch { setState("เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง"); }
    }}>{signedIn ? "ออกจากระบบ" : "เข้าสู่ระบบด้วย Google โรงเรียน"}</button>}
  </div>;
}
