// src/config/url.ts

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const CALL_BACK = `${SITE_URL}/auth/callback`;

export const LOGIN_URL = "/login";
export const ONBOARDING_SCHOOL_URL = "/onboarding/school";
