"use client";
import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";

export function useAcademicYears() {
  const [years, setYears] = useState<string[]>(["2569"]);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(collection(db, "academicYears"), snapshot => {
      const values = snapshot.docs.map(item => String(item.data().academicYear || "")).filter(year => /^25\\d{2}$/.test(year));
      const unique = Array.from(new Set(values)).sort((a, b) => Number(b) - Number(a));
      setYears(unique.length ? unique : ["2569"]);
    });
  }, []);
  return years;
}
