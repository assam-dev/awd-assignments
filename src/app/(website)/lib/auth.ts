// Browser side of the login system.
// After a successful login the JWT is kept in localStorage (as the task requires).
// Components read it with useAuth() and re-render when it changes (login, logout, other tab).

import { useSyncExternalStore } from "react";

export const TOKEN_KEY = "auditlens-token";
const USER_KEY = "auditlens-user";

export type AuthUser = { id: string; name: string; email: string; contactNo: string; createdAt: string };
export type AuthState = { ready: boolean; token: string | null; user: AuthUser | null };

const SERVER_STATE: AuthState = { ready: false, token: null, user: null };
let cache: AuthState | null = null;
const listeners = new Set<() => void>();

function read(): AuthState {
  try {
    const token = window.localStorage.getItem(TOKEN_KEY);
    const raw = window.localStorage.getItem(USER_KEY);
    return { ready: true, token: token || null, user: token && raw ? (JSON.parse(raw) as AuthUser) : null };
  } catch {
    return { ready: true, token: null, user: null };
  }
}

function getSnapshot(): AuthState {
  if (typeof window === "undefined") return SERVER_STATE;
  if (!cache) cache = read();
  return cache;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === TOKEN_KEY || e.key === USER_KEY || e.key === null) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function notify() {
  cache = read();
  listeners.forEach((l) => l());
}

export function useAuth(): AuthState {
  return useSyncExternalStore(subscribe, getSnapshot, () => SERVER_STATE);
}

// Called after login: saves the JWT (and the user's details) in localStorage.
export function setSession(token: string, user: AuthUser) {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  notify();
}

export function clearSession() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  notify();
}

/* ------------------------------ API requests ------------------------------ */

export type ApiResponse = {
  ok: boolean;
  status: number; // 0 = the server could not be reached
  data: { message?: string; errors?: Record<string, string>; token?: string; user?: AuthUser };
};

export async function api(path: string, options: { method?: string; body?: unknown; token?: string | null } = {}): Promise<ApiResponse> {
  try {
    const res = await fetch(path, {
      method: options.method ?? (options.body ? "POST" : "GET"),
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { message: "Cannot reach the server. Check your connection and try again." } };
  }
}
