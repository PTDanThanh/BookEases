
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

  workbook.creator = "BookEase Research";
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet("Research Logs");

  // 24 cột giống CSV
  worksheet.addRow(HEADERS);

  const rows = buildResearchRows(attempts);

  for (const row of rows) {
    // Ép thành chuỗi để giữ nguyên ID,
    // ngày UTC và dữ liệu JSON.
    worksheet.addRow(
      row.map((value) =>
        value == null ? "" : String(value)
      )
    );
  }

  // Định dạng cột
  worksheet.columns.forEach((column, index) => {
    column.width =
      index === 22 || index === 23 ? 50 : 24;
    column.numFmt = "@";
  });

  // Định dạng tiêu đề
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

  // Cố định dòng tiêu đề
  worksheet.views = [
    {
      state: "frozen",
      ySplit: 1,
    },
  ];

  // Bộ lọc 24 cột: A đến X
  worksheet.autoFilter = {
    from: "A1",
    to: "X1",
  };

  const buffer = await workbook.xlsx.writeBuffer();

  return new Uint8Array(buffer);
}
