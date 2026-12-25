import axios, { type InternalAxiosRequestConfig } from "axios";
import { logger } from "@/lib/logger";
import { isAuthRejection } from "@/lib/httpErrors";
import { endSession } from "@/lib/session";

// Same origin everywhere: Vite proxies /api in development and preview, and
// vercel.json rewrites it in production. That keeps the session cookies
// first-party on phones too.
const api = axios.create({
  headers: { "Content-Type": "application/json" },
  withCredentials: true,
});

type RetriableRequest = InternalAxiosRequestConfig & { _retried?: boolean };

// A rejected login or refresh is a final answer. Retrying it would loop.
const FINAL = ["/api/auth/login", "/api/auth/refresh"];

let refreshing: Promise<unknown> | null = null;

function refreshSession() {
  refreshing ??= api.post("/api/auth/refresh").finally(() => {
    refreshing = null;
  });
  return refreshing;
}

api.interceptors.response.use(undefined, async (error) => {
  const request = error.config as RetriableRequest | undefined;

  logger.error("HTTP Request Failed", {
    url: request?.url,
    method: request?.method,
    status: error.response?.status,
    message: error.response?.data?.message || error.message,
  });

  if (
    !request ||
    !isAuthRejection(error) ||
    request._retried ||
    FINAL.includes(request.url ?? "")
  ) {
    throw error;
  }

  request._retried = true;
  try {
    await refreshSession();
  } catch (refreshError) {
    if (isAuthRejection(refreshError)) endSession();
    throw refreshError;
  }
  return api(request);
});

export default api;
