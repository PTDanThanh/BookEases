"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { customAlphabet } from "nanoid";
import { useTaskStudy } from "@/hooks/use-task-study";
import { savePendingUsabilitySurvey } from "@/lib/research/usability-pending";
function Worker({ task }: { task: "login" | "register" }) {
    const study = useTaskStudy(task);
    useEffect(() => {
        let running = false;
        async function tick() {
            if (running || !study.active) return;
            running = true;
            try {
                const result = await study.check();
                if (result && result.status !== "running" && result.synced) {
                    if (
                        result.status === "success" &&
                        !study.active?.usabilitySubmitted &&
                        study.active?.capability &&
                        study.active.uiVersion
                    ) {
                        try {
                            savePendingUsabilitySurvey({
                                capability: study.active.capability,
                                uiVersion: study.active.uiVersion,
                            });
                        } catch (error) {
                            console.error(
                                "Unable to persist pending usability survey.",
                                error,
                            );
                            return;
                        }
                    }
                    study.complete();
                }
            }
            finally { running = false; }
        }
        const timer = setInterval(() => void tick(), 10000);
        return () => clearInterval(timer);
    }, [study.active]);
    return null;
}
export function StudySync() {
    const path = usePathname();
    return <>{path !== "/login" && <Worker task="login" />}{path !== "/register" && <Worker task="register" />}</>;
}
