import axios from "axios";
import { getAccessToken, getRefreshToken, setAccessToken, clearSession } from "./token";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "https://dev.crowdora.io/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: false,
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach access token
api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token && config.headers) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (config.headers as any).Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 -> try refresh once
let isRefreshing = false;
let pendingQueue: Array<(token: string | null) => void> = [];

function resolveQueue(newToken: string | null) {
  pendingQueue.forEach((cb) => cb(newToken));
  pendingQueue = [];
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;

    if (error?.response?.status === 401 && !original._retry) {
      if (isRefreshing) {
        // queue while a refresh is in flight
        return new Promise((resolve, reject) => {
          pendingQueue.push((newToken) => {
            if (newToken && original.headers) {
              original.headers.Authorization = `Bearer ${newToken}`;
            }
            // eslint-disable-next-line @typescript-eslint/no-unused-expressions
            newToken ? resolve(api(original)) : reject(error);
          });
        });
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const refresh = getRefreshToken();
        if (!refresh) throw new Error("No refresh token");

        const resp = await axios.post(
          `${API_BASE_URL}/auth/refresh_token/`,
          { refresh },
          { headers: { "Content-Type": "application/json" } }
        );

        // Swagger shows 201 + { access }
        const newAccess: string | undefined = resp?.data?.access;
        if (!newAccess) throw new Error("No access in refresh response");

        setAccessToken(newAccess);
        resolveQueue(newAccess);
        if (original.headers) original.headers.Authorization = `Bearer ${newAccess}`;
        return api(original);
      } catch (e) {
        resolveQueue(null);
        clearSession();
        // Optionally redirect to /auth here if you prefer
        return Promise.reject(e);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;