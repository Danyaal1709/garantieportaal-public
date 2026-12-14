import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { KeyRound } from "lucide-react";
import logoBlack from "@/assets/generic-logo.svg";

const ResetPassword = () => {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const hasPasswordFlowHash =
      typeof window !== "undefined" &&
      (window.location.hash.includes("type=recovery") || window.location.hash.includes("type=invite"));

    if (hasPasswordFlowHash) {
      sessionStorage.setItem("auth_password_flow", "1");
      setReady(true);
    }

    // Only trust an explicit PASSWORD_RECOVERY event from Supabase, which fires
    // when the recovery hash is parsed on this page. We must NOT enable the form
    // for any pre-existing logged-in session (e.g. a staff user who happens to
    // be signed in), since that would let them change another user's password.
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        sessionStorage.setItem("auth_password_flow", "1");
        setReady(true);
      }
      if (event === "SIGNED_IN" && sessionStorage.getItem("auth_password_flow") === "1") {
        setReady(true);
      }
    });
    // If the URL contains a recovery/invite hash but the SDK already consumed it
    // before our listener attached, detectSessionInUrl may have fired earlier;
    // in that case the marker above keeps this form enabled for this tab only.
    return () => sub.subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast({ title: "Te kort", description: "Wachtwoord moet minimaal 8 tekens zijn.", variant: "destructive" });
      return;
    }
    if (password !== confirm) {
      toast({ title: "Komt niet overeen", description: "De wachtwoorden zijn niet gelijk.", variant: "destructive" });
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      toast({ title: "Fout", description: error.message, variant: "destructive" });
      return;
    }
    sessionStorage.removeItem("auth_password_flow");
    toast({ title: "Wachtwoord gewijzigd", description: "U bent ingelogd." });
    navigate("/admin/dashboard", { replace: true });
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-secondary/60 to-background" />
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <img src={logoBlack} alt="Voorbeeld Autobedrijf" className="mx-auto h-12 w-auto dark:invert" />
        </div>
        <div className="rounded-2xl border border-border bg-card p-8 shadow-elegant">
          <div className="mb-6 space-y-2 text-center">
            <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <KeyRound className="h-5 w-5" />
            </div>
            <h1 className="font-display text-2xl font-bold">Nieuw wachtwoord</h1>
            <p className="text-sm text-muted-foreground">Kies een nieuw wachtwoord (min. 8 tekens).</p>
          </div>
          {!ready ? (
            <p className="text-center text-sm text-muted-foreground">
              Bezig met laden... Klik anders opnieuw op de link uit uw e-mail.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Nieuw wachtwoord</Label>
                <Input id="password" type="password" autoComplete="new-password" required
                  value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm">Bevestig wachtwoord</Label>
                <Input id="confirm" type="password" autoComplete="new-password" required
                  value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </div>
              <Button type="submit" className="w-full bg-gradient-voorbeeld text-primary-foreground shadow-voorbeeld hover:opacity-95" size="lg" disabled={loading}>
                {loading ? "Opslaan..." : "Wachtwoord wijzigen"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
};

export default ResetPassword;
