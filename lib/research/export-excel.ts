
import ExcelJS from "exceljs";

import {
  HEADERS,
  buildResearchRows,
  type ResearchExportRow,
} from "./export";

export async function buildResearchExcel(
  attempts: ResearchExportRow[]
): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();

  // [GIỮ] Thông tin file Excel.
  workbook.creator = "BookEase Research";
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet("Research Logs");

  // [SỬA] Chỉ thêm tiêu đề một lần.
  // HEADERS đã bao gồm cột Age Group trong export.ts.
  worksheet.addRow(HEADERS);

  // [GIỮ] Sử dụng dữ liệu chung với CSV.
  const rows = buildResearchRows(attempts);

  // [SỬA] Ghi dữ liệu thực tế, không ghi lại HEADERS.
  for (const row of rows) {
    worksheet.addRow(
      row.map((value) =>
        value == null ? "" : String(value)
      )
    );
  }

  // [SỬA] Xác định độ rộng theo tên cột thay vì vị trí cố định.
  worksheet.columns.forEach((column, index) => {
    const header = HEADERS[index] ?? "";

    // Các cột JSON được mở rộng.
    column.width = header.includes("JSON") ? 50 : 24;

    // Giữ nguyên định dạng chuỗi để bảo toàn ID.
    column.numFmt = "@";
  });

  // [GIỮ] Định dạng tiêu đề.
  const headerRow = worksheet.getRow(1);

  headerRow.font = {
    bold: true,
    color: { argb: "FFFFFFFF" },
  };

  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF059669" },
  };

  headerRow.alignment = {
    vertical: "middle",
    wrapText: true,
  };

  headerRow.height = 32;

  // [GIỮ] Cố định dòng tiêu đề.
  worksheet.views = [
    {
      state: "frozen",
      ySplit: 1,
    },
  ];

  // [SỬA] Bộ lọc tự động theo số cột thực tế.
  // Khi thêm cột mới sẽ không phải sửa A1:X1.
  worksheet.autoFilter = {
    from: {
      row: 1,
      column: 1,
    },
    to: {
      row: 1,
      column: HEADERS.length,
    },
  };

  // [GIỮ] Tạo buffer Excel.
  const buffer = await workbook.xlsx.writeBuffer();

  return new Uint8Array(buffer);
}
