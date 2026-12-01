export type TeamSize = "solo" | "duo" | "squad";
export type Perspective = "tpp" | "fpp";
export type MatchDbStatus = "scheduled" | "completed" | "cancelled";

/** What players see, derived from the stored status, close time and capacity. */
export type MatchPhase = "open" | "full" | "closed" | "completed" | "cancelled";

export const TEAM_SIZE_PLAYERS: Record<TeamSize, number> = {
  solo: 1,
  duo: 2,
  squad: 4,
};

export const CLOSE_OFFSETS = [5, 15, 30, 45, 60, 120] as const;
export const MAX_TEAMS_LIMIT = 16;

export type MapInfo = {
  id: string;
  slug: string;
  name: string;
  sizeLabel: string;
  description: string;
  imageUrl: string;
};

export type MatchSummary = {
  id: string;
  title: string;
  map: MapInfo | null;
  teamSize: TeamSize;
  perspective: Perspective;
  advancedRoom: boolean;
  findTeamEnabled: boolean;
  entryFeeInr: number;
  description: string | null;
  scheduledAt: string;
  closesAt: string;
  closeOffsetMinutes: number;
  maxTeams: number;
  filledSlots: number;
  status: MatchDbStatus;
  phase: MatchPhase;
  roomPublished: boolean;
};

export type RosterPlayer = {
  ingameName: string;
  ingameId: string;
  isCaptain: boolean;
};

export type SlotView = {
  id: string;
  teamName: string;
  players: number;
};

export type ResultRow = {
  slotId: string;
  teamName: string;
  placement: number;
  points: number;
};

export type MatchResults = {
  ranked: ResultRow[];
  /** Teams not tapped by the admin: shown as "Not in Top X". */
  unranked: { slotId: string; teamName: string }[];
  topX: number;
};

export type MyRegistration = {
  entryId: string;
  slotId: string;
  slotTeamName: string;
  openForRecruitment: boolean;
  merged: boolean;
  /** My own players before close; the full merged roster after close. */
  roster: RosterPlayer[];
  room: { roomId: string; roomPassword: string } | null;
};

export type PaymentNotice = {
  status: "refund_pending" | "refunded" | "refund_failed";
  reason: string | null;
};

export type MatchDetail = MatchSummary & {
  slots: SlotView[];
  results: MatchResults | null;
};

export type ProfileView = {
  id: string;
  email: string | null;
  role: "player" | "admin";
  teamName: string;
  captainName: string;
  whatsappNumber: string;
  avatarUrl: string | null;
};

export type TeamMemberView = {
  id: string;
  ingameName: string;
  ingameId: string;
  realName: string | null;
  isCaptain: boolean;
  sortOrder: number;
};

export type MeResponse = {
  profile: ProfileView;
  roster: TeamMemberView[];
};

export type LeaderboardRow = {
  profileId: string;
  teamName: string;
  captainName: string;
  matchesPlayed: number;
  wins: number;
  podiums: number;
  points: number;
};

export type BannerView = {
  imageUrl: string;
  caption: string | null;
};

export type AnnouncementView = {
  id: string;
  body: string;
  createdAt: string;
};

export type AdminSlot = {
  id: string;
  teamName: string;
  players: number;
  entries: {
    entryId: string;
    profileId: string;
    teamName: string;
    captainName: string;
    whatsappNumber: string;
    openForRecruitment: boolean;
    paymentStatus: string | null;
    members: RosterPlayer[];
  }[];
};

export type AdminPayment = {
  id: string;
  profileId: string;
  teamName: string;
  amountInr: number;
  status: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  refundReason: string | null;
  createdAt: string;
};

export type AdminMatchDetail = MatchDetail & {
  roomId: string | null;
  roomPassword: string | null;
  mapId: string;
  adminSlots: AdminSlot[];
  payments: AdminPayment[];
};
