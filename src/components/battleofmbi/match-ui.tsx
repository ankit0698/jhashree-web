import Link from "next/link";
import { useEffect, useState } from "react";

import s from "@/components/battleofmbi/bgmi.module.css";
import { BGMI_BASE, formatMatchTime } from "@/lib/battleofmbi/client";
import type { MatchPhase, MatchSummary } from "@/lib/battleofmbi/types";

const MODE_LABEL = { solo: "Solo", duo: "Duo", squad: "Squad" } as const;

export function modeLabel(size: MatchSummary["teamSize"]) {
  return MODE_LABEL[size];
}

export function PhaseChip({ phase }: { phase: MatchPhase }) {
  if (phase === "open") {
    return (
      <span className={s.chipLive}>
        <span className={s.dot} /> Registration open
      </span>
    );
  }
  if (phase === "cancelled") return <span className={s.chipDead}>Cancelled</span>;
  if (phase === "completed") return <span className={s.chip}>Completed</span>;
  return <span className={s.chipHot}>Registration closed</span>;
}

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [intervalMs]);
  return now;
}

export function Countdown({ to, done = "00:00:00" }: { to: string; done?: string }) {
  const now = useNow();
  if (now === null) return <span className={s.countdown}>--:--:--</span>;
  const diff = Math.max(0, new Date(to).getTime() - now);
  if (diff === 0) return <span className={s.countdown}>{done}</span>;
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return (
    <span className={s.countdown}>
      {days > 0 ? `${days}d ` : ""}
      {pad(hours)}:{pad(minutes)}:{pad(seconds)}
    </span>
  );
}

export function SlotMeter({ filled, max }: { filled: number; max: number }) {
  const percent = Math.min(100, Math.round((filled / Math.max(1, max)) * 100));
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">
        <span>Slots</span>
        <span className="text-[var(--text)]">
          {filled}/{max}
        </span>
      </div>
      <div className={s.slotBar}>
        <div className={s.slotFill} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export function MatchCard({ match }: { match: MatchSummary }) {
  return (
    <Link href={`${BGMI_BASE}/match/${match.id}`} className={s.card}>
      <div
        className={s.cardImage}
        style={{ backgroundImage: `url(${match.map?.imageUrl ?? "/battleofmbi/maps/erangel.jpg"})` }}
      >
        <div className="absolute left-3 top-3 z-10 flex flex-wrap gap-2">
          <PhaseChip phase={match.phase} />
        </div>
        <div className="absolute bottom-3 left-4 z-10">
          <p className={`${s.display} text-xs font-bold text-[var(--hazard)]`}>{match.map?.name ?? "Map"}</p>
        </div>
        <div className="absolute bottom-3 right-4 z-10 text-right">
          <p className={`${s.display} text-2xl font-black`}>₹{match.entryFeeInr}</p>
          <p className="text-[0.65rem] uppercase tracking-[0.2em] text-[var(--muted)]">per team</p>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <h3 className={`${s.display} text-lg font-extrabold leading-tight`}>{match.title}</h3>
        <div className="flex flex-wrap gap-2">
          <span className={s.chip}>{modeLabel(match.teamSize)}</span>
          <span className={s.chip}>{match.perspective.toUpperCase()}</span>
          {match.advancedRoom ? <span className={s.chipHot}>Advanced room</span> : null}
          {match.findTeamEnabled ? <span className={s.chip}>Find team</span> : null}
        </div>
        <div className="text-sm text-[var(--muted)]">
          <span className="text-[var(--text)]">{formatMatchTime(match.scheduledAt)}</span> IST
        </div>
        {match.phase === "open" ? (
          <div className="text-sm">
            <span className="text-[var(--muted)]">Closes in </span>
            <Countdown to={match.closesAt} />
          </div>
        ) : null}
        <div className="mt-auto">
          <SlotMeter filled={match.filledSlots} max={match.maxTeams} />
        </div>
      </div>
    </Link>
  );
}

/** Decorative rotating scope reticle. */
export function Reticle({ className = "", size = 420 }: { className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className={`${s.reticle} ${className}`} aria-hidden>
      <circle cx="100" cy="100" r="92" fill="none" stroke="rgba(255,90,31,0.5)" strokeWidth="1" strokeDasharray="4 6" />
      <circle cx="100" cy="100" r="70" fill="none" stroke="rgba(255,90,31,0.35)" strokeWidth="1.5" />
      <circle cx="100" cy="100" r="40" fill="none" stroke="rgba(55,226,255,0.35)" strokeWidth="1" strokeDasharray="2 4" />
      <path d="M100 0v60M100 140v60M0 100h60M140 100h60" stroke="rgba(255,90,31,0.6)" strokeWidth="1.5" />
      <circle cx="100" cy="100" r="3" fill="#e3262f" />
    </svg>
  );
}
