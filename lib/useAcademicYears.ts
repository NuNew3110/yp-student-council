"use client";
import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";

/** Academic years are managed centrally in the academicYears collection.
 * Do not infer/create years from content collections.
 */
export function useAcademicYears() {
  const [years, setYears] = useState<string[]>([]);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(collection(db, "academicYears"), snapshot => {
      const unique = Array.from(new Set(
        snapshot.docs
          .map(item => String(item.id || item.data().year || item.data().academicYear || ""))
          .filter(year => /^25\d{2}$/.test(year))
      )).sort((a, b) => Number(b) - Number(a));
      setYears(unique);
    }, () => setYears([]));
  }, []);
  return years;
}
