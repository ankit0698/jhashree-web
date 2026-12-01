import type { NextApiRequest, NextApiResponse } from "next";

import { requireBgmiAdmin } from "@/lib/battleofmbi/auth";
import { BgmiError, sendBgmiError } from "@/lib/battleofmbi/errors";
import { getAdminMatchDetail, getMatchRow } from "@/lib/battleofmbi/server";
import { parseMatchInput } from "@/lib/battleofmbi/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader("Cache-Control", "no-store");
  try {
    await requireBgmiAdmin(request);
    const id = String(request.query.id);

    if (request.method === "GET") {
      response.status(200).json(await getAdminMatchDetail(id));
      return;
    }

    if (request.method === "PATCH") {
      const current = await getMatchRow(id);
      if (current.status !== "scheduled") {
        throw new BgmiError("Only scheduled matches can be edited.", 409);
      }
      const input = parseMatchInput(request.body);
      const admin = getSupabaseAdminClient();
      const { count } = await admin
        .from("custom_slots")
        .select("id", { count: "exact", head: true })
        .eq("custom_id", id);
      const hasTeams = (count ?? 0) > 0;
      if (hasTeams && input.team_size !== current.team_size) {
        throw new BgmiError("Mode cannot change after teams have registered.", 409);
      }
      if (hasTeams && input.entry_fee_inr !== current.entry_fee_inr) {
        throw new BgmiError("Entry fee cannot change after teams have paid.", 409);
      }
      if (input.max_teams < (count ?? 0)) {
        throw new BgmiError(`${count} teams are already registered; slots cannot go below that.`, 409);
      }
      const { error } = await admin
        .from("customs")
        .update({ ...input, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw new BgmiError("Could not save the match.", 500);
      response.status(200).json(await getAdminMatchDetail(id));
      return;
    }

    response.setHeader("Allow", "GET, PATCH");
    response.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    sendBgmiError(error, response);
  }
}
