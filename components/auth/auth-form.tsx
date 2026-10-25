// [GIAI ĐOẠN 1] Chỉ tách phần hiển thị và cấu hình; logic nghiên cứu giữ nguyên.
"use client";
import { useResearchLifecycle } from "./hooks/use-research-lifecycle";
import { useAuthSubmit } from "./hooks/use-auth-submit";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    useEffect,
    useRef,
    useState,
} from "react";
import { LoaderCircle } from "lucide-react";
import { AuthFields } from "./auth-fields";
import { ResearchConsent } from "./research-consent";
import { useAuth } from "@/hooks/use-auth";
import {
    useTaskStudy,
    type StudyAssignment,
} from "@/hooks/use-task-study";
import { AuthHeader } from "./auth-header";
import { AuthFooter } from "./auth-footer";
import { EMPTY_VALUES, primaryClass, type AuthMode as Mode, type Values } from "./lib/auth-form-config";
import {
    getParticipationFlow,
} from "@/lib/research/participation-flow";
import {
    useStudySessionContext,
} from "@/components/research/study-provider";
// [MỚI] Hook hỗ trợ nhập liệu V2.
import { useAuthFieldGuidance } from "./hooks/use-auth-field-guidance";
function getSafeReturnTo() {
    const requestedDestination = new URLSearchParams(
        window.location.search,
    ).get("next");
    if (
        !requestedDestination?.startsWith("/") ||
        requestedDestination.startsWith("//")
    ) {
        return null;
    }
    const target = new URL(requestedDestination, window.location.origin);
    return target.origin === window.location.origin
        ? `${target.pathname}${target.search}${target.hash}`
        : null;
}
//lưu thể loại iu thích
async function hasFavoriteCategories(): Promise<boolean> {
    const response = await fetch("/api/user/preferences", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
    });
    if (!response.ok) {
        throw new Error("Không thể kiểm tra thể loại yêu thích.");
    }
    const result = await response.json();
    return Array.isArray(result.favoriteCategories) &&
        result.favoriteCategories.length >= 3;
}
interface AuthFormProps {
    mode: Mode;
    studyAssignment?: StudyAssignment;
}
export function AuthForm({
    mode,
    studyAssignment,
}: AuthFormProps) {
    const studySession = useStudySessionContext();
    // Chỉ nhận cấu hình nghiên cứu từ StudyProvider,
    // không đọc ver/group/set từ URL.
    const resolvedAssignment: StudyAssignment = studySession
        ? {
            uiVersion: studySession.uiVersion,
            orderGroup: studySession.orderGroup,
            taskSet: studySession.taskSet,
        }
        : {
            uiVersion: studyAssignment?.uiVersion ?? null,
            orderGroup: studyAssignment?.orderGroup ?? null,
            taskSet: studyAssignment?.taskSet ?? null,
        };
    return (
        <AuthFormContent
            key={`${mode}-${studySession?.linkId ?? "ordinary"}`}
            mode={mode}
            studyAssignment={resolvedAssignment}
        />
    );
}
function AuthFormContent({
    mode,
    studyAssignment,
}: AuthFormProps) {
    const auth = useAuth();
    const study = useTaskStudy(mode, studyAssignment);
    const router = useRouter();
    // [MỚI] Phiên nghiên cứu và xác nhận đồng ý từ server.
    const studySession = useStudySessionContext();
    const [values, setValues] = useState<Values>({ ...EMPTY_VALUES });
    const [fields, setFields] = useState<Record<string, string>>({});
    const [showPassword, setShowPassword] = useState(false);
    const [consent, setConsent] = useState(Boolean(studySession?.consented));
    const [consentConfirmed, setConsentConfirmed] = useState(Boolean(studySession?.consented));
    const [confirmingConsent, setConfirmingConsent] = useState(false);
    const [startingOnFocus, setStartingOnFocus] = useState(false);
    const firstFocusStartLock = useRef(false);
    const [ordinary, setOrdinary] = useState(false);
    const [adminLogin, setAdminLogin] = useState(false);
    const [ended, setEnded] = useState(false);
    const [done, setDone] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [controlling, setControlling] = useState(false);
    const [checking, setChecking] = useState(false);
    const [message, setMessage] = useState("");
    //[sửa]
    useEffect(() => {
        if (!done || !auth.user) return;
        // Giữ nguyên luồng chuyển trang của quản trị viên.
        if (auth.user.role === "admin") {
            router.replace("/admin/research");
            router.refresh();
            return;
        }
        // Chỉ chuyển trang sau khi lượt thử đã được đóng cục bộ.
        if (
            submitting ||
            checking ||
            controlling ||
            study.busy ||
            study.active ||
            study.pendingStart
        ) {
            return;
        }
        let cancelled = false;
        async function resolveDestination() {
            try {
                const hasPreferences = await hasFavoriteCategories();
                if (cancelled) return;
                if (!hasPreferences) {
                    router.replace("/preferences");
                    router.refresh();
                    return;
                }
                const returnTo = getSafeReturnTo();
                router.replace(returnTo ?? "/");
                router.refresh();
            } catch {
                if (cancelled) return;
                // Không chặn người dùng sử dụng BookEase nếu API
                // kiểm tra thể loại tạm thời không hoạt động.
                const returnTo = getSafeReturnTo();
                router.replace(returnTo ?? "/");
                router.refresh();
            }
        }
        void resolveDestination();
        return () => {
            cancelled = true;
        };
    }, [
        done,
        auth.user,
        submitting,
        checking,
        controlling,
        study.busy,
        study.active,
        study.pendingStart,
        router,
    ]);
    const actionLock = useRef(false);
    const checkingPromise = useRef<Promise<void> | null>(null);
    const mounted = useRef(true);
    const lastErrorId = useRef<string | null>(null);
    const fieldRefs = useRef<Partial<Record<keyof Values, HTMLInputElement | null>>>({});
    const [authError, setAuthError] = useState("");
    function focusFirstInvalid(errors: Record<string, string>) {
        const order: (keyof Values)[] = mode === "login"
            ? ["email", "password"]
            : ["fullName", "email", "password", "confirmPassword"];
        const first = order.find((key) => Boolean(errors[key]));
        if (!first) return;
        // Focus sau khi React cập nhật thông báo lỗi; không tạo thêm thao tác click.
        requestAnimationFrame(() => fieldRefs.current[first]?.focus());
    }
    const activeStudy = study.active;
    const activeStudyAttemptId = activeStudy?.capability.attemptId;
    const recordBehavior = study.recordBehavior;
    // Tác vụ cũ có thể vẫn được giữ để đồng bộ,
    // nhưng không gắn vào request xác thực mới sau khi đã kết thúc.
    const busy = submitting || controlling;
    const flow = getParticipationFlow({
        enabled: study.enabled,
        hasAttempt: Boolean(activeStudy),
        ordinary,
        ended,
        done,
        uncertain: Boolean(activeStudy?.uncertain),
        pendingStart: study.pendingStart,
        ready: study.ready,
        busy,
        checking,
    });
    // [SỬA] Tách trạng thái nghiên cứu khỏi form thông thường.
    const {
        intro,
        researchActive: flowResearchActive,
        uncertain,
        submitBlocked: flowSubmitBlocked,
    } = flow;
    // [MỚI] Không kích hoạt ghi nhận nghiên cứu khi thiếu phiên hợp lệ.
    const researchActive =
        Boolean(studySession) && !ordinary && !adminLogin && flowResearchActive;
    // [MỚI] Không khóa form thông thường vì trạng thái nghiên cứu.
    const submitBlocked =
        Boolean(studySession) && !ordinary && !adminLogin ? flowSubmitBlocked : false;
    // [MỚI] Xác định phiên nghiên cứu hợp lệ từ StudyProvider.
    const isResearchSession = Boolean(studySession);
    // [MỚI] Áp dụng giao diện nghiên cứu cho cả Login và Register.
    const combinedResearchForm =
        study.enabled &&
        isResearchSession &&
        !ordinary &&
        !ended &&
        !adminLogin;
    // [SỬA] Giữ màn hình giới thiệu chỉ khi thực sự cần.
    const showIntro =
        isResearchSession &&
        study.enabled &&
        intro &&
        !combinedResearchForm;
    function handleChange(field: keyof Values, value: string) {
        setValues((previous) => ({ ...previous, [field]: value }));
        setFields((previous) => ({ ...previous, [field]: "" }));
        if (authError) setAuthError("");
    }
    // [MỚI] Chỉ kích hoạt hỗ trợ sớm cho V2
    // khi người dùng đang tham gia nghiên cứu.
    // [SỬA] Sử dụng optional chaining để tránh lỗi undefined.
    // Chỉ bật hướng dẫn khi có phiên nghiên cứu V2 hợp lệ.
    const enhancedSupport =
        combinedResearchForm &&
        studyAssignment?.uiVersion === "V2";

    // [GIỮ] Hook hướng dẫn nhập liệu.
    const fieldGuidance = useAuthFieldGuidance(
        mode,
        enhancedSupport,
        values,
    );
    // [MỚI] Vòng đời nghiên cứu được quản lý trong hook độc lập.
    const { synchronize, confirmResearchConsent, beginStudyOnFirstFocus, beginStudy, stopStudy } = useResearchLifecycle({
        mode, study, auth, studySession, researchActive, combinedResearchForm,
        consent, consentConfirmed, confirmingConsent, done, ended, activeStudyAttemptId,
        recordBehavior, actionLock, checkingPromise, mounted, firstFocusStartLock,
        fieldRefs, setChecking, setDone, setEnded, setOrdinary, setMessage, setConsent,
        setConsentConfirmed, setConfirmingConsent, setStartingOnFocus, setControlling,
    });
    // [MỚI] Xác thực và ghi nhận sự kiện nghiên cứu được tách riêng.
    const { submit } = useAuthSubmit({
        mode, study, auth, studySession, values, combinedResearchForm, consentConfirmed,
        startingOnFocus, researchActive, submitBlocked, done, adminLogin, actionLock,
        checkingPromise, firstFocusStartLock, lastErrorId, fieldRefs, setMessage, setFields,
        setAuthError, setSubmitting, setDone, focusFirstInvalid, synchronize,
    });
    return (
        <main className="flex min-h-dvh items-center justify-center bg-[#eeece5] px-5 py-12 sm:px-6">
            <section
                aria-labelledby="auth-title"
                aria-busy={busy}
                className="w-full max-w-lg rounded-4xl border border-emerald-100 bg-white p-6 shadow-[0_16px_60px_rgba(6,78,59,0.06)] sm:p-10"
            >
                <AuthHeader mode={mode} showIntro={showIntro} />
                {!study.ready ? (
                    <p role="status" className="mt-7 text-center text-slate-600">
                        Đang chuẩn bị…
                    </p>
                ) : (
                    <>
                        {isResearchSession && study.enabled && mode === "login" && !done && (
                            <button
                                type="button"
                                disabled={busy || checking || study.busy}
                                onClick={() => {
                                    if (adminLogin) {
                                        setAdminLogin(false);
                                        setOrdinary(false);
                                    } else {
                                        setAdminLogin(true);
                                        setOrdinary(true);
                                        setConsent(false);
                                    }
                                }}
                                className="flex justify-center mt-5 min-h-10 mx-auto max-w-5xl rounded-xl cursor-pointer  text-sm font-semibold text-gray-400 hover:text-emerald-800 disabled:opacity-60"
                            >
                                {adminLogin
                                    ? "Quay lại tham gia nghiên cứu"
                                    : "Đăng nhập quyền quản trị"}
                            </button>
                        )}
                        {showIntro && (
                            <div className="mt-7 space-y-5">
                                <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
                                    <p className="text-sm leading-7 text-emerald-950">
                                        Cảm ơn bạn đã tham gia nghiên cứu cải thiện
                                        trải nghiệm sử dụng BookEase.
                                    </p>
                                    <p className="mt-2 text-sm leading-7 text-slate-700">
                                        Trong quá trình trải nghiệm, hệ thống sẽ ghi
                                        nhận thao tác thực hiện nhiệm vụ và câu trả lời
                                        khảo sát để đánh giá mức độ dễ sử dụng.
                                    </p>
                                    <p className="mt-2 text-sm leading-7 text-slate-700">
                                        Bạn có thể dừng tham gia bất cứ lúc nào.
                                    </p>
                                </div>
                                <label className="flex items-start gap-3 text-sm leading-6 text-slate-700">
                                    <input
                                        type="checkbox"
                                        checked={consent}
                                        disabled={busy || checking || study.busy}
                                        onChange={(event) =>
                                            setConsent(event.target.checked)
                                        }
                                        className="mt-1 h-4 w-4 accent-emerald-700"
                                    />
                                    <span>
                                        Tôi đã đọc thông tin và đồng ý tham gia
                                        nghiên cứu trải nghiệm BookEase.
                                    </span>
                                </label>
                                <button
                                    type="button"
                                    disabled={
                                        !consent ||
                                        !study.assignment.uiVersion ||
                                        !study.assignment.orderGroup ||
                                        !study.assignment.taskSet ||
                                        busy ||
                                        checking ||
                                        study.busy
                                    }
                                    onClick={() => void beginStudy()}
                                    className={primaryClass}
                                >
                                    {controlling && (
                                        <LoaderCircle
                                            aria-hidden="true"
                                            className="h-5 w-5 animate-spin"
                                        />
                                    )}
                                    {controlling
                                        ? "Đang chuẩn bị…"
                                        : study.pendingStart
                                            ? "Thử kết nối lại"
                                            : "Bắt đầu trải nghiệm"}
                                </button>
                            </div>
                        )}
                        {!showIntro && !done && (
                            <form
                                noValidate
                                onSubmit={submit}
                                className="mt-7 space-y-5"
                            >
                                {/* [MỚI] Thông tin nghiên cứu và checkbox cùng màn hình đăng ký. */}
                                <ResearchConsent
                                    combinedResearchForm={combinedResearchForm}
                                    consent={consent}
                                    consentConfirmed={consentConfirmed}
                                    confirmingConsent={confirmingConsent}
                                    startingOnFocus={startingOnFocus}
                                    hasActiveStudy={Boolean(study.active)}
                                    onConsentChange={setConsent}
                                    onConfirmConsent={() => void confirmResearchConsent()}
                                />
                                {/* Kiểm tra nền không khóa ô nhập hoặc làm mất focus. */}
                                <fieldset
                                    disabled={busy || startingOnFocus || (combinedResearchForm && !consentConfirmed)}
                                    className="m-0 min-w-0 space-y-5 border-0 p-0"
                                >
                                    <legend className="sr-only">
                                        Thông tin {mode === "login" ? "đăng nhập" : "đăng ký"}
                                    </legend>
                                    <AuthFields
                                        mode={mode}
                                        values={values}
                                        fields={fields}
                                        authError={authError}
                                        showPassword={showPassword}
                                        setShowPassword={setShowPassword}
                                        fieldRefs={fieldRefs}
                                        handleChange={handleChange}

                                        // [MỚI] Hướng dẫn nhập liệu V2.
                                        guidanceFor={fieldGuidance.guidanceFor}
                                        onGuidanceFocus={fieldGuidance.onFocus}
                                        onGuidanceBlur={fieldGuidance.onBlur}

                                        // [GIỮ] Bắt đầu nghiên cứu khi focus lần đầu.
                                        onFirstFocus={(key) => {
                                            if (
                                                combinedResearchForm &&
                                                consentConfirmed &&
                                                !study.active
                                            ) {
                                                void beginStudyOnFirstFocus(key);
                                            }
                                        }}
                                    />
                                </fieldset>
                                <button
                                    type="submit"
                                    disabled={submitBlocked || startingOnFocus || confirmingConsent ||
                                        (combinedResearchForm && (!consentConfirmed || !study.active ||
                                            study.active.status !== "running" || Boolean(study.active.uncertain)))}
                                    className={primaryClass}
                                >
                                    {(submitting || checking) && (
                                        <LoaderCircle
                                            aria-hidden="true"
                                            className="h-5 w-5 animate-spin"
                                        />
                                    )}
                                    {submitting
                                        ? "Đang xử lý…"
                                        : checking
                                            ? "Đang kiểm tra…"
                                            : mode === "login"
                                                ? "Đăng nhập"
                                                : "Tạo tài khoản"}
                                </button>
                            </form>
                        )}
                        {message && (
                            <p
                                role="status"
                                className="mt-5 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-[12px] md:text-sm leading-6 text-emerald-950"
                            >
                                {message}
                            </p>
                        )}
                        {study.enabled && study.notice && (
                            <p
                                role="status"
                                className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-[12px] md:text-sm  leading-6 text-slate-700"
                            >
                                {study.notice}
                            </p>
                        )}
                        {activeStudy && (uncertain || done) && (
                            <div className="mt-4 text-[12px] md:text-sm leading-6 text-slate-600">
                                <p>
                                    {done
                                        ? "Xác thực đã thành công. Đang kiểm tra và đồng bộ dữ liệu nghiên cứu trước khi chuyển trang."
                                        : "Đang xác nhận kết quả trước khi gửi lại. Bạn vẫn có thể chỉnh thông tin trong form."}
                                </p>
                                <button
                                    type="button"
                                    disabled={busy || checking || study.busy}
                                    onClick={() => void synchronize()}
                                    className="mt-2 min-h-11 rounded-xl px-3 text-emerald-700 hover:bg-emerald-50 disabled:opacity-60"
                                >
                                    Thử kiểm tra lại
                                </button>
                            </div>
                        )}
                        {researchActive && !done && (
                            <button
                                type="button"
                                disabled={busy || checking}
                                onClick={() => void stopStudy()}
                                className="mt-4 min-h-11 w-full rounded-xl text-[12px] md:text-sm text-slate-500 hover:bg-slate-50 disabled:opacity-60"
                            >
                                Dừng tham gia
                            </button>
                        )}
                        {done && !activeStudy && !study.pendingStart && (
                            <Link href="/" className={`${primaryClass} mt-6`}>
                                Vào BookEase
                            </Link>
                        )}
                    </>
                )}
                <AuthFooter mode={mode} done={done} researchActive={researchActive} pendingStart={study.pendingStart} />
            </section>
        </main>
    );
}