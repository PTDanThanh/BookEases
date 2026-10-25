import fs from "node:fs/promises";
import path from "node:path";

import { PDFParse } from "pdf-parse";



const argumentsList = process.argv.slice(2);

const bookSlug = argumentsList.find(
  (argument) => !argument.startsWith("--"),
);

const shouldOverwrite = argumentsList.includes("--force");

/*
 * Giới hạn mặc định: 100 MB.
 *
 * pdf-parse cần nhận Buffer, nên PDF vẫn phải được nạp vào RAM.
 * Giới hạn này giúp tránh vô tình xử lý file quá lớn.
 */
const MAX_PDF_SIZE_BYTES = 100 * 1024 * 1024;

if (!bookSlug) {
  throw new Error(
    [
      "Thiếu slug của sách.",
      "Ví dụ:",
      "npm run extract:pdf -- co-gai-den-tu-hom-qua",
    ].join("\n"),
  );
}


const validSlugPattern =
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

if (!validSlugPattern.test(bookSlug)) {
  throw new Error(
    [
      `Slug không hợp lệ: "${bookSlug}"`,
      "Slug phải:",
      "- Chỉ chứa chữ thường, số và dấu gạch ngang.",
      "- Không bắt đầu hoặc kết thúc bằng dấu gạch ngang.",
      "- Không chứa hai dấu gạch ngang liên tiếp.",
      "",
      "Ví dụ hợp lệ: co-gai-den-tu-hom-qua",
    ].join("\n"),
  );
}

const pdfPath = path.join(
  process.cwd(),
  "data",
  "pdfs",
  `${bookSlug}.pdf`,
);

/*
 * Bản văn bản thô dùng để đối chiếu với PDF.
 */
const rawOutputPath = path.join(
  process.cwd(),
  "data",
  "raw",
  `${bookSlug}.txt`,
);

/*
 * Bản đã làm sạch dùng cho script import MongoDB.
 */
const cleanedOutputPath = path.join(
  process.cwd(),
  "data",
  "processed",
  `${bookSlug}.txt`,
);

function formatFileSize(bytes) {
  const megabytes = bytes / 1024 / 1024;

  return `${megabytes.toFixed(2)} MB`;
}

function cleanExtractedText(value) {
  return value
    // Chuẩn hóa xuống dòng Windows thành Unix.
    .replace(/\r\n?/g, "\n")

    /*
     * Nối lại từ bị PDF ngắt dòng bằng dấu gạch ngang.
     *
     * Ví dụ:
     * công-
     * nghệ
     *
     * thành:
     * côngnghệ
     *
     * Vì tiếng Việt có thể dùng dấu gạch ngang thật,
     * cần kiểm tra lại bản raw nếu thấy nội dung bất thường.
     */
    .replace(/-\n(?=\p{Ll})/gu, "")

    // Xóa khoảng trắng thừa ở cuối dòng.
    .replace(/[ \t]+\n/g, "\n")

    // Xóa khoảng trắng ở đầu dòng.
    .replace(/\n[ \t]+/g, "\n")

    // Thay nhiều khoảng trắng liên tiếp bằng một khoảng trắng.
    .replace(/[ \t]{2,}/g, " ")

    // Chỉ giữ tối đa một dòng trống giữa các đoạn.
    .replace(/\n{3,}/g, "\n\n")

    // Xóa khoảng trắng đầu và cuối toàn bộ văn bản.
    .trim();
}

function countReadableCharacters(value) {
  const readableCharacters = value.match(
    /[\p{L}\p{N}]/gu,
  );

  return readableCharacters?.length ?? 0;
}

async function ensureFileCanBeWritten(
  filePath,
  allowOverwrite,
) {
  if (allowOverwrite) {
    return;
  }

  try {
    await fs.access(filePath);

    throw new Error(
      [
        `File đã tồn tại: ${filePath}`,
        "Để ghi đè, hãy chạy lại với --force:",
        `npm run extract:pdf -- ${bookSlug} --force`,
      ].join("\n"),
    );
  } catch (error) {
    /*
     * ENOENT nghĩa là file chưa tồn tại,
     * vì vậy có thể tiếp tục ghi file.
     */
    if (error?.code === "ENOENT") {
      return;
    }

    throw error;
  }
}

async function writeTextFile(filePath, content) {
  /*
   * Khi không có --force, flag "wx" đảm bảo Node.js
   * không ghi đè nếu file xuất hiện ngay trước lúc ghi.
   */
  await fs.writeFile(
    filePath,
    content,
    shouldOverwrite
      ? { encoding: "utf8", flag: "w" }
      : { encoding: "utf8", flag: "wx" },
  );
}

