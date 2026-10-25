"use client";
import type { Attempt } from "./dashboard";

type Version = "V1" | "V2";
const metric = (items: Attempt[]) => {
  const completed = items.filter(a => a.status === "success");
  const times = completed.map(a => a.completionTimeSeconds).filter((n): n is number => n !== null);
  return { n: items.length, completed: completed.length, errors: items.reduce((sum,a) => sum + a.errorCount,0),
    time: times.length ? times.reduce((a,b) => a+b,0)/times.length : null,
    usability: items.filter(a => a.usabilityResponse).map(a => a.usabilityResponse!.score) };
};
export function PairedComparison({attempts}: {attempts: Attempt[]}) {
  const grouped = new Map<string, Partial<Record<Version, Attempt[]>>>();
  for (const attempt of attempts) {
    if (!attempt.participantId || !attempt.uiVersion) continue;
    const pair = grouped.get(attempt.participantId) ?? {};
    (pair[attempt.uiVersion] ??= []).push(attempt);
    grouped.set(attempt.participantId, pair);
  }
  const paired = [...grouped.entries()].filter(([,v]) => v.V1?.length && v.V2?.length);
  const columns = (["V1", "V2"] as const).map(version => ({version, ...metric(paired.flatMap(([,v]) => v[version] ?? []))}));
  const fmt = (n: number | null, suffix="") => n === null ? "—" : `${n.toFixed(1)}${suffix}`;
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
    <h2 className="text-lg font-bold">So sánh cùng người tham gia (V1 / V2)</h2>
    <p className="text-sm text-slate-600">{paired.length} người có dữ liệu ở cả hai phiên bản. Chỉ tính người có cặp trong tập dữ liệu đang lọc. Các lượt thử chưa được đánh giá tương đương về tác vụ.</p>
    <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr><th className="p-2">Chỉ số</th>{columns.map(c=><th key={c.version} className="p-2">{c.version}</th>)}</tr></thead><tbody>
      <tr><td className="p-2">Số lượt</td>{columns.map(c=><td key={c.version} className="p-2">{c.n}</td>)}</tr>
      <tr><td className="p-2">Hoàn thành</td>{columns.map(c=><td key={c.version} className="p-2">{c.n ? fmt(100*c.completed/c.n,"%") : "—"}</td>)}</tr>
      <tr><td className="p-2">Số lỗi / lượt</td>{columns.map(c=><td key={c.version} className="p-2">{c.n ? fmt(c.errors/c.n) : "—"}</td>)}</tr>
      <tr><td className="p-2">Thời gian thành công trung bình (giây)</td>{columns.map(c=><td key={c.version} className="p-2">{fmt(c.time)}</td>)}</tr>
      <tr><td className="p-2">SUS trung bình</td>{columns.map(c=><td key={c.version} className="p-2">{c.usability.length ? fmt(c.usability.reduce((a,b)=>a+b,0)/c.usability.length) : "—"}</td>)}</tr>
    </tbody></table></div>
    <p className="text-xs text-amber-700">Lưu ý: Đây là thống kê mô tả trên các lượt thử, chưa phải kiểm định chênh lệch theo cặp ở cấp tác vụ. Không diễn giải như kết quả nghiên cứu cuối cùng.</p>
  </section>;
}
