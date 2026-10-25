import fs from "node:fs/promises";
import path from "node:path";

export async function exportAudioInput(bookSlug, chapters) {
    const audioInputDir = path.join(
        process.cwd(),
        "data",
        "audio-input",
        bookSlug,
    );

    await fs.mkdir(audioInputDir, { recursive: true });

    for (const chapter of chapters) {
        await fs.writeFile(
            path.join(audioInputDir, `${chapter.slug}.html`),
            chapter.content,
            "utf8",
        );
    }

    console.log(`Đã xuất nội dung audio tại: ${audioInputDir}`);
}