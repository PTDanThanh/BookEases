"use client";

import type { ComponentProps } from "react";

import { useStudyVersion } from "@/lib/research/client-version";
import BookReader from "@/components/ui/book-render";
import StandardBookReader from "./standard-book-reader";

type Props = ComponentProps<typeof BookReader>;

// [MỚI] Điều hướng giao diện đọc theo phiên bản.
// [GIỮ] Dữ liệu và URL của chương sách.
export default function VersionedBookReader(props: Props) {
    const version = useStudyVersion();

    if (version === null) {
        return (
            <div className="p-6 text-center text-slate-600" role="status">
                Đang tải giao diện đọc sách...
            </div>
        );
    }

    if (version === "V1") {
        return <StandardBookReader {...props} />;
    }

    return <BookReader {...props} />;
}