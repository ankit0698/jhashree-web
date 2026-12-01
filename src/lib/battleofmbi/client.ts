import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export const BGMI_BASE = "/battleofmbi";
const NEXT_KEY = "bgmi_after_sign_in";

/** Page to return to after Google sign-in (set before redirecting). */
export function takeSignInNext() {
  const next = window.sessionStorage.getItem(NEXT_KEY);
  window.sessionStorage.removeItem(NEXT_KEY);
  return next && next.startsWith(BGMI_BASE) ? next : BGMI_BASE;
}

export function useBgmiSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setReady(true);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback((nextPath?: string) => {
    const next = nextPath ?? window.location.pathname + window.location.search;
    // Keep the callback URL exact (no query) so it matches Supabase's
    // Redirect URLs allow list; remember where to return in this tab instead.
    window.sessionStorage.setItem(NEXT_KEY, next);
    void getSupabaseBrowserClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}${BGMI_BASE}/auth/callback` },
    });
  }, []);

  const signOut = useCallback(async () => {
    await getSupabaseBrowserClient().auth.signOut();
  }, []);

  return { session, ready, signIn, signOut };
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Calls a Battle of MBI API route with the player's Supabase access token. */
export async function bgmiApi<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null } = {},
): Promise<T> {
  let token = options.token;
  if (token === undefined) {
    const { data } = await getSupabaseBrowserClient().auth.getSession();
    token = data.session?.access_token ?? null;
  }
  const response = await fetch(`/api/battleofmbi${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const result = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new ApiError(result.error || "Something went wrong.", response.status);
  }
  return result;
}

type RazorpaySuccess = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayCheckout = new (options: Record<string, unknown>) => {
  open: () => void;
  on: (event: string, handler: (response: { error?: { description?: string } }) => void) => void;
};

// Typed locally: the Roots & Reels form declares its own Window.Razorpay shape.
function razorpayGlobal() {
  return (window as unknown as { Razorpay?: RazorpayCheckout }).Razorpay;
}

export function loadRazorpayCheckout() {
  return new Promise<void>((resolve, reject) => {
    if (razorpayGlobal()) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Razorpay checkout failed to load."));
    document.body.appendChild(script);
  });
}

export async function openRazorpay(options: {
  keyId: string;
  orderId: string;
  amountPaise: number;
  currency: string;
  title: string;
  email?: string | null;
  contact?: string;
}): Promise<RazorpaySuccess> {
  await loadRazorpayCheckout();
  const Checkout = razorpayGlobal();
  if (!Checkout) throw new Error("Razorpay checkout is unavailable.");
  return new Promise((resolve, reject) => {
    const checkout = new Checkout({
      key: options.keyId,
      order_id: options.orderId,
      amount: options.amountPaise,
      currency: options.currency,
      name: "Battle of MBI",
      description: `Slot booking — ${options.title}`,
      prefill: { email: options.email ?? undefined, contact: options.contact },
      notes: { feature: "battleofmbi" },
      theme: { color: "#ff5a1f" },
      handler: (response: RazorpaySuccess) => resolve(response),
      modal: { ondismiss: () => reject(new Error("Payment was cancelled.")) },
    });
    checkout.on("payment.failed", (response) => {
      reject(new Error(response.error?.description || "Payment failed."));
    });
    checkout.open();
  });
}

// Deterministic IST formatting (identical on server and browser → no hydration mismatch).
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function istParts(iso: string) {
  const shifted = new Date(new Date(iso).getTime() + 5.5 * 60 * 60_000);
  return {
    day: shifted.getUTCDate(),
    weekday: DAYS[shifted.getUTCDay()],
    month: MONTHS[shifted.getUTCMonth()],
    year: shifted.getUTCFullYear(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
  };
}

export function formatMatchTime(iso: string) {
  const p = istParts(iso);
  const hour12 = p.hours % 12 || 12;
  const suffix = p.hours < 12 ? "AM" : "PM";
  return `${p.weekday}, ${p.day} ${p.month} · ${hour12}:${String(p.minutes).padStart(2, "0")} ${suffix}`;
}

export function formatDate(iso: string) {
  const p = istParts(iso);
  return `${p.day} ${p.month} ${p.year}`;
}

/** <input type="datetime-local"> value (IST) ⇄ ISO string. */
export function istInputToIso(value: string) {
  return new Date(`${value}:00+05:30`).toISOString();
}

export function isoToIstInput(iso: string) {
  const shifted = new Date(new Date(iso).getTime() + 5.5 * 60 * 60_000);
  return shifted.toISOString().slice(0, 16);
}

export function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Could not read the image."));
    reader.readAsDataURL(file);
  });
}
