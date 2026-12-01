import { useRouter } from "next/router";
import { useEffect, useState, type ReactElement } from "react";

import { BgmiShell, LoadingBlock, Notice } from "@/components/battleofmbi/shell";
import { takeSignInNext } from "@/lib/battleofmbi/client";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

/** Google OAuth returns here; the browser client finishes the PKCE exchange. */
export default function AuthCallback() {
  const router = useRouter();
  const [exchangeError, setError] = useState("");
  const providerError =
    typeof router.query.error_description === "string" ? router.query.error_description : "";
  const error = providerError || exchangeError;

  useEffect(() => {
    if (!router.isReady || providerError) return;
    const next = takeSignInNext();
    const supabase = getSupabaseBrowserClient();

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      void router.replace(next);
    };

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) finish();
    });

    void (async () => {
      const code = typeof router.query.code === "string" ? router.query.code : null;
      const { data: current } = await supabase.auth.getSession();
      if (current.session) {
        finish();
        return;
      }
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          // The client may already have exchanged the code automatically.
          const { data: retry } = await supabase.auth.getSession();
          if (retry.session) finish();
          else setError("Sign-in failed. Please try again.");
          return;
        }
        finish();
      }
    })();

    return () => data.subscription.unsubscribe();
  }, [router, providerError]);

  return (
    <BgmiShell title="Signing in">
      <div className="mx-auto max-w-lg px-4 py-16">
        {error ? <Notice tone="error">{error}</Notice> : <LoadingBlock label="Deploying" />}
      </div>
    </BgmiShell>
  );
}

AuthCallback.getLayout = (page: ReactElement) => page;
