import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState, type FormEvent, type ReactElement } from "react";

import { AdminGate } from "@/components/battleofmbi/admin-gate";
import s from "@/components/battleofmbi/bgmi.module.css";
import { MatchForm } from "@/components/battleofmbi/match-form";
import { PhaseChip, modeLabel } from "@/components/battleofmbi/match-ui";
import { BgmiShell, LoadingBlock, Notice, SectionTitle } from "@/components/battleofmbi/shell";
import { adminApi } from "@/lib/battleofmbi/admin-client";
import { BGMI_BASE, fileToBase64, formatMatchTime } from "@/lib/battleofmbi/client";
import type { AnnouncementView, BannerView, MapInfo, MatchSummary } from "@/lib/battleofmbi/types";

function BannerTool() {
  const [banner, setBanner] = useState<BannerView | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    void adminApi<{ banner: BannerView | null }>("/admin/banner").then((result) => setBanner(result.banner)).catch(() => null);
  }, []);

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await adminApi<{ banner: BannerView }>("/admin/banner", {
        method: "POST",
        body: { imageBase64: await fileToBase64(file), contentType: file.type, caption },
      });
      setBanner(result.banner);
      setFile(null);
      setCaption("");
      setMessage({ tone: "success", text: "Winner banner is live (old one replaced)." });
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Upload failed." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`${s.panel} space-y-4 p-6`}>
      <p className={`${s.display} text-lg font-black`}>Winner banner</p>
      {banner ? (
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- signed Supabase Storage URL */}
          <img src={banner.imageUrl} alt="" className="max-h-44 w-full object-cover" />
          <p className="text-sm">{banner.caption}</p>
          <button type="button" className="text-xs uppercase tracking-[0.2em] text-[#ff6b72]"
            onClick={() => void adminApi("/admin/banner", { method: "DELETE" }).then(() => setBanner(null))}>
            Remove banner
          </button>
        </div>
      ) : (
        <p className="text-sm text-[var(--muted)]">No active banner.</p>
      )}
      <form onSubmit={publish} className="space-y-3 border-t border-[var(--line)] pt-4">
        <input type="file" accept="image/jpeg,image/png,image/webp" className="text-sm"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <input className={s.input} placeholder="Banner text, e.g. Team Inferno wins Erangel Showdown!" maxLength={200}
          value={caption} onChange={(e) => setCaption(e.target.value)} required />
        <button type="submit" className={s.btn} disabled={busy || !file}>{busy ? "Uploading…" : "Publish banner"}</button>
        {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
      </form>
    </div>
  );
}

function AnnouncementTool() {
  const [current, setCurrent] = useState<AnnouncementView | null>(null);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void adminApi<{ announcement: AnnouncementView | null }>("/admin/announcement")
      .then((result) => setCurrent(result.announcement))
      .catch(() => null);
  }, []);

  async function publish(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await adminApi<{ announcement: AnnouncementView }>("/admin/announcement", { method: "POST", body: { body } });
      setCurrent(result.announcement);
      setBody("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`${s.panel} space-y-4 p-6`}>
      <p className={`${s.display} text-lg font-black`}>Announcement</p>
      {current ? (
        <div className="space-y-2">
          <Notice>{current.body}</Notice>
          <button type="button" className="text-xs uppercase tracking-[0.2em] text-[#ff6b72]"
            onClick={() => void adminApi("/admin/announcement", { method: "DELETE" }).then(() => setCurrent(null))}>
            Take down
          </button>
        </div>
      ) : (
        <p className="text-sm text-[var(--muted)]">No active announcement.</p>
      )}
      <form onSubmit={publish} className="space-y-3 border-t border-[var(--line)] pt-4">
        <textarea className={s.input} rows={3} maxLength={600} required value={body}
          placeholder="Shown to every player across Battle of MBI" onChange={(e) => setBody(e.target.value)} />
        <button type="submit" className={s.btn} disabled={busy}>{busy ? "Publishing…" : "Publish announcement"}</button>
        {error ? <Notice tone="error">{error}</Notice> : null}
      </form>
    </div>
  );
}

function Dashboard() {
  const router = useRouter();
  const [data, setData] = useState<{ matches: MatchSummary[]; maps: MapInfo[] } | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    adminApi<{ matches: MatchSummary[]; maps: MapInfo[] }>("/admin/matches")
      .then(setData)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load matches."));
  }, []);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <LoadingBlock />;

  return (
    <div className="space-y-10">
      <div>
        <SectionTitle
          kicker="Command center"
          title="Matches"
          right={
            <button type="button" className={s.btn} onClick={() => setShowForm((open) => !open)}>
              {showForm ? "Close" : "+ Host match"}
            </button>
          }
        />
        {showForm ? (
          <div className={`${s.panelHot} mb-8 p-6`}>
            <MatchForm
              maps={data.maps}
              submitLabel="Host / Publish match"
              onSubmit={async (values) => {
                const result = await adminApi<{ id: string }>("/admin/matches", { method: "POST", body: values });
                await router.push(`${BGMI_BASE}/admin/match/${result.id}`);
              }}
            />
          </div>
        ) : null}
        <div className="space-y-2">
          {data.matches.length === 0 ? <p className="text-[var(--muted)]">No matches yet.</p> : null}
          {data.matches.map((match) => (
            <Link key={match.id} href={`${BGMI_BASE}/admin/match/${match.id}`}
              className={`${s.tapTeam} flex flex-wrap items-center justify-between gap-3 px-5 py-4`}>
              <div>
                <p className={`${s.display} text-sm font-extrabold`}>{match.title}</p>
                <p className="text-sm text-[var(--muted)]">
                  {formatMatchTime(match.scheduledAt)} · {match.map?.name} · {modeLabel(match.teamSize)} · ₹{match.entryFeeInr}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-sm">{match.filledSlots}/{match.maxTeams}</span>
                <PhaseChip phase={match.phase} />
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <BannerTool />
        <AnnouncementTool />
      </div>
    </div>
  );
}

export default function AdminHome() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 md:px-6">
      <AdminGate>
        <Dashboard />
      </AdminGate>
    </div>
  );
}

AdminHome.getLayout = (page: ReactElement) => <BgmiShell title="Admin">{page}</BgmiShell>;
