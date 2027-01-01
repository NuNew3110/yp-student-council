export const SCHOOL_EMAIL_DOMAIN = "yantakao.ac.th";
const SCHOOL_EMAIL_PATTERN = /^[^@/\s]+@yantakao\.ac\.th$/i;

export function normalizeSchoolEmail(email: unknown, emailVerified: unknown): string {
  const normalized = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (emailVerified !== true || !SCHOOL_EMAIL_PATTERN.test(normalized)) {
    throw new Error("บัญชีนี้ไม่ได้รับอนุญาตให้ลงคะแนน");
  }
  return normalized;
}

export type AuthTokenClaims = {
  email?: unknown;
  email_verified?: unknown;
  firebase?: {
    sign_in_provider?: unknown;
  };
};

/**
 * Verifies that the authenticated user signed in via Google Authentication
 * with a verified email belonging to the approved school domain (@yantakao.ac.th).
 */
export function assertEligibleGoogleSchoolVoter(token: AuthTokenClaims | undefined): string {
  if (token?.firebase?.sign_in_provider !== "google.com") {
    throw new Error("ระบบนี้อนุญาตเฉพาะการเข้าสู่ระบบด้วยบัญชี Google ของโรงเรียนเท่านั้น");
  }
  return normalizeSchoolEmail(token.email, token.email_verified);
}

export type VoteTally = {
  counts: Record<string, number>;
  voteCount: number;
};

/** Validate poll options and turn a legacy or current tally into numeric option-index keys. */
export function buildNextVoteTally(
  optionsValue: unknown,
  storedCountsValue: unknown,
  optionIndex: unknown,
): VoteTally {
  if (!Array.isArray(optionsValue) || optionsValue.length < 3) {
    throw new Error("หัวข้อโหวตต้องมีตัวเลือกอย่างน้อย 3 ตัวเลือก");
  }
  if (!Number.isSafeInteger(optionIndex) || (optionIndex as number) < 0 || (optionIndex as number) >= optionsValue.length) {
    throw new Error("ไม่พบตัวเลือกที่เลือก");
  }

  const options = optionsValue.map((value) => {
    if (typeof value !== "string" || !value.trim()) {
      throw new Error("ข้อมูลตัวเลือกในหัวข้อโหวตไม่ถูกต้อง");
    }
    return value.trim();
  });
  const normalizedOptions = options.map((value) => value.toLocaleLowerCase("th-TH"));
  if (new Set(normalizedOptions).size !== normalizedOptions.length) {
    throw new Error("หัวข้อโหวตมีตัวเลือกซ้ำกัน");
  }

  if (
    storedCountsValue !== undefined &&
    storedCountsValue !== null &&
    (typeof storedCountsValue !== "object" || Array.isArray(storedCountsValue))
  ) {
    throw new Error("ข้อมูลคะแนนเดิมไม่ถูกต้อง กรุณาให้ผู้ดูแลตรวจสอบก่อนเปิดรับคะแนน");
  }
  const storedCounts = (storedCountsValue ?? {}) as Record<string, unknown>;
  const allowedCountKeys = new Set([
    ...options.map((_, index) => String(index)),
    ...options,
  ]);
  if (Object.keys(storedCounts).some((key) => !allowedCountKeys.has(key))) {
    throw new Error("ข้อมูลคะแนนเดิมไม่ตรงกับตัวเลือก กรุณาให้ผู้ดูแลตรวจสอบก่อนเปิดรับคะแนน");
  }
  const counts: Record<string, number> = {};
  let total = 0;

  options.forEach((option, index) => {
    const rawCount = storedCounts[String(index)] ?? storedCounts[option] ?? 0;
    const count = typeof rawCount === "number" ? rawCount : Number(rawCount);
    if (!Number.isSafeInteger(count) || count < 0) {
      throw new Error("ข้อมูลคะแนนเดิมไม่ถูกต้อง กรุณาให้ผู้ดูแลตรวจสอบก่อนเปิดรับคะแนน");
    }
    counts[String(index)] = count;
    total += count;
    if (!Number.isSafeInteger(total)) {
      throw new Error("จำนวนคะแนนเกินขอบเขตที่ระบบรองรับ");
    }
  });

  const selectedKey = String(optionIndex);
  if (counts[selectedKey] >= Number.MAX_SAFE_INTEGER || total >= Number.MAX_SAFE_INTEGER) {
    throw new Error("จำนวนคะแนนเกินขอบเขตที่ระบบรองรับ");
  }
  counts[selectedKey] += 1;
  return { counts, voteCount: total + 1 };
}
