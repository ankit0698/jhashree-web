import type { NextApiRequest, NextApiResponse } from "next";

import { requirePlayer } from "@/lib/battleofmbi/auth";
import { BgmiError, sendBgmiError } from "@/lib/battleofmbi/errors";
import { getMe } from "@/lib/battleofmbi/server";
import { parseProfileInput } from "@/lib/battleofmbi/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader("Cache-Control", "no-store");
  try {
    const user = await requirePlayer(request);

    if (request.method === "GET") {
      response.status(200).json(await getMe(user));
      return;
    }

    if (request.method === "PUT") {
      const input = parseProfileInput(request.body);
      const { error } = await getSupabaseAdminClient()
        .from("profiles")
        .update({ ...input, updated_at: new Date().toISOString() })
        .eq("id", user.id);
      if (error) throw new BgmiError("Could not save your profile.", 500);
      response.status(200).json(await getMe(user));
      return;
    }

    response.setHeader("Allow", "GET, PUT");
    response.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    sendBgmiError(error, response);
  }
}
