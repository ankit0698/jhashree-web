import type { NextApiRequest, NextApiResponse } from "next";

import { requireBgmiAdmin } from "@/lib/battleofmbi/auth";
import { BgmiError, sendBgmiError } from "@/lib/battleofmbi/errors";
import { listMaps, listMatchHistory } from "@/lib/battleofmbi/server";
import { parseMatchInput } from "@/lib/battleofmbi/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader("Cache-Control", "no-store");
  try {
    const admin = await requireBgmiAdmin(request);

    if (request.method === "GET") {
      const [matches, maps] = await Promise.all([listMatchHistory(), listMaps()]);
      response.status(200).json({ matches, maps });
      return;
    }

    if (request.method === "POST") {
      const input = parseMatchInput(request.body);
      const { data, error } = await getSupabaseAdminClient()
        .from("customs")
        .insert({ ...input, status: "scheduled", created_by_admin: admin.label })
        .select("id")
        .single();
      if (error) throw new BgmiError("Could not host the match.", 500);
      response.status(200).json({ id: data.id });
      return;
    }

    response.setHeader("Allow", "GET, POST");
    response.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    sendBgmiError(error, response);
  }
}
