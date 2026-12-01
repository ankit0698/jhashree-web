import type { GetServerSideProps } from "next";
import Link from "next/link";
import type { ReactElement } from "react";

import s from "@/components/battleofmbi/bgmi.module.css";
import { Countdown, MatchCard, Reticle } from "@/components/battleofmbi/match-ui";
import { BgmiShell, SectionTitle, useBgmi } from "@/components/battleofmbi/shell";
import { BGMI_BASE, formatMatchTime } from "@/lib/battleofmbi/client";
import {
  getActiveAnnouncement,
  getActiveBanner,
  getLeaderboard,
  listUpcomingMatches,
} from "@/lib/battleofmbi/server";
import type {
  AnnouncementView,
  BannerView,
  LeaderboardRow,
  MatchSummary,
} from "@/lib/battleofmbi/types";

type Props = {
  matches: MatchSummary[];
  banner: BannerView | null;
  announcement: AnnouncementView | null;
  topTeams: LeaderboardRow[];
};

export const getServerSideProps: GetServerSideProps<Props> = async ({ res }) => {
  res.setHeader("Cache-Control", "public, s-maxage=20, stale-while-revalidate=60");
  const [matches, banner, announcement, leaderboard] = await Promise.all([
    listUpcomingMatches(),
    getActiveBanner().catch(() => null),
    getActiveAnnouncement().catch(() => null),
    getLeaderboard().catch(() => []),
  ]);
  return { props: { matches, banner, announcement, topTeams: leaderboard.slice(0, 3) } };
};

function HeroCta({ next }: { next: MatchSummary | undefined }) {
  const { session, signIn } = useBgmi();
  return (
    <div className="mt-9 flex flex-wrap items-center gap-4">
      {next ? (
        <Link href={`${BGMI_BASE}/match/${next.id}`} className={s.btn}>
          Book your slot ›
        </Link>
      ) : (
        <Link href={`${BGMI_BASE}/history`} className={s.btn}>
          Past battles ›
        </Link>
      )}
      {session ? (
        <Link href={`${BGMI_BASE}/team`} className={s.btnGhost}>
          My squad
        </Link>
      ) : (
        <button type="button" className={s.btnGhost} onClick={() => signIn()}>
          Sign in to register
        </button>
      )}
    </div>
  );
}

