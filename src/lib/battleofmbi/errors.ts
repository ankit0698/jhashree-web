import type { NextApiResponse } from "next";

export class BgmiError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "BgmiError";
    this.statusCode = statusCode;
  }
}

/** Messages for the P0001 codes raised by the Battle of MBI SQL functions. */
const DB_CODE_MESSAGES: Record<string, string> = {
  BGMI_NOT_FOUND: "This match no longer exists.",
  BGMI_NOT_OPEN: "This match is not open for registration.",
  BGMI_CLOSED: "Registration Closed — See you in the match.",
  BGMI_FULL: "All slots are full. Registration Closed — See you in the match.",
  BGMI_BANNED: "Your account is banned from registering.",
  BGMI_ALREADY_REGISTERED: "Your team is already registered for this match.",
  BGMI_PROFILE_INCOMPLETE: "Add your team name before registering.",
  BGMI_ROSTER_SIZE: "Pick the right number of players for this mode.",
  BGMI_ROSTER_INVALID: "Pick players only from your own roster.",
  BGMI_ROSTER_CAPTAIN: "Your captain must be in the lineup.",
  BGMI_CANCELLED: "This match was cancelled.",
  BGMI_RESULTS_INVALID: "Results contain a team that is not in this match.",
  BGMI_PAYMENT_NOT_FOUND: "No payment is waiting to be confirmed.",
};

export function bgmiMessageFor(code: string | null | undefined) {
  if (!code) return null;
  const key = Object.keys(DB_CODE_MESSAGES).find((name) => code.includes(name));
  return key ? DB_CODE_MESSAGES[key] : null;
}

export function fromDbError(error: { message?: string; code?: string } | null) {
  const message = bgmiMessageFor(error?.message);
  if (message) return new BgmiError(message, 409);
  return new BgmiError("The server could not complete this request.", 500);
}

export function sendBgmiError(error: unknown, response: NextApiResponse) {
  if (error instanceof BgmiError) {
    if (error.statusCode >= 500) console.error("[battleofmbi]", error.message);
    response.status(error.statusCode).json({ error: error.message });
    return;
  }

  if (
    error instanceof Error &&
    error.message.startsWith("Missing required environment variable:")
  ) {
    console.error("[battleofmbi]", error.message);
    response.status(500).json({ error: "The server is not configured." });
    return;
  }

  console.error("[battleofmbi]", error);
  response.status(500).json({ error: "The server could not complete this request." });
}