async function extractPdfText() {
  console.log("Đang kiểm tra PDF...");
  console.log(`File PDF: ${pdfPath}`);

  let pdfFileInformation;

  try {
    pdfFileInformation = await fs.stat(pdfPath);
  } catch (error) {
    if (error?.code === "ENOENT") {
      throw new Error(
        `Không tìm thấy file PDF: ${pdfPath}`,
      );
    }

    throw error;
  }

  if (!pdfFileInformation.isFile()) {
    throw new Error(
      `Đường dẫn không phải là một file: ${pdfPath}`,
    );
  }

  console.log(
    `Kích thước PDF: ${formatFileSize(pdfFileInformation.size)}`,
  );

  if (pdfFileInformation.size > MAX_PDF_SIZE_BYTES) {
    throw new Error(
      [
        "PDF vượt quá giới hạn 100 MB.",
        `Kích thước hiện tại: ${formatFileSize(
          pdfFileInformation.size,
        )}`,
        "Hãy chia PDF thành các phần nhỏ hơn trước khi xử lý.",
      ].join("\n"),
    );
  }

  await fs.mkdir(path.dirname(rawOutputPath), {
    recursive: true,
  });

  await fs.mkdir(path.dirname(cleanedOutputPath), {
    recursive: true,
  });

  /*
   * Kiểm tra trước để tránh mất file TXT
   * người dùng đã chỉnh sửa thủ công.
   */
  await ensureFileCanBeWritten(
    rawOutputPath,
    shouldOverwrite,
  );

  await ensureFileCanBeWritten(
    cleanedOutputPath,
    shouldOverwrite,
  );

  console.log("Đang đọc PDF vào bộ nhớ...");

  const pdfBuffer = await fs.readFile(pdfPath);

  const parser = new PDFParse({
    data: pdfBuffer,
  });

  try {
    console.log("Đang trích xuất văn bản...");

    const result = await parser.getText();
    const rawText = result.text ?? "";

    const readableCharacterCount =
      countReadableCharacters(rawText);

    /*
     * Nếu số ký tự đọc được quá thấp,
     * PDF có khả năng là ảnh scan hoặc text layer bị lỗi.
     */
    if (readableCharacterCount < 100) {
      throw new Error(
        [
          "Không trích xuất được đủ văn bản từ PDF.",
          `Số ký tự có thể đọc: ${readableCharacterCount}`,
          "PDF có thể là bản scan và cần thực hiện OCR trước.",
        ].join("\n"),
      );
    }

    const cleanedText = cleanExtractedText(rawText);

    if (!cleanedText) {
      throw new Error(
        "Văn bản sau khi làm sạch đang rỗng.",
      );
    }

    /*
     * Ghi bản thô trước để có thể so sánh
     * nếu quá trình làm sạch làm thay đổi nội dung.
     */
    await writeTextFile(
      rawOutputPath,
      rawText.trim(),
    );

    try {
      await writeTextFile(
        cleanedOutputPath,
        cleanedText,
      );
    } catch (error) {
      /*
       * Nếu ghi bản processed thất bại nhưng bản raw
       * vừa được tạo, xóa bản raw để tránh trạng thái
       * chỉ ghi thành công một nửa.
       *
       * Chỉ xóa khi không sử dụng --force để tránh
       * xóa một file raw cũ đã tồn tại.
       */
      if (!shouldOverwrite) {
        await fs.unlink(rawOutputPath).catch(() => {});
      }

      throw error;
    }

    console.log("✅ Đã trích xuất văn bản PDF.");
    console.log(`Tên sách: ${bookSlug}`);
    console.log(
      `Số ký tự đọc được: ${readableCharacterCount}`,
    );
    console.log(
      `Số ký tự sau làm sạch: ${cleanedText.length}`,
    );
    console.log(`Bản thô: ${rawOutputPath}`);
    console.log(`Bản xử lý: ${cleanedOutputPath}`);

    console.log(
      [
        "",
        "Lưu ý:",
        "- Hãy đối chiếu bản processed với PDF trước khi import.",
        "- Kiểm tra tiêu đề chương và thứ tự các đoạn văn.",
        "- Script không tự OCR file PDF dạng ảnh.",
      ].join("\n"),
    );
  } finally {
    /*
     * Luôn giải phóng tài nguyên,
     * dù trích xuất thành công hay thất bại.
     */
    await parser.destroy();
  }
}

extractPdfText().catch((error) => {
  console.error(
    "❌ Không thể trích xuất PDF:",
    error instanceof Error
      ? error.message
      : error,
  );

  process.exit(1);
});