import { randomUUID } from "node:crypto";
import type { NextApiRequest, NextApiResponse } from "next";

import { requireBgmiAdmin } from "@/lib/battleofmbi/auth";
import { BgmiError, sendBgmiError } from "@/lib/battleofmbi/errors";
import { BANNERS_BUCKET, getActiveBanner } from "@/lib/battleofmbi/server";
import { parseBannerInput } from "@/lib/battleofmbi/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export const config = { api: { bodyParser: { sizeLimit: "6mb" } } };

/** Winner banner: image + text. One active at a time; a new one replaces the old. */
export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader("Cache-Control", "no-store");
  try {
    const user = await requireBgmiAdmin(request);
    const admin = getSupabaseAdminClient();

    if (request.method === "GET") {
      response.status(200).json({ banner: await getActiveBanner() });
      return;
    }

    if (request.method === "POST") {
      const input = parseBannerInput(request.body);
      const path = `battleofmbi/${randomUUID()}.${input.extension}`;
      const { error: uploadError } = await admin.storage
        .from(BANNERS_BUCKET)
        .upload(path, input.buffer, { contentType: input.contentType, upsert: false });
      if (uploadError) throw new BgmiError("Could not upload the image.", 500);

      await admin.from("banners").update({ is_active: false }).eq("is_active", true);
      const { error } = await admin.from("banners").insert({
        image_path: path,
        caption: input.caption,
        is_active: true,
        created_by_admin: user.label,
      });
      if (error) throw new BgmiError("Could not publish the banner.", 500);
      response.status(200).json({ banner: await getActiveBanner() });
      return;
    }

    if (request.method === "DELETE") {
      await admin.from("banners").update({ is_active: false }).eq("is_active", true);
      response.status(200).json({ banner: null });
      return;
    }

    response.setHeader("Allow", "GET, POST, DELETE");
    response.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    sendBgmiError(error, response);
  }
}
