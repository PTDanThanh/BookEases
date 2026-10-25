import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { exportAudioInput } from "./utils/export-audio-input.mjs";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const dryRun = process.argv.includes("--dry-run");

const inputPath = path.join(
    process.cwd(),
    "data",
    "processed",
    "mac-ke-thien-ha.txt",
);

const previewPath = path.join(
    process.cwd(),
    "data",
    "processed",
    "mac-ke-thien-ha.preview.html",
);

// Dành cho đúng bản PDF 81 trang bạn gửi.
// Mỗi cặp gồm: [trang bắt đầu, số dòng của tiêu đề].
// Đây là số trang PDF, tính cả bìa và mục lục.
const chapterConfigs = [
    [4, 1],
    [5, 1],
    [7, 1],
    [9, 2],
    [12, 2],
    [15, 1],
    [18, 1],
    [20, 1],
    [22, 2],
    [24, 2],

    [25, 1],
    [27, 1],
    [30, 1],
    [31, 1],
    [33, 1],
    [35, 1],
    [37, 2],
    [39, 1],
    [40, 2],

    [42, 1],
    [44, 1],
    [46, 2],
    [48, 1],
    [49, 1],
    [51, 2],
    [53, 1],
    [54, 1],
    [56, 1],
    [58, 2],

    [60, 1],
    [62, 1],
    [64, 2],
    [65, 1],
    [67, 1],
    [68, 1],
    [69, 2],
    [70, 1],
    [74, 1],
    [76, 1],

    [78, 1],
];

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

function trimEmptyEdges(lines) {
    while (lines.length && !lines[0].trim()) {
        lines.shift();
    }

    while (lines.length && !lines.at(-1).trim()) {
        lines.pop();
    }

    return lines;
}

function cleanPage(page) {
    // Giữ khoảng trắng đầu dòng để nhận biết đoạn mới.
    let lines = page
        .normalize("NFC")
        .split("\n")
        .map((line) => line.replace(/[ \t]+$/g, ""));

    lines = lines.filter(
        (line) =>
            !/^\s*https?:\/\/\S+\s*$/i.test(line) &&
            !/^\s*Chia sẻ ebook\s*:/i.test(line) &&
            !/^\s*P\/s\s*:/i.test(line),
    );

    // Bỏ lời nhắn của người chia sẻ ebook ở cuối sách.
    const commentIndex = lines.findIndex((line) =>
        /^\s*#Hàn\s*:/i.test(line),
    );

    if (commentIndex >= 0) {
        lines = lines.slice(0, commentIndex);
    }

    trimEmptyEdges(lines);

    // Chỉ bỏ tên tác giả khi đi cùng header đầu trang.
    // Giữ chữ ký của tác giả trong lời kết.
    if (
        /^MẶC KỆ THIÊN HẠ\s*[-–—]/i.test(
            lines[0]?.trim() ?? "",
        )
    ) {
        lines.shift();
        trimEmptyEdges(lines);

        if (lines[0]?.trim() !== "Mari Tamagawa") {
            throw new Error(
                "Header khác bản PDF đã kiểm tra. Hãy kiểm tra lại TXT.",
            );
        }

        lines.shift();
        trimEmptyEdges(lines);
    }

    return lines;
}

function pagesToParagraphs(pages) {
    const paragraphs = [];
    let current = "";

    function flush() {
        const paragraph = current
            .replace(/\s+/g, " ")
            .trim();

        if (paragraph) {
            paragraphs.push(paragraph);
        }

        current = "";
    }

    for (const lines of pages) {
        for (const line of lines) {
            if (!line.trim()) {
                flush();
                continue;
            }

            const text = line.trim();

            const startsNewParagraph = /^\s+/.test(line);

            const startsListItem =
                /^(?:[•●✏]|[-–—]\s)/u.test(text);

            if (startsNewParagraph || startsListItem) {
                flush();
            }

            // Dòng tiếp theo không thụt đầu dòng:
            // nối vào đoạn đang đọc.
            current += `${current ? " " : ""}${text}`;
        }

        // Không flush tại ranh giới trang.
        // Một đoạn có thể tiếp tục sang trang sau.
    }

    flush();

    return paragraphs;
}

function splitIntoChapters(rawText) {
    const normalized = rawText
        .replace(/^\uFEFF/, "")
        .replace(/\r\n?/g, "\n");

    const pages = normalized.split("\f");

    // pdftotext thường có dấu phân trang ở cuối file.
    if (!pages.at(-1).trim()) {
        pages.pop();
    }

    if (pages.length !== 81) {
        throw new Error(
            `TXT có ${pages.length} trang; bản PDF này có 81 trang. ` +
            "Hãy xuất lại bằng pdftotext -layout, giữ dấu phân trang. " +
            "Không sửa số trang để bỏ qua kiểm tra.",
        );
    }

    return chapterConfigs.map(
        ([startPage, titleLineCount], index) => {
            // Trang 80 và 81 là mục lục cuối sách.
            const endPage =
                chapterConfigs[index + 1]?.[0] ?? 80;

            const chapterPages = [];

            for (
                let pageNumber = startPage;
                pageNumber < endPage;
                pageNumber++
            ) {
                chapterPages.push(
                    cleanPage(pages[pageNumber - 1]),
                );
            }

            const title = chapterPages[0]
                .splice(0, titleLineCount)
                .map((line) => line.trim())
                .join(" ")
                .replace(/\s+/g, " ");

            // Kiểm tra để tránh lấy nhầm nội dung làm tiêu đề.
            if (
                !/^(?:Lời Tựa|Lời Kết|Chương\s+\d+\s*:|Phần\s+\d+\s*:|6\s*:|Hai Hãy)/i.test(
                    title,
                )
            ) {
                throw new Error(
                    `Không nhận diện được tiêu đề ở trang ${startPage}: ${title}`,
                );
            }

            const paragraphs =
                pagesToParagraphs(chapterPages);

            if (!paragraphs.length) {
                throw new Error(
                    `Mục "${title}" không có nội dung.`,
                );
            }

            const order = index + 1;

            return {
                title: title.replace(/^Chương\s+\d+\s*:\s*/i, ""), //bỏ chữ "Chương X:" khỏi tiêu đề
                slug: `${order}-${createSlug(title)}`,

                order,

                content: paragraphs
                    .map(
                        (paragraph) =>
                            `<p>${escapeHtml(paragraph)}</p>`,
                    )
                    .join("\n"),
            };
        },
    );
}

