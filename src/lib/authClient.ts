// src/lib/authClient.ts
import axios from "axios";

/** Adjust this in .env: VITE_API_BASE_URL=https://api.yourdomain.com */
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "http://localhost:8000";

export type ApiUser = {
  id: number;
  email: string;
  first_name?: string;
  last_name?: string;
};

export type JwtSession = {
  user: ApiUser | null;
  access: string | null;
  refresh: string | null;
};

const ACCESS_KEY = "access_token";
const REFRESH_KEY = "refresh_token";
const USER_KEY = "auth_user";

export function saveSession(user: ApiUser, access: string, refresh: string) {
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getSession(): JwtSession {
  const access = localStorage.getItem(ACCESS_KEY);
  const refresh = localStorage.getItem(REFRESH_KEY);
  const userStr = localStorage.getItem(USER_KEY);
  let user: ApiUser | null = null;
  try {
    user = userStr ? (JSON.parse(userStr) as ApiUser) : null;
  } catch {}
  return { user, access, refresh };
}

export function setAccessToken(token: string) {
  localStorage.setItem(ACCESS_KEY, token);
}

export function getAccessToken() {
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY);
}

/** Axios instance with bearer + refresh on 401 */
export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: false,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token && config.headers) {
    (config.headers as any).Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let waiters: Array<(token: string | null) => void> = [];

function flush(newToken: string | null) {
  waiters.forEach((cb) => cb(newToken));
  waiters = [];
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error?.response?.status === 401 && !original._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          waiters.push((newToken) => {
            if (newToken && original.headers) {
              original.headers.Authorization = `Bearer ${newToken}`;
              resolve(api(original));
            } else {
              reject(error);
            }
          });
        });
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const refresh = getRefreshToken();
        if (!refresh) throw new Error("No refresh token");
        const resp = await axios.post(`${API_BASE_URL}/auth/refresh_token/`, { refresh });
        const newAccess: string | undefined = resp?.data?.access;
        if (!newAccess) throw new Error("No access token in refresh response");
        setAccessToken(newAccess);
        flush(newAccess);
        if (original.headers) original.headers.Authorization = `Bearer ${newAccess}`;
        return api(original);
      } catch (e) {
        flush(null);
        clearSession();
        return Promise.reject(e);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);
