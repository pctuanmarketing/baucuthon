import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { saveAs } from "file-saver";
import {
  ElectionConfig,
  PositionResult,
  PositionType,
} from "@/types/election";
import { resolveCommitteeAndWitnesses } from "@/lib/election-rules";

const FONT = "Times New Roman";

export const DOCX_NO_BORDER = {
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
};

export function docxPara(
  text: string,
  options?: {
    bold?: boolean;
    italic?: boolean;
    size?: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spacingAfter?: number;
    spacingBefore?: number;
  }
) {
  return new Paragraph({
    alignment: options?.align ?? AlignmentType.LEFT,
    spacing: {
      before: options?.spacingBefore ?? 60,
      after: options?.spacingAfter ?? 80,
      line: 276,
    },
    children: [
      new TextRun({
        text,
        font: FONT,
        size: options?.size ?? 26, // 13pt = 26 half-points
        bold: options?.bold ?? false,
        italics: options?.italic ?? false,
      }),
    ],
  });
}

const p = docxPara;

export function docxHeaderBlock(
  config: ElectionConfig,
  formLabel: string,
  leftOrgLine1?: string,
  leftOrgLine2?: string
) {
  const noBorder = DOCX_NO_BORDER;

  return [
    p(formLabel, {
      align: AlignmentType.RIGHT,
      italic: true,
      size: 22,
      spacingAfter: 100,
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 42, type: WidthType.PERCENTAGE },
              borders: noBorder,
              children: [
                p(leftOrgLine1 ?? `UBND ${config.commune.toUpperCase()}`, {
                  align: AlignmentType.CENTER,
                  size: 24,
                  spacingAfter: 20,
                }),
                p(leftOrgLine2 ?? `BAN TỔ CHỨC BẦU CỬ /`, {
                  align: AlignmentType.CENTER,
                  bold: true,
                  size: 24,
                  spacingAfter: 20,
                }),
                p(`${config.village.toUpperCase()}`, {
                  align: AlignmentType.CENTER,
                  bold: true,
                  size: 24,
                }),
              ],
            }),
            new TableCell({
              width: { size: 58, type: WidthType.PERCENTAGE },
              borders: noBorder,
              children: [
                p("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", {
                  align: AlignmentType.CENTER,
                  bold: true,
                  size: 24,
                  spacingAfter: 20,
                }),
                p("Độc lập - Tự do - Hạnh phúc", {
                  align: AlignmentType.CENTER,
                  bold: true,
                  size: 26,
                  spacingAfter: 40,
                }),
                p(
                  `${config.commune}, ngày ... tháng ... năm ${
                    config.electionDate.slice(0, 4) || "2026"
                  }`,
                  {
                    align: AlignmentType.CENTER,
                    italic: true,
                    size: 24,
                  }
                ),
              ],
            }),
          ],
        }),
      ],
    }),
  ];
}

const headerBlock = docxHeaderBlock;

export function docxCell(
  text: string,
  bold = false,
  align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.LEFT
) {
  return new TableCell({
    margins: { top: 80, bottom: 80, left: 100, right: 100 },
    children: [
      p(text, {
        bold,
        align,
        size: 24,
        spacingBefore: 0,
        spacingAfter: 0,
      }),
    ],
  });
}

const cell = docxCell;

