/* eslint-disable @typescript-eslint/no-explicit-any */
import { API_BASE_URL, api, saveSession, clearSession, ApiUser } from "@/lib/authClient";
import axios from "axios";

export async function login(email: string, password: string): Promise<{ error?: string }> {
  try {
    const { data } = await axios.post(`${API_BASE_URL}/auth/login/`, { email, password });
    const user: ApiUser | undefined = data?.user;
    const access: string | undefined = data?.access;
    const refresh: string | undefined = data?.refresh;

    if (!user || !access || !refresh) return { error: "Malformed login response." };
    saveSession(user, access, refresh);
    return {};
  } catch (err: any) {
    const msg = err?.response?.data?.detail || err?.response?.data?.error || "Invalid email or password.";
    return { error: String(msg) };
  }
}

export async function register(email: string, password: string, first = "", last = ""): Promise<{ error?: string }> {
  try {
    const fd = new FormData();
    fd.append("email", email);
    fd.append("password", password);
    fd.append("first_name", first);
    fd.append("last_name", last);

    await axios.post(`${API_BASE_URL}/auth/register/`, fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });

    return {};
  } catch (err: any) {
    const msg = err?.response?.data?.detail || err?.response?.data?.error || "Could not create your account.";
    return { error: String(msg) };
  }
}

export async function me() {
  // Optional helper if you have /me; otherwise remove this.
  return api.get("/me");
}

export async function logout() {
  clearSession();
}