async function writePreview(chapters) {
    const sections = chapters
        .map(
            (chapter) => `
<section>
    <h2>${chapter.order}. ${escapeHtml(chapter.title)}</h2>
    ${chapter.content}
</section>`,
        )
        .join("\n");

    const html = `<!doctype html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Xem trước - Mặc kệ thiên hạ</title>
    <style>
        body {
            max-width: 780px;
            margin: 40px auto;
            padding: 0 20px;
            font-family: system-ui, sans-serif;
            font-size: 18px;
            line-height: 1.8;
            color: #1e293b;
        }
        section { margin-bottom: 48px; }
        h2 { line-height: 1.4; }
        p { margin: 0 0 12px; }
    </style>
</head>
<body>
    <h1>Mặc kệ thiên hạ</h1>
    <p>Mari Tamagawa</p>
    ${sections}
</body>
</html>`;

    await fs.writeFile(previewPath, html, "utf8");
}

async function importBook() {
    console.log("Đang đọc TXT...");

    const rawText = await fs.readFile(inputPath, "utf8");
    const chapters = splitIntoChapters(rawText);

    //[thêm audio]
    for (const chapter of chapters) {
        const filename = `${chapter.slug}.mp3`;
        const audioPath = path.join(
            process.cwd(),
            "public",
            "audio",
            "mac-ke-thien-ha",
            filename,
        );

        try {
            const info = await fs.stat(audioPath);

            if (info.isFile() && info.size > 0) {
                chapter.audioUrl = `/audio/mac-ke-thien-ha/${filename}`;
                chapter.audioStatus = "ready";
                chapter.audioProvider = "edge-tts";
            }
        } catch (error) {
            if (error.code !== "ENOENT") throw error;
            console.log(`Chưa có audio: ${filename}`);
        }
    }
    console.log(`Đã nhận diện ${chapters.length} mục đọc.`);

    for (const chapter of chapters) {
        const paragraphCount =
            (chapter.content.match(/<p>/g) ?? []).length;

        console.log(
            `${chapter.order}. ${chapter.title} ` +
            `— ${paragraphCount} đoạn`,
        );
    }

    await writePreview(chapters);
    console.log(`Đã tạo bản xem trước: ${previewPath}`);

    if (dryRun) {
        console.log("Dry-run hoàn tất. Chưa cập nhật MongoDB.");
        return;
    }

    const mongoUri = process.env.MONGODB_URI;

    if (!mongoUri) {
        throw new Error("Thiếu biến MONGODB_URI.");
    }

    const now = new Date();

    const bookData = {
        title: "Mặc Kệ Thiên Hạ - Sống Như Người Nhật",
        slug: "mac-ke-thien-ha",
        author: "Mari Tamagawa",

        description:
            "Mặc Kệ Thiên Hạ, Sống Như Người Nhật  là cuốn sách dành cho những người muốn bước đi trên đôi chân của chính mình. Dành cho những người muốn tự làm chủ cuộc đời của mình. Bản thân bạn cũng có thể tự chữa lành cho bản thân mình nên không cần nhờ đến sự giúp đỡ của người khác. Đây là quyển sách phù hợp với tất cả mọi người bởi lẽ có thể chúng ta đã và đang phải chịu sự ảnh hưởng từ lời nói của người khác.",

        coverImage: "/books/mac-ke-thien-ha.jpg",
        language: "vi",
        categories: ["Phát triển bản thân", "Kỹ năng sống"],
        readingMode: "full",
        chapters,
        updatedAt: now,
        copyright: {
            sourceName: "PDF do người quản trị cung cấp",
            sourceUrl: "",
            license: "",
            notes: "",
        },
    };

    // Nếu schema có trường copyright, thêm thông tin
    // theo nguồn và quyền sử dụng thực tế của bạn.

    try {
        console.log("Đang kết nối MongoDB...");
        await mongoose.connect(mongoUri);

        const booksCollection =
            mongoose.connection.collection("books");

        const result = await booksCollection.updateOne(
            { slug: bookData.slug },
            {
                $set: bookData,
                $setOnInsert: {
                    createdAt: now,
                },
            },
            { upsert: true },
        );

        console.log(
            result.upsertedCount > 0
                ? "Đã thêm sách mới."
                : "Đã cập nhật sách hiện có.",
        );
    } finally {
        await mongoose.disconnect();
    }
}

importBook().catch((error) => {
    console.error("Import thất bại:", error.message);
    process.exitCode = 1;
});