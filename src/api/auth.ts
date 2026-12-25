import api from "./axiosInstance";

export async function Login(code: string) {
  await api.post("/api/auth/login", { code });
}

export async function Logout() {
  await api.post("/api/auth/logout");
}

export async function WakeBackend() {
  await api.get("/api/wake");
}

export async function GetMe() {
  const res = await api.get<{ userId: string }>("/api/auth/me");
  return res.data.userId;
}

/** `url` is null when the socket is served from this origin. */
export async function getSocketTicket() {
  const res = await api.post<{ ticket: string; url: string | null }>("/api/auth/ws-ticket");
  return res.data;
}
