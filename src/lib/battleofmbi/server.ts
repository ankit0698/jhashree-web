import { BgmiError } from "@/lib/battleofmbi/errors";
import {
  TEAM_SIZE_PLAYERS,
  type AdminMatchDetail,
  type AnnouncementView,
  type BannerView,
  type LeaderboardRow,
  type MapInfo,
  type MatchDetail,
  type MatchPhase,
  type MatchResults,
  type MatchSummary,
  type MeResponse,
  type MyRegistration,
  type PaymentNotice,
  type RosterPlayer,
  type TeamSize,
} from "@/lib/battleofmbi/types";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export const BANNERS_BUCKET = "banners";

const MATCH_COLUMNS =
  "id, title, map_id, entry_fee_inr, scheduled_at, room_published_at, max_teams, status, registration_closes_minutes, team_size, perspective, advanced_room, description, find_team_enabled";

type MatchRow = {
  id: string;
  title: string;
  map_id: string;
  entry_fee_inr: number;
  scheduled_at: string;
  room_published_at: string | null;
  max_teams: number;
  status: "scheduled" | "completed" | "cancelled";
  registration_closes_minutes: number;
  team_size: TeamSize;
  perspective: "tpp" | "fpp";
  advanced_room: boolean;
  description: string | null;
  find_team_enabled: boolean;
};

type MapRow = {
  id: string;
  slug: string;
  name: string;
  size_label: string;
  description: string;
  image_asset: string;
};

function db() {
  return getSupabaseAdminClient();
}

/** Map images live in /public/battleofmbi/maps/<slug>.jpg (copied from the app). */
export function mapImageUrl(row: Pick<MapRow, "slug" | "image_asset">) {
  if (/^https?:\/\//.test(row.image_asset)) return row.image_asset;
  const file = row.image_asset.split("/").pop() || `${row.slug}.jpg`;
  return `/battleofmbi/maps/${file}`;
}

function toMap(row: MapRow | undefined): MapInfo | null {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    sizeLabel: row.size_label,
    description: row.description,
    imageUrl: mapImageUrl(row),
  };
}

export function closesAtFor(row: Pick<MatchRow, "scheduled_at" | "registration_closes_minutes">) {
  return new Date(
    new Date(row.scheduled_at).getTime() - row.registration_closes_minutes * 60_000,
  );
}

export function isRegistrationClosed(row: Pick<MatchRow, "scheduled_at" | "registration_closes_minutes">) {
  return Date.now() >= closesAtFor(row).getTime();
}

function phaseFor(row: MatchRow, filled: number): MatchPhase {
  if (row.status === "cancelled") return "cancelled";
  if (row.status === "completed") return "completed";
  if (isRegistrationClosed(row)) return "closed";
  if (filled >= row.max_teams) return "full";
  return "open";
}

export async function listMaps(): Promise<MapInfo[]> {
  const { data, error } = await db()
    .from("maps")
    .select("id, slug, name, size_label, description, image_asset")
    .order("name");
  if (error) throw new BgmiError("Could not load maps.", 500);
  return (data as MapRow[]).map((row) => toMap(row)!);
}

async function slotCounts(matchIds: string[]) {
  const counts = new Map<string, number>();
  if (matchIds.length === 0) return counts;
  const { data, error } = await db()
    .from("custom_slots")
    .select("custom_id")
    .in("custom_id", matchIds);
  if (error) throw new BgmiError("Could not load slots.", 500);
  for (const row of data as { custom_id: string }[]) {
    counts.set(row.custom_id, (counts.get(row.custom_id) ?? 0) + 1);
  }
  return counts;
}

async function summarize(rows: MatchRow[]): Promise<MatchSummary[]> {
  const maps = new Map((await listMaps()).map((map) => [map.id, map]));
  const counts = await slotCounts(rows.map((row) => row.id));
  return rows.map((row) => {
    const filled = counts.get(row.id) ?? 0;
    return {
      id: row.id,
      title: row.title,
      map: maps.get(row.map_id) ?? null,
      teamSize: row.team_size,
      perspective: row.perspective,
      advancedRoom: row.advanced_room,
      findTeamEnabled: row.find_team_enabled && row.team_size !== "solo",
      entryFeeInr: row.entry_fee_inr,
      description: row.description,
      scheduledAt: row.scheduled_at,
      closesAt: closesAtFor(row).toISOString(),
      closeOffsetMinutes: row.registration_closes_minutes,
      maxTeams: row.max_teams,
      filledSlots: filled,
      status: row.status,
      phase: phaseFor(row, filled),
      roomPublished: Boolean(row.room_published_at),
    };
  });
}

