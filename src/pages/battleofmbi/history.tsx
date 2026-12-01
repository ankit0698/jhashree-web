import type { GetServerSideProps } from "next";
import Link from "next/link";
import type { ReactElement } from "react";

import s from "@/components/battleofmbi/bgmi.module.css";
import { PhaseChip, modeLabel } from "@/components/battleofmbi/match-ui";
import { BgmiShell, SectionTitle } from "@/components/battleofmbi/shell";
import { BGMI_BASE, formatMatchTime } from "@/lib/battleofmbi/client";
import { listMatchHistory } from "@/lib/battleofmbi/server";
import type { MatchSummary } from "@/lib/battleofmbi/types";

type Props = { matches: MatchSummary[] };

export const getServerSideProps: GetServerSideProps<Props> = async ({ res }) => {
  res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=120");
  return { props: { matches: await listMatchHistory() } };
};

export default function MatchHistoryPage({ matches }: Props) {
  return (
    <BgmiShell title="Match History">
      <div className="mx-auto max-w-7xl px-4 pt-12 md:px-6">
        <SectionTitle kicker="Every drop, on record" title="Match history" />
        {matches.length === 0 ? (
          <div className={`${s.panel} p-10 text-center text-[var(--muted)]`}>No matches yet.</div>
        ) : (
          <div className="space-y-3">
            {matches.map((match) => (
              <Link
                key={match.id}
                href={`${BGMI_BASE}/match/${match.id}`}
                className={`${s.card} grid grid-cols-[96px_1fr] items-stretch sm:grid-cols-[160px_1fr_auto]`}
                style={{ flexDirection: "unset", display: "grid" }}
              >
                <div
                  className="h-full min-h-[96px] bg-cover bg-center"
                  style={{ backgroundImage: `url(${match.map?.imageUrl ?? "/battleofmbi/maps/erangel.jpg"})` }}
                />
                <div className="flex flex-col justify-center gap-2 px-5 py-4">
                  <p className={`${s.display} text-base font-extrabold`}>{match.title}</p>
                  <p className="text-sm text-[var(--muted)]">
                    {formatMatchTime(match.scheduledAt)} · {match.map?.name} · {modeLabel(match.teamSize)} ·{" "}
                    {match.perspective.toUpperCase()}
                  </p>
                </div>
                <div className="col-span-2 flex items-center justify-between gap-4 border-t border-[var(--line)] px-5 py-3 sm:col-span-1 sm:flex-col sm:items-end sm:justify-center sm:border-t-0">
                  <PhaseChip phase={match.phase} />
                  <span className="text-sm text-[var(--muted)]">
                    {match.filledSlots}/{match.maxTeams} teams
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </BgmiShell>
  );
}

MatchHistoryPage.getLayout = (page: ReactElement) => page;
