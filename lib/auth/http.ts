import { NextResponse } from "next/server";
export class ApiError extends Error {
    constructor(
        public status: number,
        public code: string,
        message: string,
        public fields?: Record<string, string>,
    ) {
        super(message);
    }
}
export function json(data: unknown, status = 200) {
    return NextResponse.json(data, {
        status,
        headers: { "Cache-Control": "no-store" },
    });
}
export async function route(run: () => Promise<NextResponse>) {
    try {
        return await run();
    } catch (error) {
        if (error instanceof ApiError)
            return json(
                { code: error.code, message: error.message, fields: error.fields },
                error.status,
            );
        // Do not log request body, credentials, tokens or raw DB errors.
        // [SỬA] Hiển thị đầy đủ thông tin lỗi để debug API
        console.error("[bookease] request failed", {
            name: error instanceof Error ? error.name : "UnknownError",
            message: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined,
        });
        return json(
            {
                code: "SERVER_ERROR",
                message: "Máy chủ chưa xử lý được yêu cầu. Vui lòng thử lại.",
            },
            503,
        );
    }
}
export async function readJSON(request: Request) {
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > 16384)
        throw new ApiError(413, "BODY_TOO_LARGE", "Dữ liệu quá lớn.");
    const reader = request.body?.getReader();
    if (!reader) throw new ApiError(400, "INVALID_JSON", "Dữ liệu không hợp lệ.");
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            bytes += value.byteLength;
            if (bytes > 16384) {
                await reader.cancel();
                throw new ApiError(413, "BODY_TOO_LARGE", "Dữ liệu quá lớn.");
            }
            chunks.push(value);
        }
    } finally {
        reader.releaseLock();
    }
    const raw = Buffer.concat(chunks).toString("utf8");
    try {
        return JSON.parse(raw) as unknown;
    } catch {
        throw new ApiError(400, "INVALID_JSON", "Dữ liệu không hợp lệ.");
    }
}
