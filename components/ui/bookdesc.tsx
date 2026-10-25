"use client";

import { useId, useState } from "react";

interface BookDescriptionProps {
    description: string;
    maxLength?: number;
}

export default function BookDescription({
    description,
    maxLength = 200,
}: BookDescriptionProps) {
    const [expanded, setExpanded] = useState(false);
    const descriptionId = useId();

    const text = description.trim();
    const limit = Math.max(1, Math.floor(maxLength));
    const isLong = text.length > limit;

    // Tránh cắt giữa một từ.
    const preview = text.slice(0, limit);
    const lastSpace = preview.search(/\s+\S*$/);
    const shortened =
        lastSpace > 0 ? preview.slice(0, lastSpace) : preview;

    const visibleText =
        isLong && !expanded ? `${shortened.trimEnd()}…` : text;

    return (
        <div>
            <div
                id={descriptionId}
                className="mt-3 space-y-2 text-base leading-7 text-slate-600"
            >
                {visibleText
                    .split(/\n\s*\n/)
                    .map((paragraph) => paragraph.trim())
                    .filter(Boolean)
                    .map((paragraph, index) => (
                        <p key={index} className="m-0">
                            {paragraph}
                        </p>
                    ))}
            </div>

            {isLong && (
                <button
                    type="button"
                    onClick={() => setExpanded((previous) => !previous)}
                    aria-expanded={expanded}
                    aria-controls={descriptionId}
                    className="mt-2 rounded text-sm font-semibold text-emerald-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
                >
                    {expanded ? "Thu gọn" : "Xem thêm"}
                </button>
            )}
        </div>
    );
}