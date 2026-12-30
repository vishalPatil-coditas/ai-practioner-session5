"use client";

import { useEffect } from "react";

const HOUR_MS = 60 * 60 * 1000;

/**
 * Extends the session while the app is in use. Only this call can renew the cookie, because
 * pages cannot set one while rendering.
 */
export function SessionRefresh() {
  useEffect(() => {
    const refresh = () => void fetch("/api/auth/get-session").catch(() => {});
    refresh();
    const timer = setInterval(refresh, HOUR_MS);
    return () => clearInterval(timer);
  }, []);
  return null;
}
