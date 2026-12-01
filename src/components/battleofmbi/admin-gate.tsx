import Link from "next/link";
import type { ReactNode } from "react";

import s from "@/components/battleofmbi/bgmi.module.css";
import { LoadingBlock } from "@/components/battleofmbi/shell";
import { useAdminSession } from "@/hooks/use-admin-session";

/**
 * Same admin login as the rest of the website (/admin, Firebase). Signed-out
 * visitors are sent to /admin/login. Every admin API route verifies the
 * Firebase ID token itself — this gate is only for the UI.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const { user, isCheckingSession } = useAdminSession();
  if (isCheckingSession || !user) return <LoadingBlock label="Checking admin" />;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--muted)]">
        <span>
          Admin: <span className="text-[var(--text)]">{user.email}</span>
        </span>
        <Link href="/admin" className={s.btnGhost} style={{ padding: "0.5rem 1rem" }}>
          ‹ Website admin
        </Link>
      </div>
      {children}
    </>
  );
}