export async function exportMau02Docx(
  config: ElectionConfig,
  position: PositionType,
  result: PositionResult
) {
  const personnel = resolveCommitteeAndWitnesses(config);
  const posTitle =
    position === "truong_thon"
      ? `BẦU TRƯỞNG THÔN (${config.village.toUpperCase()})`
      : `BẦU THÀNH VIÊN BAN THANH TRA NHÂN DÂN`;

  const attendancePct =
    config.totalHouseholds > 0
      ? ((config.attendingHouseholds / config.totalHouseholds) * 100).toFixed(1)
      : "0";
  const absentHouseholds = Math.max(
    0,
    config.totalHouseholds - config.attendingHouseholds
  );
  const absentPct =
    config.totalHouseholds > 0
      ? ((absentHouseholds / config.totalHouseholds) * 100).toFixed(1)
      : "0";

  const candidateRows = result.candidateResults.map(
    (item, idx) =>
      new TableRow({
        children: [
          cell(String(idx + 1), false, AlignmentType.CENTER),
          cell(item.candidate.fullName, item.isElected),
          cell(item.candidate.birthYear, false, AlignmentType.CENTER),
          cell(`${item.votes} (${item.percentage}%)`, true, AlignmentType.CENTER),
          cell(
            `${item.disagreedVotes ?? 0} (${item.disagreedPercentage ?? 0}%)`,
            false,
            AlignmentType.CENTER
          ),
          cell(
            item.isElected ? "Trúng cử" : "Không trúng cử",
            item.isElected,
            AlignmentType.CENTER
          ),
        ],
      })
  );

  const noBorder = {
    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  };

  const electedNames = result.candidateResults
    .filter((c) => c.isElected)
    .map((c) => `${c.candidate.fullName} (${c.votes} phiếu - ${c.percentage}%)`)
    .join("; ");

  const doc = new Document({
    sections: [
      {
        children: [
          ...headerBlock(
            config,
            "Mẫu số 02 (Kèm theo Nghị định số 59/2023/NĐ-CP)"
          ),
          p("BIÊN BẢN KIỂM PHIẾU", {
            align: AlignmentType.CENTER,
            bold: true,
            size: 30,
            spacingBefore: 240,
            spacingAfter: 40,
          }),
          p(`Về việc ${posTitle} - Nhiệm kỳ ${config.term}`, {
            align: AlignmentType.CENTER,
            bold: true,
            size: 26,
            spacingAfter: 180,
          }),
          p(
            `Hôm nay, vào hồi ${config.electionTime || "..."} ngày ${
              config.electionDate
            }, tại ${config.location}, ${config.village}, ${config.commune}, ${
              config.province
            }.`
          ),
          p(
            `Ban kiểm phiếu được cuộc họp cộng đồng dân cư bầu ra gồm các ông/bà có tên sau:`
          ),
          ...(personnel.tallyMembers.length > 0
            ? personnel.tallyMembers.map((m, i) =>
                p(
                  `   ${i + 1}. Ông/Bà: ${m.fullName} - ${m.role}${
                    m.phone ? ` (SĐT: ${m.phone})` : ""
                  }`
                )
              )
            : [p(`   1. Ông/Bà: ${personnel.tallyHead} - Trưởng ban`)]),
          p(`Với sự chứng kiến của đại diện hộ gia đình trong thôn/tổ dân phố:`),
          ...(personnel.witnesses.length > 0
            ? personnel.witnesses.map((w, i) =>
                p(
                  `   ${i + 1}. Ông/Bà: ${w.fullName}${
                    w.role ? ` - ${w.role}` : " - Đại diện hộ gia đình"
                  }`
                )
              )
            : [p(`   (Chưa cập nhật đại diện hộ gia đình chứng kiến)`)]),
          p(`Đã tiến hành kiểm phiếu và lập biên bản với kết quả cụ thể như sau:`, {
            spacingBefore: 120,
          }),
          p(
            `1. Tổng số đại diện hộ gia đình trong toàn thôn: ${config.totalHouseholds} hộ.`
          ),
          p(
            `2. Số đại diện hộ gia đình có mặt tham dự cuộc họp: ${config.attendingHouseholds} hộ (chiếm tỷ lệ ${attendancePct}%).`
          ),
          p(
            `3. Số hộ gia đình không có người đại diện tham dự: ${absentHouseholds} hộ (chiếm tỷ lệ ${absentPct}%).`
          ),
          p(`4. Số phiếu phát ra: ${result.issuedBallots} phiếu.`),
          p(`5. Số phiếu thu về: ${result.collectedBallots} phiếu.`),
          p(`6. Số phiếu hợp lệ: ${result.validBallots} phiếu.`),
          p(`7. Số phiếu không hợp lệ: ${result.invalidBallots} phiếu.`),
          p(
            `8. Kết quả kiểm phiếu cụ thể (${result.denominatorLabel}: ${result.denominator} hộ; ngưỡng trúng cử > 50%: từ ${result.requiredMinVotes} phiếu trở lên):`,
            { bold: true, spacingBefore: 120, spacingAfter: 120 }
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  cell("STT", true, AlignmentType.CENTER),
                  cell("Họ và tên ứng cử viên", true, AlignmentType.CENTER),
                  cell("Ngày/Năm sinh", true, AlignmentType.CENTER),
                  cell("Phiếu Đồng ý (%)", true, AlignmentType.CENTER),
                  cell("Không đồng ý (%)", true, AlignmentType.CENTER),
                  cell("Kết luận", true, AlignmentType.CENTER),
                ],
              }),
              ...candidateRows,
            ],
          }),
          p(
            electedNames
              ? `9. Kết luận: Người trúng cử gồm: ${electedNames}.`
              : `9. Kết luận: Không có ứng cử viên nào đạt trên 50% theo quy định (${result.denominatorLabel}). Đề nghị báo cáo UBND/UBMTTQ cấp xã xem xét giải quyết theo quy định.`,
            { bold: true, spacingBefore: 160 }
          ),
          p(
            `Biên bản được lập thành 03 bản có giá trị pháp lý như nhau, đọc công khai trước cuộc họp cộng đồng dân cư và thông qua vào hồi ... giờ ... phút cùng ngày.`,
            { italic: true, spacingBefore: 100, spacingAfter: 200 }
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: noBorder,
                    children: [
                      p("ĐẠI DIỆN HỘ GIA ĐÌNH CHỨNG KIẾN", {
                        align: AlignmentType.CENTER,
                        bold: true,
                        size: 24,
                      }),
                      p("(Ký, ghi rõ họ tên)", {
                        align: AlignmentType.CENTER,
                        italic: true,
                        size: 22,
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: noBorder,
                    children: [
                      p("TM. BAN KIỂM PHIẾU", {
                        align: AlignmentType.CENTER,
                        bold: true,
                        size: 24,
                      }),
                      p("TRƯỞNG BAN", {
                        align: AlignmentType.CENTER,
                        bold: true,
                        size: 24,
                      }),
                      p("(Ký, ghi rõ họ tên)", {
                        align: AlignmentType.CENTER,
                        italic: true,
                        size: 22,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const fileSlug =
    position === "truong_thon" ? "Mau-02-Bien-ban-kiem-phieu-Truong-thon" : "Mau-02-Bien-ban-kiem-phieu-BTTND";
  saveAs(blob, `${fileSlug}.docx`);
}

export async function exportMau03Docx(
  config: ElectionConfig,
  truongThonResult: PositionResult | null,
  bttndResult: PositionResult | null
) {
  const personnel = resolveCommitteeAndWitnesses(config);
  const noBorder = {
    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  };

  const ttElected = truongThonResult?.candidateResults
    .filter((c) => c.isElected)
    .map((c) => `${c.candidate.fullName} (${c.votes}/${truongThonResult.denominator} hộ, đạt ${c.percentage}%)`)
    .join(", ");

  const bttndElected = bttndResult?.candidateResults
    .filter((c) => c.isElected)
    .map((c) => `${c.candidate.fullName} (${c.votes}/${bttndResult.denominator} hộ dự họp, đạt ${c.percentage}%)`)
    .join("; ");

  const doc = new Document({
    sections: [
      {
        children: [
          ...headerBlock(
            config,
            "Mẫu số 03 (Kèm theo Nghị định số 59/2023/NĐ-CP)"
          ),
          p("BIÊN BẢN CUỘC HỌP CỦA CỘNG ĐỒNG DÂN CƯ", {
            align: AlignmentType.CENTER,
            bold: true,
            size: 30,
            spacingBefore: 240,
            spacingAfter: 40,
          }),
          p(
            `Về việc bầu Trưởng thôn và thành viên Ban Thanh tra nhân dân - Nhiệm kỳ ${config.term}`,
            {
              align: AlignmentType.CENTER,
              bold: true,
              size: 26,
              spacingAfter: 180,
            }
          ),
          p(
            `1. Thời gian, địa điểm: Vào hồi ${config.electionTime || "..."} ngày ${
              config.electionDate
            }, tại ${config.location}, ${config.village}, ${config.commune}, ${
              config.province
            }.`
          ),
          p(`2. Thành phần tham dự:`),
          p(`   - Chủ trì cuộc họp (Tổ trưởng Tổ bầu cử): Ông/Bà ${personnel.headOfCommittee}.`),
          p(`   - Thư ký cuộc họp: Ông/Bà ${personnel.secretary}.`),
          p(
            `   - Đại diện hộ gia đình: Có mặt ${config.attendingHouseholds}/${config.totalHouseholds} hộ (vắng ${Math.max(
              0,
              config.totalHouseholds - config.attendingHouseholds
            )} hộ).`
          ),
          p(`3. Nội dung cuộc họp:`, { bold: true, spacingBefore: 100 }),
          p(
            `   - Tổ bầu cử công bố các quyết định về tổ chức bầu cử, phổ biến tiêu chuẩn Trưởng thôn (theo Nghị định 185/2026/NĐ-CP) và tiêu chuẩn thành viên Ban Thanh tra nhân dân (theo Luật Thực hiện dân chủ ở cơ sở).`
          ),
          p(
            `   - Hội nghị thảo luận, thống nhất danh sách ứng cử viên và hình thức bầu cử.`
          ),
          p(
            `   - Hội nghị bầu Ban kiểm phiếu (${
              personnel.tallyMembers.length > 0
                ? personnel.tallyMembers
                    .map((m) => `${m.fullName} (${m.role})`)
                    .join(", ")
                : personnel.headOfCommittee
            }) và cử đại diện hộ gia đình chứng kiến kiểm phiếu (${
              personnel.witnesses.length > 0
                ? personnel.witnesses.map((w) => w.fullName).join(", ")
                : "chưa cập nhật"
            }).`
          ),
          p(`4. Kết quả bầu cử:`, { bold: true, spacingBefore: 100 }),
          ...(truongThonResult
            ? [
                p(
                  `   - Bầu Trưởng thôn: ${
                    ttElected
                      ? `Ông/Bà ${ttElected} trúng cử.`
                      : "Chưa có ứng cử viên đạt trên 50% tổng số đại diện hộ gia đình toàn thôn."
                  }`
                ),
              ]
            : []),
          ...(bttndResult
            ? [
                p(
                  `   - Bầu Thành viên Ban Thanh tra nhân dân (chỉ tiêu ${bttndResult.quota}): ${
                    bttndElected
                      ? `${bttndElected} trúng cử.`
                      : "Chưa có ứng cử viên đạt trên 50% số đại diện hộ gia đình tham dự cuộc họp."
                  }`
                ),
              ]
            : []),
          p(
            `Cuộc họp kết thúc vào hồi ... giờ ... phút cùng ngày. Biên bản đã được đọc lại cho toàn thể hội nghị nghe và nhất trí thông qua.`,
            { italic: true, spacingBefore: 120, spacingAfter: 200 }
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: noBorder,
                    children: [
                      p("THƯ KÝ CUỘC HỌP", {
                        align: AlignmentType.CENTER,
                        bold: true,
                        size: 24,
                      }),
                      p("(Ký, ghi rõ họ tên)", {
                        align: AlignmentType.CENTER,
                        italic: true,
                        size: 22,
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: noBorder,
                    children: [
                      p("NGƯỜI CHỦ TRÌ CUỘC HỌP", {
                        align: AlignmentType.CENTER,
                        bold: true,
                        size: 24,
                      }),
                      p("(Ký, ghi rõ họ tên)", {
                        align: AlignmentType.CENTER,
                        italic: true,
                        size: 22,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `Mau-03-Bien-ban-cuoc-hop-${config.village}.docx`);
}

export async function exportMau04Docx(
  config: ElectionConfig,
  position: PositionType,
  result: PositionResult
) {
  const personnel = resolveCommitteeAndWitnesses(config);
  const posTitle =
    position === "truong_thon"
      ? "lấy ý kiến hộ gia đình bầu Trưởng thôn / Tổ trưởng TDP"
      : "lấy ý kiến hộ gia đình bầu Thành viên Ban Thanh tra nhân dân xã";

  const issuedPct =
    config.totalHouseholds > 0
      ? ((result.issuedBallots / config.totalHouseholds) * 100).toFixed(1)
      : "0";
  const collectedPct =
    result.issuedBallots > 0
      ? ((result.collectedBallots / result.issuedBallots) * 100).toFixed(1)
      : "0";

  const candidateRows = result.candidateResults.map(
    (item, idx) =>
      new TableRow({
        children: [
          cell(String(idx + 1), false, AlignmentType.CENTER),
          cell(item.candidate.fullName, item.isElected),
          cell(`${item.votes} (${item.percentage}%)`, true, AlignmentType.CENTER),
          cell(
            `${item.disagreedVotes ?? 0} (${item.disagreedPercentage ?? 0}%)`,
            false,
            AlignmentType.CENTER
          ),
          cell(
            item.isElected ? "Đạt >50%" : "Chưa đạt",
            item.isElected,
            AlignmentType.CENTER
          ),
        ],
      })
  );

  const noBorder = {
    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  };

  const doc = new Document({
    sections: [
      {
        children: [
          ...headerBlock(
            config,
            "Mẫu số 04 (Kèm theo Nghị định số 59/2023/NĐ-CP & Phụ lục 1 HD 05)"
          ),
          p("BIÊN BẢN KIỂM PHIẾU", {
            align: AlignmentType.CENTER,
            bold: true,
            size: 30,
            spacingBefore: 240,
            spacingAfter: 40,
          }),
          p(`Về việc phát phiếu ${posTitle} - Nhiệm kỳ ${config.term}`, {
            align: AlignmentType.CENTER,
            bold: true,
            size: 24,
            spacingAfter: 180,
          }),
          p(
            `Hôm nay, vào hồi ... giờ ... phút, ngày ${config.electionDate}, tại ${config.location}, ${config.village}, ${config.commune}, Tổ phát phiếu tiến hành kiểm phiếu lấy ý kiến hộ gia đình.`
          ),
          p(`Tổ phát phiếu lấy ý kiến hộ gia đình gồm các ông (bà):`),
          ...(personnel.tallyMembers.length > 0
            ? personnel.tallyMembers.map((m, i) =>
                p(
                  `   ${i + 1}. Ông (bà): ${m.fullName} - ${m.role}${
                    m.phone ? ` (SĐT: ${m.phone})` : ""
                  }`
                )
              )
            : [p(`   1. Ông (bà): ${personnel.tallyHead} - Tổ trưởng`)]),
          p(`Đại diện hộ gia đình chứng kiến việc kiểm phiếu gồm:`),
          ...(personnel.witnesses.length > 0
            ? personnel.witnesses.map((w, i) =>
                p(
                  `   ${i + 1}. Ông (bà): ${w.fullName}${
                    w.role ? ` (${w.role})` : ""
                  }`
                )
              )
            : [p(`   (Chưa cập nhật đại diện hộ gia đình chứng kiến)`)]),
          p(`Kết quả kiểm phiếu lấy ý kiến hộ gia đình như sau:`, {
            bold: true,
            spacingBefore: 120,
          }),
          p(`- Tổng số hộ gia đình trong thôn: ${config.totalHouseholds} hộ.`),
          p(`- Số hộ gia đình được phát phiếu: ${result.issuedBallots} (chiếm tỷ lệ ${issuedPct}%).`),
          p(`- Số phiếu thu về: ${result.collectedBallots} phiếu (chiếm tỷ lệ ${collectedPct}%).`),
          p(`- Số phiếu hợp lệ: ${result.validBallots} phiếu.`),
          p(`- Số phiếu không hợp lệ: ${result.invalidBallots} phiếu.`),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  cell("STT", true, AlignmentType.CENTER),
                  cell("Họ và tên ứng cử viên", true, AlignmentType.CENTER),
                  cell("Phiếu Đồng ý (%)", true, AlignmentType.CENTER),
                  cell("Không đồng ý (%)", true, AlignmentType.CENTER),
                  cell("Kết luận", true, AlignmentType.CENTER),
                ],
              }),
              ...candidateRows,
            ],
          }),
          p(
            `Biên bản kiểm phiếu lập thành 03 bản có giá trị pháp lý như nhau, có chữ ký của các thành viên Tổ phát phiếu và 02 người chứng kiến việc kiểm phiếu.`,
            { italic: true, spacingBefore: 140, spacingAfter: 200 }
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: noBorder,
                    children: [
                      p("ĐẠI DIỆN HỘ CHỨNG KIẾN", {
                        align: AlignmentType.CENTER,
                        bold: true,
                        size: 24,
                      }),
                      p("(Ký, ghi rõ họ tên)", {
                        align: AlignmentType.CENTER,
                        italic: true,
                        size: 22,
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: noBorder,
                    children: [
                      p("TỔ TRƯỞNG TỔ PHÁT PHIẾU", {
                        align: AlignmentType.CENTER,
                        bold: true,
                        size: 24,
                      }),
                      p("(Ký, ghi rõ họ tên)", {
                        align: AlignmentType.CENTER,
                        italic: true,
                        size: 22,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `Mau-04-Phat-phieu-lay-y-kien-${position}.docx`);
}
