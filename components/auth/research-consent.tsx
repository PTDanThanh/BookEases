"use client";
// [TÁCH GIAI ĐOẠN 1B] Checkbox consent giữ nguyên hành vi và CSS.
interface ResearchConsentProps {
    combinedResearchForm: boolean;
    consent: boolean;
    consentConfirmed: boolean;
    confirmingConsent: boolean;
    startingOnFocus: boolean;
    hasActiveStudy: boolean;
    onConsentChange: (value: boolean) => void;
    onConfirmConsent: () => void;
}
export function ResearchConsent({ combinedResearchForm, consent, consentConfirmed, confirmingConsent, startingOnFocus, hasActiveStudy, onConsentChange, onConfirmConsent }: ResearchConsentProps) {
    return <>
        {combinedResearchForm && (
            <div className="space-y-4">
                <label className="flex items-start gap-3 text-[11px] md:text-sm leading-6 text-slate-700">
                    <input
                        type="checkbox"
                        checked={consentConfirmed || consent}
                        disabled={confirmingConsent || consentConfirmed ||
                            startingOnFocus || hasActiveStudy}
                        onChange={(event) => {
                            if (event.target.checked) {
                                onConsentChange(true);
                                onConfirmConsent();
                            } else {
                                onConsentChange(false);
                            }
                        }}
                        className=" mt-1 h-4 w-4 accent-emerald-700"
                    />
                    <span>
                        Đồng ý tham gia nghiên cứu trải nghiệm BookEase.
                    </span>
                </label>
            </div>
        )}
    </>;
}
