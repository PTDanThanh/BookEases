
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function PreferencesPage() {
    const router = useRouter();

    const [categories, setCategories] = useState<string[]>([]);
    const [selected, setSelected] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function loadPreferences() {
            try {
                const response = await fetch("/api/user/preferences", {
                    credentials: "same-origin",
                    cache: "no-store",
                });

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.message ?? "Không thể tải thể loại.");
                }

                if (cancelled) return;

                setCategories(result.categories ?? []);
                setSelected(result.favoriteCategories ?? []);
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Không thể tải thể loại.",
                    );
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        void loadPreferences();

        return () => {
            cancelled = true;
        };
    }, []);

    function toggleCategory(category: string) {
        setSelected((current) =>
            current.includes(category)
                ? current.filter((item) => item !== category)
                : [...current, category],
        );
    }

    async function savePreferences() {
        setSaving(true);
        setError("");

        try {
            const response = await fetch("/api/user/preferences", {
                method: "PATCH",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json",
                    "x-bookease-request": "1",
                },
                body: JSON.stringify({
                    favoriteCategories: selected,
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message ?? "Không thể lưu sở thích.",
                );
            }

            router.replace("/home?recommend=1");
            router.refresh();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Không thể lưu sở thích.",
            );
        } finally {
            setSaving(false);
        }
    }

    if (loading) {
        return <main className="mx-auto max-w-3xl p-8">Đang tải thể loại...</main>;
    }

    return (
        <main className="mx-auto max-w-3xl px-4 py-12">
            <h1 className="text-3xl font-bold text-emerald-800">
                Bạn yêu thích thể loại sách nào?
            </h1>

            <p className="mt-3 text-slate-600">
                Chọn ít nhất 3 thể loại để BookEase có thể gợi ý sách phù hợp với bạn.
            </p>

            {/* <p className="mt-4 text-sm font-medium">
                Đã chọn {selected.length} thể loại
                {selected.length < 3 && " · Cần chọn thêm"}
            </p> */}

            {error && (
                <p role="alert" className="mt-4 text-sm text-red-600">
                    {error}
                </p>
            )}

            {categories.length === 0 ? (
                <p className="mt-6 text-slate-600">
                    Hiện chưa có thể loại sách để lựa chọn.
                </p>
            ) : (
                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {categories.map((category) => {
                        const checked = selected.includes(category);

                        return (
                            <label
                                key={category}
                                className={`
                flex cursor-pointer items-center gap-3
                rounded-xl border p-4 transition-all duration-200
                ${checked
                                        ? "border-emerald-500 bg-emerald-50"
                                        : "border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/50"
                                    }
            `}
                            >
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleCategory(category)}
                                    className="size-4 shrink-0 accent-emerald-700"
                                />

                                {/* [SỬA] Đặt màu chữ rõ ràng */}
                                <span className="text-sm font-medium text-slate-800">
                                    {category}
                                </span>
                            </label>
                        );
                    })}
                </div>
            )}

            <button
                type="button"
                onClick={savePreferences}
                disabled={selected.length < 3 || saving || categories.length === 0}
                className="mt-8 rounded-xl bg-emerald-700 px-6 py-3 font-semibold text-white transition  disabled:cursor-not-allowed disabled:opacity-50">
                {saving ? "Đang lưu..." : "Lưu sở thích và khám phá sách"}
            </button>
        </main>
    );
}
