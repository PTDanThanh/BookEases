"use client";

import axios from "axios";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { usePathname } from "next/navigation";
import { rawApi } from "@/lib/axios";
import {
    clearPendingUsabilitySurvey,
    readPendingUsabilitySurvey,
    researchDeepActionEventName,
    savePendingUsabilitySurvey,
    usabilitySurveyChangeEventName,
    type PendingUsabilitySurvey,
} from "@/lib/research/usability-pending";
import { useAuth } from "@/hooks/use-auth";
import {
    UsabilitySurvey,
    type SurveyPayload,
} from "./usability-survey";

const MOBILE_BREAKPOINT = "(min-width: 640px)";
const MOBILE_NOTE_DURATION = 10_000;

function isDeepExperiencePath(pathname: string) {
    return pathname === "/save" || /^\/books\/[^/]+\/read\/[^/]+/.test(pathname);
}

export function UsabilityPrompt() {
    const pathname = usePathname();
    const auth = useAuth();

    const [pending, setPending] = useState<PendingUsabilitySurvey | null>(null);
    const [eligible, setEligible] = useState(false);
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [thankYou, setThankYou] = useState(false);
    const [seconds, setSeconds] = useState(0);
    const activeSeconds = useRef(0);

    // [MỚI] null trước khi xác định kích thước, tránh chớp giao diện mobile trên desktop.
    const [isDesktop, setIsDesktop] = useState<boolean | null>(null);
    // [SỬA] Chỉ thu gọn khi người dùng chủ động yêu cầu.
    const [invitationCollapsed, setInvitationCollapsed] = useState(false);
    const [mobileInvitationRequested, setMobileInvitationRequested] = useState(false);
    const [panelHidden, setPanelHidden] = useState(false);
    const [showMobileNote, setShowMobileNote] = useState(false);
    const noteShownForAttempt = useRef<string | null>(null);

    const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
    const panelRef = useRef<HTMLElement | null>(null);
    const dragRef = useRef<{
        pointerId: number;
        startX: number;
        startY: number;
        originX: number;
        originY: number;
    } | null>(null);
    const pendingRef = useRef<PendingUsabilitySurvey | null>(null);

    // [MỚI] Theo dõi breakpoint Tailwind sm.
    useEffect(() => {
        const query = window.matchMedia(MOBILE_BREAKPOINT);
        const update = () => {
            setIsDesktop(query.matches);
            // [SỬA] Không giữ tọa độ desktop khi chuyển sang mobile.
            if (!query.matches) setPosition(null);
        };
        update();
        query.addEventListener("change", update);
        return () => query.removeEventListener("change", update);
    }, []);

    // [SỬA] Chỉ đọc pending một lần cho mỗi sự kiện cập nhật.
    useEffect(() => {
        const load = () => {
            try {
                const restored = readPendingUsabilitySurvey();
                const previousId = pendingRef.current?.capability.attemptId;
                const nextId = restored?.capability.attemptId;
                pendingRef.current = restored;
                setPending(restored);
                setEligible(Boolean(restored?.trigger));

                if (previousId !== nextId) {
                    // [MỚI] Lượt khảo sát mới được phép hiện lời mời lại.
                    setInvitationCollapsed(false);
                    setMobileInvitationRequested(false);
                    setPanelHidden(false);
                    setOpen(false);
                    setPosition(null);
                    setShowMobileNote(false);
                    activeSeconds.current = 0;
                    setSeconds(0);
                }
            } catch (error) {
                console.error("Unable to restore pending usability survey.", error);
            }
        };
        load();
        const eventName = usabilitySurveyChangeEventName();
        window.addEventListener(eventName, load);
        return () => window.removeEventListener(eventName, load);
    }, []);

    const activate = useCallback((trigger: "reading" | "favorites" | "active_2m") => {
        const current = pendingRef.current;
        if (!current) return;
        if (current.trigger) {
            setEligible(true);
            return;
        }
        const updated = { ...current, trigger };
        savePendingUsabilitySurvey(updated);
        pendingRef.current = updated;
        setPending(updated);
        setEligible(true);
    }, []);

    // [GIỮ] Đếm thời gian sử dụng thực tế, chỉ khi tab đang hiển thị.
    useEffect(() => {
        if (!pending || !auth.user || auth.user.role === "admin" ||
            pathname === "/login" || pathname === "/register") return;

        const timer = window.setInterval(() => {
            if (document.visibilityState !== "visible") return;
            activeSeconds.current += 1;
            setSeconds(activeSeconds.current);
            if (activeSeconds.current >= 120) activate("active_2m");
        }, 1000);
        return () => window.clearInterval(timer);
    }, [pending?.capability.attemptId, auth.user?.id, auth.user?.role, pathname, activate]);

    // [GIỮ] Kích hoạt khi vào trang đọc hoặc sách đã lưu.
    useEffect(() => {
        if (pending && auth.user && auth.user.role !== "admin" &&
            pathname !== "/login" && pathname !== "/register" &&
            isDeepExperiencePath(pathname)) {
            activate(pathname === "/save" ? "favorites" : "reading");
        }
    }, [pending?.capability.attemptId, auth.user?.id, auth.user?.role, pathname, activate]);

    // [GIỮ] Kích hoạt từ hành động đọc/lưu sách được phát qua custom event.
    useEffect(() => {
        const onDeepAction = (event: Event) => {
            if (!pendingRef.current || !auth.user || auth.user.role === "admin" ||
                pathname === "/login" || pathname === "/register") return;
            const trigger = (event as CustomEvent<"reading" | "favorites">).detail;
            if (trigger === "reading" || trigger === "favorites") activate(trigger);
        };
        const eventName = researchDeepActionEventName();
        window.addEventListener(eventName, onDeepAction);
        return () => window.removeEventListener(eventName, onDeepAction);
    }, [auth.user?.id, auth.user?.role, pathname, activate]);

    // [MỚI] Mobile: ghi chú chỉ hiện 10 giây, một lần cho mỗi lượt khảo sát.
    useEffect(() => {
        const attemptId = pending?.capability.attemptId;
        if (!attemptId || !eligible || isDesktop !== false || !auth.user ||
            auth.user.role === "admin" || pathname === "/login" ||
            pathname === "/register" || noteShownForAttempt.current === attemptId) return;

        noteShownForAttempt.current = attemptId;
        setShowMobileNote(true);
        const timer = window.setTimeout(() => setShowMobileNote(false), MOBILE_NOTE_DURATION);
        return () => window.clearTimeout(timer);
    }, [pending?.capability.attemptId, eligible, isDesktop, auth.user?.id, auth.user?.role, pathname]);

    const clampPosition = useCallback((x: number, y: number) => {
        const width = panelRef.current?.offsetWidth ?? 400;
        const height = panelRef.current?.offsetHeight ?? 200;
        return {
            x: Math.max(0, Math.min(x, Math.max(0, window.innerWidth - width))),
            y: Math.max(0, Math.min(y, Math.max(0, window.innerHeight - height))),
        };
    }, []);

    // [SỬA] Chỉ cho kéo trên desktop và chỉ từ thanh kéo.
    function handleDragStart(event: ReactPointerEvent<HTMLDivElement>) {
        if (isDesktop !== true || event.button !== 0) return;
        const rect = panelRef.current?.getBoundingClientRect();
        if (!rect) return;
        dragRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            originX: rect.left,
            originY: rect.top,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    function handleDragMove(event: ReactPointerEvent<HTMLDivElement>) {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;
        setPosition(clampPosition(
            drag.originX + event.clientX - drag.startX,
            drag.originY + event.clientY - drag.startY,
        ));
    }

    function handleDragEnd(event: ReactPointerEvent<HTMLDivElement>) {
        if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    }

    // [MỚI] Giữ khung trong màn hình khi thay đổi kích thước cửa sổ.
    useEffect(() => {
        if (!position || isDesktop !== true) return;
        const update = () => setPosition((current) => current ? clampPosition(current.x, current.y) : null);
        window.addEventListener("resize", update);
        return () => window.removeEventListener("resize", update);
    }, [position !== null, isDesktop, clampPosition]);


    async function submit({
        ageGroup,
        answers,
    }: SurveyPayload) {
        if (!pending || saving) return;

        // [MỚI] Kiểm tra nhóm tuổi trước khi gửi.
        if (
            !["18-24", "25-34", "35-44", "45+"].includes(ageGroup)
        ) {
            throw new Error("Nhóm tuổi không hợp lệ.");
        }

        // [GIỮ] Chỉ sử dụng 10 câu SUS để tính điểm.
        if (
            answers.length !== 10 ||
            answers.some(
                (answer) =>
                    !Number.isInteger(answer) ||
                    answer < 1 ||
                    answer > 5
            )
        ) {
            throw new Error("Câu trả lời SUS không hợp lệ.");
        }

        setSaving(true);

        try {
            const { data } = await rawApi.post<{
                accepted: boolean;
            }>(
                "/research/usability",
                {
                    // [GIỮ] Capability xác nhận lượt khảo sát.
                    capability: pending.capability,

                    // [GIỮ] Mảng đúng 10 câu SUS.
                    answers,

                    // [MỚI] Nhóm tuổi để lưu và xuất Excel.
                    ageGroup,

                    // [GIỮ] Trigger thực tế của người tham gia.
                    trigger: pending.trigger ?? "active_2m",
                },
            );

            if (!data.accepted) {
                throw new Error(
                    "Server did not accept the usability response."
                );
            }

            // [GIỮ] Xóa khảo sát chờ sau khi gửi thành công.
            clearPendingUsabilitySurvey();

            pendingRef.current = null;
            setPending(null);
            setOpen(false);

            // [GIỮ] Hiển thị thông báo cảm ơn.
            setThankYou(true);

            window.setTimeout(
                () => setThankYou(false),
                5000
            );
        } catch (error) {
            if (axios.isAxiosError(error)) {
                throw error;
            }

            throw new Error(
                error instanceof Error
                    ? error.message
                    : "Chưa xác nhận được phản hồi khảo sát. Vui lòng thử lại."
            );
        } finally {
            setSaving(false);
        }
    }


    function saveAnswers(answers: number[]) {
        const current = pendingRef.current;
        if (!current) return;
        const updated = { ...current, answers };
        savePendingUsabilitySurvey(updated);
        pendingRef.current = updated;
        setPending(updated);
    }

    if (!pending && !thankYou) return null;
    if (!auth.user || auth.user.role === "admin" ||
        pathname === "/login" || pathname === "/register" ||
        (!eligible && !thankYou) || isDesktop === null) return null;

    // [GIỮ] Ẩn hoàn toàn thành tab nhỏ bên cạnh màn hình, có thể mở lại.
    if (panelHidden && !thankYou) {
        return (
            <button
                type="button"
                onClick={() => {
                    setPanelHidden(false);
                    setPosition(null);
                }}
                aria-label="Hiện lại khảo sát BookEase"
                title="Hiện khảo sát"
                className="fixed bottom-4 right-0 z-[100] flex h-12 w-11 cursor-pointer items-center justify-center rounded-l-xl bg-emerald-700 text-white shadow-xl transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:bottom-6 sm:h-10 sm:w-9"
            >
                <span aria-hidden="true" className="text-2xl font-bold leading-none">‹</span>
            </button>
        );
    }

    // [SỬA] Desktop: tự mở lời mời; mobile: mặc định chỉ hiện icon.
    const showToast = !open && !thankYou && !invitationCollapsed &&
        (isDesktop === true || mobileInvitationRequested);
    const compact = !open && !thankYou && !showToast;
    const desktopPosition: CSSProperties | undefined = isDesktop && position
        ? { left: position.x, top: position.y, right: "auto", bottom: "auto", transform: "none" }
        : undefined;

    return (
        <aside
            ref={panelRef}
            aria-label="Khảo sát trải nghiệm BookEase"
            className={[
                "fixed bottom-0 right-0 z-[100] w-full",
                "sm:bottom-6 sm:right-6 sm:left-auto",
                compact ? "sm:w-fit" : "sm:w-[min(25rem,calc(100vw-3rem))]",
                "motion-safe:animate-[survey-enter_350ms_ease-out_both]",
            ].join(" ")}
            style={desktopPosition}
        >
            {/* [SỬA] Nút ẩn chỉ có một event handler, không có JSX trong onClick. */}
            {!thankYou && (
                <button
                    type="button"
                    onClick={() => {
                        setPanelHidden(true);
                        setShowMobileNote(false);
                    }}
                    aria-label="Ẩn khảo sát BookEase"
                    title="Ẩn khảo sát"
                    className="
    hidden
    sm:absolute sm:-left-7 sm:top-1 sm:z-20
    sm:flex sm:h-9 sm:w-7
    sm:cursor-pointer sm:items-center sm:justify-center
    sm:rounded-l-lg sm:bg-emerald-700
    sm:text-white sm:shadow-lg
    sm:transition-colors sm:hover:bg-emerald-800
"
                >
                    <span aria-hidden="true" className="text-2xl font-bold leading-none">‹</span>
                </button>
            )}

            {thankYou ? (
                <p role="status" aria-live="polite" className="rounded-t-2xl border border-emerald-200 bg-white p-4 text-sm font-medium text-emerald-900 shadow-xl sm:rounded-2xl">
                    Cảm ơn bạn đã chia sẻ trải nghiệm BookEase.
                </p>
            ) : open ? (
                <div
                    className="max-h-[85dvh] overflow-y-auto overscroll-contain rounded-t-3xl border border-emerald-200 bg-white shadow-2xl sm:max-h-[85vh] sm:rounded-2xl"
                    style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
                >
                    {/* [GIỮ] Thanh kéo khung khảo sát chỉ hoạt động trên desktop. */}
                    <div
                        onPointerDown={handleDragStart}
                        onPointerMove={handleDragMove}
                        onPointerUp={handleDragEnd}
                        onPointerCancel={handleDragEnd}
                        className="hidden cursor-grab select-none px-4 py-2 text-xs font-medium text-emerald-800 active:cursor-grabbing sm:flex sm:touch-none"
                        title="Giữ và kéo để di chuyển khung khảo sát"
                    >
                        <span aria-hidden="true">⠿</span>
                    </div>
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-4">
                        <div>
                            <p className="font-semibold text-emerald-950">Khảo sát trải nghiệm BookEase</p>
                            <p className="mt-1 text-xs leading-5 text-slate-600">
                                Chọn mức từ 1 (hoàn toàn không đồng ý) đến 5 (hoàn toàn đồng ý).
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setOpen(false);
                                setInvitationCollapsed(true);
                                setMobileInvitationRequested(false);
                            }}
                            className="shrink-0 cursor-pointer rounded-lg px-2 py-1 text-sm text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                            aria-label="Thu gọn khảo sát"
                        >
                            Thu gọn
                        </button>
                    </div>
                    <div className="p-3">

                        <UsabilitySurvey
                            uiVersion={pending!.uiVersion}
                            busy={saving}
                            initialAnswers={pending!.answers}
                            onAnswersChange={saveAnswers}
                            onSubmit={submit}
                            presentation="floating"
                        />

                    </div>
                </div>
            ) : showToast ? (
                <section
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                    className="rounded-t-3xl border border-emerald-200 bg-white p-4 shadow-2xl ring-1 ring-emerald-900/5 sm:rounded-2xl"
                >
                    <div
                        onPointerDown={handleDragStart}
                        onPointerMove={handleDragMove}
                        onPointerUp={handleDragEnd}
                        onPointerCancel={handleDragEnd}
                        className="hidden h-4 cursor-grab select-none items-center justify-center text-xs text-emerald-800 active:cursor-grabbing sm:flex sm:touch-none"
                        title="Giữ và kéo để di chuyển lời mời khảo sát"
                    >
                        <span aria-hidden="true">⠿</span>
                    </div>
                    <div className="flex items-start gap-3">
                        <div aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-xl text-emerald-800">♡</div>
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-emerald-950">Chia sẻ trải nghiệm BookEase</p>
                            <p className="mt-1 text-xs leading-5 text-slate-600">
                                Hãy giúp chúng tôi cải thiện trải nghiệm đọc sách bằng cách chia sẻ đánh giá của bạn nhé!
                            </p>
                        </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-500">Khảo sát gồm 11 câu hỏi</span>
                        <div className="flex shrink-0 items-center gap-2">
                            {/* <button
                                type="button"
                                onClick={() => {
                                    setInvitationCollapsed(true);
                                    setMobileInvitationRequested(false);
                                }}
                                className="cursor-pointer rounded-lg px-2 py-2 text-xs text-slate-600 hover:bg-slate-100"
                            >
                                Để sau
                            </button> */}
                            <button
                                type="button"
                                onClick={() => setOpen(true)}
                                className="cursor-pointer rounded-xl bg-emerald-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                            >
                                Đánh giá ngay
                            </button>
                        </div>
                    </div>
                </section>
            ) : (
                <div className="ml-auto flex items-center justify-end gap-2">
                    {/* [MỚI] Ghi chú mobile biến mất sau đúng 10 giây. */}
                    {showMobileNote && !invitationCollapsed && (
                        <div
                            role="status"
                            aria-live="polite"
                            className="max-w-[min(16rem,calc(100vw-5rem))] rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-medium leading-5 text-emerald-900 shadow-lg sm:hidden"
                        >
                            Hãy đánh giá trải nghiệm của bạn nhé!
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={() => {
                            setShowMobileNote(false);
                            // [SỬA] Mobile và desktop đều mở lời mời khi nhấn icon.
                            setInvitationCollapsed(false);
                            if (isDesktop === false) setMobileInvitationRequested(true);
                        }}
                        aria-label="Đánh giá trải nghiệm"
                        title="Đánh giá trải nghiệm"
                        className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-emerald-800 text-white shadow-lg transition hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 sm:h-11 sm:w-auto sm:px-4 sm:py-2 sm:text-sm sm:font-medium"
                    >
                        <span aria-hidden="true" className="text-3xl leading-none sm:text-xl">♡</span>
                        <span className="hidden sm:inline">Đánh giá trải nghiệm</span>
                    </button>
                </div>
            )}
        </aside>
    );
}
