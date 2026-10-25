// "use client";

// import { useState } from "react";
// import { useTaskStudy } from "@/hooks/use-task-study";

// const AVAILABLE_GENRES = [
//     { id: "giao-tiep", label: "Giao tiếp" },
//     { id: "ky-nang-song", label: "Kỹ năng sống" },
//     { id: "phat-trien-ban-than", label: "Phát triển bản thân" },
//     { id: "triet-ly-song", label: "Triết lý sống" },
//     { id: "tuoi-hoc-tro", label: "Tuổi học trò" },
//     { id: "tam-linh", label: "Tâm linh" },
//     { id: "tam-ly", label: "Tâm lý" },
//     { id: "tinh-cam", label: "Tình cảm" },
//     { id: "van-hoa", label: "Văn hóa" },
//     { id: "van-hoc-viet-nam", label: "Văn học Việt Nam" }
// ];

// interface ReadingPreferencesProps {
//     participantId: string;
//     cohort: string;
//     onComplete?: () => void;
// }

// export function ReadingPreferencesTask({ participantId, cohort, onComplete }: ReadingPreferencesProps) {
//     const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
//     const [errorMsg, setErrorMsg] = useState("");

//     const { recordBehavior, completeTask } = useTaskStudy({
//         task: "select-preferences",
//         participantId,
//         studyId: `bookease-auth-${cohort}-v2`
//     });

//     const handleToggleGenre = (genreId: string) => {
//         recordBehavior("navigation_back");
//         setSelectedGenres(prev =>
//             prev.includes(genreId) ? prev.filter(id => id !== genreId) : [...prev, genreId]
//         );
//         if (errorMsg) setErrorMsg("");
//     };

//     const handleSubmit = async () => {
//         if (selectedGenres.length < 2) {
//             setErrorMsg("Vui lòng chọn ít nhất 2 thể loại sở thích đọc sách để tiếp tục.");
//             recordBehavior("wrong_action", { details: "selected_too_few_genres" });
//             return;
//         }

//         try {
//             await completeTask({ selectedGenres });
//             if (onComplete) onComplete();
//         } catch (e) {
//             console.error("Lỗi khi lưu sở thích đọc:", e);
//             setErrorMsg("Có lỗi xảy ra, vui lòng thử lại.");
//         }
//     };

//     return (
//         <div className="max-w-md mx-auto p-6 bg-white rounded-xl shadow-md border border-gray-100">
//             <h2 className="text-xl font-bold text-gray-800 mb-2">Chọn Sở Thích Đọc Sách</h2>
//             <p className="text-sm text-gray-600 mb-4">
//                 💡 Nhiệm vụ: Hãy chọn ít nhất 2 thể loại sách bạn quan tâm.
//             </p>

//             <div className="space-y-2 mb-4 max-h-64 overflow-y-auto pr-1">
//                 {AVAILABLE_GENRES.map(genre => {
//                     const isSelected = selectedGenres.includes(genre.id);
//                     return (
//                         <button
//                             key={genre.id}
//                             type="button"
//                             onClick={() => handleToggleGenre(genre.id)}
//                             className={`w-full text-left px-4 py-2.5 rounded-lg border transition-all text-sm ${isSelected
//                                     ? "border-blue-600 bg-blue-50 text-blue-900 font-medium"
//                                     : "border-gray-200 hover:bg-gray-50 text-gray-700"
//                                 }`}
//                         >
//                             {isSelected ? "✅ " : "⬜ "} {genre.label}
//                         </button>
//                     );
//                 })}
//             </div>

//             {errorMsg && (
//                 <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-md">
//                     ⚠️ {errorMsg}
//                 </div>
//             )}

//             <button
//                 type="button"
//                 onClick={handleSubmit}
//                 className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow transition-colors"
//             >
//                 Xác nhận sở thích
//             </button>
//         </div>
//     );
// }