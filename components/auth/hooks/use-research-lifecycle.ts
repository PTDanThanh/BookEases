"use client";
import { useEffect, useRef, type Dispatch, type SetStateAction, type RefObject } from "react";
import type { Values, AuthMode } from "../lib/auth-form-config";
import { getTerminalParticipationState } from "@/lib/research/participation-flow";
import { useTaskStudy } from "@/hooks/use-task-study";
import { useAuth } from "@/hooks/use-auth";
import { useStudySessionContext } from "@/components/research/study-provider";

// [MỚI] Chỉ chuyển logic sang hook, giữ nguyên thời điểm start/check/abandon.
interface LifecycleArgs {
 mode: AuthMode;
 study: ReturnType<typeof useTaskStudy>;
 auth: ReturnType<typeof useAuth>;
 studySession: ReturnType<typeof useStudySessionContext>;
 researchActive: boolean;
 combinedResearchForm: boolean;
 consent: boolean;
 consentConfirmed: boolean;
 confirmingConsent: boolean;
 done: boolean;
 ended: boolean;
 activeStudyAttemptId: string | undefined;
 recordBehavior: ReturnType<typeof useTaskStudy>["recordBehavior"];
 actionLock: RefObject<boolean>;
 checkingPromise: RefObject<Promise<void> | null>;
 mounted: RefObject<boolean>;
 firstFocusStartLock: RefObject<boolean>;
 fieldRefs: RefObject<Partial<Record<keyof Values, HTMLInputElement | null>>>;
 setChecking: Dispatch<SetStateAction<boolean>>;
 setDone: Dispatch<SetStateAction<boolean>>;
 setEnded: Dispatch<SetStateAction<boolean>>;
 setOrdinary: Dispatch<SetStateAction<boolean>>;
 setMessage: Dispatch<SetStateAction<string>>;
 setConsent: Dispatch<SetStateAction<boolean>>;
 setConsentConfirmed: Dispatch<SetStateAction<boolean>>;
 setConfirmingConsent: Dispatch<SetStateAction<boolean>>;
 setStartingOnFocus: Dispatch<SetStateAction<boolean>>;
 setControlling: Dispatch<SetStateAction<boolean>>;
}
export function useResearchLifecycle(args: LifecycleArgs) {
 const { mode, study, auth, studySession, researchActive, combinedResearchForm,
 consent, consentConfirmed, confirmingConsent, done, ended, activeStudyAttemptId,
 recordBehavior, actionLock, checkingPromise, mounted, firstFocusStartLock,
 fieldRefs, setChecking, setDone, setEnded, setOrdinary, setMessage, setConsent,
 setConsentConfirmed, setConfirmingConsent, setStartingOnFocus, setControlling } = args;
    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);
    async function synchronize() {
        if (!study.active || actionLock.current) return;
        if (checkingPromise.current) return checkingPromise.current;
        const run = async () => {
            setChecking(true);
            try {
                const result = await study.check();
                if (!mounted.current || !result) return;
                const terminalState = getTerminalParticipationState(result.status);
                if (terminalState.done) {
                    setDone(true);
                    await auth.reload();
                    setMessage(
                        mode === "login"
                            ? "Đăng nhập thành công!"
                            : "Tạo tài khoản thành công!",
                    );
                }
                if (terminalState.ended) {
                    setEnded(true);
                    setOrdinary(true);
                    setMessage(
                        "Lượt trải nghiệm đã kết thúc. Bạn có thể tiếp tục sử dụng form bình thường.",
                    );
                }
                if (terminalState.finished) {
                    if (
                        result.synced &&
                        study.active?.usabilitySubmitted
                    ) {
                        study.complete();
                    }
                }
            } catch {
                if (mounted.current) {
                    setMessage(
                        "Chưa kiểm tra được kết quả. Vui lòng giữ trang và thử lại.",
                    );
                }
            } finally {
                if (mounted.current) setChecking(false);
            }
        };
        const promise = run();
        checkingPromise.current = promise;
        try {
            await promise;
        } finally {
            if (checkingPromise.current === promise) {
                checkingPromise.current = null;
            }
        }
    }
    // Dùng callback mới nhất mà không khởi tạo lại timer sau mỗi lần nhập.
    const pollRef = useRef<() => void>(() => { });
    useEffect(() => {
        pollRef.current = () => {
            if (!study.active || actionLock.current) return;
            const expired =
                Date.now() >= new Date(study.active.deadlineAt).getTime();
            // Không kiểm tra liên tục khi người dùng đang nhập bình thường.
            if (study.active.uncertain || expired || done || ended) {
                void synchronize();
            }
        };
    });
    useEffect(() => {
        if (!study.ready || !activeStudyAttemptId) return;
        pollRef.current();
        const timer = window.setInterval(() => {
            pollRef.current();
        }, 5000);
        const onOnline = () => pollRef.current();
        window.addEventListener("online", onOnline);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener("online", onOnline);
        };
    }, [study.ready, activeStudyAttemptId]);
    useEffect(() => {
        if (!researchActive) return;
        const onPopState = () => {
            void recordBehavior("navigation_back", {
                code: "BROWSER_BACK",
            });
        };
        window.addEventListener("popstate", onPopState);
        return () => window.removeEventListener("popstate", onPopState);
    }, [researchActive, recordBehavior]);
    // [MỚI] Ghi nhận đồng ý trên server, sau đó cập nhật StudyProvider.
    async function confirmResearchConsent() {
        if (!studySession || confirmingConsent || consentConfirmed ||
            actionLock.current || studySession.finished) return;
        setConfirmingConsent(true);
        setMessage("");
        try {
            const response = await fetch("/api/study/consent", {
                method: "POST",
                credentials: "same-origin",
                cache: "no-store",
            });
            if (!response.ok) throw new Error("Không thể xác nhận đồng ý tham gia.");
            const updated = await studySession.refreshSession();
            if (!updated?.consented || updated.finished ||
                updated.linkId !== studySession.linkId) {
                throw new Error("Chưa đồng bộ được trạng thái đồng ý tham gia.");
            }
            setConsentConfirmed(true);
            setConsent(true);
        } catch (error) {
            setConsent(false);
            setConsentConfirmed(false);
            setMessage(error instanceof Error ? error.message :
                "Không thể xác nhận tham gia nghiên cứu.");
        } finally {
            setConfirmingConsent(false);
        }
    }
    // [SỬA] Bắt đầu lượt Login/Register khi focus ô nhập đầu tiên sau khi đồng ý.
    async function beginStudyOnFirstFocus(field: keyof Values) {
        if (!combinedResearchForm || !consentConfirmed || !studySession?.consented ||
            study.active || !study.ready || study.busy || firstFocusStartLock.current || actionLock.current || checkingPromise.current) return;
        firstFocusStartLock.current = true;
        setStartingOnFocus(true);
        setMessage("");
        try {
            // start() sử dụng consent đã được cập nhật trong StudyProvider.
            const capability = await study.start();
            if (!capability) {
                setMessage("Chưa bắt đầu được lượt nghiên cứu. Vui lòng chọn lại ô nhập để thử lại.");
                return;
            }
            // Focus trở lại ô được chọn khi lượt thử đã khởi tạo xong.
            requestAnimationFrame(() => fieldRefs.current[field]?.focus());
        } catch {
            setMessage("Không thể bắt đầu lượt nghiên cứu. Vui lòng thử lại.");
        } finally {
            firstFocusStartLock.current = false;
            setStartingOnFocus(false);
        }
    }
    async function beginStudy() {
        if (
            !consent ||
            !study.enabled ||
            actionLock.current ||
            checkingPromise.current
        ) {
            return;
        }
        actionLock.current = true;
        setControlling(true);
        setMessage("");
        try {
            await study.start();
        } catch {
            setMessage("Chưa kết nối được. Bạn vui lòng thử lại.");
        } finally {
            actionLock.current = false;
            setControlling(false);
        }
    }
    async function stopStudy() {
        if (
            actionLock.current ||
            checkingPromise.current ||
            !researchActive
        ) {
            return;
        }
        actionLock.current = true;
        setControlling(true);
        try {
            await study.abandon();
        } catch {
            setMessage(
                "Chưa xác nhận được việc dừng. Vui lòng giữ trang và thử lại.",
            );
        } finally {
            actionLock.current = false;
            setControlling(false);
        }
        await synchronize();
    }

 return { synchronize, confirmResearchConsent, beginStudyOnFirstFocus, beginStudy, stopStudy };
}
