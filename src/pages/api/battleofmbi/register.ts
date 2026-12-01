import type { NextApiRequest, NextApiResponse } from "next";

import { requirePlayer } from "@/lib/battleofmbi/auth";
import { sendBgmiError } from "@/lib/battleofmbi/errors";
import { createRegistrationOrder, parseRegisterInput } from "@/lib/battleofmbi/payments";

/** Starts registration: creates a Razorpay order (or books directly when free). */
export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }
  try {
    const user = await requirePlayer(request);
    const input = parseRegisterInput(request.body);
    response.status(200).json(await createRegistrationOrder(user.id, input));
  } catch (error) {
    sendBgmiError(error, response);
  }
}
