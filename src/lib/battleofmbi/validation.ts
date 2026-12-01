import { BgmiError } from "@/lib/battleofmbi/errors";
import {
  CLOSE_OFFSETS,
  MAX_TEAMS_LIMIT,
  type Perspective,
  type TeamSize,
} from "@/lib/battleofmbi/types";

type Body = Record<string, unknown>;

function asBody(value: unknown): Body {
  return value && typeof value === "object" ? (value as Body) : {};
}

function text(value: unknown, label: string, { min = 1, max = 80 } = {}) {
  const result = typeof value === "string" ? value.trim() : "";
  if (result.length < min) throw new BgmiError(`${label} is required.`);
  if (result.length > max) throw new BgmiError(`${label} is too long (max ${max}).`);
  return result;
}

export function parseProfileInput(raw: unknown) {
  const body = asBody(raw);
  const whatsapp = text(body.whatsappNumber, "Contact number", { max: 15 }).replace(/[\s-]/g, "");
  if (!/^(\+91)?[6-9]\d{9}$/.test(whatsapp)) {
    throw new BgmiError("Enter a valid 10-digit Indian mobile number.");
  }
  return {
    team_name: text(body.teamName, "Team name", { max: 40 }),
    captain_name: text(body.captainName, "Captain name", { max: 40 }),
    whatsapp_number: whatsapp,
  };
}

export function parseMemberInput(raw: unknown) {
  const body = asBody(raw);
  const ingameId = text(body.ingameId, "BGMI character ID", { max: 20 });
  if (!/^\d{5,15}$/.test(ingameId)) {
    throw new BgmiError("BGMI character ID must be 5–15 digits.");
  }
  const realName = typeof body.realName === "string" ? body.realName.trim().slice(0, 60) : "";
  return {
    ingame_name: text(body.ingameName, "In-game name (IGN)", { max: 32 }),
    ingame_id: ingameId,
    real_name: realName || null,
    is_captain: body.isCaptain === true,
  };
}

const TEAM_SIZES: TeamSize[] = ["solo", "duo", "squad"];
const PERSPECTIVES: Perspective[] = ["tpp", "fpp"];

/** Admin "Host Match" form. scheduledAt is an ISO string (browser converts IST). */
export function parseMatchInput(raw: unknown) {
  const body = asBody(raw);
  const teamSize = body.teamSize as TeamSize;
  if (!TEAM_SIZES.includes(teamSize)) throw new BgmiError("Choose Solo, Duo or Squad.");
  const perspective = body.perspective as Perspective;
  if (!PERSPECTIVES.includes(perspective)) throw new BgmiError("Choose TPP or FPP.");

  const scheduledAt = new Date(String(body.scheduledAt ?? ""));
  if (Number.isNaN(scheduledAt.getTime())) throw new BgmiError("Choose the match start time.");

  const offset = Number(body.registrationClosesMinutes);
  if (!(CLOSE_OFFSETS as readonly number[]).includes(offset)) {
    throw new BgmiError("Choose when registration closes.");
  }

  const fee = Number(body.entryFeeInr);
  if (!Number.isInteger(fee) || fee < 1 || fee > 100000) {
    throw new BgmiError("Entry fee must be a whole rupee amount (₹1 or more).");
  }

  const maxTeams = Number(body.maxTeams);
  if (!Number.isInteger(maxTeams) || maxTeams < 1 || maxTeams > MAX_TEAMS_LIMIT) {
    throw new BgmiError(`Total slots must be between 1 and ${MAX_TEAMS_LIMIT}.`);
  }

  const mapId = typeof body.mapId === "string" ? body.mapId : "";
  if (!mapId) throw new BgmiError("Choose a map.");

  const description = typeof body.description === "string" ? body.description.trim().slice(0, 2000) : "";

  return {
    title: text(body.title, "Match name", { max: 80 }),
    map_id: mapId,
    team_size: teamSize,
    find_team_enabled: teamSize !== "solo" && body.findTeamEnabled === true,
    entry_fee_inr: fee,
    perspective,
    advanced_room: body.advancedRoom === true,
    description: description || null,
    scheduled_at: scheduledAt.toISOString(),
    registration_closes_minutes: offset,
    max_teams: maxTeams,
  };
}

export function parseRoomInput(raw: unknown) {
  const body = asBody(raw);
  return {
    room_id: text(body.roomId, "Room ID", { max: 30 }),
    room_password: text(body.roomPassword, "Room password", { max: 30 }),
  };
}

export function parseResultsInput(raw: unknown) {
  const body = asBody(raw);
  const results = Array.isArray(body.results) ? body.results : [];
  if (results.length === 0) throw new BgmiError("Tap at least one team to rank.");
  const seen = new Set<string>();
  return results.map((item) => {
    const row = asBody(item);
    const slotId = typeof row.slotId === "string" ? row.slotId : "";
    if (!slotId || seen.has(slotId)) throw new BgmiError("Each team can be ranked once.");
    seen.add(slotId);
    const points = Number(row.points ?? 0);
    if (!Number.isInteger(points) || points < 0 || points > 9999) {
      throw new BgmiError("Points must be a whole number between 0 and 9999.");
    }
    return { slot_id: slotId, points };
  });
}

export function parseAnnouncementInput(raw: unknown) {
  return text(asBody(raw).body, "Announcement", { max: 600 });
}

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function parseBannerInput(raw: unknown) {
  const body = asBody(raw);
  const contentType = String(body.contentType ?? "");
  const extension = IMAGE_TYPES[contentType];
  if (!extension) throw new BgmiError("Upload a JPG, PNG or WEBP image.");
  const base64 = String(body.imageBase64 ?? "");
  const buffer = Buffer.from(base64, "base64");
  if (buffer.length < 100) throw new BgmiError("Upload the winner image.");
  if (buffer.length > 4 * 1024 * 1024) throw new BgmiError("Image must be under 4 MB.");
  const caption = typeof body.caption === "string" ? body.caption.trim().slice(0, 200) : "";
  if (!caption) throw new BgmiError("Add the banner text.");
  return { buffer, contentType, extension, caption };
}
