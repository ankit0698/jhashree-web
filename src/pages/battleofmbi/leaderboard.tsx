import type { GetServerSideProps } from "next";
import type { ReactElement } from "react";

import s from "@/components/battleofmbi/bgmi.module.css";
import { BgmiShell, SectionTitle } from "@/components/battleofmbi/shell";
import { getLeaderboard } from "@/lib/battleofmbi/server";
import type { LeaderboardRow } from "@/lib/battleofmbi/types";

type Props = { rows: LeaderboardRow[] };

export const getServerSideProps: GetServerSideProps<Props> = async ({ res }) => {
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  return { props: { rows: await getLeaderboard() } };
};

const PODIUM = [s.rank1, s.rank2, s.rank3];

export default function LeaderboardPage({ rows }: Props) {
  const podium = rows.slice(0, 3);
  return (
    <BgmiShell title="Leaderboard">
      <div className="mx-auto max-w-7xl px-4 pt-12 md:px-6">
        <SectionTitle kicker="All-time · ranked by matches played" title="Global leaderboard" />

        {rows.length === 0 ? (
          <div className={`${s.panel} p-10 text-center text-[var(--muted)]`}>
            The leaderboard fills up after the first completed match.
          </div>
        ) : (
          <>
            <div className="mb-10 grid gap-4 md:grid-cols-3">
              {podium.map((row, index) => (
                <div key={row.profileId} className={`${index === 0 ? s.panelHot : s.panel} relative overflow-hidden p-6`}>
                  <p className={`${s.display} text-6xl font-black ${PODIUM[index]}`}>#{index + 1}</p>
                  <p className={`${s.display} mt-4 text-xl font-extrabold`}>{row.teamName}</p>
                  {row.captainName ? <p className="text-sm text-[var(--muted)]">Captain {row.captainName}</p> : null}
                  <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                    {[
                      ["Matches", row.matchesPlayed],
                      ["Wins", row.wins],
                      ["Points", row.points],
                    ].map(([label, value]) => (
                      <div key={label as string} className="bg-[rgba(255,255,255,0.03)] py-2">
                        <p className={`${s.display} text-lg font-black`}>{value}</p>
                        <p className="text-[0.6rem] uppercase tracking-[0.2em] text-[var(--muted)]">{label}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className={`${s.panel} overflow-x-auto`}>
              <table className="w-full min-w-[560px] text-left">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[0.65rem] uppercase tracking-[0.25em] text-[var(--muted)]">
                    <th className="px-5 py-4">Rank</th>
                    <th className="px-5 py-4">Team</th>
                    <th className="px-5 py-4 text-right">Matches</th>
                    <th className="px-5 py-4 text-right">Wins</th>
                    <th className="px-5 py-4 text-right">Top 3</th>
                    <th className="px-5 py-4 text-right">Points</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={row.profileId} className="border-b border-[var(--line)] last:border-0 hover:bg-[rgba(255,90,31,0.05)]">
                      <td className={`${s.display} px-5 py-3 font-black ${PODIUM[index] ?? "text-[var(--muted)]"}`}>
                        #{index + 1}
                      </td>
                      <td className="px-5 py-3 font-semibold">{row.teamName}</td>
                      <td className="px-5 py-3 text-right font-bold text-[var(--hazard)]">{row.matchesPlayed}</td>
                      <td className="px-5 py-3 text-right">{row.wins}</td>
                      <td className="px-5 py-3 text-right">{row.podiums}</td>
                      <td className="px-5 py-3 text-right">{row.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </BgmiShell>
  );
}

LeaderboardPage.getLayout = (page: ReactElement) => page;
