"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Preferences = { categories?: string[]; favoriteCategories?: string[]; message?: string };
export default function StandardPreferences() {
  const router = useRouter();
  const [categories, setCategories] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/user/preferences", { credentials: "same-origin", cache: "no-store", signal: controller.signal })
      .then(async res => { const data = await res.json() as Preferences; if (!res.ok) throw new Error(data.message || "Không tải được sở thích."); return data; })
      .then(data => { if (!controller.signal.aborted) { setCategories(data.categories ?? []); setSelected(data.favoriteCategories ?? []); } })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Có lỗi xảy ra."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  async function save() {
    if (selected.length < 3 || saving) return;
    setSaving(true); setError("");
    try {
      const response = await fetch("/api/user/preferences", { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json", "x-bookease-request": "1" }, body: JSON.stringify({ favoriteCategories: selected }) });
      const payload = await response.json() as Preferences;
      if (!response.ok) throw new Error(payload.message || "Không thể lưu sở thích.");
      router.replace("/home"); router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu sở thích."); }
    finally { setSaving(false); }
  }
  return <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
    <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Chọn thể loại yêu thích</h1>
    <p className="mt-2 text-slate-600">Chọn ít nhất 3 thể loại bạn thích.</p>
    {loading ? <p role="status" className="mt-6">Đang tải...</p> : <>
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      <fieldset className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2"><legend className="sr-only">Các thể loại sách</legend>
        {categories.map(item => <label key={item} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-slate-300 bg-white p-3 text-base">
          <input type="checkbox" className="h-5 w-5 accent-emerald-700" checked={selected.includes(item)} onChange={() => setSelected(current => current.includes(item) ? current.filter(value => value !== item) : [...current, item])} />{item}
        </label>)}
      </fieldset>
      {categories.length === 0 && <p className="mt-4">Hiện chưa có thể loại để lựa chọn.</p>}
      <button type="button" onClick={() => void save()} disabled={selected.length < 3 || saving || categories.length === 0} className="mt-6 min-h-12 w-full rounded-lg bg-emerald-800 px-5 font-semibold text-white disabled:opacity-50 sm:w-auto">{saving ? "Đang lưu..." : "Lưu sở thích"}</button>
    </>}
  </main>;
}
