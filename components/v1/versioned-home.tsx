
"use client";

import Home from "@/app/(main)/home/home";
import StandardBooks from "./standard-books";
import { useStudyVersion } from "@/lib/research/client-version";

export default function VersionedHome() {
    // [GIỮ] Lấy phiên bản giao diện từ hệ thống nghiên cứu
    const version = useStudyVersion();

    // [SỬA] Khi chưa được phân nhóm, hiển thị V2 mặc định.
    // Không tạo hoặc thay đổi assignment nghiên cứu.
    const effectiveVersion = version ?? "V2";

    // [GIỮ] Người tham gia được phân nhóm V1 vẫn sử dụng V1.
    if (effectiveVersion === "V1") {
        return <StandardBooks />;
    }

    // [GIỮ] Người tham gia V2 hoặc người dùng thông thường sử dụng V2.
    return <Home />;
}
