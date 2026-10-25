import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { exportAudioInput } from "./utils/export-audio-input.mjs";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const mongoUri = process.env.MONGODB_URI;

if (!mongoUri) {
    throw new Error("Thiếu biến MONGODB_URI.");
}

const inputPath = path.join(
    process.cwd(),
    "data",
    "processed",
    "muon-kiep-nhan-sinh.txt",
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
        //xóa đường link còn sót
        .replace(/https?:\/\/\S+/gi, "")
        .replace(/www\.\S+/gi, "")

        // Nối từ bị PDF ngắt bằng dấu gạch ngang.
        .replace(/-\n(?=\p{Ll})/gu, "")
        // Xóa khoảng trắng cuối dòng.
        .replace(/[ \t]+\n/g, "\n")
        // không để quá hai số dòng trống liên tiếp .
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
                .trim(),
        )
        .filter(Boolean)
        .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
        .join("\n");
}

const chapterConfigs = {
    "PHẦN MỞ ĐẦU": {
        title: "Đài Bắc - Nhân Duyên",
        removePrefix: /^ĐÀI BẮC\s+NHÂN DUYÊN\s*/i,
    },

    "PHẦN MỘT": {
        title: "Colorado - Cuộc Gặp Tiền Định",
        removePrefix: /^COLORADO\s+CUỘC GẶP TIỀN ĐỊNH\s*/i,
    },

    "PHẦN HAI": {
        title: "Atlantis - Tiền Kiếp Dậy Sóng",
        removePrefix: /^ATLANTIS\s+TIỀN KIẾP DẬY SÓNG\s*/i,
    },

    "PHẦN BA": {
        title: "Karma - Nghiệp Quả Báo Ứng",
        removePrefix: /^KARMA\s+NGHIỆP QUẢ BÁO ỨNG\s*/i,
    },

    "PHẦN BỐN": {
        title: "Ai Cập - Thần Linh Không Trong Tượng Đài",
        removePrefix:
            /^AI CẬP\s+THẦN LINH KHÔNG TRONG TƯỢNG\s+ĐÀI\s*/i,
    },

    "PHẦN NĂM": {
        title: "Pharaoh - Quyền Lực Và Yêu Thương",
        removePrefix:
            /^PHARAOH\s+QUYỀN LỰC VÀ YÊU THƯƠNG\s*/i,
    },

    "PHẦN SÁU": {
        title: "Luân Hồi - Các Nền Văn Minh Không Có Gì Là Mãi Mãi",
        removePrefix:
            /^LUÂN HỒI\s+CÁC NỀN VĂN MINH\s+KHÔNG CÓ GÌ LÀ MÃI MÃI\s*/i,
    },

    "PHẦN BẢY": {
        title: "Thành - Trụ - Hoại - Diệt: Vòng Tròn Vũ Trụ",
        removePrefix:
            /^THÀNH\s*-\s*TRỤ\s+HOẠI\s*-\s*DIỆT\s+VÒNG TRÒN VŨ TRỤ\s*/i,
    },
};

function splitIntoChapters(text) {
    const headingPattern =
        /^(?:PHẦN\s+(?:MỞ ĐẦU|MỘT|HAI|BA|BỐN|NĂM|SÁU|BẢY|TÁM|CHÍN|MƯỜI)|CHƯƠNG(?:\s+THỨ)?\s+(?:[IVXLCDM]+|\d+)|QUYỂN(?:\s+THỨ)?\s+(?:[IVXLCDM]+|\d+)|HỒI(?:\s+THỨ)?\s+(?:[IVXLCDM]+|\d+))$/gim;

    const matches = [...text.matchAll(headingPattern)];

    if (matches.length === 0) {
        console.warn(
            "Không nhận diện được tiêu đề chương. Nội dung sẽ được nhập thành một phần.",
        );
        const usedSlugs = new Set();

        for (const chapter of chapters) {
            if (!chapter.slug || usedSlugs.has(chapter.slug)) {
                throw new Error(`Slug chương trùng hoặc không hợp lệ: ${chapter.slug}`);
            }

            if (!chapter.content.trim()) {
                throw new Error(`Chương không có nội dung: ${chapter.title}`);
            }

            usedSlugs.add(chapter.slug);
        }

        return [
            {
                title: "Nội dung sách",
                slug: "noi-dung-sach",
                order: 1,
                content: contentToHtml(text),
            },
        ];
    }

    const chapters = matches.map((match, index) => {
        const rawTitle = match[0].trim().toUpperCase();
        const nextMatch = matches[index + 1];

        const start = match.index + match[0].length;
        const end = nextMatch ? nextMatch.index : text.length;

        const config = chapterConfigs[rawTitle];

        let chapterContent = text.slice(start, end).trim();

        if (config?.removePrefix) {
            chapterContent = chapterContent
                .replace(config.removePrefix, "")
                .trim();
        }

        return {
            title: config?.title ?? rawTitle,
            slug: createSlug(rawTitle),
            order: index + 1,
            content: contentToHtml(chapterContent),
        };
    });

    return chapters;
}

