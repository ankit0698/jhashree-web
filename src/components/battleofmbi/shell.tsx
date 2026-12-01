import type { Session } from "@supabase/supabase-js";
import { Orbitron, Rajdhani } from "next/font/google";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import s from "@/components/battleofmbi/bgmi.module.css";
import { BGMI_BASE, bgmiApi, useBgmiSession } from "@/lib/battleofmbi/client";
import type { MeResponse } from "@/lib/battleofmbi/types";

const orbitron = Orbitron({
  subsets: ["latin"],
  weight: ["500", "700", "800", "900"],
  variable: "--font-orbitron",
});

const rajdhani = Rajdhani({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-rajdhani",
});

type BgmiContextValue = {
  session: Session | null;
  ready: boolean;
  me: MeResponse | null;
  setMe: (me: MeResponse) => void;
  refreshMe: () => Promise<void>;
  signIn: (nextPath?: string) => void;
  signOut: () => Promise<void>;
};

const BgmiContext = createContext<BgmiContextValue | null>(null);

export function useBgmi() {
  const value = useContext(BgmiContext);
  if (!value) throw new Error("useBgmi must be used inside <BgmiShell>.");
  return value;
}

const NAV = [
  { href: BGMI_BASE, label: "Lobby" },
  { href: `${BGMI_BASE}/history`, label: "Match History" },
  { href: `${BGMI_BASE}/leaderboard`, label: "Leaderboard" },
  { href: `${BGMI_BASE}/team`, label: "My Team" },
];

export function Logo() {
  return (
    <Link href={BGMI_BASE} className="flex items-center gap-2.5">
      <svg viewBox="0 0 40 40" className="h-8 w-8" aria-hidden>
        <circle cx="20" cy="20" r="15" fill="none" stroke="#ff5a1f" strokeWidth="2.5" />
        <circle cx="20" cy="20" r="3" fill="#ffc400" />
        <path d="M20 1v10M20 29v10M1 20h10M29 20h10" stroke="#ff5a1f" strokeWidth="2.5" />
      </svg>
      <span className={`${s.display} text-[0.95rem] font-black leading-none`}>
        Battle<span className="text-[var(--hot)]"> of </span>MBI
      </span>
    </Link>
  );
}

