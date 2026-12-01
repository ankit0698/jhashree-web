import type { NextApiRequest, NextApiResponse } from "next";

import { requireBgmiAdmin } from "@/lib/battleofmbi/auth";
import { BgmiError, sendBgmiError } from "@/lib/battleofmbi/errors";
import { getAdminMatchDetail } from "@/lib/battleofmbi/server";
import { parseRoomInput } from "@/lib/battleofmbi/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

/** Publish Room ID + password; only registered teams can see them. */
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
    const input = parseRoomInput(request.body);
    const { error } = await getSupabaseAdminClient()
      .from("customs")
      .update({
        ...input,
        room_published_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("status", "scheduled");
    if (error) throw new BgmiError("Could not publish the room.", 500);
    response.status(200).json(await getAdminMatchDetail(id));
  } catch (error) {
    sendBgmiError(error, response);
  }
}
