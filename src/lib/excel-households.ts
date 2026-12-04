import * as XLSX from "xlsx";
import { HouseholdVoter } from "@/types/election";

export function maskCccd(cccd?: string): string {
  if (!cccd) return "—";
  const clean = cccd.trim();
  if (clean.length <= 6) return clean;
  const start = clean.slice(0, 3);
  const end = clean.slice(-3);
  return `${start}${"*".repeat(Math.max(3, clean.length - 6))}${end}`;
}

export function normalizeGroupName(
  rawGroup?: string,
  residence?: string
): string {
  const raw = (rawGroup || "").trim();
  const source = raw || (residence || "").trim();
  if (!source) return "Chưa phân tổ";

  // Match patterns like "Tổ 1", "Tổ 01", "to 2", "Tổ dân cư số 3", "Tổ số 4"
  const toMatch = source.match(
    /tổ(?:\s+dân\s+cư|\s+dân\s+phố)?(?:\s+số)?\s*0*(\d+)/i
  );
  if (toMatch?.[1]) {
    return `Tổ ${Number(toMatch[1])}`;
  }

  if (raw) {
    return raw.replace(/\s+/g, " ");
  }

  return "Chưa phân tổ";
}
function normalizeHeader(h: string): string {
  return h
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]/g, "");
}

function formatExcelDate(val: unknown): string {
  if (val === null || val === undefined || val === "") return "";
  if (typeof val === "number") {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      const dd = String(parsed.d).padStart(2, "0");
      const mm = String(parsed.m).padStart(2, "0");
      return `${dd}/${mm}/${parsed.y}`;
    }
  }
  return String(val).trim();
}

function parseBoolFlag(val: unknown, defaultVal = true): boolean {
  if (val === undefined || val === null || val === "") return defaultVal;
  const s = String(val).trim().toLowerCase();
  if (["0", "false", "no", "khong", "x", "chua"].includes(s)) return false;
  return true;
}

export async function parseHouseholdsFromExcel(
  file: File
): Promise<HouseholdVoter[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
  });

  const result: HouseholdVoter[] = [];

  rows.forEach((rawRow, idx) => {
    const mapped: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawRow)) {
      mapped[normalizeHeader(k)] = v;
    }

    const headName = String(
      mapped["hovaten"] ??
        mapped["daidienho"] ??
        mapped["chuho"] ??
        mapped["hoten"] ??
        mapped["ten"] ??
        ""
    ).trim();

    if (!headName) return;

    const sttRaw = Number(mapped["stt"]);
    const stt = Number.isFinite(sttRaw) && sttRaw > 0 ? sttRaw : result.length + 1;

    const code = String(
      mapped["sothe"] ??
        mapped["maho"] ??
        mapped["mathe"] ??
        mapped["stt"] ??
        stt
    ).trim();

    const birthDate = formatExcelDate(
      mapped["ngaysinh"] ?? mapped["namsinh"] ?? ""
    );

    let gender: "Nam" | "Nữ" = "Nam";
    const genderRaw = String(mapped["gioitinh"] ?? "").trim().toLowerCase();
    const nuCol = String(mapped["nu"] ?? "").trim();
    if (
      genderRaw.includes("nu") ||
      genderRaw.includes("nữ") ||
      nuCol === "✓" ||
      nuCol.toLowerCase() === "x" ||
      nuCol === "1"
    ) {
      gender = "Nữ";
    }

    const cccd = String(
      mapped["socccd"] ?? mapped["cccd"] ?? mapped["cmnd"] ?? ""
    ).trim();

    const ethnicity = String(mapped["dantoc"] ?? "Kinh").trim() || "Kinh";

    const residence = String(
      mapped["noicutru"] ??
        mapped["noicutruthuongtru"] ??
        mapped["diachi"] ??
        mapped["thuongtru"] ??
        ""
    ).trim();

    const rawGroup = String(
      mapped["to"] ?? mapped["thonto"] ?? mapped["todancu"] ?? ""
    ).trim();
    const group = normalizeGroupName(rawGroup, residence);

    const eligibleTruongThon = parseBoolFlag(
      mapped["truongthon"] ?? mapped["bautruongthon"],
      true
    );
    const eligibleBttnd = parseBoolFlag(
      mapped["bttnd"] ?? mapped["thanhtranhandan"],
      true
    );

    const statusRaw = String(mapped["trangthai"] ?? "").toLowerCase();
    const checkedIn =
      statusRaw.includes("da") ||
      statusRaw.includes("đã") ||
      statusRaw.includes("co mat") ||
      statusRaw.includes("có mặt");

    const generatedId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `hh-xls-${Date.now()}-${idx}`;

    result.push({
      id: generatedId,
      stt,
      code: code || String(stt),
      headName: headName.toUpperCase(),
      birthDate,
      gender,
      cccd,
      ethnicity,
      group,
      residence: residence || group,
      eligibleTruongThon,
      eligibleBttnd,
      checkedIn,
      checkedInAt: checkedIn ? Date.now() : undefined,
    });
  });

  return result;
}

