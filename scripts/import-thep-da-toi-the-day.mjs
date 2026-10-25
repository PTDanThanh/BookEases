import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { exportAudioInput } from "./utils/export-audio-input.mjs";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const mongoUri = process.env.MONGODB_URI;

if (!mongoUri) {
    throw new Error("Thiếu biến MONGODB_URI trong file môi trường.");
}

const bookSlug = "thep-da-toi-the-day";
const inputPath = path.join(
    process.cwd(),
    "data",
    "processed",
    `${bookSlug}.txt`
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
        .replace(/https?:\/\/\S+/gi, "")
        .replace(/www\.\S+/gi, "")
        .replace(/-\n(?=\p{Ll})/gu, "")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function contentToHtml(value) {
    return value
        .split(/\n{2,}/)
        .map((paragraph) =>
            paragraph
                .replace(/\n+/g, " ")
                .replace(/\s+/g, " ")
                .trim()
        )
        .filter(Boolean)
        .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
        .join("\n");
}

// Cấu hình danh sách các chương thuộc Phần 1 dựa theo tác phẩm gốc
const chapterConfigs = {
    "CHƯƠNG 1": {
        title: "Tuổi Thơ Và Đốm Lửa Đầm Ấm",
        order: 1,
    },
    "CHƯƠNG 2": {
        title: "Giông Tố Cách Mạng Vẫn Tiến Lên",
        order: 2,
    },
    "CHƯƠNG 3": {
        title: "Cuộc Gặp Bất Ngờ Bên Hồ",
        order: 3,
    },
    "CHƯƠNG 4": {
        title: "Bão Táp Cuộc Đời Và Thách Thức",
        order: 4,
    },
    "CHƯƠNG 5": {
        title: "Bước Ngoặt Lý Tưởng Bôn-sê-vích",
        order: 5,
    },
    "CHƯƠNG 6": {
        title: "Lửa Thử Thách Trong Nhà Tù",
        order: 6,
    },
    "CHƯƠNG 7": {
        title: "Tiếng Còi Tàu Đi Vào Bão Táp",
        order: 7,
    },
    "CHƯƠNG 8": {
        title: "Lò Tôi Thép Trong Khói Lửa",
        order: 8,
    },
};


// [SỬA] Tách chương và kiểm tra dữ liệu trùng lặp.
function splitIntoChapters(text) {
    const normalizedText = text
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n");

    const headingPattern =
        /^\s*PHẦN\s+1\s*[-–—]\s*CHƯƠNG\s+(\d+)\s*$/gim;

    // [MỚI] Lấy tất cả tiêu đề chương tìm thấy.
    const matches = [...normalizedText.matchAll(headingPattern)]
        .filter((match) => {
            const chapterNumber = Number(match[1]);
            return chapterNumber >= 1 && chapterNumber <= 8;
        });

    if (matches.length === 0) {
        throw new Error(
            "Không tìm thấy tiêu đề Chương 1 đến Chương 8."
        );
    }

    // [MỚI] Hiển thị số lần xuất hiện của mỗi chương.
    const counts = new Map();

    for (const match of matches) {
        const number = Number(match[1]);
        counts.set(number, (counts.get(number) ?? 0) + 1);
    }

    for (const [number, count] of counts) {
        if (count > 1) {
            console.warn(
                `⚠️ Chương ${number} xuất hiện ${count} lần trong TXT.`
            );
        }
    }

    // [MỚI] Xây dựng các nhóm chương theo đúng thứ tự 1 → 8.
    const candidates = [];

    for (let start = 0; start < matches.length; start++) {
        const selected = [];
        let expected = 1;

        for (let i = start; i < matches.length; i++) {
            const number = Number(matches[i][1]);

            if (number === expected) {
                selected.push(matches[i]);
                expected++;

                if (expected === 9) break;
            }
        }

        if (selected.length !== 8) continue;

        // [MỚI] Đo độ dài nội dung giữa các chương.
        const lengths = selected.map((match, index) => {
            const next = selected[index + 1];

            const startIndex = match.index + match[0].length;
            const endIndex = next
                ? next.index
                : normalizedText.length;

            return normalizedText
                .slice(startIndex, endIndex)
                .trim().length;
        });

        candidates.push({
            selected,
            lengths,
            minimumLength: Math.min(...lengths),
        });
    }

    if (candidates.length === 0) {
        throw new Error(
            "Không tìm thấy đủ 8 chương theo thứ tự 1 đến 8."
        );
    }

    // [MỚI] Ưu tiên bộ chương có nội dung đầy đủ hơn.
    candidates.sort(
        (a, b) => b.minimumLength - a.minimumLength
    );

    const selectedMatches = candidates[0].selected;

    // [MỚI] Chặn trường hợp dữ liệu chương quá ngắn.
    const MIN_CHAPTER_LENGTH = 100;

    if (
        candidates[0].minimumLength < MIN_CHAPTER_LENGTH
    ) {
        throw new Error(
            "Có chương quá ngắn. Hãy kiểm tra lại file TXT."
        );
    }

    const chapters = selectedMatches.map((match, index) => {
        const chapterNumber = Number(match[1]);

        const config =
            chapterConfigs[`CHƯƠNG ${chapterNumber}`];

        if (!config) {
            throw new Error(
                `Thiếu cấu hình Chương ${chapterNumber}`
            );
        }

        const start = match.index + match[0].length;

        const end = selectedMatches[index + 1]
            ? selectedMatches[index + 1].index
            : normalizedText.length;

        const chapterText = normalizedText
            .slice(start, end)
            .trim();

        return {
            title: config.title,
            slug: createSlug(config.title),
            order: config.order,
            content: contentToHtml(chapterText),
        };
    });

    // [MỚI] Bảo đảm mỗi chương chỉ xuất hiện một lần.
    const uniqueOrders = new Set(
        chapters.map((chapter) => chapter.order)
    );

    if (uniqueOrders.size !== 8) {
        throw new Error(
            "Dữ liệu chương bị trùng hoặc thiếu."
        );
    }

    console.log(`📚 Đã tách thành ${chapters.length} chương:`);

    chapters.forEach((chapter) => {
        console.log(`${chapter.order}. ${chapter.title}`);
    });

    return chapters;
}



async function importBook() {
    console.log("📂 Đang đọc và làm sạch dữ liệu 'Thép đã tôi thế đấy'...");
    const rawText = await fs.readFile(inputPath, "utf8");
    const cleanedText = cleanText(rawText);
    const chapters = splitIntoChapters(cleanedText);

    // Xuất dữ liệu HTML phục vụ công cụ tạo audio Edge-TTS
    await exportAudioInput(bookSlug, chapters);

    if (process.argv.includes("--export-audio-only")) {
        console.log("✅ Đã xuất HTML phục vụ Edge-TTS thành công.");
        return;
    }

    console.log(`📖 Nhận diện được ${chapters.length} chương.`);

    // Gán thông tin Audio local
    const audioDirectory = path.join(process.cwd(), "public", "audio", bookSlug);

    for (const chapter of chapters) {
        const filename = `${chapter.slug}.mp3`;
        const audioPath = path.join(audioDirectory, filename);

        try {
            const fileInfo = await fs.stat(audioPath);
            if (fileInfo.isFile() && fileInfo.size > 0) {
                chapter.audioUrl = `/audio/${bookSlug}/${filename}`;
                chapter.audioStatus = "ready";
                chapter.audioProvider = "edge-tts";
                console.log(`🔊 Đã gắn MP3 audio: ${chapter.slug}`);
            }
        } catch {
            chapter.audioStatus = "pending";
            console.log(`⚠️ Chưa tìm thấy MP3 cho: ${chapter.slug}`);
        }
    }

    const bookData = {
        title: "Thép Đã Tôi Thế Đấy",
        slug: bookSlug,
        author: "N. A-xtơ-rốp-xki",
        description: "Tác phẩm kinh điển ghi lại quá trình tôi rèn và trưởng thành gian khổ của thế hệ thanh niên cách mạng qua hình tượng nhân vật Pa-ven Ca-rơ-sa-ghin.",
        coverImage: `/books/${bookSlug}.jpg`,
        language: "vi",
        categories: ["Tiểu thuyết"], // Ánh xạ theo thể loại ứng dụng
        readingMode: "full",
        chapters,
        copyright: {
            status: "licensed",
            license: "Research license",
            sourceName: "Nhà Xuất Bản Văn Học",
            permissionReference: "BOOKEASE-TDT-2026-002",
            notes: "Phục vụ thử nghiệm và nghiên cứu UX logging hệ thống BookEase.",
            verifiedAt: new Date(),
        },
        updatedAt: new Date(),
    };

    console.log("⚡ Đang cập nhật vào MongoDB...");
    await mongoose.connect(mongoUri);
    const booksCollection = mongoose.connection.collection("books");

    await booksCollection.updateOne(
        { slug: bookData.slug },
        { $set: bookData, $setOnInsert: { createdAt: new Date() } },
        { upsert: true }
    );

    console.log("🎉 Hoàn tất import tác phẩm 'Thép đã tôi thế đấy'!");
    await mongoose.disconnect();
}

importBook().catch(async (err) => {
    console.error("❌ Import thất bại:", err);
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    process.exit(1);
});