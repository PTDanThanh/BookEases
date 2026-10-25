import fs from "fs/promises";
import path from "path";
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
    "tuoi-tre-dang-gia-bao-nhieu.txt",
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

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function cleanText(value) {
    return value
        .replace(/^\uFEFF/, "")
        .replace(/\r\n?/g, "\n")
        .normalize("NFC")

        // Bỏ dấu phân trang, không tạo thêm đoạn ở mỗi trang PDF.
        .replace(/\f/g, "\n")

        // Chỉ bỏ dòng quảng bá; giữ URL nằm trong nội dung sách.
        .replace(
            /^[ \t]*Ebook miễn phí tại[^\n]*$/gim,
            "",
        )

        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

// Tiêu đề đối chiếu từ chính PDF được cung cấp.
const chapterConfigs = [
    {
        heading: "NẾU TÔI CÒN HAI MƯƠI",
        title: "Nếu tôi còn hai mươi",
    },
    {
        heading: "SÁCH LÀ CẢ THẾ GIỚI",
        title: "Sách là cả thế giới",
    },
    {
        heading: "ĐỌC SÁCH NHƯ THẾ NÀO",
        title: "Đọc sách như thế nào",
    },
    {
        heading: "ĐỪNG DỰA VÀO TRƯỜNG HỌC",
        title: "Đừng dựa vào trường học",
    },
    {
        heading: "HỌC HAY LÀ KHÔNG HỌC",
        title: "Học hay là không học",
    },
    {
        heading: "1. ĐIỀU ĐƠN GIẢN GIÚP TÔI SỐNG TỐT HƠN",
        title: "Điều đơn giản giúp tôi sống tốt hơn",
    },
    {
        heading: "TỰ SỰ CỦA MỘT NGƯỜI HỌC NGOẠI THƯƠNG",
        title: "Tự sự của một người học ngoại thương",
    },
    {
        heading: "GIÁ TRỊ CỦA NGHỊCH CẢNH",
        title: "Giá trị của nghịch cảnh",
    },
    {
        // Phần này có nội dung dẫn nhập riêng, cần giữ lại.
        heading: "Phần 2: Học đi đôi với hành",
        title: "Phần 2: Học đi đôi với hành",
    },
    {
        heading: "LÀM THẾ NÀO ĐỂ HIỂU MÌNH",
        title: "Làm thế nào để hiểu mình",
    },
    {
        heading: "ĐAM MÊ LÀ TẤT CẢ?",
        title: "Đam mê là tất cả?",
    },
    {
        heading: "DỐC HẾT TÌNH YÊU",
        title: "Dốc hết tình yêu",
    },
    {
        heading: "HỌC CÁCH ĐỂ HỎI",
        title: "Học cách để hỏi",
    },
    {
        heading: "SỨC MẠNH CỦA THÓI QUEN",
        title: "Sức mạnh của thói quen",
    },
    {
        heading: "CON ĐƯỜNG NÀO TA ĐI",
        title: "Con đường nào ta đi",
    },
    {
        heading: "EM KHÔNG TỰ CỨU THÌ AI CỨU EM",
        title: "Em không tự cứu thì ai cứu em",
    },
    {
        heading: "TÌM KIẾM BỘ LẠC CỦA BẠN",
        title: "Tìm kiếm bộ lạc của bạn",
    },
    {
        heading: "TUỔI TRẺ ĐÃ QUA KHÔNG TRỞ LẠI BAO GIỜ",
        title: "Tuổi trẻ đã qua không trở lại bao giờ",
    },
];

function contentToHtml(value) {
    return value
        // Giữ ranh giới đoạn bằng dòng trống.
        .split(/\n[ \t]*\n+/)
        .map((paragraph) =>
            paragraph
                // Nối dòng trong cùng một đoạn văn.
                .replace(/\s+/g, " ")
                .trim(),
        )
        .filter(Boolean)
        .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
        .join("\n");
}

function splitIntoChapters(text) {
    const headings = chapterConfigs.map((config) => {
        const pattern = new RegExp(
            "^[ \\t]*" +
            config.heading
                .split(/\s+/)
                .map(escapeRegex)
                .join("[ \\t]+") +
            "[ \\t]*$",
            "gmi",
        );

        const matches = [...text.matchAll(pattern)];

        if (matches.length !== 1) {
            throw new Error(
                `Tiêu đề "${config.heading}" xuất hiện ${matches.length} lần. ` +
                "Hãy kiểm tra TXT trước khi import.",
            );
        }

        return {
            ...config,
            index: matches[0].index,
            length: matches[0][0].length,
        };
    });

    // Kiểm tra thứ tự, tránh gán nhầm nội dung cho bài.
    for (let i = 1; i < headings.length; i++) {
        if (headings[i].index <= headings[i - 1].index) {
            throw new Error(`Sai thứ tự bài: ${headings[i].title}`);
        }
    }

    return headings.map((heading, index) => {
        const start = heading.index + heading.length;
        const end = headings[index + 1]?.index ?? text.length;

        const content = contentToHtml(
            text.slice(start, end).trim(),
        );

        if (!content) {
            throw new Error(`Bài không có nội dung: ${heading.title}`);
        }

        return {
            title: heading.title,
            slug: createSlug(heading.title),
            order: index + 1,
            content,
        };
    });
}

async function importBook() {
    console.log("Đang đọc TXT...");

    const rawText = await fs.readFile(inputPath, "utf8");
    const cleanedText = cleanText(rawText);
    const chapters = splitIntoChapters(cleanedText);

    //[thêm audio]
    await exportAudioInput("tuoi-tre-dang-gia-bao-nhieu", chapters);

    if (process.argv.includes("--export-audio-only")) {
        return;
    }

    if (new Set(chapters.map((chapter) => chapter.slug)).size !== chapters.length) {
        throw new Error("Có slug chương bị trùng.");
    }

    console.log(`Đã nhận diện ${chapters.length} mục.`);

    for (const chapter of chapters) {
        console.log(
            `${chapter.order}. ${chapter.title} — ${chapter.content.length} ký tự`,
        );
    }

    if (process.argv.includes("--dry-run")) {
        console.log("Kiểm tra xong. Chưa ghi MongoDB.");
        return;
    }

    const mongoUri = process.env.MONGODB_URI;

    if (!mongoUri) {
        throw new Error("Thiếu biến MONGODB_URI.");
    }

    const bookData = {
        title: "Tuổi trẻ đáng giá bao nhiêu?",
        slug: "tuoi-tre-dang-gia-bao-nhieu",
        author: "Rosie Nguyễn",

        description: `Quý độc giả và các bạn trẻ thân mến! Nếu có người hỏi: “Tuổi trẻ của bạn đáng giá bao nhiêu?”, bạn sẽ trả lời thế nào?

Có người từng nói rằng, tuổi trẻ là quãng thời gian đẹp nhất của đời người. Nhưng tuổi trẻ chỉ thật sự có ý nghĩa khi chúng ta biết mình muốn gì, dám trải nghiệm và không ngừng học hỏi. Vậy làm thế nào để những năm tháng ấy không trôi qua trong tiếc nuối?

Đó cũng là câu hỏi gợi mở từ cuốn sách “Tuổi trẻ đáng giá bao nhiêu?” của Rosie Nguyễn.

Ngay từ những trang đầu, tác giả đưa người đọc đến với câu hỏi: “Tôi đã học như thế nào?”. Học không chỉ là những kiến thức trong nhà trường, mà còn là đọc sách, tự học, rèn luyện sức khỏe và chủ động khám phá những điều mới mẻ.

Nhưng học thôi chưa đủ.

Kiến thức chỉ thực sự có giá trị khi được đưa vào cuộc sống. Vì vậy, cuốn sách nhắn nhủ người trẻ hãy học đi đôi với hành, bước ra khỏi vùng an toàn, bắt tay vào làm và trải nghiệm để hiểu hơn về khả năng cũng như con đường của chính mình.

Những chuyến đi, những trải nghiệm mới không chỉ giúp chúng ta mở rộng tầm mắt, mà còn là cơ hội để nhìn lại chính mình. Mỗi hành trình đều có thể mang đến một bài học mà không lớp học nào có thể thay thế.

Tuổi trẻ cũng có những lúc hoang mang, thất vọng và nghi ngờ bản thân. Khi ấy, cuốn sách gửi đến người đọc một thông điệp giản dị: hãy kiên trì học hỏi, tích lũy và hoàn thiện bản thân trước khi chờ đợi thành công.

Điều đáng quý là tác giả không đưa ra một công thức cố định cho tuổi trẻ. Những trải nghiệm và lời nhắn nhủ trong sách gợi mở để mỗi người tự suy nghĩ về cách học, cách sống và con đường mình muốn lựa chọn.

Tuổi trẻ chỉ có một lần.

Vậy tuổi trẻ đáng giá bao nhiêu?

Có lẽ, giá trị ấy không nằm ở một con số, mà nằm ở những gì chúng ta học được, những trải nghiệm đã đi qua và những điều tốt đẹp chúng ta tạo nên trong quãng thời gian ấy.`,

        coverImage: "/books/tuoi-tre-dang-gia-bao-nhieu.jpg",
        language: "vi",
        categories: ["Phát triển bản thân", "Kỹ năng sống"],

        readingMode: "full",
        chapters,

        copyright: {
            status: "unverified",
            sourceName: "PDF do người dùng cung cấp",
            notes:
                "Nguồn hiện có chứa Phần 1 và Phần 2; chưa xác minh tính đầy đủ và quyền phân phối.",
        },

        updatedAt: new Date(),
    };

    try {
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