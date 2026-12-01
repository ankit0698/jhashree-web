import Link from "next/link";
import { useRouter } from "next/router";
import { useState, type FormEvent, type ReactElement } from "react";

import s from "@/components/battleofmbi/bgmi.module.css";
import { BgmiShell, LoadingBlock, Notice, SectionTitle, SignInGate, useBgmi } from "@/components/battleofmbi/shell";
import { BGMI_BASE, bgmiApi } from "@/lib/battleofmbi/client";
import type { MeResponse, TeamMemberView } from "@/lib/battleofmbi/types";

/** Rendered only once `me` is loaded, so the form starts from the saved profile. */
function ProfileForm({ me }: { me: MeResponse }) {
  const { setMe } = useBgmi();
  const router = useRouter();
  const [form, setForm] = useState({
    teamName: me.profile.teamName,
    captainName: me.profile.captainName,
    whatsappNumber: me.profile.whatsappNumber,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      setMe(await bgmiApi<MeResponse>("/me", { method: "PUT", body: form }));
      setMessage({ tone: "success", text: "Team details saved." });
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Could not save." });
    } finally {
      setBusy(false);
    }
  }

  const next = typeof router.query.next === "string" && router.query.next.startsWith(BGMI_BASE) ? router.query.next : null;

  return (
    <form onSubmit={save} className={`${s.panelHot} space-y-5 p-6`}>
      <p className={`${s.display} text-lg font-black`}>Team details</p>
      <div>
        <label className={s.label} htmlFor="teamName">Team name</label>
        <input id="teamName" className={s.input} value={form.teamName} maxLength={40} required
          onChange={(event) => setForm({ ...form, teamName: event.target.value })} />
      </div>
      <div>
        <label className={s.label} htmlFor="captainName">Captain name</label>
        <input id="captainName" className={s.input} value={form.captainName} maxLength={40} required
          onChange={(event) => setForm({ ...form, captainName: event.target.value })} />
      </div>
      <div>
        <label className={s.label} htmlFor="whatsapp">Captain contact (WhatsApp)</label>
        <input id="whatsapp" className={s.input} value={form.whatsappNumber} inputMode="tel" maxLength={15} required
          placeholder="10-digit mobile number"
          onChange={(event) => setForm({ ...form, whatsappNumber: event.target.value })} />
        <p className="mt-1.5 text-xs text-[var(--muted)]">Only visible to the admins.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={s.btn} disabled={busy}>{busy ? "Saving…" : "Save team"}</button>
        {next ? <Link href={next} className={s.btnGhost}>Back to match</Link> : null}
      </div>
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
    </form>
  );
}

const EMPTY_PLAYER = { ingameName: "", ingameId: "", realName: "", isCaptain: false };

function PlayerRow({ member, onChange }: { member: TeamMemberView; onChange: (me: MeResponse) => void }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    ingameName: member.ingameName,
    ingameId: member.ingameId,
    realName: member.realName ?? "",
    isCaptain: member.isCaptain,
  });
  const [error, setError] = useState("");

  async function call(method: "PATCH" | "DELETE", body?: unknown) {
    setError("");
    try {
      onChange(await bgmiApi<MeResponse>(`/roster/${member.id}`, { method, body }));
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update.");
    }
  }

  if (editing) {
    return (
      <div className={`${s.panel} space-y-3 p-4`}>
        <div className="grid gap-3 sm:grid-cols-3">
          <input className={s.input} value={form.ingameName} placeholder="IGN" onChange={(e) => setForm({ ...form, ingameName: e.target.value })} />
          <input className={s.input} value={form.ingameId} placeholder="BGMI ID" inputMode="numeric" onChange={(e) => setForm({ ...form, ingameId: e.target.value })} />
          <input className={s.input} value={form.realName} placeholder="Real name (optional)" onChange={(e) => setForm({ ...form, realName: e.target.value })} />
        </div>
        <div className="flex gap-3">
          <button type="button" className={s.btn} onClick={() => void call("PATCH", form)}>Save</button>
          <button type="button" className={s.btnGhost} onClick={() => setEditing(false)}>Cancel</button>
        </div>
        {error ? <Notice tone="error">{error}</Notice> : null}
      </div>
    );
  }

  return (
    <div className={`${member.isCaptain ? s.panelHot : s.panel} flex flex-wrap items-center justify-between gap-3 px-4 py-3`}>
      <div>
        <p className="font-bold">
          {member.ingameName} {member.isCaptain ? <span className={s.chipHot}>Captain</span> : null}
        </p>
        <p className="text-sm text-[var(--muted)]">
          ID {member.ingameId}
          {member.realName ? ` · ${member.realName}` : ""}
        </p>
      </div>
      <div className="flex flex-wrap gap-2 text-xs uppercase tracking-[0.18em]">
        {!member.isCaptain ? (
          <button type="button" className="px-2 py-1 text-[var(--hazard)] hover:underline"
            onClick={() => void call("PATCH", { ...form, isCaptain: true })}>Make captain</button>
        ) : null}
        <button type="button" className="px-2 py-1 text-[var(--text)] hover:underline" onClick={() => setEditing(true)}>Edit</button>
        {!member.isCaptain ? (
          <button type="button" className="px-2 py-1 text-[#ff6b72] hover:underline" onClick={() => void call("DELETE")}>Remove</button>
        ) : null}
      </div>
      {error ? <div className="w-full"><Notice tone="error">{error}</Notice></div> : null}
    </div>
  );
}

