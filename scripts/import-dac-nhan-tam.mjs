import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { exportAudioInput } from "./utils/export-audio-input.mjs";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const inputPath = path.join(
    process.cwd(),
    "data",
    "processed",
    "dac-nhan-tam.txt",
);

function createSlug(value) {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[đĐ]/g, "d")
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

// Số trang in trong mục lục, không phải số trang của trình xem PDF.
// Trong PDF này: trang PDF = trang in + 2.
const chapterConfigs = [
    { title: "Lời giới thiệu", page: 5 },
    { title: "Quyển sách của mọi thời đại", page: 9 },
    { title: "Đắc nhân tâm ra đời như thế nào?", page: 13 },
    { title: "Để quyển sách này mang đến kết quả tốt nhất", page: 21 },

    // Phần một.
    { title: "Muốn lấy mật thì đừng phá tổ ong", page: 31 },
    { title: "Bí mật lớn nhất trong phép ứng xử", page: 49 },
    {
        title: "Ai làm được điều dưới đây, người đó sẽ có cả thế giới",
        page: 67,
    },

    // Phần hai.
    { title: "Thành thật quan tâm đến người khác", page: 91 },
    { title: "Cách đơn giản để tạo ấn tượng tốt đẹp", page: 105 },
    { title: "Để mọi việc luôn được suôn sẻ", page: 117 },
    { title: "Để trở thành người giao tiếp khéo léo", page: 127 },
    { title: "Thu hút sự quan tâm của người khác", page: 139 },
    { title: "Để người khác yêu thích bạn ngay lập tức", page: 143 },

    // Phần ba.
    { title: "Không tranh cãi!", page: 163 },
    { title: "Tôn trọng ý kiến người khác", page: 173 },
    { title: "Thẳng thắn thừa nhận sai lầm của mình", page: 187 },
    { title: "Mật ngọt trong giao tiếp", page: 195 },
    { title: "Bí quyết của Socrates", page: 203 },
    { title: "Khôn ngoan khi gặp đối đầu", page: 209 },
    { title: "Để nhận được sự hợp tác cao nhất", page: 215 },
    { title: "Đặt mình vào hoàn cảnh người khác", page: 223 },
    { title: "Điều mọi người mong muốn", page: 229 },
    { title: "Khơi gợi sự cao thượng", page: 239 },
    { title: "Trình bày vấn đề một cách sinh động", page: 247 },
    { title: "Khơi gợi tinh thần vượt lên thử thách", page: 253 },

    // Phần bốn.
    { title: "Trước khi phê bình, hãy khen ngợi", page: 263 },
    { title: "Phê bình một cách gián tiếp", page: 269 },
    {
        title: "Nhìn nhận sai lầm của bản thân trước khi phê bình người khác",
        page: 275,
    },
    { title: "Gợi ý thay vì ra lệnh", page: 281 },
    { title: "Giữ thể diện cho người khác", page: 285 },
    { title: "Khuyến khích người khác", page: 289 },
    { title: "Cho người khác niềm tự hào", page: 297 },
    { title: "Mở đường cho người khác sửa chữa lỗi lầm", page: 303 },
    { title: "Tôn vinh người khác", page: 307 },
];

function cleanPage(value, pageIndex) {
    const lines = value.replace(/\r\n?/g, "\n").split("\n");

    // Xóa số trang ở cuối trang, chỉ khi khớp số trang in dự kiến.
    const expectedPageNumber = String(pageIndex - 1);

    let lastIndex = lines.length - 1;

    while (lastIndex >= 0 && !lines[lastIndex].trim()) {
        lastIndex--;
    }

    if (
        lastIndex >= 0 &&
        lines[lastIndex].trim() === expectedPageNumber
    ) {
        lines.splice(lastIndex, 1);
    }

    return lines
        .filter((line) => {
            const compact = line.replace(/\s+/g, "").toUpperCase();

            // Xóa tên sách lặp lại ở đầu trang.
            return (
                compact !== "ĐẮCNHÂNTÂM" &&
                compact !== "HOWTOWINFRIENDS&INFLUENCEPEOPLE" &&
                !/^\s*Chia sẻ ebook\s*:/i.test(line)
            );
        })
        .join("\n")
        .replace(/[ \t]+\n/g, "\n")
        .trim();
}