export function BgmiShell({
  children,
  title,
  description = "Battle of MBI — BGMI custom room matches by Jhashree Productions. Register your squad, book a slot, drop in.",
}: {
  children: ReactNode;
  title?: string;
  description?: string;
}) {
  const router = useRouter();
  const { session, ready, signIn, signOut } = useBgmiSession();
  const [loadedMe, setMe] = useState<MeResponse | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const me = session && loadedMe?.profile.id === session.user.id ? loadedMe : null;
  const token = session?.access_token ?? null;

  const refreshMe = useCallback(async () => {
    if (!token) return;
    try {
      setMe(await bgmiApi<MeResponse>("/me", { token }));
    } catch {
      setMe(null);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    bgmiApi<MeResponse>("/me", { token })
      .then((result) => active && setMe(result))
      .catch(() => active && setMe(null));
    return () => {
      active = false;
    };
  }, [token]);

  // Admin pages are reached from the website admin panel (/admin, Firebase login).
  const nav = NAV;
  const pageTitle = title ? `${title} · Battle of MBI` : "Battle of MBI · BGMI Custom Matches";

  return (
    <BgmiContext.Provider value={{ session, ready, me, setMe, refreshMe, signIn, signOut }}>
      <Head>
        <title>{pageTitle}</title>
        <meta name="description" content={description} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#050608" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={description} />
        <meta property="og:image" content="/battleofmbi/maps/erangel.jpg" />
        <link rel="icon" href="/assets/brand-logo.png" />
      </Head>
      <div className={`${orbitron.variable} ${rajdhani.variable} ${s.root}`}>
        <header className="sticky top-0 z-50 border-b border-[var(--line)] bg-[rgba(5,6,8,0.82)] backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-6">
            <Logo />
            <nav className="hidden items-center gap-6 md:flex">
              {nav.map((item) => {
                const active =
                  item.href === BGMI_BASE ? router.pathname === BGMI_BASE : router.pathname.startsWith(item.href);
                return (
                  <Link key={item.href} href={item.href} className={`${s.navLink} ${active ? s.navActive : ""}`}>
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="flex items-center gap-3">
              {!ready ? null : session ? (
                <div className="hidden items-center gap-3 md:flex">
                  <span className="max-w-[160px] truncate text-sm text-[var(--muted)]">
                    {me?.profile.teamName || session.user.email}
                  </span>
                  <button type="button" className={s.btnGhost} style={{ padding: "0.5rem 1rem" }} onClick={() => void signOut()}>
                    Sign out
                  </button>
                </div>
              ) : (
                <button type="button" className={s.btn} style={{ padding: "0.55rem 1.1rem" }} onClick={() => signIn()}>
                  <GoogleMark /> Sign in
                </button>
              )}
              <button
                type="button"
                className="md:hidden"
                aria-label="Menu"
                onClick={() => setMenuOpen((open) => !open)}
              >
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d={menuOpen ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h10"} />
                </svg>
              </button>
            </div>
          </div>
          {menuOpen ? (
            <div className="border-t border-[var(--line)] px-4 pb-4 md:hidden">
              {nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`${s.navLink} block py-3`}
                >
                  {item.label}
                </Link>
              ))}
              {session ? (
                <button type="button" className={`${s.navLink} block py-3`} onClick={() => void signOut()}>
                  Sign out
                </button>
              ) : null}
            </div>
          ) : null}
          <div className={s.hazardThin} />
        </header>

        <main>{children}</main>

        <footer className="mt-20 border-t border-[var(--line)]">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-10 md:flex-row md:items-center md:px-6">
            <div>
              <Logo />
              <p className="mt-3 max-w-md text-sm text-[var(--muted)]">
                Custom room matches organised by Jhashree Productions Pvt. Ltd., Madhubani.
                Battle of MBI is an independent community event, not affiliated with KRAFTON.
              </p>
            </div>
            <Link href="/" className="text-sm text-[var(--muted)] hover:text-[var(--text)]">
              ← jhashreeproductions.com
            </Link>
          </div>
        </footer>
      </div>
    </BgmiContext.Provider>
  );
}

export function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** Page-level guard for signed-in-only screens. */
export function SignInGate({ children, message }: { children: ReactNode; message?: string }) {
  const { session, ready, signIn } = useBgmi();
  if (!ready) return <LoadingBlock />;
  if (!session) {
    return (
      <div className={`${s.panelHot} mx-auto my-16 max-w-lg p-8 text-center`}>
        <p className={`${s.display} text-xl font-black`}>Identify yourself, soldier</p>
        <p className="mt-3 text-[var(--muted)]">{message ?? "Sign in with Google to continue."}</p>
        <button type="button" className={`${s.btn} mt-6`} onClick={() => signIn()}>
          <GoogleMark /> Sign in with Google
        </button>
      </div>
    );
  }
  return <>{children}</>;
}

export function LoadingBlock({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-20 text-[var(--muted)]">
      <svg viewBox="0 0 40 40" className={`${s.reticle} h-8 w-8`} style={{ position: "static", opacity: 1, animationDuration: "1.6s" }}>
        <circle cx="20" cy="20" r="15" fill="none" stroke="#ff5a1f" strokeWidth="2.5" strokeDasharray="20 8" />
      </svg>
      <span className={`${s.display} text-xs tracking-[0.3em]`}>{label}…</span>
    </div>
  );
}

export function SectionTitle({ kicker, title, right }: { kicker: string; title: string; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-[0.7rem] font-bold uppercase tracking-[0.35em] text-[var(--hot)]">{kicker}</p>
        <h2 className={`${s.display} mt-1 text-2xl font-black md:text-3xl`}>{title}</h2>
      </div>
      {right}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "success"; children: ReactNode }) {
  const color =
    tone === "error" ? "border-[var(--blood)] text-[#ff8a90]" : tone === "success" ? "border-[var(--win)] text-[var(--win)]" : "border-[var(--neon)] text-[var(--neon)]";
  return <div className={`border-l-4 bg-[rgba(255,255,255,0.03)] px-4 py-3 text-sm ${color}`}>{children}</div>;
}
