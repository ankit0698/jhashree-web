import type { NextApiRequest, NextApiResponse } from "next";

import { requirePlayer } from "@/lib/battleofmbi/auth";
import { BgmiError, sendBgmiError } from "@/lib/battleofmbi/errors";
import { getMe } from "@/lib/battleofmbi/server";
import { parseMemberInput } from "@/lib/battleofmbi/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

/** Edit / make captain / remove a saved roster player. */
export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader("Cache-Control", "no-store");
  try {
    const user = await requirePlayer(request);
    const memberId = String(request.query.id ?? "");
    const admin = getSupabaseAdminClient();

    const { data: member } = await admin
      .from("team_members")
      .select("id, is_captain")
      .eq("id", memberId)
      .eq("profile_id", user.id)
      .maybeSingle();
    if (!member) throw new BgmiError("Player not found in your roster.", 404);

    if (request.method === "PATCH") {
      const input = parseMemberInput(request.body);
      const { data: clash } = await admin
        .from("team_members")
        .select("id")
        .eq("profile_id", user.id)
        .eq("ingame_id", input.ingame_id)
        .neq("id", memberId)
        .maybeSingle();
      if (clash) throw new BgmiError("This BGMI ID is already in your roster.");

      if (input.is_captain && !member.is_captain) {
        await admin.from("team_members").update({ is_captain: false }).eq("profile_id", user.id);
      }
      const { error } = await admin
        .from("team_members")
        .update({ ...input, is_captain: input.is_captain || member.is_captain })
        .eq("id", memberId);
      if (error) throw new BgmiError("Could not update the player.", 500);
      response.status(200).json(await getMe(user));
      return;
    }

    if (request.method === "DELETE") {
      if (member.is_captain) {
        throw new BgmiError("Make another player captain before removing your captain.");
      }
      const { error } = await admin.from("team_members").delete().eq("id", memberId);
      if (error) throw new BgmiError("Could not remove the player.", 500);
      response.status(200).json(await getMe(user));
      return;
    }

    response.setHeader("Allow", "PATCH, DELETE");
    response.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    sendBgmiError(error, response);
  }
}