export async function getMatchRow(id: string): Promise<MatchRow> {
  const { data, error } = await db()
    .from("customs")
    .select(MATCH_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new BgmiError("Could not load the match.", 500);
  if (!data) throw new BgmiError("This match no longer exists.", 404);
  return data as MatchRow;
}

/** Upcoming + live matches for the lobby page. */
export async function listUpcomingMatches(): Promise<MatchSummary[]> {
  const since = new Date(Date.now() - 6 * 60 * 60_000).toISOString();
  const { data, error } = await db()
    .from("customs")
    .select(MATCH_COLUMNS)
    .eq("status", "scheduled")
    .gte("scheduled_at", since)
    .order("scheduled_at", { ascending: true })
    .limit(50);
  if (error) throw new BgmiError("Could not load matches.", 500);
  return summarize(data as MatchRow[]);
}

/** Every match, newest first, for Match History. */
export async function listMatchHistory(): Promise<MatchSummary[]> {
  const { data, error } = await db()
    .from("customs")
    .select(MATCH_COLUMNS)
    .order("scheduled_at", { ascending: false })
    .limit(200);
  if (error) throw new BgmiError("Could not load match history.", 500);
  return summarize(data as MatchRow[]);
}

type SlotRow = { id: string; team_name: string; created_at: string };

async function slotsWithPlayers(matchId: string) {
  const admin = db();
  const { data: slots, error } = await admin
    .from("custom_slots")
    .select("id, team_name, created_at")
    .eq("custom_id", matchId)
    .order("created_at", { ascending: true });
  if (error) throw new BgmiError("Could not load teams.", 500);

  const { data: entries, error: entriesError } = await admin
    .from("custom_entries")
    .select("id, slot_id, custom_entry_members(id)")
    .eq("custom_id", matchId);
  if (entriesError) throw new BgmiError("Could not load teams.", 500);

  const players = new Map<string, number>();
  for (const entry of entries as { slot_id: string; custom_entry_members: { id: string }[] }[]) {
    players.set(entry.slot_id, (players.get(entry.slot_id) ?? 0) + entry.custom_entry_members.length);
  }
  return (slots as SlotRow[]).map((slot) => ({
    id: slot.id,
    teamName: slot.team_name,
    players: players.get(slot.id) ?? 0,
  }));
}

async function resultsFor(matchId: string, slots: { id: string; teamName: string }[]): Promise<MatchResults | null> {
  const { data, error } = await db()
    .from("custom_results")
    .select("slot_id, placement, points")
    .eq("custom_id", matchId)
    .order("placement", { ascending: true });
  if (error) throw new BgmiError("Could not load results.", 500);
  const rows = data as { slot_id: string; placement: number; points: number }[];
  if (rows.length === 0) return null;

  const names = new Map(slots.map((slot) => [slot.id, slot.teamName]));
  const rankedIds = new Set(rows.map((row) => row.slot_id));
  return {
    ranked: rows.map((row) => ({
      slotId: row.slot_id,
      teamName: names.get(row.slot_id) ?? "Team",
      placement: row.placement,
      points: row.points,
    })),
    unranked: slots
      .filter((slot) => !rankedIds.has(slot.id))
      .map((slot) => ({ slotId: slot.id, teamName: slot.teamName })),
    topX: rows.length,
  };
}

export async function getMatchDetail(id: string): Promise<MatchDetail> {
  const row = await getMatchRow(id);
  const [summary] = await summarize([row]);
  const slots = await slotsWithPlayers(id);
  const results = row.status === "completed" ? await resultsFor(id, slots) : null;
  return { ...summary, filledSlots: slots.length, slots, results };
}

function toRoster(members: { ingame_name: string; ingame_id: string; is_captain: boolean }[]): RosterPlayer[] {
  return members.map((member) => ({
    ingameName: member.ingame_name,
    ingameId: member.ingame_id,
    isCaptain: member.is_captain,
  }));
}

/** The signed-in player's registration for one match, with what they may see. */
export async function getMyRegistration(
  matchId: string,
  profileId: string,
): Promise<{ registration: MyRegistration | null; payment: PaymentNotice | null }> {
  const admin = db();
  const row = await getMatchRow(matchId);

  const { data: entry, error } = await admin
    .from("custom_entries")
    .select("id, slot_id, open_for_recruitment, custom_slots(team_name), custom_entry_members(ingame_name, ingame_id, is_captain)")
    .eq("custom_id", matchId)
    .eq("profile_id", profileId)
    .maybeSingle();
  if (error) throw new BgmiError("Could not load your registration.", 500);

  if (!entry) {
    const { data: payment } = await admin
      .from("custom_payments")
      .select("status, refund_reason")
      .eq("custom_id", matchId)
      .eq("profile_id", profileId)
      .in("status", ["refund_pending", "refunded", "refund_failed"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return {
      registration: null,
      payment: payment
        ? {
            status: payment.status as PaymentNotice["status"],
            reason: payment.refund_reason as string | null,
          }
        : null,
    };
  }

  const typed = entry as unknown as {
    id: string;
    slot_id: string;
    open_for_recruitment: boolean;
    custom_slots: { team_name: string } | null;
    custom_entry_members: { ingame_name: string; ingame_id: string; is_captain: boolean }[];
  };

  const { data: slotEntries } = await admin
    .from("custom_entries")
    .select("id, custom_entry_members(ingame_name, ingame_id, is_captain)")
    .eq("slot_id", typed.slot_id)
    .order("joined_at", { ascending: true });
  const allEntries = (slotEntries ?? []) as unknown as {
    id: string;
    custom_entry_members: { ingame_name: string; ingame_id: string; is_captain: boolean }[];
  }[];

  const closed = isRegistrationClosed(row) || row.status !== "scheduled";
  const roster = closed
    ? toRoster(allEntries.flatMap((item) => item.custom_entry_members))
    : toRoster(typed.custom_entry_members);

  let room: MyRegistration["room"] = null;
  if (row.room_published_at && row.status !== "cancelled") {
    const { data: creds } = await admin
      .from("customs")
      .select("room_id, room_password")
      .eq("id", matchId)
      .maybeSingle();
    if (creds?.room_id) {
      room = { roomId: creds.room_id, roomPassword: creds.room_password ?? "" };
    }
  }

  return {
    registration: {
      entryId: typed.id,
      slotId: typed.slot_id,
      slotTeamName: typed.custom_slots?.team_name ?? "Team",
      openForRecruitment: typed.open_for_recruitment,
      merged: allEntries.length > 1,
      roster,
      room,
    },
    payment: null,
  };
}

export async function getLeaderboard(): Promise<LeaderboardRow[]> {
  const { data, error } = await db()
    .from("team_stats")
    .select("profile_id, custom_matches_played, custom_place_1, custom_place_2, custom_place_3, custom_points, profiles(team_name, captain_name)")
    .gt("custom_matches_played", 0)
    .order("custom_matches_played", { ascending: false })
    .order("custom_points", { ascending: false })
    .limit(100);
  if (error) throw new BgmiError("Could not load the leaderboard.", 500);

  return (data as unknown as {
    profile_id: string;
    custom_matches_played: number;
    custom_place_1: number;
    custom_place_2: number;
    custom_place_3: number;
    custom_points: number;
    profiles: { team_name: string | null; captain_name: string | null } | null;
  }[]).map((row) => ({
    profileId: row.profile_id,
    teamName: row.profiles?.team_name || "Unnamed team",
    captainName: row.profiles?.captain_name || "",
    matchesPlayed: row.custom_matches_played,
    wins: row.custom_place_1,
    podiums: row.custom_place_1 + row.custom_place_2 + row.custom_place_3,
    points: row.custom_points,
  }));
}

export async function getActiveBanner(): Promise<BannerView | null> {
  const admin = db();
  const { data } = await admin
    .from("banners")
    .select("image_path, caption")
    .eq("is_active", true)
    .maybeSingle();
  if (!data) return null;
  const { data: signed } = await admin.storage
    .from(BANNERS_BUCKET)
    .createSignedUrl(data.image_path as string, 60 * 60 * 24);
  if (!signed?.signedUrl) return null;
  return { imageUrl: signed.signedUrl, caption: (data.caption as string | null) ?? null };
}

export async function getActiveAnnouncement(): Promise<AnnouncementView | null> {
  const { data } = await db()
    .from("announcements")
    .select("id, body, created_at")
    .eq("is_active", true)
    .maybeSingle();
  if (!data) return null;
  return { id: data.id as string, body: data.body as string, createdAt: data.created_at as string };
}

export async function getMe(user: { id: string; email: string | null; role: "player" | "admin" }): Promise<MeResponse> {
  const admin = db();
  const [{ data: profile, error }, { data: roster, error: rosterError }] = await Promise.all([
    admin
      .from("profiles")
      .select("team_name, captain_name, whatsapp_number, avatar_url")
      .eq("id", user.id)
      .maybeSingle(),
    admin
      .from("team_members")
      .select("id, ingame_name, ingame_id, real_name, is_captain, sort_order")
      .eq("profile_id", user.id)
      .order("sort_order", { ascending: true }),
  ]);
  if (error || rosterError) throw new BgmiError("Could not load your profile.", 500);
  if (!profile) throw new BgmiError("Your profile is still being created. Refresh in a moment.", 409);

  return {
    profile: {
      id: user.id,
      email: user.email,
      role: user.role,
      teamName: profile.team_name ?? "",
      captainName: profile.captain_name ?? "",
      whatsappNumber: profile.whatsapp_number ?? "",
      avatarUrl: profile.avatar_url ?? null,
    },
    roster: (roster as {
      id: string;
      ingame_name: string;
      ingame_id: string;
      real_name: string | null;
      is_captain: boolean;
      sort_order: number;
    }[]).map((member) => ({
      id: member.id,
      ingameName: member.ingame_name,
      ingameId: member.ingame_id,
      realName: member.real_name,
      isCaptain: member.is_captain,
      sortOrder: member.sort_order,
    })),
  };
}

export async function getAdminMatchDetail(id: string): Promise<AdminMatchDetail> {
  const admin = db();
  const detail = await getMatchDetail(id);
  const { data: creds } = await admin
    .from("customs")
    .select("room_id, room_password, map_id")
    .eq("id", id)
    .single();

  // Admins see results even before the match is marked completed.
  const results = detail.results ?? (await resultsFor(id, detail.slots));

  const { data: entries, error } = await admin
    .from("custom_entries")
    .select("id, slot_id, profile_id, open_for_recruitment, joined_at, custom_payments(status), custom_entry_members(ingame_name, ingame_id, is_captain), profiles(team_name, captain_name, whatsapp_number)")
    .eq("custom_id", id)
    .order("joined_at", { ascending: true });
  if (error) throw new BgmiError("Could not load teams.", 500);

  const typedEntries = entries as unknown as {
    id: string;
    slot_id: string;
    profile_id: string;
    open_for_recruitment: boolean;
    custom_payments: { status: string } | null;
    custom_entry_members: { ingame_name: string; ingame_id: string; is_captain: boolean }[];
    profiles: { team_name: string | null; captain_name: string | null; whatsapp_number: string | null } | null;
  }[];

  const { data: payments } = await admin
    .from("custom_payments")
    .select("id, profile_id, amount_inr, status, razorpay_order_id, razorpay_payment_id, refund_reason, created_at, profiles(team_name)")
    .eq("custom_id", id)
    .neq("status", "created")
    .order("created_at", { ascending: true });

  return {
    ...detail,
    results,
    mapId: creds?.map_id as string,
    roomId: (creds?.room_id as string | null) ?? null,
    roomPassword: (creds?.room_password as string | null) ?? null,
    adminSlots: detail.slots.map((slot) => ({
      ...slot,
      entries: typedEntries
        .filter((entry) => entry.slot_id === slot.id)
        .map((entry) => ({
          entryId: entry.id,
          profileId: entry.profile_id,
          teamName: entry.profiles?.team_name ?? "",
          captainName: entry.profiles?.captain_name ?? "",
          whatsappNumber: entry.profiles?.whatsapp_number ?? "",
          openForRecruitment: entry.open_for_recruitment,
          paymentStatus: entry.custom_payments?.status ?? null,
          members: toRoster(entry.custom_entry_members),
        })),
    })),
    payments: ((payments ?? []) as unknown as {
      id: string;
      profile_id: string;
      amount_inr: number;
      status: string;
      razorpay_order_id: string;
      razorpay_payment_id: string | null;
      refund_reason: string | null;
      created_at: string;
      profiles: { team_name: string | null } | null;
    }[]).map((payment) => ({
      id: payment.id,
      profileId: payment.profile_id,
      teamName: payment.profiles?.team_name ?? "",
      amountInr: payment.amount_inr,
      status: payment.status,
      razorpayOrderId: payment.razorpay_order_id,
      razorpayPaymentId: payment.razorpay_payment_id,
      refundReason: payment.refund_reason,
      createdAt: payment.created_at,
    })),
  };
}

export function playersPerTeam(size: TeamSize) {
  return TEAM_SIZE_PLAYERS[size];
}
