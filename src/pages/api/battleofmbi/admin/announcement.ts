import type { NextApiRequest, NextApiResponse } from "next";

import { requireBgmiAdmin } from "@/lib/battleofmbi/auth";
import { BgmiError, sendBgmiError } from "@/lib/battleofmbi/errors";
import { getActiveAnnouncement } from "@/lib/battleofmbi/server";
import { parseAnnouncementInput } from "@/lib/battleofmbi/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

/** Site-wide announcement shown to every player. One active at a time. */
export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader("Cache-Control", "no-store");
  try {
    const user = await requireBgmiAdmin(request);
    const admin = getSupabaseAdminClient();

    if (request.method === "GET") {
      response.status(200).json({ announcement: await getActiveAnnouncement() });
      return;
    }

    if (request.method === "POST") {
      const body = parseAnnouncementInput(request.body);
      await admin.from("announcements").update({ is_active: false }).eq("is_active", true);
      const { error } = await admin
        .from("announcements")
        .insert({ body, is_active: true, created_by_admin: user.label });
      if (error) throw new BgmiError("Could not publish the announcement.", 500);
      response.status(200).json({ announcement: await getActiveAnnouncement() });
      return;
    }

    if (request.method === "DELETE") {
      await admin.from("announcements").update({ is_active: false }).eq("is_active", true);
      response.status(200).json({ announcement: null });
      return;
    }

    response.setHeader("Allow", "GET, POST, DELETE");
    response.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    sendBgmiError(error, response);
  }
}
