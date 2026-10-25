import { ApiError } from "./http";
// Same-origin-only API. This is CSRF protection, not authentication.
export function requireSameOrigin(request: Request) {
    const configured = process.env.APP_ORIGIN;
    if (!configured) throw new Error("APP_ORIGIN is missing");
    if (
        request.headers.get("origin") !== new URL(configured).origin ||
        request.headers.get("x-bookease-request") !== "1"
    )
        throw new ApiError(403, "CSRF_REJECTED", "Nguồn yêu cầu không hợp lệ.");
    if (
        request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
        "application/json"
    )
        throw new ApiError(
            415,
            "UNSUPPORTED_MEDIA_TYPE",
            "Yêu cầu phải dùng JSON.",
        );
}
