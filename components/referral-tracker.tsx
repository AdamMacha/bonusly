"use client";

import { useEffect } from "react";

const REFERRAL_COOKIE = "bonusly_ref";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 dní

export function ReferralTracker() {
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const rawRef = params.get("ref")?.trim().toUpperCase();
      if (rawRef && /^[A-Z0-9]{4,16}$/.test(rawRef)) {
        document.cookie = `${REFERRAL_COOKIE}=${encodeURIComponent(rawRef)}; path=/; max-age=${MAX_AGE_SECONDS}; SameSite=Lax`;
      }
    } catch {
      // ignore cookie errors in restricted environments
    }
  }, []);

  return null;
}
