import type { GetServerSideProps } from "next";
import Link from "next/link";
import { useRouter } from "next/router";
import { useCallback, useEffect, useMemo, useState, type ReactElement } from "react";

import s from "@/components/battleofmbi/bgmi.module.css";
import { Countdown, PhaseChip, SlotMeter, modeLabel } from "@/components/battleofmbi/match-ui";
import { BgmiShell, GoogleMark, LoadingBlock, Notice, useBgmi } from "@/components/battleofmbi/shell";
import { BGMI_BASE, bgmiApi, formatMatchTime, openRazorpay } from "@/lib/battleofmbi/client";
import type { CreateOrderResult, ConfirmResult } from "@/lib/battleofmbi/payments";
import { getMatchDetail } from "@/lib/battleofmbi/server";
import {
  TEAM_SIZE_PLAYERS,
  type MatchDetail,
  type MyRegistration,
  type PaymentNotice,
} from "@/lib/battleofmbi/types";

type Props = { match: MatchDetail };

const UUID = /^[0-9a-f-]{36}$/i;

export const getServerSideProps: GetServerSideProps<Props> = async ({ params, res }) => {
  const id = String(params?.id ?? "");
  if (!UUID.test(id)) return { notFound: true };
  try {
    res.setHeader("Cache-Control", "no-store");
    return { props: { match: await getMatchDetail(id) } };
  } catch {
    return { notFound: true };
  }
};

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-l-2 border-[var(--line-hot)] pl-3">
      <p className="text-[0.62rem] uppercase tracking-[0.28em] text-[var(--muted)]">{label}</p>
      <p className={`${s.display} mt-1 text-sm font-bold`}>{value}</p>
    </div>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={`${s.panel} flex w-full items-center justify-between gap-3 px-4 py-3 text-left`}
      onClick={() => {
        void navigator.clipboard.writeText(value).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      <span>
        <span className="block text-[0.62rem] uppercase tracking-[0.28em] text-[var(--muted)]">{label}</span>
        <span className={`${s.display} text-xl font-black text-[var(--hazard)]`}>{value}</span>
      </span>
      <span className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

function RegistrationPanel({ match, onBooked }: { match: MatchDetail; onBooked: () => void }) {
  const { session, ready, me, signIn } = useBgmi();
  const [mine, setMine] = useState<{ registration: MyRegistration | null; payment: PaymentNotice | null } | null>(null);
  const [extraPicks, setExtraPicks] = useState<string[]>([]);
  const [recruit, setRecruit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const size = TEAM_SIZE_PLAYERS[match.teamSize];
  const roster = useMemo(() => me?.roster ?? [], [me]);
  const captain = roster.find((member) => member.isCaptain);
  // The captain is always in the lineup; extra picks fill the rest.
  const selected = useMemo(() => {
    const extras = extraPicks.filter((id) => id !== captain?.id && roster.some((member) => member.id === id));
    return (captain ? [captain.id, ...extras] : extras).slice(0, size);
  }, [captain, extraPicks, roster, size]);
  const token = session?.access_token ?? null;

  const loadMine = useCallback(async () => {
    if (!token) return;
    try {
      setMine(await bgmiApi(`/matches/${match.id}`, { token }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your registration.");
    }
  }, [match.id, token]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    bgmiApi<{ registration: MyRegistration | null; payment: PaymentNotice | null }>(`/matches/${match.id}`, { token })
      .then((result) => active && setMine(result))
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : "Could not load your registration."));
    return () => {
      active = false;
    };
  }, [match.id, token]);

  if (!ready) return <LoadingBlock />;

  if (!session) {
    return (
      <div className="space-y-4">
        <p className="text-[var(--muted)]">Sign in with Google to register your team for this match.</p>
        {match.phase === "open" ? (
          <button type="button" className={s.btn} onClick={() => signIn()}>
            <GoogleMark /> Sign in to register
          </button>
        ) : null}
      </div>
    );
  }

  if (!mine || !me) return <LoadingBlock />;

  const registration = mine.registration;
  if (registration) {
    const closed = match.phase !== "open" && match.phase !== "full";
    return (
      <div className="space-y-5">
        <Notice tone="success">
          ✔ Slot booked for <strong>{registration.slotTeamName}</strong>
          {registration.merged ? " (merged team)" : ""}. See you on the battleground.
        </Notice>

        {registration.room ? (
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-[var(--hazard)]">Room credentials</p>
            <CopyField label="Room ID" value={registration.room.roomId} />
            <CopyField label="Password" value={registration.room.roomPassword} />
          </div>
        ) : (
          <div className={`${s.panel} p-4 text-sm text-[var(--muted)]`}>
            🔒 Room ID & password will appear here once the admin publishes them.
          </div>
        )}

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.3em] text-[var(--muted)]">
            {closed && registration.merged ? "Full roster" : "Your lineup"}
          </p>
          <ul className="space-y-1.5">
            {registration.roster.map((player) => (
              <li key={player.ingameId} className="flex justify-between border-b border-[var(--line)] py-1.5 text-sm">
                <span className="font-semibold">
                  {player.ingameName} {player.isCaptain ? <span className="text-[var(--hazard)]">(C)</span> : null}
                </span>
                <span className="text-[var(--muted)]">{player.ingameId}</span>
              </li>
            ))}
          </ul>
        </div>

        {registration.openForRecruitment && match.phase === "open" ? (
          <div className={`${s.panel} space-y-3 p-4`}>
            <p className="text-sm">
              Your team is <strong className="text-[var(--hot)]">open for recruitment</strong>. Other players may be
              merged into your slot until registration closes.
            </p>
            <button
              type="button"
              className={s.btnGhost}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  await bgmiApi("/recruitment", { method: "POST", body: { matchId: match.id } });
                  await loadMine();
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Could not update recruitment.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Stop recruitment
            </button>
          </div>
        ) : null}
        {error ? <Notice tone="error">{error}</Notice> : null}
      </div>
    );
  }

  if (mine.payment) {
    const text =
      mine.payment.status === "refunded"
        ? "Your payment for this match was refunded."
        : mine.payment.status === "refund_failed"
          ? "We could not book your slot and the automatic refund needs attention. Our team will contact you."
          : "We could not book your slot. Your refund is being processed automatically.";
    return <Notice tone="error">{text}</Notice>;
  }

  if (match.phase !== "open") {
    return (
      <div className={`${s.panelHot} p-6 text-center`}>
        <p className={`${s.display} text-lg font-black`}>
          {match.phase === "cancelled" ? "Match cancelled" : match.phase === "completed" ? "Match over" : "Registration Closed"}
        </p>
        <p className="mt-2 text-[var(--muted)]">
          {match.phase === "cancelled" ? "All paid teams are refunded automatically." : "See you in the match."}
        </p>
      </div>
    );
  }

  const profileReady = Boolean(me.profile.teamName && me.profile.whatsappNumber && captain);
  if (!profileReady) {
    return (
      <div className="space-y-4">
        <Notice>Set up your team name, contact number and at least your captain in My Team before registering.</Notice>
        <Link href={`${BGMI_BASE}/team?next=${encodeURIComponent(`${BGMI_BASE}/match/${match.id}`)}`} className={s.btn}>
          Set up my team ›
        </Link>
      </div>
    );
  }

  const canRecruit = match.findTeamEnabled && selected.length < size;
  const teamComplete = selected.length === size;

  async function register() {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const order = await bgmiApi<CreateOrderResult>("/register", {
        method: "POST",
        body: { matchId: match.id, memberIds: selected, openForRecruitment: canRecruit && recruit },
      });
      if (order.kind === "booked") {
        setSuccess("Slot booked!");
      } else {
        const payment = await openRazorpay({
          keyId: order.keyId,
          orderId: order.orderId,
          amountPaise: order.amountPaise,
          currency: order.currency,
          title: order.matchTitle,
          email: me?.profile.email,
          contact: me?.profile.whatsappNumber,
        });
        const result = await bgmiApi<ConfirmResult>("/verify", {
          method: "POST",
          body: {
            razorpayOrderId: payment.razorpay_order_id,
            razorpayPaymentId: payment.razorpay_payment_id,
            razorpaySignature: payment.razorpay_signature,
          },
        });
        if (result.outcome === "refund") {
          setError(result.message);
        } else {
          setSuccess("Payment received — slot booked!");
        }
      }
      await loadMine();
      onBooked();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 flex items-end justify-between">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-[var(--muted)]">
            Pick your lineup ({selected.length}/{size})
          </p>
          <Link href={`${BGMI_BASE}/team`} className="text-xs uppercase tracking-[0.2em] text-[var(--hot)]">
            Manage roster
          </Link>
        </div>
        <p className="mb-3 text-sm">
          Team: <strong className="text-[var(--hazard)]">{me.profile.teamName}</strong>
        </p>
        <div className="space-y-2">
          {roster.map((member) => {
            const checked = selected.includes(member.id);
            const disabled = member.isCaptain || (!checked && selected.length >= size);
            return (
              <label
                key={member.id}
                className={`${checked ? s.tapTeamOn : s.tapTeam} flex items-center justify-between gap-3 px-4 py-3 ${disabled && !checked ? "opacity-40" : ""}`}
              >
                <span className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#ff5a1f]"
                    checked={checked}
                    disabled={disabled}
                    onChange={() =>
                      setExtraPicks((current) =>
                        current.includes(member.id) ? current.filter((id) => id !== member.id) : [...current, member.id],
                      )
                    }
                  />
                  <span className="font-semibold">
                    {member.ingameName} {member.isCaptain ? <span className="text-[var(--hazard)]">(Captain)</span> : null}
                  </span>
                </span>
                <span className="text-sm text-[var(--muted)]">{member.ingameId}</span>
              </label>
            );
          })}
        </div>
      </div>

      {canRecruit ? (
        <label className={`${s.panel} flex cursor-pointer items-start gap-3 p-4`}>
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 accent-[#ff5a1f]"
            checked={recruit}
            onChange={(event) => setRecruit(event.target.checked)}
          />
          <span className="text-sm">
            <strong>Open for recruitment</strong> — allow other players to join your team. We auto-merge incomplete
            teams; you can turn this off until registration closes.
          </span>
        </label>
      ) : null}

      {!teamComplete && !recruit ? (
        <p className="text-sm text-[var(--muted)]">
          You can play with {selected.length} of {size} players — the slot is still yours.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className={s.btn} disabled={busy || selected.length === 0} onClick={() => void register()}>
          {busy ? "Processing…" : match.entryFeeInr > 0 ? `Pay ₹${match.entryFeeInr} & book slot` : "Book slot"}
        </button>
        <span className="text-xs text-[var(--muted)]">Flat fee per team · secure payment by Razorpay</span>
      </div>
      {canRecruit && recruit ? (
        <p className="text-xs text-[var(--muted)]">
          Entry fee is per registration. If your team is merged with another, the fee is not refunded.
        </p>
      ) : null}

      {error ? <Notice tone="error">{error}</Notice> : null}
      {success ? <Notice tone="success">{success}</Notice> : null}
    </div>
  );
}

export default function MatchPage({ match }: Props) {
  const router = useRouter();
  const refresh = () => void router.replace(router.asPath, undefined, { scroll: false });

  return (
    <BgmiShell title={match.title} description={`${match.title} — ${modeLabel(match.teamSize)} ${match.perspective.toUpperCase()} on ${match.map?.name ?? "BGMI"}. Entry ₹${match.entryFeeInr} per team.`}>
      <section className={s.hero}>
        <div className={s.heroImage} style={{ backgroundImage: `url(${match.map?.imageUrl ?? "/battleofmbi/maps/erangel.jpg"})` }} />
        <div className={s.heroShade} />
        <div className="relative mx-auto max-w-7xl px-4 pb-12 pt-10 md:px-6 md:pb-16 md:pt-14">
          <Link href={BGMI_BASE} className="text-xs uppercase tracking-[0.3em] text-[var(--muted)] hover:text-[var(--text)]">
            ‹ Lobby
          </Link>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <PhaseChip phase={match.phase} />
            <span className={s.chip}>{match.map?.name}</span>
          </div>
          <h1 className={`${s.display} mt-4 max-w-4xl text-4xl font-black leading-none md:text-6xl`}>{match.title}</h1>
          <div className="mt-8 grid max-w-4xl grid-cols-2 gap-5 sm:grid-cols-4">
            <Stat label="Mode" value={modeLabel(match.teamSize)} />
            <Stat label="Perspective" value={match.perspective.toUpperCase()} />
            <Stat label="Entry fee" value={`₹${match.entryFeeInr} / team`} />
            <Stat label="Advanced room" value={match.advancedRoom ? "Yes" : "No"} />
            <Stat label="Match starts" value={formatMatchTime(match.scheduledAt)} />
            <Stat label="Reg. closes" value={`${match.closeOffsetMinutes} min before`} />
            <Stat label="Find team" value={match.findTeamEnabled ? "Enabled" : "Off"} />
            <Stat label="Map size" value={match.map?.sizeLabel ?? "—"} />
          </div>
        </div>
      </section>

      <div className="mx-auto mt-10 grid max-w-7xl gap-8 px-4 md:px-6 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-8">
          {match.phase === "open" ? (
            <div className={`${s.panelHot} flex flex-wrap items-center justify-between gap-4 p-6`}>
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-[var(--muted)]">Registration closes in</p>
                <p className="mt-1 text-3xl">
                  <Countdown to={match.closesAt} />
                </p>
              </div>
              <div className="min-w-[220px] flex-1">
                <SlotMeter filled={match.filledSlots} max={match.maxTeams} />
              </div>
            </div>
          ) : (
            <div className={`${s.panel} flex flex-wrap items-center justify-between gap-4 p-6`}>
              <p className={`${s.display} text-lg font-black`}>
                {match.phase === "cancelled"
                  ? "Match cancelled"
                  : match.phase === "completed"
                    ? "Match completed"
                    : "Registration Closed — See you in the match"}
              </p>
              <div className="min-w-[220px]">
                <SlotMeter filled={match.filledSlots} max={match.maxTeams} />
              </div>
            </div>
          )}

          {match.description ? (
            <div className={`${s.panel} p-6`}>
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.3em] text-[var(--hot)]">Briefing</p>
              <p className="whitespace-pre-line leading-7 text-[#c8ced8]">{match.description}</p>
            </div>
          ) : null}

          {match.results ? (
            <div className={`${s.panelHot} p-6`}>
              <p className="mb-4 text-xs font-bold uppercase tracking-[0.3em] text-[var(--hazard)]">Final standings</p>
              <ol className="space-y-2">
                {match.results.ranked.map((row) => (
                  <li key={row.slotId} className={`${s.panel} flex items-center justify-between px-4 py-3`}>
                    <span className="flex items-center gap-4">
                      <span
                        className={`${s.display} w-10 text-2xl font-black ${row.placement <= 3 ? [s.rank1, s.rank2, s.rank3][row.placement - 1] : "text-[var(--muted)]"}`}
                      >
                        #{row.placement}
                      </span>
                      <span className="text-lg font-bold">{row.teamName}</span>
                    </span>
                    <span className={`${s.display} text-sm font-bold text-[var(--hazard)]`}>{row.points} pts</span>
                  </li>
                ))}
              </ol>
              {match.results.unranked.length > 0 ? (
                <div className="mt-6">
                  <p className="mb-2 text-xs uppercase tracking-[0.3em] text-[var(--muted)]">
                    Not in Top {match.results.topX}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {match.results.unranked.map((team) => (
                      <span key={team.slotId} className={s.chip}>
                        {team.teamName}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className={`${s.panel} p-6`}>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.3em] text-[var(--hot)]">
              Registered teams ({match.slots.length}/{match.maxTeams})
            </p>
            {match.slots.length === 0 ? (
              <p className="text-[var(--muted)]">No teams yet — be the first to drop in.</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {match.slots.map((slot, index) => (
                  <li key={slot.id} className="flex items-center justify-between border-b border-[var(--line)] py-2 text-sm">
                    <span>
                      <span className="mr-2 text-[var(--muted)]">{String(index + 1).padStart(2, "0")}</span>
                      <span className="font-semibold">{slot.teamName}</span>
                    </span>
                    <span className="text-[var(--muted)]">
                      {slot.players}/{TEAM_SIZE_PLAYERS[match.teamSize]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className={`${s.panelHot} p-6`}>
            <p className={`${s.display} mb-5 text-lg font-black`}>Your slot</p>
            <RegistrationPanel match={match} onBooked={refresh} />
          </div>
        </aside>
      </div>
    </BgmiShell>
  );
}

MatchPage.getLayout = (page: ReactElement) => page;