export default function BattleOfMbiLobby({ matches, banner, announcement, topTeams }: Props) {
  const next = matches.find((match) => match.phase === "open") ?? matches[0];
  const heroMap = next?.map?.imageUrl ?? "/battleofmbi/maps/erangel.jpg";

  return (
    <BgmiShell>
      {announcement ? (
        <div className="overflow-hidden border-b border-[var(--line-hot)] bg-[rgba(255,90,31,0.1)] py-2.5">
          <div className={s.ticker}>
            {[0, 1].map((copy) => (
              <span key={copy} className="flex shrink-0 items-center gap-3 pr-12 text-sm font-semibold">
                <span className={`${s.display} text-[0.7rem] font-black text-[var(--hazard)]`}>⚠ Announcement</span>
                <span>{announcement.body}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <section className={s.hero}>
        {/* Optional custom hero art: drop /public/battleofmbi/hero.jpg — the map shows if it is missing. */}
        <div
          className={s.heroImage}
          style={{ backgroundImage: `url(/battleofmbi/hero.jpg), url(${heroMap})` }}
        />
        <div className={s.heroShade} />
        <Reticle className="-right-24 top-6 hidden md:block" size={520} />
        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-16 md:px-6 md:pb-28 md:pt-24">
          <p className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.4em] text-[var(--hazard)]">
            <span className="inline-block h-[2px] w-10 bg-[var(--hazard)]" /> BGMI custom room series
          </p>
          <h1 className={`${s.display} mt-5 text-[2.7rem] font-black leading-[0.95] sm:text-6xl md:text-7xl lg:text-8xl`}>
            <span className={s.glitch} data-text="Battle">Battle</span>
            <br />
            <span className="text-[var(--hot)]">of</span>{" "}
            <span className={s.glitch} data-text="MBI">MBI</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg font-medium text-[#c8ced8] md:text-xl">
            Drop hot. Loot fast. Last squad standing takes the glory. Register your team, lock your slot and get the
            room ID straight to your dashboard.
          </p>

          {next ? (
            <div className={`${s.panelHot} mt-10 inline-flex flex-wrap items-center gap-x-8 gap-y-3 px-6 py-4`}>
              <div>
                <p className="text-[0.65rem] uppercase tracking-[0.3em] text-[var(--muted)]">Next drop</p>
                <p className={`${s.display} text-sm font-extrabold`}>{next.title}</p>
              </div>
              <div>
                <p className="text-[0.65rem] uppercase tracking-[0.3em] text-[var(--muted)]">Starts</p>
                <p className="font-semibold">{formatMatchTime(next.scheduledAt)}</p>
              </div>
              <div>
                <p className="text-[0.65rem] uppercase tracking-[0.3em] text-[var(--muted)]">
                  {next.phase === "open" ? "Registration closes in" : "Match starts in"}
                </p>
                <p className="text-xl">
                  <Countdown to={next.phase === "open" ? next.closesAt : next.scheduledAt} done="LIVE" />
                </p>
              </div>
            </div>
          ) : null}

          <HeroCta next={next} />
        </div>
        <div className={`${s.hazard} h-3 opacity-90`} />
      </section>

      {banner ? (
        <section className="mx-auto mt-14 max-w-7xl px-4 md:px-6">
          <div className={`${s.panelHot} grid overflow-hidden md:grid-cols-[1.4fr_1fr]`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- signed Supabase Storage URL */}
            <img src={banner.imageUrl} alt={banner.caption ?? "Winner"} className="h-full max-h-[420px] w-full object-cover" />
            <div className="flex flex-col justify-center gap-4 p-8">
              <p className="text-xs font-bold uppercase tracking-[0.4em] text-[var(--hazard)]">🏆 Winner winner</p>
              <h2 className={`${s.display} text-2xl font-black leading-tight md:text-3xl`}>
                {banner.caption ?? "Champions"}
              </h2>
              <Link href={`${BGMI_BASE}/history`} className={`${s.btnGhost} self-start`}>
                See results
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      <section className="mx-auto mt-16 max-w-7xl px-4 md:px-6">
        <SectionTitle
          kicker="Choose your battle"
          title="Upcoming matches"
          right={
            <Link href={`${BGMI_BASE}/history`} className={s.btnGhost}>
              Match history
            </Link>
          }
        />
        {matches.length === 0 ? (
          <div className={`${s.panel} p-10 text-center`}>
            <p className={`${s.display} text-lg font-bold`}>No drops scheduled right now</p>
            <p className="mt-2 text-[var(--muted)]">Stay sharp — new matches are announced here first.</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {matches.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto mt-20 grid max-w-7xl gap-6 px-4 md:grid-cols-3 md:px-6">
        {[
          ["01", "Build your squad", "Sign in with Google, add your players with their IGN and BGMI ID once — reuse them for every match."],
          ["02", "Lock your slot", "Pick your lineup, pay the entry fee through Razorpay. Slots are first come, first served."],
          ["03", "Drop in", "Room ID and password appear on the match page for registered teams before the match."],
        ].map(([step, title, body]) => (
          <div key={step} className={`${s.panel} p-6`}>
            <p className={`${s.display} text-4xl font-black text-[rgba(255,90,31,0.35)]`}>{step}</p>
            <h3 className={`${s.display} mt-3 text-base font-extrabold`}>{title}</h3>
            <p className="mt-2 text-[var(--muted)]">{body}</p>
          </div>
        ))}
      </section>

      {topTeams.length > 0 ? (
        <section className="mx-auto mt-20 max-w-7xl px-4 md:px-6">
          <SectionTitle
            kicker="Most battle-hardened"
            title="Top squads"
            right={
              <Link href={`${BGMI_BASE}/leaderboard`} className={s.btnGhost}>
                Full leaderboard
              </Link>
            }
          />
          <div className="grid gap-4 md:grid-cols-3">
            {topTeams.map((team, index) => (
              <div key={team.profileId} className={`${index === 0 ? s.panelHot : s.panel} p-6`}>
                <p className={`${s.display} text-5xl font-black ${[s.rank1, s.rank2, s.rank3][index]}`}>#{index + 1}</p>
                <p className={`${s.display} mt-3 text-lg font-extrabold`}>{team.teamName}</p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {team.matchesPlayed} matches · {team.wins} wins · {team.points} pts
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </BgmiShell>
  );
}

BattleOfMbiLobby.getLayout = (page: ReactElement) => page;
