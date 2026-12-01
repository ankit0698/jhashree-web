import type { NextApiRequest } from "next";

import { BgmiError } from "@/lib/battleofmbi/errors";
import { AdminAuthenticationError, requireAdmin } from "@/lib/firebase/require-admin";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export type BgmiUser = {
  id: string;
  email: string | null;
  role: "player" | "admin";
};

/**
 * Verifies the Supabase access token the browser sends as
 * `Authorization: Bearer <token>` (Google sign-in session).
 */
export async function requirePlayer(request: NextApiRequest): Promise<BgmiUser> {
  const header = request.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) {
    throw new BgmiError("Sign in with Google to continue.", 401);
  }

  const admin = getSupabaseAdminClient();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) {
    throw new BgmiError("Your session expired. Sign in again.", 401);
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  return {
    id: data.user.id,
    email: data.user.email ?? null,
    role: profile?.role === "admin" ? "admin" : "player",
  };
}

export type BgmiAdmin = {
  uid: string;
  /** Stored in created_by_admin columns. */
  label: string;
};

/**
 * Battle of MBI admins are the website's Firebase admins (same login as /admin).
 * Send the Firebase ID token as `Authorization: Bearer <token>`.
 */
export async function requireBgmiAdmin(request: NextApiRequest): Promise<BgmiAdmin> {
  try {
    const decoded = await requireAdmin(request);
    return { uid: decoded.uid, label: decoded.email ?? decoded.uid };
  } catch (error) {
    if (error instanceof AdminAuthenticationError) {
      throw new BgmiError("Admin sign-in required. Log in at /admin/login.", 401);
    }
    throw error;
  }
}

export function allowMethods(
  request: NextApiRequest,
  methods: string[],
): boolean {
  return methods.includes(request.method ?? "");
}
