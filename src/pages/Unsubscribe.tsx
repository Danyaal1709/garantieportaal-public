import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

type State =
  | { kind: "loading" }
  | { kind: "valid" }
  | { kind: "already" }
  | { kind: "invalid" }
  | { kind: "submitting" }
  | { kind: "done" }
  | { kind: "error"; message: string };

export default function Unsubscribe() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");

  useEffect(() => {
    if (!token) {
      setState({ kind: "invalid" });
      return;
    }
    const url = `${SUPABASE_URL}/functions/v1/handle-email-unsubscribe?token=${encodeURIComponent(token)}`;
    fetch(url, { headers: { apikey: SUPABASE_ANON } })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
          setState({ kind: "invalid" });
          return;
        }
        if (data?.valid === false && data?.reason === "already_unsubscribed") {
          setState({ kind: "already" });
        } else if (data?.valid === true) {
          setState({ kind: "valid" });
        } else {
          setState({ kind: "invalid" });
        }
      })
      .catch(() => setState({ kind: "invalid" }));
  }, [token]);

  const confirm = async () => {
    if (!token) return;
    setState({ kind: "submitting" });
    try {
      const r = await fetch(
        `${SUPABASE_URL}/functions/v1/handle-email-unsubscribe`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: SUPABASE_ANON,
          },
          body: JSON.stringify({ token }),
        },
      );
      const data = await r.json().catch(() => ({}));
      if (r.ok && (data?.success === true || data?.reason === "already_unsubscribed")) {
        setState({ kind: "done" });
      } else {
        setState({ kind: "error", message: data?.error ?? "Er ging iets mis." });
      }
    } catch {
      setState({ kind: "error", message: "Er ging iets mis. Probeer opnieuw." });
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-elegant">
          <h1 className="mb-3 text-2xl font-semibold text-foreground">
            Uitschrijven van e-mails
          </h1>

          {state.kind === "loading" && (
            <p className="text-sm text-muted-foreground">Bezig met laden...</p>
          )}

          {state.kind === "valid" && (
            <>
              <p className="mb-6 text-sm text-muted-foreground">
                Klik hieronder om te bevestigen dat u geen e-mails meer wilt
                ontvangen.
              </p>
              <Button onClick={confirm} className="w-full">
                Bevestig uitschrijven
              </Button>
            </>
          )}

          {state.kind === "submitting" && (
            <p className="text-sm text-muted-foreground">Bezig met uitschrijven...</p>
          )}

          {state.kind === "done" && (
            <p className="text-sm text-foreground">
              U bent uitgeschreven. U ontvangt geen e-mails meer van ons.
            </p>
          )}

          {state.kind === "already" && (
            <p className="text-sm text-foreground">
              U bent al uitgeschreven. Er is verder niets nodig.
            </p>
          )}

          {state.kind === "invalid" && (
            <p className="text-sm text-destructive">
              Deze uitschrijflink is niet geldig of is verlopen.
            </p>
          )}

          {state.kind === "error" && (
            <p className="text-sm text-destructive">{state.message}</p>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