export function downloadSampleHouseholdsExcel() {
  const sampleRows = [
    {
      STT: 1,
      "Số thẻ": "1",
      "Họ và tên": "ĐẶNG HUY TƯỞNG",
      "Ngày sinh": "13/01/1985",
      "Giới tính": "Nam",
      "Số CCCD": "048205001698",
      "Dân tộc": "Kinh",
      "Thôn/Tổ": "Tổ 1",
      "Nơi cư trú (Thường trú)": "Tổ 1, Thôn An Trạch, Xã Hòa Tiến, TP Đà Nẵng",
      "Trưởng thôn": 1,
      "Ban TTND": 1,
    },
    {
      STT: 2,
      "Số thẻ": "2",
      "Họ và tên": "NGUYỄN THỊ MAI",
      "Ngày sinh": "29/05/1978",
      "Giới tính": "Nữ",
      "Số CCCD": "048178002888",
      "Dân tộc": "Kinh",
      "Thôn/Tổ": "Tổ 2",
      "Nơi cư trú (Thường trú)": "Tổ 2, Thôn An Trạch, Xã Hòa Tiến, TP Đà Nẵng",
      "Trưởng thôn": 1,
      "Ban TTND": 1,
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  worksheet["!cols"] = [
    { wch: 6 },
    { wch: 10 },
    { wch: 24 },
    { wch: 14 },
    { wch: 10 },
    { wch: 16 },
    { wch: 10 },
    { wch: 10 },
    { wch: 42 },
    { wch: 12 },
    { wch: 12 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "DanhSachHoGiaDinh");
  XLSX.writeFile(workbook, "Mau-danh-sach-ho-gia-dinh.xlsx");
}

export function exportHouseholdsExcel(
  households: HouseholdVoter[],
  village: string
) {
  const rows = households.map((h) => ({
    STT: h.stt,
    "Số thẻ": h.code,
    "Họ và tên": h.headName,
    "Ngày sinh": h.birthDate || "",
    "Giới tính": h.gender || "Nam",
    "Số CCCD": h.cccd || "",
    "Dân tộc": h.ethnicity || "Kinh",
    "Thôn/Tổ": h.group,
    "Nơi cư trú (Thường trú)": h.residence || h.group,
    "Trưởng thôn": h.eligibleTruongThon !== false ? 1 : 0,
    "Ban TTND": h.eligibleBttnd !== false ? 1 : 0,
    "Trạng thái": h.checkedIn ? "Đã điểm danh" : "Chưa điểm danh",
    "Giờ điểm danh": h.checkedInAt
      ? new Date(h.checkedInAt).toLocaleTimeString("vi-VN")
      : "",
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "DanhSachHoGiaDinh");
  const slug = village.toLowerCase().replace(/\s+/g, "-");
  XLSX.writeFile(workbook, `danh-sach-ho-${slug}.xlsx`);
}
