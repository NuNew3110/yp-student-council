"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";

/** Reads the single active academic year configured in settings/global. */
export function useActiveAcademicYear() {
  const [year, setYear] = useState("");

  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      doc(db, "settings", "global"),
      (snapshot) => {
        const configuredYear = String(snapshot.data()?.activeAcademicYear || "");
        setYear(/^25\\d{2}$/.test(configuredYear) ? configuredYear : "");
      },
      () => setYear(""),
    );
  }, []);

  return year;
}
