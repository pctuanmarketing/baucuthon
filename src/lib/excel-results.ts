import * as XLSX from "xlsx";
import { ElectionConfig, PositionResult, PositionType } from "@/types/election";

export function exportResultsExcel(
  config: ElectionConfig,
  position: PositionType,
  result: PositionResult
) {
  const posLabel =
    position === "truong_thon" ? "Truong-thon" : "Ban-Thanh-tra-nhan-dan";

  const summaryRows = [
    {
      "Thông tin": "Đơn vị bầu cử",
      "Giá trị": `${config.village}, ${config.commune}, ${config.province}`,
    },
    { "Thông tin": "Nhiệm kỳ", "Giá trị": config.term },
    { "Thông tin": "Căn cứ tính tỷ lệ", "Giá trị": result.denominatorLabel },
    { "Thông tin": "Mẫu số (hộ)", "Giá trị": result.denominator },
    {
      "Thông tin": "Ngưỡng trúng cử (>50%)",
      "Giá trị": `${result.requiredMinVotes} phiếu`,
    },
    { "Thông tin": "Số phiếu phát ra", "Giá trị": result.issuedBallots },
    { "Thông tin": "Số phiếu thu vào", "Giá trị": result.collectedBallots },
    { "Thông tin": "Số phiếu hợp lệ", "Giá trị": result.validBallots },
    { "Thông tin": "Số phiếu không hợp lệ", "Giá trị": result.invalidBallots },
  ];

  const candidateRows = result.candidateResults.map((item, idx) => ({
    STT: idx + 1,
    "Họ và tên ứng cử viên": item.candidate.fullName,
    "Năm sinh": item.candidate.birthYear,
    "Nơi cư trú": item.candidate.residence,
    "Số phiếu bầu": item.votes,
    "Tỷ lệ (%)": item.percentage,
    "Xếp hạng": item.rank,
    "Kết luận": item.isElected ? "Trúng cử" : "Không trúng cử",
  }));

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  const wsCandidates = XLSX.utils.json_to_sheet(candidateRows);

  wsSummary["!cols"] = [{ wch: 28 }, { wch: 45 }];
  wsCandidates["!cols"] = [
    { wch: 6 },
    { wch: 26 },
    { wch: 12 },
    { wch: 30 },
    { wch: 14 },
    { wch: 12 },
    { wch: 10 },
    { wch: 18 },
  ];

  XLSX.utils.book_append_sheet(wb, wsCandidates, "KetQuaXepHang");
  XLSX.utils.book_append_sheet(wb, wsSummary, "ThongTinChung");

  XLSX.writeFile(wb, `Ket-qua-kiem-phieu-${posLabel}.xlsx`);
}
