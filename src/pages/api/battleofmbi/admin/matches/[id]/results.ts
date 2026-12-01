import type { NextApiRequest, NextApiResponse } from "next";

import { requireBgmiAdmin } from "@/lib/battleofmbi/auth";
import { fromDbError, sendBgmiError } from "@/lib/battleofmbi/errors";
import { getAdminMatchDetail } from "@/lib/battleofmbi/server";
import { parseResultsInput } from "@/lib/battleofmbi/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

/**
 * "Host Winner / Close Match": teams in the order the admin tapped them, with
 * points. Untapped teams show as "Not in Top X". Marks the match completed.
 */
export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }
  try {
    await requireBgmiAdmin(request);
    const id = String(request.query.id);
    const results = parseResultsInput(request.body);
    const { error } = await getSupabaseAdminClient().rpc("bgmi_save_results", {
      p_custom_id: id,
      p_results: results,
    });
    if (error) throw fromDbError(error);
    response.status(200).json(await getAdminMatchDetail(id));
  } catch (error) {
    sendBgmiError(error, response);
  }
}
