import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { exportAudioInput } from "./utils/export-audio-input.mjs";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const mongoUri = process.env.MONGODB_URI;

if (!mongoUri) {
  throw new Error(
    "Thiếu biến MONGODB_URI trong file .env.local hoặc .env.",
  );
}

const inputPath = path.join(
  process.cwd(),
  "data",
  "processed",
  "co-gai-den-tu-hom-qua.txt",
);

function createSlug(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function cleanText(value) {
  return value
    .replace(/^\uFEFF/, "")
    .replace(/\r/g, "")

    // Xóa đường link.
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/www\.\S+/gi, "")

    // Nối từ bị PDF ngắt dòng bằng dấu gạch ngang.
    // Ví dụ: "ngắt-\ndòng" thành "ngắtdòng".
    .replace(/(\p{L})-\n(?=\p{Ll})/gu, "$1")

    // Mỗi dấu gạch thoại nằm giữa nội dung sẽ thành một đoạn mới.
    .replace(/\s+[-–—]\s+/g, "\n\n— ")

    // Chuẩn hóa dấu thoại đã nằm ở đầu dòng.
    .replace(/^[ \t]*[-–—]\s*/gmu, "— ")

    // Bảo đảm trước dấu thoại đầu dòng có một dòng trống.
    .replace(/\n[ \t]*—\s*/g, "\n\n— ")

    // Xóa khoảng trắng cuối dòng.
    .replace(/[ \t]+\n/g, "\n")

    // Giới hạn tối đa hai ký tự xuống dòng liên tiếp.
    .replace(/\n{3,}/g, "\n\n")

    .trim();
}

function contentToHtml(value) {
  return value
    // Dùng dòng trống để nhận biết đoạn văn.
    .split(/\n{2,}/)

    // Nối các dòng bị ngắt trong cùng một đoạn.
    .map((paragraph) =>
      paragraph
        .replace(/\n+/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    )

    // Loại bỏ đoạn rỗng.
    .filter(Boolean)

    // Chuyển mỗi đoạn thành thẻ HTML.
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)

    .join("\n");
}


function splitIntoChapters(text) {
  // [GIỮ] Nhận diện các chương từ CHƯƠNG 1 đến CHƯƠNG 10.
  const headingPattern = /^CHƯƠNG\s+(\d+)\s*$/gimu;
  const matches = [...text.matchAll(headingPattern)];

  if (matches.length !== 10) {
    throw new Error(
      `Dự kiến 10 chương nhưng chỉ nhận diện được ${matches.length}. ` +
      "Hãy kiểm tra tiêu đề trong file TXT.",
    );
  }

  return matches.map((match, index) => {
    const chapterNumber = Number(match[1]);
    const nextMatch = matches[index + 1];

    const start = match.index + match[0].length;
    const end = nextMatch ? nextMatch.index : text.length;

    let chapterContent = text.slice(start, end).trim();

    if (!chapterContent) {
      throw new Error(
        `Chương ${chapterNumber} không có nội dung.`,
      );
    }

    // [GIỮ] Tên chương mặc định.
    let title = `Chương ${chapterNumber}`;

    // [MỚI] Tìm tiêu đề nằm ngay sau dòng CHƯƠNG.
    // Chỉ nhận khi tiêu đề được đánh dấu rõ bằng "Tên chương:".
    // Tránh nhầm câu đầu tiên của nội dung thành tiêu đề.
    const titleMatch = chapterContent.match(
      /^Tên chương:\s*(.+)(?:\n|$)/i,
    );

    if (titleMatch) {
      const chapterTitle = titleMatch[1].trim();

      // title = `Chương ${chapterNumber}: ${chapterTitle}`;

      // [MỚI] Xóa dòng tên chương khỏi nội dung.
      chapterContent = chapterContent
        .slice(titleMatch[0].length)
        .trim();
    }

    return {
      title,

      // [GIỮ] Slug ổn định theo số chương.
      slug: createSlug(`chuong-${chapterNumber}`),

      order: index + 1,

      // [GIỮ] Chuyển nội dung sang HTML.
      content: contentToHtml(chapterContent),
    };
  });
}


