import axios, { type InternalAxiosRequestConfig } from "axios";
const options = {
    baseURL: "/api",
    withCredentials: true,
    headers: { "X-BookEase-Request": "1", "Content-Type": "application/json" },
    timeout: 15000,
};
export const rawApi = axios.create(options);
export const api = axios.create(options);
let refreshing: Promise<void> | null = null;
async function doRefresh() {
    const run = async () => {
        try {
            await rawApi.post("/auth/refresh", {});
        } catch (error) {
            if (
                axios.isAxiosError(error) &&
                [401, 409].includes(error.response?.status ?? 0)
            ) {
                // Another tab may have rotated its cookie while this request was in flight.
                await new Promise((resolve) => setTimeout(resolve, 250));
                await rawApi.get("/auth/me");
                return;
            }
            throw error;
        }
    };
    if (typeof navigator !== "undefined" && navigator.locks)
        return navigator.locks.request("bookease-auth-refresh", run);
    return run();
}
export function refreshSession() {
    refreshing ??= doRefresh().finally(() => {
        refreshing = null;
    });
    return refreshing;
}
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const config = error.config as
            | (InternalAxiosRequestConfig & { _retried?: boolean })
            | undefined;
        if (error.response?.status !== 401 || !config || config._retried)
            throw error;
        config._retried = true;
        await refreshSession();
        return api.request(config);
    },
);
// Login/register use rawApi: an incorrect password must never trigger refresh.