function contentToHtml(value) {
    const lines = value.replace(/\r\n?/g, "\n").split("\n");

    const paragraphs = [];
    let currentLines = [];

    function flushParagraph() {
        if (currentLines.length === 0) return;

        const paragraph = currentLines
            .join(" ")
            .replace(/\s+/g, " ")
            .trim();

        if (paragraph) {
            paragraphs.push(paragraph);
        }

        currentLines = [];
    }

    for (const line of lines) {
        const text = line.trim();

        // Dòng trống: kết thúc đoạn hiện tại.
        if (!text) {
            flushParagraph();
            continue;
        }

        // Dòng thụt vào thường là đầu đoạn mới.
        // Đây là quy tắc gần đúng cho TXT giữ bố cục PDF.
        const isIndented = /^[ \t]{4,}\S/.test(line);

        if (isIndented && currentLines.length > 0) {
            flushParagraph();
        }

        currentLines.push(text);
    }

    flushParagraph();

    return paragraphs
        .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
        .join("\n");
}
function splitIntoChapters(rawText) {
    const pages = rawText
        .replace(/^\uFEFF/, "")
        .normalize("NFC")
        .split("\f");

    // pdftotext thường thêm dấu phân trang sau trang cuối.
    if (pages.at(-1)?.trim() === "") {
        pages.pop();
    }

    if (pages.length !== 322) {
        throw new Error(
            `TXT có ${pages.length} trang, khác PDF mẫu 322 trang. ` +
            "Hãy xuất lại bằng pdftotext -layout và giữ dấu phân trang.",
        );
    }

    // Trang PDF chỉ chứa tiêu đề của bốn phần.
    const sectionPageIndexes = new Set([30, 90, 162, 262]);

    return chapterConfigs.map((config, index) => {
        const nextConfig = chapterConfigs[index + 1];

        // Chỉ số mảng bắt đầu từ 0: trang in + 1.
        const start = config.page + 1;

        // Kết thúc trước trang in 316; không nhập mục lục cuối sách.
        const end = nextConfig ? nextConfig.page + 1 : 317;

        const chapterPages = [];

        for (let pageIndex = start; pageIndex < end; pageIndex++) {
            if (sectionPageIndexes.has(pageIndex)) {
                continue;
            }

            const pageText = cleanPage(pages[pageIndex], pageIndex);

            if (pageText) {
                chapterPages.push(pageText);
            }
        }

        // Một xuống dòng giữa các trang giúp nối văn bản chạy qua trang.
        const chapterText = chapterPages.join("\n");

        const content = contentToHtml(chapterText);

        if (!content) {
            throw new Error(`Chương rỗng: ${config.title}`);
        }

        return {
            title: config.title,
            slug: createSlug(config.title),
            order: index + 1,
            content,
        };
    });
}

async function importBook() {
    console.log("Đang đọc TXT...");

    const rawText = await fs.readFile(inputPath, "utf8");
    const chapters = splitIntoChapters(rawText);

    await exportAudioInput("dac-nhan-tam", chapters);

    if (process.argv.includes("--export-audio-only")) {
        return;
    }

    console.log(`Đã nhận diện ${chapters.length} mục.`);

    for (const chapter of chapters) {
        console.log(
            `${chapter.order}. ${chapter.title} — ${chapter.content.length} ký tự`,
        );
    }

    // Cho phép kiểm tra nội dung trước khi ghi MongoDB.
    if (process.argv.includes("--dry-run")) {
        console.log("Kiểm tra xong. Chưa ghi dữ liệu vào MongoDB.");
        return;
    }

    const mongoUri = process.env.MONGODB_URI;

    if (!mongoUri) {
        throw new Error("Thiếu biến MONGODB_URI.");
    }

    const bookData = {
        title: "Đắc nhân tâm",
        slug: "dac-nhan-tam",
        author: "Dale Carnegie",

        description:
            "Nội dung sách Đắc Nhân Tâm không chỉ nằm trong khái niệm thu phục lòng người, làm cho mọi người xung quanh đều yêu mến mình. Mà nó có ý nghĩa cần thụ đắc được bản thân mình, thành thật với chính mình. Bên cạnh đó, cần phải biết và quan tâm hơn đến mọi người xung quanh.Chỉ có như vậy, bạn mới có thể nhìn thấu và khơi gợi được tiềm năng ẩn sâu bên trong họ.Thông qua đó, giúp họ phát triển tốt hơn, dần dần cũng nhận được sự tín nhiệm, chinh phục lòng người",

        coverImage: "/books/dac-nhan-tam.jpg",
        language: "vi",
        categories: ["Phát triển bản thân", "Giao tiếp", "Kỹ năng sống"],

        readingMode: "full",
        chapters,

        copyright: {
            status: "unverified",
            sourceName: "PDF do người dùng cung cấp",
            notes: "Chưa bổ sung thông tin xác minh quyền phân phối.",
        },

        updatedAt: new Date(),
    };

    try {
        console.log("Đang kết nối MongoDB...");

        await mongoose.connect(mongoUri);

        const result = await mongoose.connection
            .collection("books")
            .updateOne(
                { slug: bookData.slug },
                {
                    $set: bookData,
                    $setOnInsert: {
                        createdAt: new Date(),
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