async function importBook() {
  console.log("Đang đọc file TXT...");
  console.log(`Đường dẫn: ${inputPath}`);

  const rawText = await fs.readFile(inputPath, "utf8");
  const cleanedText = cleanText(rawText);
  const chapters = splitIntoChapters(cleanedText);

  // [thêm] Xuất nội dung đã chia chương cho công cụ tạo audio.
  await exportAudioInput("co-gai-den-tu-hom-qua", chapters);

  if (process.argv.includes("--export-audio-only")) {
    return;
  }

  console.log(`Đã nhận diện ${chapters.length} chương.`);

  for (const chapter of chapters) {
    console.log(
      `${chapter.order}. ${chapter.title} — ${chapter.content.length} ký tự`,
    );
  }

  const bookData = {
    title: "Cô Gái Đến Từ Hôm Qua",
    slug: "co-gai-den-tu-hom-qua",
    author: "Nguyễn Nhật Ánh",

    description:
      "Cô gái đến từ hôm qua là một tiểu thuyết nổi tiếng của nhà văn Nguyễn Nhật Ánh, được xuất bản lần đầu vào năm 1989. Cuốn sách kể về câu chuyện tình yêu đẹp nhưng đầy bi thương của nhân vật chính tên là Thiều, một cậu học sinh trung học. Thiều, một chàng trai nhẹ nhàng, ít nói, nhưng lại có những tình cảm sâu sắc và khát khao yêu đương mãnh liệt, đã gặp gỡ và yêu một cô gái tên là Tâm, người có hoàn cảnh và tính cách khác biệt hoàn toàn. Tuy nhiên, mối quan hệ của họ gặp phải những trắc trở và thử thách, từ những hiểu lầm trong quá khứ cho đến những thay đổi lớn trong cuộc sống. Câu chuyện của Cô gái đến từ hôm qua không chỉ là một câu chuyện tình yêu, mà còn là hành trình tìm kiếm bản thân, những ký ức và những nỗi đau của tuổi trẻ. Được viết bằng giọng văn nhẹ nhàng, tình cảm nhưng cũng rất chân thật, cuốn sách mang lại cho người đọc những cảm xúc vừa ngọt ngào, vừa tiếc nuối. Cô gái đến từ hôm qua đã được chuyển thể thành phim cùng tên vào năm 2017, với đạo diễn Phan Gia Nhật Linh, và nhận được sự yêu thích nồng nhiệt từ các bạn trẻ, tiếp tục khẳng định tài năng của Nguyễn Nhật Ánh trong việc viết về tình yêu và tuổi trẻ.",

    coverImage: "/books/co-gai-den-tu-hom-qua.jpg",

    language: "vi",

    categories: [
      "Văn học Việt Nam",
      "Tuổi học trò",
      "Tình cảm",
    ],

    readingMode: "full",

    chapters,

    copyright: {
      status: "licensed",
      license: "Licensed distribution",

      // Bạn thay bằng thông tin cấp quyền thực tế.
      sourceName: "Đơn vị cấp quyền",
      sourceUrl: "",
      permissionReference: "",

      notes:
        "BookEase đã được cấp quyền sử dụng và hiển thị nội dung.",

      verifiedAt: new Date(),
    },

    updatedAt: new Date(),
  };

  console.log("Đang kết nối MongoDB...");

  await mongoose.connect(mongoUri);

  console.log("Đã kết nối MongoDB.");

  const booksCollection =
    mongoose.connection.collection("books");

  const result = await booksCollection.updateOne(
    {
      slug: bookData.slug,
    },
    {
      $set: bookData,

      // Chỉ thêm createdAt khi sách chưa tồn tại.
      $setOnInsert: {
        createdAt: new Date(),
      },
    },
    {
      // Nếu chưa có sách thì tự động tạo mới.
      upsert: true,
    },
  );

  if (result.upsertedCount > 0) {
    console.log("Đã thêm sách mới vào MongoDB.");
  } else {
    console.log("Đã cập nhật sách trong MongoDB.");
  }

  console.log(`Tổng số chương: ${chapters.length}`);
}

importBook()
  .catch((error) => {
    console.error("Import thất bại:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
      console.log("Đã ngắt kết nối MongoDB.");
    }
  });