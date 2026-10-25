import { requireAdmin } from "@/lib/auth/require-auth";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/auth/http";
import { ResearchDashboard } from "@/components/research/dashboard";
export default async function Page() {
    try { await requireAdmin(); } catch (error) {
        if (error instanceof ApiError && error.status === 401) redirect("/login");
        if (error instanceof ApiError && error.status === 403) return <main><h1>Bạn không có quyền truy cập.</h1></main>;
        throw error;
    }
    return <ResearchDashboard />;
}
