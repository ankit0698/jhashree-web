import type { NextApiRequest, NextApiResponse } from "next";

import { requirePlayer } from "@/lib/battleofmbi/auth";
import { BgmiError, sendBgmiError } from "@/lib/battleofmbi/errors";
import { getMatchRow, isRegistrationClosed } from "@/lib/battleofmbi/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

/** Captain turns off "Open for recruitment" before registration closes. */
export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }
  try {
    const user = await requirePlayer(request);
    const matchId = String((request.body ?? {}).matchId ?? "");
    const match = await getMatchRow(matchId);
    if (match.status !== "scheduled" || isRegistrationClosed(match)) {
      throw new BgmiError("Registration is closed; recruitment can no longer change.", 409);
    }

    const { data, error } = await getSupabaseAdminClient()
      .from("custom_entries")
      .update({ open_for_recruitment: false })
      .eq("custom_id", matchId)
      .eq("profile_id", user.id)
      .select("id")
      .maybeSingle();
    if (error) throw new BgmiError("Could not update recruitment.", 500);
    if (!data) throw new BgmiError("You are not registered for this match.", 404);

    response.status(200).json({ ok: true });
  } catch (error) {
    sendBgmiError(error, response);
  }
}
