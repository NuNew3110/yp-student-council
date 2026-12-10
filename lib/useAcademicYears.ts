"use client";
import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";

const YEAR_COLLECTIONS = ["academicYears", "news", "projects", "organizationMembers", "policies", "achievements", "events", "albums"];

export function useAcademicYears() {
  const [years, setYears] = useState<string[]>(["2569"]);
  useEffect(() => {
    if (!db) return;
    const firestore = db;
    const values: Record<string, Set<string>> = {};
    const refresh = () => {
      const unique = Array.from(new Set(Object.values(values).flatMap(items => Array.from(items))))
        .filter(year => /^25\d{2}$/.test(year))
        .sort((a, b) => Number(b) - Number(a));
      setYears(unique.length ? unique : ["2569"]);
    };
    const stops = YEAR_COLLECTIONS.map(name => onSnapshot(collection(firestore, name), snapshot => {
      values[name] = new Set(snapshot.docs.map(item => String(item.data().academicYear || "")).filter(Boolean));
      refresh();
    }, () => { values[name] = values[name] || new Set(); refresh(); }));
    return () => stops.forEach(stop => stop());
  }, []);
  return years;
}
