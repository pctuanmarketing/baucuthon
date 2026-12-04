import {
  AlignmentType,
  Document,
  Packer,
  Table,
  TableCell,
  TableRow,
  WidthType,
} from "docx";
import { saveAs } from "file-saver";
import { ElectionConfig, PositionResult } from "@/types/election";
import { resolveCommitteeAndWitnesses } from "@/lib/election-rules";
import {
  DOCX_NO_BORDER,
  docxCell,
  docxHeaderBlock,
  docxPara,
} from "@/lib/docx-export";

const p = docxPara;
const cell = docxCell;

export async function exportMau01Docx(
  config: ElectionConfig,
  extra: {
    recipientName?: string;
    meetingTopic?: string;
    meetingTime?: string;
    meetingLocation?: string;
    contactInfo?: string;
    documentsList?: string;
  }
) {
  const personnel = resolveCommitteeAndWitnesses(config);
  const topic =
    extra.meetingTopic?.trim() ||
    `Bầu cử Trưởng thôn ${config.village} và bầu Thành viên Ban Thanh tra nhân dân ${config.commune} nhiệm kỳ ${config.term}`;
  const timeText =
    extra.meetingTime?.trim() ||
    `${config.electionTime || "07 giờ 30"}, ngày ${config.electionDate}`;
  const locationText =
    extra.meetingLocation?.trim() ||
    `${config.location}, ${config.village}, ${config.commune}`;

  const doc = new Document({
    sections: [
      {
        children: [
          ...docxHeaderBlock(
            config,
            "Mẫu số 01 (Kèm theo Nghị định số 59/2023/NĐ-CP)"
          ),
          p("GIẤY MỜI", {
            align: AlignmentType.CENTER,
            bold: true,
            size: 32,
            spacingBefore: 240,
            spacingAfter: 140,
          }),
          p(
            `Trân trọng kính mời ông (bà): ${
              extra.recipientName?.trim() ||
              "...................................................................................."
            }`
          ),
          p(`Về việc: Tham dự cuộc họp cộng đồng dân cư để ${topic}.`),
          p(`1. Thời gian, địa điểm:`, { bold: true, spacingBefore: 100 }),
          p(`   a) Thời gian: ${timeText}.`),
          p(`   b) Địa điểm: ${locationText}.`),
          p(`2. Thành phần:`, { bold: true, spacingBefore: 100 }),
          p(`   a) Chủ trì: Ông/Bà ${personnel.headOfCommittee} - Tổ trưởng Tổ bầu cử.`),
          p(`   b) Đại biểu tham dự: Lãnh đạo xã, Ban CTMT và đại diện các hộ gia đình trong thôn.`),
          p(`3. Nội dung: ${topic}.`, { spacingBefore: 100 }),
          p(
            `4. Đầu mối liên hệ thông tin về cuộc họp: ${
              extra.contactInfo?.trim() || personnel.headOfCommittee
            }.`
          ),
          p(
            `5. Các tài liệu phục vụ cuộc họp (nếu có): ${
              extra.documentsList?.trim() || "Danh sách trích ngang người ứng cử, dự thảo chương trình cuộc họp."
            }`
          ),
          p(
            `${config.village} đề nghị ông (bà) bố trí thời gian tham gia đầy đủ, đúng thành phần.`,
            { italic: true, spacingBefore: 120, spacingAfter: 180 }
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: DOCX_NO_BORDER,
                    children: [p("")],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: DOCX_NO_BORDER,
                    children: [
                      p("CHỦ TRÌ CUỘC HỌP", {
                        align: AlignmentType.CENTER,
                        bold: true,
                        size: 24,
                      }),
                      p("(Ký, ghi rõ họ tên)", {
                        align: AlignmentType.CENTER,
                        italic: true,
                        size: 22,
                      }),
                      p(personnel.headOfCommittee, {
                        align: AlignmentType.CENTER,
                        bold: true,
                        spacingBefore: 500,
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
  saveAs(blob, `Mau-01-Giay-moi-hop-${config.village}.docx`);
}

export async function exportMauTK03Docx(
  config: ElectionConfig,
  extra: {
    meetingTime?: string;
    meetingDate?: string;
    presentCount?: string;
    absentCount?: string;
    absentReason?: string;
    partyOpinion?: string;
  }
) {
  const personnel = resolveCommitteeAndWitnesses(config);
  const candidates = config.positions.bttnd.candidates;

  const doc = new Document({
    sections: [
      {
        children: [
          ...docxHeaderBlock(
            config,
            "Mẫu TK-03 (Phụ lục 1 HD 05/HD-UBMTTQVN)",
            `ỦY BAN MTTQ ${config.commune.toUpperCase()}`,
            `BAN CÔNG TÁC MẶT TRẬN`
          ),
          p("BIÊN BẢN CUỘC HỌP", {
            align: AlignmentType.CENTER,
            bold: true,
            size: 30,
            spacingBefore: 240,
            spacingAfter: 40,
          }),
          p(
            `Giới thiệu người tham gia bầu thành viên Ban Thanh tra nhân dân nhiệm kỳ ${config.term}`,
            {
              align: AlignmentType.CENTER,
              bold: true,
              size: 26,
              spacingAfter: 160,
            }
          ),
          p(
            `Hôm nay, vào hồi ${extra.meetingTime?.trim() || "... giờ ... phút"}, ngày ${
              extra.meetingDate?.trim() || config.electionDate
            }, tại ${config.location}, ${config.village}, Ban Công tác Mặt trận chủ trì, phối hợp với Trưởng thôn tổ chức cuộc họp dự kiến cử đại diện tham gia bầu thành viên Ban Thanh tra nhân dân theo số lượng được phân bổ.`
          ),
          p(
            `1. Thành phần: Ban Công tác Mặt trận, Trưởng thôn, đại diện các chi hội đoàn thể. Chủ trì: Ông (bà) ${
              personnel.headOfCommittee
            }; có mặt ${extra.presentCount?.trim() || "..."} người, vắng ${
              extra.absentCount?.trim() || "0"
            } người (lý do: ${extra.absentReason?.trim() || "không"}).`
          ),
          p(`2. Nội dung:`, { bold: true, spacingBefore: 100 }),
          p(
            `   - Căn cứ tiêu chuẩn thành viên Ban Thanh tra nhân dân (Điều 37 Luật Thực hiện dân chủ ở cơ sở), cuộc họp thảo luận, dự kiến người được cử tham gia bầu; ý kiến thống nhất của cấp ủy chi bộ: ${
              extra.partyOpinion?.trim() || "Đã thống nhất giới thiệu nhân sự đủ tiêu chuẩn."
            }`
          ),
          p(
            `   - Cuộc họp thống nhất danh sách chính thức người được giới thiệu tham gia bầu thành viên Ban Thanh tra nhân dân gửi Ban Thường trực Ủy ban MTTQ Việt Nam ${config.commune}:`
          ),
          ...(candidates.length > 0
            ? candidates.map((c, idx) =>
                p(
                  `   ${idx + 1}. Ông (bà): ${c.fullName} (năm sinh: ${
                    c.birthYear || "..."
                  }; nơi cư trú: ${c.residence || config.village}${
                    c.notes ? `; ghi chú: ${c.notes}` : ""
                  })`
                )
              )
            : [p(`   1. Ông (bà): ..........................................................`)]),
          p(
            `Cuộc họp kết thúc vào lúc ... giờ ... cùng ngày, biên bản lập thành 03 bản có giá trị pháp lý như nhau.`,
            { italic: true, spacingBefore: 120, spacingAfter: 200 }
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: DOCX_NO_BORDER,
                    children: [
                      p("THƯ KÝ", {
                        align: AlignmentType.CENTER,
                        bold: true,
                        size: 24,
                      }),
                      p("(Ký, ghi rõ họ tên)", {
                        align: AlignmentType.CENTER,
                        italic: true,
                        size: 22,
                      }),
                      p(personnel.secretary, {
                        align: AlignmentType.CENTER,
                        bold: true,
                        spacingBefore: 480,
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: DOCX_NO_BORDER,
                    children: [
                      p("CHỦ TRÌ", {
                        align: AlignmentType.CENTER,
                        bold: true,
                        size: 24,
                      }),
                      p("(Ký, ghi rõ họ tên)", {
                        align: AlignmentType.CENTER,
                        italic: true,
                        size: 22,
                      }),
                      p(personnel.headOfCommittee, {
                        align: AlignmentType.CENTER,
                        bold: true,
                        spacingBefore: 480,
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
  saveAs(blob, `Mau-TK-03-Gioi-thieu-BTTND-${config.village}.docx`);
}

export async function exportPhieuTruongThonDocx(config: ElectionConfig) {
  const candidates = config.positions.truong_thon.candidates;
  const isSingle = candidates.length <= 1;

  const tableRows = candidates.map((c, idx) =>
    new TableRow({
      children: isSingle
        ? [
            cell(String(idx + 1), false, AlignmentType.CENTER),
            cell(c.fullName, true),
            cell(c.birthYear || "", false, AlignmentType.CENTER),
            cell("", false, AlignmentType.CENTER),
            cell("", false, AlignmentType.CENTER),
          ]
        : [
            cell(String(idx + 1), false, AlignmentType.CENTER),
            cell(c.fullName, true),
            cell(c.birthYear || "", false, AlignmentType.CENTER),
            cell(c.residence || config.village),
          ],
    })
  );

  const doc = new Document({
    sections: [
      {
        children: [
          p(`(Đóng dấu của UBND ${config.commune})`, {
            italic: true,
            size: 22,
            spacingAfter: 80,
          }),
          p("PHIẾU BẦU", {
            align: AlignmentType.CENTER,
            bold: true,
            size: 32,
            spacingAfter: 40,
          }),
          p(
            `TRƯỞNG THÔN ${config.village.toUpperCase()} NHIỆM KỲ ${config.term}`,
            {
              align: AlignmentType.CENTER,
              bold: true,
              size: 26,
              spacingAfter: 160,
            }
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: isSingle
                  ? [
                      cell("TT", true, AlignmentType.CENTER),
                      cell("Họ và tên người ứng cử", true, AlignmentType.CENTER),
                      cell("Năm sinh", true, AlignmentType.CENTER),
                      cell("Đồng ý", true, AlignmentType.CENTER),
                      cell("Không đồng ý", true, AlignmentType.CENTER),
                    ]
                  : [
                      cell("TT", true, AlignmentType.CENTER),
                      cell("Họ và tên người ứng cử", true, AlignmentType.CENTER),
                      cell("Năm sinh", true, AlignmentType.CENTER),
                      cell("Nơi cư trú", true, AlignmentType.CENTER),
                    ],
              }),
              ...tableRows,
            ],
          }),
          p(
            isSingle
              ? "Cách ghi phiếu: Đánh dấu (X) vào 01 trong 02 ô 'Đồng ý' hoặc 'Không đồng ý'. Đánh dấu cả 2 ô hoặc không đánh dấu ô nào hoặc viết thêm tên ngoài danh sách là phiếu không hợp lệ."
              : `Cách ghi phiếu: Số người được bầu là 01 người. Cử tri gạch ngang vào họ và tên người mình không tín nhiệm, để lại tối đa 01 người. Gạch hết tất cả hoặc để lại nhiều hơn 01 người hoặc ghi thêm tên ngoài danh sách là phiếu không hợp lệ.`,
            { italic: true, size: 22, spacingBefore: 140 }
          ),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `Phieu-bau-Truong-thon-${config.village}.docx`);
}

export async function exportMauTK04Docx(config: ElectionConfig) {
  const candidates = config.positions.bttnd.candidates;

  const doc = new Document({
    sections: [
      {
        children: [
          p(`Mẫu TK-04 (Phụ lục 1 HD 05)`, {
            align: AlignmentType.RIGHT,
            italic: true,
            size: 22,
          }),
          p(`(Đóng dấu của Ủy ban MTTQ Việt Nam ${config.commune})`, {
            italic: true,
            size: 22,
            spacingAfter: 80,
          }),
          p("PHIẾU BẦU", {
            align: AlignmentType.CENTER,
            bold: true,
            size: 32,
            spacingAfter: 40,
          }),
          p(
            `THÀNH VIÊN BAN THANH TRA NHÂN DÂN ${config.commune.toUpperCase()} NHIỆM KỲ ${config.term}`,
            {
              align: AlignmentType.CENTER,
              bold: true,
              size: 24,
              spacingAfter: 20,
            }
          ),
          p(`(Tại ${config.village})`, {
            align: AlignmentType.CENTER,
            italic: true,
            size: 24,
            spacingAfter: 160,
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  cell("TT", true, AlignmentType.CENTER),
                  cell("Họ và tên", true, AlignmentType.CENTER),
                  cell("Thôn, tổ dân phố", true, AlignmentType.CENTER),
                  cell("Đồng ý", true, AlignmentType.CENTER),
                  cell("Không đồng ý", true, AlignmentType.CENTER),
                ],
              }),
              ...candidates.map((c, idx) =>
                new TableRow({
                  children: [
                    cell(String(idx + 1), false, AlignmentType.CENTER),
                    cell(c.fullName, true),
                    cell(c.residence || config.village),
                    cell("", false, AlignmentType.CENTER),
                    cell("", false, AlignmentType.CENTER),
                  ],
                })
              ),
            ],
          }),
          p(
            "Cách ghi phiếu: Đánh dấu (X) vào 01 trong 02 ô “Đồng ý” hoặc “Không đồng ý” đối với từng người; đánh dấu cả hai ô hoặc không đánh dấu ô nào thì không tính kết quả cho người đó. Không ghi thêm tên hoặc nội dung khác vào phiếu.",
            { italic: true, size: 22, spacingBefore: 140 }
          ),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `Mau-TK-04-Phieu-bau-BTTND-${config.village}.docx`);
}

export async function exportMauTK05Docx(
  config: ElectionConfig,
  extra: {
    householdRepName?: string;
    householdAddress?: string;
    deadlineTime?: string;
    deadlineDate?: string;
  }
) {
  const candidates = config.positions.bttnd.candidates;

  const doc = new Document({
    sections: [
      {
        children: [
          p(`Mẫu TK-05 (Phụ lục 1 HD 05)`, {
            align: AlignmentType.RIGHT,
            italic: true,
            size: 22,
          }),
          p(
            `(Đóng dấu treo của Ban Thường trực Ủy ban MTTQ Việt Nam ${config.commune} ở góc trên bên trái)`,
            { italic: true, size: 22, spacingAfter: 80 }
          ),
          p("PHIẾU LẤY Ý KIẾN HỘ GIA ĐÌNH", {
            align: AlignmentType.CENTER,
            bold: true,
            size: 30,
            spacingAfter: 40,
          }),
          p(
            `Về việc bầu thành viên Ban Thanh tra nhân dân ${config.commune} nhiệm kỳ ${config.term}`,
            {
              align: AlignmentType.CENTER,
              bold: true,
              size: 24,
              spacingAfter: 140,
            }
          ),
          p(
            `Họ và tên đại diện hộ gia đình: ${
              extra.householdRepName?.trim() ||
              "........................................................."
            }; địa chỉ: ${
              extra.householdAddress?.trim() || `.................... ${config.village}`
            }.`
          ),
          p(
            `1. Nội dung lấy ý kiến: Bầu thành viên Ban Thanh tra nhân dân ${config.commune} nhiệm kỳ ${config.term}.`
          ),
          p(
            `2. Danh sách người được giới thiệu bầu thành viên Ban Thanh tra nhân dân và phương án lựa chọn biểu quyết:`,
            { spacingAfter: 100 }
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  cell("TT", true, AlignmentType.CENTER),
                  cell("Họ và tên", true, AlignmentType.CENTER),
                  cell("Thôn, tổ dân phố", true, AlignmentType.CENTER),
                  cell("Đồng ý", true, AlignmentType.CENTER),
                  cell("Không đồng ý", true, AlignmentType.CENTER),
                ],
              }),
              ...candidates.map((c, idx) =>
                new TableRow({
                  children: [
                    cell(String(idx + 1), false, AlignmentType.CENTER),
                    cell(c.fullName, true),
                    cell(c.residence || config.village),
                    cell("", false, AlignmentType.CENTER),
                    cell("", false, AlignmentType.CENTER),
                  ],
                })
              ),
            ],
          }),
          p(
            `3. Hướng dẫn cách lựa chọn: Đánh dấu (X) vào 01 trong 02 ô “Đồng ý” hoặc “Không đồng ý” đối với từng người. Đối với từng người, đánh dấu cả hai ô hoặc không đánh dấu ô nào thì không tính kết quả cho người đó.`,
            { spacingBefore: 120 }
          ),
          p(`4. Ý kiến khác (nếu có): ........................................................................................`),
          p(
            `5. Thời hạn thu phiếu: trước ${
              extra.deadlineTime?.trim() || "... giờ ..."
            }, ngày ${
              extra.deadlineDate?.trim() || config.electionDate
            }; Tổ phát phiếu thu phiếu trực tiếp tại hộ gia đình.`
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: DOCX_NO_BORDER,
                    children: [p("")],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: DOCX_NO_BORDER,
                    children: [
                      p("ĐẠI DIỆN HỘ GIA ĐÌNH", {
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
  saveAs(blob, `Mau-TK-05-Phieu-lay-y-kien-BTTND-${config.village}.docx`);
}

export async function exportKichBanHoiNghiDocx(
  config: ElectionConfig,
  extra: {
    communeDelegates?: string;
    partySecretary?: string;
    interimHead?: string;
  },
  ttResult?: PositionResult | null
) {
  const personnel = resolveCommitteeAndWitnesses(config);
  const ttCandidates = config.positions.truong_thon.candidates;
  const bttndCandidates = config.positions.bttnd.candidates;
  const attendancePct =
    config.totalHouseholds > 0
      ? ((config.attendingHouseholds / config.totalHouseholds) * 100).toFixed(1)
      : "...";
  const ttWinner =
    ttResult?.candidateResults.find((c) => c.isElected)?.candidate.fullName ||
    "....................................";

  const doc = new Document({
    sections: [
      {
        children: [
          p("KỊCH BẢN ĐIỀU HÀNH", {
            align: AlignmentType.CENTER,
            bold: true,
            size: 30,
            spacingAfter: 40,
          }),
          p(
            `CUỘC HỌP CỘNG ĐỒNG DÂN CƯ BẦU TRƯỞNG THÔN ${config.village.toUpperCase()} VÀ THÀNH VIÊN BAN THANH TRA NHÂN DÂN ${config.commune.toUpperCase()} NHIỆM KỲ ${config.term}`,
            {
              align: AlignmentType.CENTER,
              bold: true,
              size: 24,
              spacingAfter: 160,
            }
          ),
          p(
            `1. TUYÊN BỐ LÝ DO, GIỚI THIỆU ĐẠI BIỂU (${config.electionTime || "07:30"})`,
            { bold: true }
          ),
          p(
            `Kính thưa các đồng chí lãnh đạo; Kính thưa các đồng chí đại biểu; Kính thưa toàn thể bà con cử tri ${config.village}. Hôm nay, ngày ${config.electionDate}, tại ${config.location}, Tổ bầu cử tổ chức cuộc họp cộng đồng dân cư bầu Trưởng thôn và thành viên Ban Thanh tra nhân dân ${config.commune} nhiệm kỳ ${config.term}.`
          ),
          p(
            `- Đại biểu ở xã: ${
              extra.communeDelegates?.trim() ||
              "........................................................................"
            }`
          ),
          p(
            `- Đại biểu thôn: Đồng chí ${
              extra.partySecretary?.trim() || ".........................."
            } - Bí thư chi bộ; Đồng chí ${
              extra.interimHead?.trim() || ".........................."
            } - Trưởng thôn lâm thời; Đồng chí ${
              personnel.headOfCommittee
            } - Trưởng ban CTMT, Tổ trưởng Tổ bầu cử chủ trì cuộc họp.`
          ),
          p(
            `- Số đại diện hộ gia đình tham dự: ${config.attendingHouseholds}/${config.totalHouseholds} hộ (đạt ${attendancePct}%).`,
            { bold: true }
          ),
          p(`2. THÔNG QUA CHƯƠNG TRÌNH & CỬ THƯ KÝ CUỘC HỌP`, {
            bold: true,
            spacingBefore: 100,
          }),
          p(
            `Ban công tác Mặt trận giới thiệu Ông/Bà ${personnel.secretary} làm Thư ký cuộc họp. Xin ý kiến bà con cử tri giơ tay biểu quyết (đạt >50% đại diện hộ dự họp đồng ý).`
          ),
          p(`3. CÔNG BỐ CÁC QUYẾT ĐỊNH & TIÊU CHUẨN TRƯỞNG THÔN`, {
            bold: true,
            spacingBefore: 100,
          }),
          p(
            `   - Quyết định số 1954/QĐ-UBND ngày 13/11/2026 về tổ chức bầu cử Trưởng thôn; Quyết định thành lập Tổ bầu cử thôn; Tiêu chuẩn Trưởng thôn (Quy định 996-QĐ/TU & Điều 7 NĐ 185/2026/NĐ-CP).`
          ),
          p(
            `   - Quyết định số 87/QĐ-MTTQ-BTT ngày 13/11/2026 về bầu cử Thành viên Ban Thanh tra nhân dân xã.`
          ),
          p(`4. GIỚI THIỆU DANH SÁCH ỨNG CỬ VIÊN & THẢO LUẬN`, {
            bold: true,
            spacingBefore: 100,
          }),
          p(
            `   - Danh sách ứng cử Trưởng thôn: ${
              ttCandidates.map((c, i) => `${i + 1}. ${c.fullName}`).join("; ") ||
              "..."
            }.`
          ),
          p(
            `   - Danh sách ứng cử Ban Thanh tra nhân dân (${bttndCandidates.length} người): ${
              bttndCandidates.map((c, i) => `${i + 1}. ${c.fullName}`).join("; ") ||
              "..."
            }.`
          ),
          p(`5. BIỂU QUYẾT HÌNH THỨC BẦU CỬ & TIẾN HÀNH BỎ PHIẾU`, {
            bold: true,
            spacingBefore: 100,
          }),
          p(
            `Hội nghị biểu quyết chọn hình thức Bỏ phiếu kín hoặc Giơ tay (>50% đại diện hộ tham dự đồng ý).`
          ),
          p(
            `Thể lệ bỏ phiếu kín: Ban TTND đánh dấu (X) vào 01 trong 02 ô “Đồng ý” hoặc “Không đồng ý” đối với từng người; nếu đánh cả 2 ô hoặc không đánh ô nào thì không tính kết quả cho người đó. Không ghi thêm tên hoặc nội dung khác vào phiếu.`
          ),
          p(`6. CÔNG BỐ KẾT QUẢ & RA MẮT NGƯỜI TRÚNG CỬ`, {
            bold: true,
            spacingBefore: 100,
          }),
          p(
            `Ban kiểm phiếu (${personnel.tallyMembers
              .map((m) => m.fullName)
              .join(", ")}) tiến hành kiểm phiếu với sự chứng kiến của ${
              personnel.witnesses.map((w) => w.fullName).join(", ") || "02 đại diện hộ"
            }. Mời người trúng cử Trưởng thôn (${ttWinner}) lên ra mắt hội nghị. Kết thúc hội nghị.`
          ),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `Kich-ban-dieu-hanh-hoi-nghi-${config.village}.docx`);
}
