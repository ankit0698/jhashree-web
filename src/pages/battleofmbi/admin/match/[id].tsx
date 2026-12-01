import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState, type FormEvent, type ReactElement } from "react";

import { AdminGate } from "@/components/battleofmbi/admin-gate";
import s from "@/components/battleofmbi/bgmi.module.css";
import { MatchForm, valuesFromMatch } from "@/components/battleofmbi/match-form";
import { PhaseChip, SlotMeter, modeLabel } from "@/components/battleofmbi/match-ui";
import { BgmiShell, LoadingBlock, Notice } from "@/components/battleofmbi/shell";
import { adminApi } from "@/lib/battleofmbi/admin-client";
import { BGMI_BASE, formatMatchTime } from "@/lib/battleofmbi/client";
import { TEAM_SIZE_PLAYERS, type AdminMatchDetail, type MapInfo } from "@/lib/battleofmbi/types";

type Tab = "teams" | "room" | "results" | "edit" | "payments";

function RoomTool({ match, onSaved }: { match: AdminMatchDetail; onSaved: (m: AdminMatchDetail) => void }) {
  const [roomId, setRoomId] = useState(match.roomId ?? "");
  const [roomPassword, setRoomPassword] = useState(match.roomPassword ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  async function publish(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      onSaved(await adminApi(`/admin/matches/${match.id}/room`, { method: "POST", body: { roomId, roomPassword } }));
      setMessage({ tone: "success", text: "Room published — registered teams can see it now." });
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Could not publish." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={publish} className="max-w-lg space-y-4">
      <p className="text-sm text-[var(--muted)]">
        Only teams registered for this match see the Room ID and password on their match page.
      </p>
      <div>
        <label className={s.label} htmlFor="roomId">Room ID</label>
        <input id="roomId" className={s.input} required value={roomId} onChange={(e) => setRoomId(e.target.value)} />
      </div>
      <div>
        <label className={s.label} htmlFor="roomPass">Room password</label>
        <input id="roomPass" className={s.input} required value={roomPassword} onChange={(e) => setRoomPassword(e.target.value)} />
      </div>
      <button type="submit" className={s.btn} disabled={busy || match.status !== "scheduled"}>
        {match.roomPublished ? "Update room" : "Publish room"}
      </button>
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
    </form>
  );
}

function ResultsTool({ match, onSaved }: { match: AdminMatchDetail; onSaved: (m: AdminMatchDetail) => void }) {
  const [order, setOrder] = useState<string[]>(() => match.results?.ranked.map((row) => row.slotId) ?? []);
  const [points, setPoints] = useState<Record<string, number>>(() =>
    Object.fromEntries(match.results?.ranked.map((row) => [row.slotId, row.points]) ?? []),
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  const tap = (slotId: string) =>
    setOrder((current) => (current.includes(slotId) ? current.filter((id) => id !== slotId) : [...current, slotId]));

  async function save() {
    if (!window.confirm(`Save ${order.length} ranked team(s) and close this match? Teams not tapped show as "Not in Top ${order.length}".`)) return;
    setBusy(true);
    setMessage(null);
    try {
      onSaved(
        await adminApi(`/admin/matches/${match.id}/results`, {
          method: "POST",
          body: { results: order.map((slotId) => ({ slotId, points: points[slotId] ?? 0 })) },
        }),
      );
      setMessage({ tone: "success", text: "Results published and match closed." });
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Could not save results." });
    } finally {
      setBusy(false);
    }
  }

  if (match.slots.length === 0) return <p className="text-[var(--muted)]">No teams registered.</p>;

  return (
    <div className="space-y-5">
      <p className="text-sm text-[var(--muted)]">
        Tap teams in finishing order — first tap is #1, second #2, and so on. Tap again to remove. Enter points for each
        ranked team. Untapped teams show as <strong>Not in Top {order.length || "X"}</strong>.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {match.slots.map((slot) => {
          const rank = order.indexOf(slot.id) + 1;
          return (
            <div key={slot.id} className={`${rank ? s.tapTeamOn : s.tapTeam} flex items-center gap-3 px-4 py-3`}>
              <button type="button" className="flex flex-1 items-center gap-3 text-left" onClick={() => tap(slot.id)}>
                <span className={`${s.display} w-10 text-xl font-black ${rank ? "text-[var(--hazard)]" : "text-[var(--muted)]"}`}>
                  {rank ? `#${rank}` : "—"}
                </span>
                <span className="font-semibold">{slot.teamName}</span>
              </button>
              {rank ? (
                <input type="number" min={0} max={9999} aria-label="Points" className={`${s.input} w-24`}
                  value={points[slot.id] ?? 0}
                  onChange={(e) => setPoints({ ...points, [slot.id]: Number(e.target.value) })} />
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={s.btn} disabled={busy || order.length === 0 || match.status === "cancelled"} onClick={() => void save()}>
          {busy ? "Saving…" : "Host winner / Close match"}
        </button>
        <button type="button" className={s.btnGhost} onClick={() => setOrder([])}>Reset taps</button>
      </div>
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
    </div>
  );
}

function TeamsTool({ match }: { match: AdminMatchDetail }) {
  const size = TEAM_SIZE_PLAYERS[match.teamSize];
  if (match.adminSlots.length === 0) return <p className="text-[var(--muted)]">No teams registered yet.</p>;
  return (
    <div className="space-y-3">
      {match.adminSlots.map((slot, index) => (
        <div key={slot.id} className={`${s.panel} p-5`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className={`${s.display} text-base font-extrabold`}>
              <span className="mr-2 text-[var(--muted)]">{String(index + 1).padStart(2, "0")}</span>
              {slot.teamName}
            </p>
            <span className={slot.players >= size ? s.chipLive : s.chipHot}>
              {slot.players}/{size} players{slot.entries.length > 1 ? " · merged" : ""}
            </span>
          </div>
          <div className="space-y-3">
            {slot.entries.map((entry) => (
              <div key={entry.entryId} className="border-l-2 border-[var(--line-hot)] pl-4">
                <p className="text-sm">
                  <strong>{entry.teamName}</strong> · Captain {entry.captainName} ·{" "}
                  <a href={`https://wa.me/${entry.whatsappNumber.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}`} target="_blank" rel="noreferrer"
                    className="text-[var(--neon)] hover:underline">
                    {entry.whatsappNumber}
                  </a>
                  {entry.openForRecruitment ? <span className={`${s.chip} ml-2`}>Recruiting</span> : null}
                  {entry.paymentStatus ? <span className={`${s.chip} ml-2`}>{entry.paymentStatus}</span> : null}
                </p>
                <ul className="mt-1 text-sm text-[var(--muted)]">
                  {entry.members.map((member) => (
                    <li key={member.ingameId}>
                      {member.ingameName} — {member.ingameId} {member.isCaptain ? "(C)" : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function PaymentsTool({ match, onSaved }: { match: AdminMatchDetail; onSaved: (m: AdminMatchDetail) => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const needsRetry = match.payments.some((payment) => payment.status === "refund_failed" || payment.status === "refund_pending");

  async function run(action: "cancel" | "retry") {
    if (action === "cancel" && !window.confirm("Cancel this match and refund every paid team automatically?")) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await adminApi<{ refunds: { refunded: number; pending: number; failed: number }; match: AdminMatchDetail }>(
        `/admin/matches/${match.id}/cancel`,
        { method: "POST", body: { action } },
      );
      onSaved(result.match);
      const { refunded, pending, failed } = result.refunds;
      setMessage({
        tone: failed ? "error" : "success",
        text: `Refunds — processed: ${refunded}, in progress: ${pending}, failed: ${failed}.`,
      });
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Request failed." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3">
        {match.status === "scheduled" ? (
          <button type="button" className={s.btnDanger} disabled={busy} onClick={() => void run("cancel")}>
            Cancel match & refund all
          </button>
        ) : null}
        {needsRetry ? (
          <button type="button" className={s.btnGhost} disabled={busy} onClick={() => void run("retry")}>
            Retry pending refunds
          </button>
        ) : null}
      </div>
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
      {match.payments.length === 0 ? (
        <p className="text-[var(--muted)]">No payments yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-[0.65rem] uppercase tracking-[0.2em] text-[var(--muted)]">
              <tr>
                <th className="py-2 pr-4">Team</th>
                <th className="py-2 pr-4">Amount</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Payment ID</th>
                <th className="py-2">Note</th>
              </tr>
            </thead>
            <tbody>
              {match.payments.map((payment) => (
                <tr key={payment.id} className="border-t border-[var(--line)]">
                  <td className="py-2 pr-4">{payment.teamName}</td>
                  <td className="py-2 pr-4">₹{payment.amountInr}</td>
                  <td className="py-2 pr-4">{payment.status}</td>
                  <td className="py-2 pr-4 font-mono text-xs">{payment.razorpayPaymentId ?? "—"}</td>
                  <td className="py-2 text-xs text-[var(--muted)]">{payment.refundReason ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AdminMatch() {
  const router = useRouter();
  const id = typeof router.query.id === "string" ? router.query.id : null;
  const [match, setMatch] = useState<AdminMatchDetail | null>(null);
  const [maps, setMaps] = useState<MapInfo[]>([]);
  const [tab, setTab] = useState<Tab>("teams");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    Promise.all([
      adminApi<AdminMatchDetail>(`/admin/matches/${id}`),
      adminApi<{ maps: MapInfo[] }>("/admin/matches"),
    ])
      .then(([detail, list]) => {
        setMatch(detail);
        setMaps(list.maps);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load the match."));
  }, [id]);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!match) return <LoadingBlock />;

  const tabs: [Tab, string][] = [
    ["teams", `Teams (${match.slots.length})`],
    ["room", "Room ID"],
    ["results", "Results"],
    ["payments", "Payments / Cancel"],
    ["edit", "Edit"],
  ];

  return (
    <div className="space-y-8">
      <div>
        <Link href={`${BGMI_BASE}/admin`} className="text-xs uppercase tracking-[0.3em] text-[var(--muted)]">‹ All matches</Link>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <PhaseChip phase={match.phase} />
          {match.roomPublished ? <span className={s.chipLive}>Room published</span> : null}
        </div>
        <h1 className={`${s.display} mt-3 text-3xl font-black md:text-4xl`}>{match.title}</h1>
        <p className="mt-2 text-[var(--muted)]">
          {formatMatchTime(match.scheduledAt)} IST · {match.map?.name} · {modeLabel(match.teamSize)} ·{" "}
          {match.perspective.toUpperCase()} · ₹{match.entryFeeInr}/team · closes {match.closeOffsetMinutes} min before
        </p>
        <div className="mt-4 max-w-md">
          <SlotMeter filled={match.filledSlots} max={match.maxTeams} />
        </div>
        <Link href={`${BGMI_BASE}/match/${match.id}`} className="mt-3 inline-block text-sm text-[var(--hot)]">View player page ›</Link>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[var(--line)]">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" onClick={() => setTab(key)}
            className={`${s.navLink} px-3 py-2 ${tab === key ? s.navActive : ""}`}>
            {label}
          </button>
        ))}
      </div>

      <div className={`${s.panel} p-6`}>
        {tab === "teams" ? <TeamsTool match={match} /> : null}
        {tab === "room" ? <RoomTool match={match} onSaved={setMatch} /> : null}
        {tab === "results" ? <ResultsTool key={match.results?.topX ?? 0} match={match} onSaved={setMatch} /> : null}
        {tab === "payments" ? <PaymentsTool match={match} onSaved={setMatch} /> : null}
        {tab === "edit" ? (
          match.status === "scheduled" ? (
            <MatchForm
              maps={maps}
              initial={valuesFromMatch(match)}
              submitLabel="Save changes"
              onSubmit={async (values) => {
                setMatch(await adminApi<AdminMatchDetail>(`/admin/matches/${match.id}`, { method: "PATCH", body: values }));
                setTab("teams");
              }}
            />
          ) : (
            <p className="text-[var(--muted)]">Only scheduled matches can be edited.</p>
          )
        ) : null}
      </div>
    </div>
  );
}

export default function AdminMatchPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 md:px-6">
      <AdminGate>
        <AdminMatch />
      </AdminGate>
    </div>
  );
}

AdminMatchPage.getLayout = (page: ReactElement) => <BgmiShell title="Manage match">{page}</BgmiShell>;