async function importBook() {
    console.log("Đang đọc TXT...");

    const rawText = await fs.readFile(inputPath, "utf8");
    const cleanedText = cleanText(rawText);
    const chapters = splitIntoChapters(cleanedText);

    //[thêm audio]
    await exportAudioInput("muon-kiep-nhan-sinh", chapters);

    if (process.argv.includes("--export-audio-only")) {
        return;
    }
    console.log(`Đã nhận diện ${chapters.length} chương/phần.`);

    for (const chapter of chapters) {
        console.log(
            `${chapter.order}. ${chapter.title} — ${chapter.content.length} ký tự`,
        );
    }

    // Kiểm tra MP3 đã chép vào public và gắn thông tin audio.
    const audioDirectory = path.join(
        process.cwd(),
        "public",
        "audio",
        "muon-kiep-nhan-sinh",
    );

    for (const chapter of chapters) {
        const filename = `${chapter.slug}.mp3`;
        const audioPath = path.join(audioDirectory, filename);

        let fileInfo;

        try {
            fileInfo = await fs.stat(audioPath);
        } catch (error) {
            if (error.code === "ENOENT") {
                throw new Error(
                    `Thiếu audio: ${audioPath}. Hãy chép đủ MP3 trước khi import.`,
                );
            }

            throw error;
        }

        if (!fileInfo.isFile() || fileInfo.size === 0) {
            throw new Error(`File audio rỗng hoặc không hợp lệ: ${audioPath}`);
        }

        chapter.audioUrl =
            `/audio/muon-kiep-nhan-sinh/${filename}`;
        chapter.audioStatus = "ready";
        chapter.audioProvider = "edge-tts";

        console.log(`Đã gắn audio: ${chapter.slug}`);
    }

    const bookData = {
        title: "Muôn Kiếp Nhân Sinh",
        slug: "muon-kiep-nhan-sinh",
        author: "Nguyên Phong",

        description:
            "Tác phẩm khám phá những vấn đề về nhân quả, luân hồi và hành trình nhận thức của con người.",

        coverImage: "/books/muon-kiep-nhan-sinh.jpg",
        language: "vi",

        categories: ["Triết lý sống", "Văn hóa", "Tâm linh"],

        readingMode: "full",
        chapters,

        copyright: {
            status: "licensed",
            license: "Licensed distribution",
            sourceName: "Đơn vị cấp quyền",
            sourceUrl: "",
            permissionReference: "BOOKEASE-MKNS-2026-001",
            notes:
                "BookEase được cấp quyền hiển thị toàn bộ nội dung phục vụ nghiên cứu.",
            verifiedAt: new Date(),
        },

        updatedAt: new Date(),
    };

    console.log("Đang kết nối MongoDB...");

    await mongoose.connect(mongoUri);

    const booksCollection = mongoose.connection.collection("books");

    const result = await booksCollection.updateOne(
        { slug: bookData.slug },
        {
            $set: bookData,
            $setOnInsert: {
                createdAt: new Date(),
            },
        },
        { upsert: true },
    );

    if (result.upsertedCount > 0) {
        console.log("Đã thêm sách mới vào MongoDB.");
    } else {
        console.log("Đã cập nhật sách trong MongoDB.");
    }

    await mongoose.disconnect();

    console.log("Hoàn tất import.");
}

importBook().catch(async (error) => {
    console.error("Import thất bại:", error);

    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }

    process.exit(1);
});