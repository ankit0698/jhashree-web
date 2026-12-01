import { useState, type FormEvent } from "react";

import s from "@/components/battleofmbi/bgmi.module.css";
import { Notice } from "@/components/battleofmbi/shell";
import { istInputToIso, isoToIstInput } from "@/lib/battleofmbi/client";
import { CLOSE_OFFSETS, MAX_TEAMS_LIMIT, type MapInfo, type MatchSummary } from "@/lib/battleofmbi/types";

export type MatchFormValues = {
  title: string;
  mapId: string;
  teamSize: "solo" | "duo" | "squad";
  findTeamEnabled: boolean;
  entryFeeInr: number;
  perspective: "tpp" | "fpp";
  advancedRoom: boolean;
  description: string;
  scheduledAt: string;
  registrationClosesMinutes: number;
  maxTeams: number;
};

export function valuesFromMatch(match: MatchSummary & { mapId?: string }): MatchFormValues {
  return {
    title: match.title,
    mapId: match.mapId ?? match.map?.id ?? "",
    teamSize: match.teamSize,
    findTeamEnabled: match.findTeamEnabled,
    entryFeeInr: match.entryFeeInr,
    perspective: match.perspective,
    advancedRoom: match.advancedRoom,
    description: match.description ?? "",
    scheduledAt: match.scheduledAt,
    registrationClosesMinutes: match.closeOffsetMinutes,
    maxTeams: match.maxTeams,
  };
}

export function MatchForm({
  maps,
  initial,
  submitLabel,
  onSubmit,
}: {
  maps: MapInfo[];
  initial?: MatchFormValues;
  submitLabel: string;
  onSubmit: (values: MatchFormValues) => Promise<void>;
}) {
  const [values, setValues] = useState<MatchFormValues>(
    initial ?? {
      title: "",
      mapId: maps[0]?.id ?? "",
      teamSize: "squad",
      findTeamEnabled: true,
      entryFeeInr: 200,
      perspective: "tpp",
      advancedRoom: false,
      description: "",
      scheduledAt: "",
      registrationClosesMinutes: 30,
      maxTeams: 16,
    },
  );
  const [localTime, setLocalTime] = useState(initial?.scheduledAt ? isoToIstInput(initial.scheduledAt) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const set = <K extends keyof MatchFormValues>(key: K, value: MatchFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!localTime) {
      setError("Choose the match start time.");
      return;
    }
    setBusy(true);
    try {
      await onSubmit({ ...values, scheduledAt: istInputToIso(localTime) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the match.");
    } finally {
      setBusy(false);
    }
  }

  const toggle = (label: string, value: boolean, onChange: (next: boolean) => void) => (
    <div>
      <span className={s.label}>{label}</span>
      <div className="flex gap-2">
        {[true, false].map((option) => (
          <button
            key={String(option)}
            type="button"
            onClick={() => onChange(option)}
            className={`${value === option ? s.tapTeamOn : s.tapTeam} flex-1 px-4 py-2.5 text-center text-sm font-bold`}
          >
            {option ? "Yes" : "No"}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label className={s.label} htmlFor="title">Match name</label>
        <input id="title" className={s.input} required maxLength={80} value={values.title}
          onChange={(e) => set("title", e.target.value)} />
      </div>

      <div>
        <span className={s.label}>Map</span>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {maps.map((map) => (
            <button
              key={map.id}
              type="button"
              onClick={() => set("mapId", map.id)}
              className={`relative h-20 overflow-hidden border-2 bg-cover bg-center ${values.mapId === map.id ? "border-[var(--hot)]" : "border-transparent opacity-60 hover:opacity-100"}`}
              style={{ backgroundImage: `url(${map.imageUrl})` }}
            >
              <span className={`${s.display} absolute inset-x-0 bottom-0 bg-black/70 py-1 text-[0.6rem] font-bold`}>{map.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <span className={s.label}>Mode</span>
          <div className="flex gap-2">
            {(["solo", "duo", "squad"] as const).map((mode) => (
              <button key={mode} type="button" onClick={() => set("teamSize", mode)}
                className={`${values.teamSize === mode ? s.tapTeamOn : s.tapTeam} flex-1 px-3 py-2.5 text-center text-sm font-bold capitalize`}>
                {mode}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className={s.label}>Perspective</span>
          <div className="flex gap-2">
            {(["tpp", "fpp"] as const).map((perspective) => (
              <button key={perspective} type="button" onClick={() => set("perspective", perspective)}
                className={`${values.perspective === perspective ? s.tapTeamOn : s.tapTeam} flex-1 px-3 py-2.5 text-center text-sm font-bold uppercase`}>
                {perspective}
              </button>
            ))}
          </div>
        </div>
        {values.teamSize !== "solo"
          ? toggle("Find team while registering", values.findTeamEnabled, (next) => set("findTeamEnabled", next))
          : null}
        {toggle("Advanced room", values.advancedRoom, (next) => set("advancedRoom", next))}
        <div>
          <label className={s.label} htmlFor="fee">Entry fee (₹ per team)</label>
          <input id="fee" type="number" min={1} step={1} className={s.input} required value={values.entryFeeInr}
            onChange={(e) => set("entryFeeInr", Number(e.target.value))} />
        </div>
        <div>
          <label className={s.label} htmlFor="slots">Total slots (max {MAX_TEAMS_LIMIT})</label>
          <input id="slots" type="number" min={1} max={MAX_TEAMS_LIMIT} step={1} className={s.input} required value={values.maxTeams}
            onChange={(e) => set("maxTeams", Number(e.target.value))} />
        </div>
        <div>
          <label className={s.label} htmlFor="start">Match start (IST)</label>
          <input id="start" type="datetime-local" className={s.input} required value={localTime}
            onChange={(e) => setLocalTime(e.target.value)} style={{ colorScheme: "dark" }} />
        </div>
        <div>
          <label className={s.label} htmlFor="close">Registration closes</label>
          <select id="close" className={s.input} value={values.registrationClosesMinutes}
            onChange={(e) => set("registrationClosesMinutes", Number(e.target.value))}>
            {CLOSE_OFFSETS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes >= 60 ? `${minutes / 60} hour${minutes > 60 ? "s" : ""}` : `${minutes} min`} before start
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className={s.label} htmlFor="description">Description (optional)</label>
        <textarea id="description" rows={4} maxLength={2000} className={s.input} value={values.description}
          onChange={(e) => set("description", e.target.value)} placeholder="Rules, prize pool, scoring…" />
      </div>

      <button type="submit" className={s.btn} disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
      {error ? <Notice tone="error">{error}</Notice> : null}
    </form>
  );
}
