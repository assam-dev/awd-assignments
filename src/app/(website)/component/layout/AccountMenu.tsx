"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearSession, useAuth } from "../../lib/auth";

// "Account" dropdown in the navbar. Changes with the login state.
export default function AccountMenu() {
  const auth = useAuth();
  const router = useRouter();
  const loggedIn = auth.ready && Boolean(auth.token);

  return (
    <div className="group relative">
      <button type="button" className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm">
        {loggedIn && auth.user ? auth.user.name : "Account"}
        <span className="text-xs transition-transform group-hover:rotate-180">▾</span>
      </button>
      <div className="dropdown-menu absolute right-0 top-full z-50 hidden min-w-48 overflow-hidden rounded-lg py-1 shadow-lg group-focus-within:block group-hover:block">
        {loggedIn && auth.user && <p className="px-4 py-2 text-xs opacity-70">{auth.user.email}</p>}
        {loggedIn && (
          <Link href="/dashboard" className="dropdown-link block px-4 py-2 text-sm">
            Dashboard
          </Link>
        )}
        <Link href="/about" className="dropdown-link block px-4 py-2 text-sm">
          About
        </Link>
        {loggedIn ? (
          <button
            type="button"
            className="dropdown-link block w-full px-4 py-2 text-left text-sm font-normal"
            onClick={() => {
              clearSession();
              router.push("/login");
            }}
          >
            Logout
          </button>
        ) : (
          <>
            <Link href="/login" className="dropdown-link block px-4 py-2 text-sm">
              Login
            </Link>
            <Link href="/register" className="dropdown-link block px-4 py-2 text-sm">
              Register
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
