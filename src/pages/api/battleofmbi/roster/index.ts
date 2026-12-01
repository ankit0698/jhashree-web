import type { NextApiRequest, NextApiResponse } from "next";

import { requirePlayer } from "@/lib/battleofmbi/auth";
import { BgmiError, sendBgmiError } from "@/lib/battleofmbi/errors";
import { getMe } from "@/lib/battleofmbi/server";
import { parseMemberInput } from "@/lib/battleofmbi/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

/** Add a player to the signed-in user's saved roster (no size limit). */
export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }

  try {
    const user = await requirePlayer(request);
    const input = parseMemberInput(request.body);
    const admin = getSupabaseAdminClient();

    const { data: existing } = await admin
      .from("team_members")
      .select("id, ingame_id, is_captain, sort_order")
      .eq("profile_id", user.id);
    const roster = existing ?? [];

    if (roster.some((member) => member.ingame_id === input.ingame_id)) {
      throw new BgmiError("This BGMI ID is already in your roster.");
    }

    // The first player becomes captain automatically.
    const makeCaptain = input.is_captain || !roster.some((member) => member.is_captain);
    if (makeCaptain) {
      await admin.from("team_members").update({ is_captain: false }).eq("profile_id", user.id);
    }

    const nextOrder = roster.reduce((max, member) => Math.max(max, member.sort_order), 0) + 1;
    const { error } = await admin.from("team_members").insert({
      ...input,
      is_captain: makeCaptain,
      profile_id: user.id,
      sort_order: nextOrder,
    });
    if (error) throw new BgmiError("Could not add the player.", 500);

    response.status(200).json(await getMe(user));
  } catch (error) {
    sendBgmiError(error, response);
  }
}
