import type { NextApiRequest, NextApiResponse } from "next";

import { requirePlayer } from "@/lib/battleofmbi/auth";
import { sendBgmiError } from "@/lib/battleofmbi/errors";
import { getMyRegistration } from "@/lib/battleofmbi/server";

/** The signed-in player's registration, room credentials and roster for a match. */
export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }
  try {
    const user = await requirePlayer(request);
    response.status(200).json(await getMyRegistration(String(request.query.id), user.id));
  } catch (error) {
    sendBgmiError(error, response);
  }
}
