import type { NextApiRequest, NextApiResponse } from "next";

import { requireBgmiAdmin } from "@/lib/battleofmbi/auth";
import { sendBgmiError } from "@/lib/battleofmbi/errors";
import { cancelMatchAndRefund, retryRefunds } from "@/lib/battleofmbi/payments";
import { getAdminMatchDetail } from "@/lib/battleofmbi/server";

/**
 * POST { action: "cancel" } cancels the match and refunds every paid team.
 * POST { action: "retry" } retries refunds that are pending or failed.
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
    const action = (request.body ?? {}).action === "retry" ? "retry" : "cancel";
    const refunds = action === "retry" ? await retryRefunds(id) : await cancelMatchAndRefund(id);
    response.status(200).json({ refunds, match: await getAdminMatchDetail(id) });
  } catch (error) {
    sendBgmiError(error, response);
  }
}
