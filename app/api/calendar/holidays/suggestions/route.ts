import { NextResponse } from "next/server";

export const revalidate = 21600;

type Candidate = {
  date: string;
  title: string;
  category: "observance";
  sourceName: string;
  sourceUrl: string;
  verificationNote: string;
};

function childrenDay(year: number) {
  const weekday = new Date(Date.UTC(year, 0, 1)).getUTCDay();
  const firstSaturday = 1 + ((6 - weekday + 7) % 7);
  return year + "-01-" + String(firstSaturday + 7).padStart(2, "0");
}

function candidatesForYear(year: number): Candidate[] {
  const fixed: Array<[string, string, string, string, string]> = [
    ["01-01", "วันขึ้นปีใหม่", "ปฏิทินวันหยุด ธปท.", "https://www.bot.or.th/th/financial-institutions-holiday.html", "เป็นวันหยุดสถาบันการเงิน ต้องตรวจแยกจากวันหยุดราชการ"],
    ["01-16", "วันครูแห่งชาติ", "สำนักงานเลขาธิการคุรุสภา", "https://www.ksp.or.th/", "วันสำคัญทั่วไป ไม่ใช่วันหยุดราชการโดยอัตโนมัติ"],
    ["02-14", "วันวาเลนไทน์", "แหล่งข้อมูลวันสำคัญสากล", "https://www.un.org/en/observances/list-days-weeks", "วันสำคัญทั่วไป"],
    ["03-08", "วันสตรีสากล", "องค์การสหประชาชาติ", "https://www.un.org/en/observances/list-days-weeks", "วันสำคัญสากล ไม่ใช่วันหยุดราชการ"],
    ["04-01", "วันโกหก (April Fools’ Day)", "แหล่งข้อมูลวันสำคัญสากล", "https://www.un.org/en/observances/list-days-weeks", "วันสำคัญทั่วไป"],
    ["04-22", "วันคุ้มครองโลก", "Earth Day", "https://www.earthday.org/", "วันรณรงค์ทั่วไป ไม่ใช่วันหยุดราชการ"],
    ["04-23", "วันหนังสือและลิขสิทธิ์โลก", "UNESCO", "https://www.unesco.org/en/days/world-book-and-copyright", "วันสำคัญสากล"],
    ["05-01", "วันแรงงานแห่งชาติ", "ธนาคารแห่งประเทศไทย", "https://www.bot.or.th/th/financial-institutions-holiday.html", "วันหยุดสถาบันการเงินอาจไม่ตรงกับวันหยุดราชการ"],
    ["06-05", "วันสิ่งแวดล้อมโลก", "องค์การสหประชาชาติ", "https://www.un.org/en/observances/list-days-weeks", "วันสำคัญสากล"],
    ["08-12", "วันแม่แห่งชาติ", "หน่วยงานภาครัฐไทย", "https://www.thaigov.go.th/", "วันสำคัญแห่งชาติ; ตรวจประกาศวันหยุดประจำปีแยกต่างหาก"],
    ["10-31", "วันฮาโลวีน", "แหล่งข้อมูลวันสำคัญสากล", "https://www.un.org/en/observances/list-days-weeks", "วันสำคัญทั่วไป"],
    ["12-05", "วันพ่อแห่งชาติ", "หน่วยงานภาครัฐไทย", "https://www.thaigov.go.th/", "วันสำคัญแห่งชาติ; ตรวจวันหยุดชดเชยแยกต่างหาก"],
    ["12-10", "วันรัฐธรรมนูญ", "หน่วยงานภาครัฐไทย", "https://www.thaigov.go.th/", "วันสำคัญแห่งชาติ; ต้องตรวจประกาศวันหยุดประจำปี"],
    ["12-25", "วันคริสต์มาส", "แหล่งข้อมูลวันสำคัญสากล", "https://www.un.org/en/observances/list-days-weeks", "วันสำคัญทั่วไป ไม่ใช่วันหยุดราชการไทย"],
    ["12-31", "วันสิ้นปี", "ธนาคารแห่งประเทศไทย", "https://www.bot.or.th/th/financial-institutions-holiday.html", "ตรวจสถานะวันหยุดสถาบันการเงินและราชการแยกกัน"],
  ];
  const rows = fixed.map(([md, title, sourceName, sourceUrl, verificationNote]) => ({
    date: year + "-" + md, title, category: "observance" as const, sourceName, sourceUrl, verificationNote,
  }));
  rows.push({
    date: childrenDay(year), title: "วันเด็กแห่งชาติ", category: "observance",
    sourceName: "หน่วยงานภาครัฐไทย", sourceUrl: "https://www.thaigov.go.th/",
    verificationNote: "คำนวณเป็นวันเสาร์ที่สองของเดือนมกราคม; ควรเทียบประกาศประจำปี",
  });
  return rows;
}

export async function GET() {
  const year = new Date().getFullYear();
  const candidates = [year, year + 1, year + 2].flatMap(candidatesForYear);
  const sourceChecks = await Promise.all([
    ["ธนาคารแห่งประเทศไทย", "https://www.bot.or.th/th/financial-institutions-holiday.html"],
    ["ตลาดหลักทรัพย์แห่งประเทศไทย", "https://www.set.or.th/th/about/event-calendar/holiday?year=" + (year + 543)],
    ["องค์การสหประชาชาติ", "https://www.un.org/en/observances/list-days-weeks"],
    ["UNESCO", "https://www.unesco.org/en/days/world-book-and-copyright"],
  ].map(async ([name, url]) => {
    try {
      const response = await fetch(url, { method: "GET", cache: "no-store", signal: AbortSignal.timeout(8000) });
      return { name, url, reachable: response.ok, status: response.status };
    } catch {
      return { name, url, reachable: false, status: null };
    }
  }));
  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    candidates,
    sourceChecks,
    notice: "รายการนี้เป็นข้อเสนอสำหรับผู้ดูแลตรวจทาน ไม่ใช่ประกาศวันหยุดราชการที่ยืนยันแล้ว วันหยุดราชการต้องตรวจประกาศคณะรัฐมนตรี/ราชกิจจานุเบกษา ส่วน ธปท. และ SET ใช้ยืนยันวันหยุดของสถาบันการเงิน/ตลาดหลักทรัพย์เท่านั้น",
  }, { headers: { "Cache-Control": "no-store" } });
}
