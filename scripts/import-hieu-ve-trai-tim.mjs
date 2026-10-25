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
    "hieu-ve-trai-tim.txt",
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
        .replace(/\r\n?/g, "\n")
        .normalize("NFC")

        // Xóa dòng website ở chân trang.
        .replace(
            /^[ \t]*(?:https?:\/\/|www\.)\S+[ \t]*$/gim,
            "",
        )

        // Nối lại lời dẫn mở đầu bị PDF tách thành nhiều đoạn.
        .replace(
            /Cách đây mười tám năm,[\s\S]*?đã khám phá và trải nghiệm để chia sẻ với mọi người\./,
            (paragraph) => paragraph.replace(/\s+/g, " ").trim(),
        )

        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function contentToHtml(value) {
    const blocks = value
        .split(/\n\s*\n/)
        .map((block) =>
            block.replace(/\s+/g, " ").trim(),
        )
        .filter(Boolean);

    const paragraphs = [];

    // Dấu kết thúc câu, có thể kèm dấu ngoặc hoặc dấu nháy.
    const endsSentence = /[.!?…][”’"')\]]*$/u;

    for (const block of blocks) {
        const previous = paragraphs[paragraphs.length - 1];

        if (previous && !endsSentence.test(previous)) {
            paragraphs[paragraphs.length - 1] = `${previous} ${block}`;
        } else {
            paragraphs.push(block);
        }
    }

    return paragraphs
        .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
        .join("\n");
}


function splitIntoChapters(text) {
    const headingPattern = /^=== CHƯƠNG: (.+?) ===[ \t]*$/gm;
    const matches = [...text.matchAll(headingPattern)];

    if (matches.length === 0) {
        throw new Error(
            "Không tìm thấy chương. TXT cần có tiêu đề dạng === CHƯƠNG: Tên chương ===",
        );
    }

    const usedSlugs = new Set();

    return matches.map((match, index) => {
        const title = match[1].trim();
        const slug = createSlug(title);
        const nextMatch = matches[index + 1];

        const start = match.index + match[0].length;
        const end = nextMatch ? nextMatch.index : text.length;

        const chapterContent = text.slice(start, end).trim();

        if (!chapterContent) {
            throw new Error(`Chương "${title}" không có nội dung.`);
        }

        if (!slug || usedSlugs.has(slug)) {
            throw new Error(`Slug chương không hợp lệ hoặc bị trùng: ${title}`);
        }

        usedSlugs.add(slug);

        return {
            title,
            slug,
            order: index + 1,
            content: contentToHtml(chapterContent),
        };
    });
}

async function importBook() {
    console.log("Đang đọc TXT...");

    const rawText = await fs.readFile(inputPath, "utf8");
    const cleanedText = cleanText(rawText);
    const chapters = splitIntoChapters(cleanedText);
    //[thêm gọi audio]
     for (const chapter of chapters) {
            const filename = `${chapter.slug}.mp3`;
            const audioPath = path.join(
                process.cwd(),
                "public",
                "audio",
                "hieu-ve-trai-tim",
                filename,
            );
    
            try {
                const info = await fs.stat(audioPath);
    
                if (info.isFile() && info.size > 0) {
                    chapter.audioUrl = `/audio/hieu-ve-trai-tim/${filename}`;
                    chapter.audioStatus = "ready";
                    chapter.audioProvider = "edge-tts";
                }
            } catch (error) {
                if (error.code !== "ENOENT") throw error;
                console.log(`Chưa có audio: ${filename}`);
            }
        }
        console.log(`Đã nhận diện ${chapters.length} mục đọc.`);

    const bookData = {
        title: "Hiểu về trái tim",
        slug: "hieu-ve-trai-tim",
        author: "Minh Niệm",

        description:
            "Cuốn sách \"Hiểu về trái tim\" của thầy Thích Minh Niệm là một tác phẩm tâm lý trị liệu và nghệ thuật sống, giúp người đọc khám phá thế giới nội tâm, nhận diện cảm xúc và tìm lại bình an trong cuộc sống hiện đại. Thông qua những câu chuyện, bài học và phương pháp thực hành, tác giả hướng dẫn người đọc cách hiểu và quản lý cảm xúc, từ đó xây dựng một cuộc sống hạnh phúc và ý nghĩa hơn.",

        coverImage: "/books/hieu-ve-trai-tim.jpg",
        language: "vi",
        categories: ["Triết lý sống", "Phát triển bản thân", "Tâm lý"],

        readingMode: "full",
        chapters,

        copyright: {
            status: "unverified",
            sourceName: "PDF do người dùng cung cấp",
            notes: "Chưa bổ sung thông tin xác minh quyền phân phối.",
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