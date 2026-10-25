"use client";

import type { ReactNode } from "react";

import { useStudyVersion } from "@/lib/research/client-version";

import StandardBookDetail, {
    type StandardBookDetailData,
} from "./standard-book-detail";

interface VersionedBookDetailProps {
    book: StandardBookDetailData;
    children: ReactNode;
}

// [MỚI] Dùng phiên bản đã được phân cho người tham gia.
// [GIỮ] V2 sử dụng giao diện gốc truyền qua children.
export default function VersionedBookDetail({
    book,
    children,
}: VersionedBookDetailProps) {
    const version = useStudyVersion();

    if (version === null) {
        return (
            <main className="p-6" role="status">
                Đang tải...
            </main>
        );
    }

    if (version === "V1") {
        return <StandardBookDetail book={book} />;
    }

    return <>{children}</>;
}