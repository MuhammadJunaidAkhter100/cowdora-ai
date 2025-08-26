// src/lib/token.ts
export type User = {
  id: number;
  email: string;
  first_name?: string;
  last_name?: string;
};

export type Session = {
  user: User | null;
  access: string | null;
  refresh: string | null;
};

const ACCESS_KEY = "access_token";
const REFRESH_KEY = "refresh_token";
const USER_KEY = "auth_user";

export function saveSession(user: User, access: string, refresh: string) {
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getSession(): Session {
  const access = localStorage.getItem(ACCESS_KEY);
  const refresh = localStorage.getItem(REFRESH_KEY);
  const userStr = localStorage.getItem(USER_KEY);
  let user: User | null = null;
  try {
    user = userStr ? (JSON.parse(userStr) as User) : null;
  } catch {
    user = null;
  }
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