function RosterManager() {
  const { me, setMe } = useBgmi();
  const [form, setForm] = useState(EMPTY_PLAYER);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!me) return <LoadingBlock />;

  async function add(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setMe(await bgmiApi<MeResponse>("/roster", { method: "POST", body: form }));
      setForm(EMPTY_PLAYER);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the player.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className={`${s.panel} space-y-3 p-6`}>
        <p className={`${s.display} text-lg font-black`}>Roster ({me.roster.length})</p>
        <p className="text-sm text-[var(--muted)]">
          Add players once and pick them for every match. The first player you add becomes captain.
        </p>
        {me.roster.length === 0 ? (
          <Notice>No players yet — start with your captain.</Notice>
        ) : (
          <div className="space-y-2">
            {me.roster.map((member) => (
              <PlayerRow key={member.id} member={member} onChange={setMe} />
            ))}
          </div>
        )}
      </div>

      <form onSubmit={add} className={`${s.panel} space-y-4 p-6`}>
        <p className={`${s.display} text-base font-black`}>+ Add player</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className={s.label} htmlFor="ign">In-game name (IGN)</label>
            <input id="ign" className={s.input} required maxLength={32} value={form.ingameName}
              onChange={(e) => setForm({ ...form, ingameName: e.target.value })} />
          </div>
          <div>
            <label className={s.label} htmlFor="bgmiId">BGMI character ID</label>
            <input id="bgmiId" className={s.input} required inputMode="numeric" maxLength={15} value={form.ingameId}
              onChange={(e) => setForm({ ...form, ingameId: e.target.value })} />
          </div>
          <div>
            <label className={s.label} htmlFor="realName">Real name (optional)</label>
            <input id="realName" className={s.input} maxLength={60} value={form.realName}
              onChange={(e) => setForm({ ...form, realName: e.target.value })} />
          </div>
        </div>
        {me.roster.length > 0 ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-[#ff5a1f]" checked={form.isCaptain}
              onChange={(e) => setForm({ ...form, isCaptain: e.target.checked })} />
            Make this player captain
          </label>
        ) : null}
        <button type="submit" className={s.btn} disabled={busy}>{busy ? "Adding…" : "Add player"}</button>
        {error ? <Notice tone="error">{error}</Notice> : null}
      </form>
    </div>
  );
}

export default function TeamPage() {
  const { me } = useBgmi();
  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 md:px-6">
      <SectionTitle kicker="Your squad" title="My team" />
      <SignInGate message="Sign in with Google to set up your team and roster.">
        {me ? (
          <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
            <ProfileForm me={me} />
            <RosterManager />
          </div>
        ) : (
          <LoadingBlock />
        )}
      </SignInGate>
    </div>
  );
}

TeamPage.getLayout = (page: ReactElement) => <BgmiShell title="My Team">{page}</BgmiShell>;
