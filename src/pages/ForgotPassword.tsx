import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { KeyRound, ArrowLeft } from "lucide-react";
import logoBlack from "@/assets/generic-logo.svg";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) {
      toast({ title: "Fout", description: error.message, variant: "destructive" });
      return;
    }
    setSent(true);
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
            <h1 className="font-display text-2xl font-bold">Wachtwoord vergeten</h1>
            <p className="text-sm text-muted-foreground">
              Vul uw e-mailadres in om een herstel-link te ontvangen.
            </p>
          </div>
          {sent ? (
            <div className="space-y-4 text-center text-sm">
              <p>
                Als <strong>{email}</strong> bekend is, sturen we zo een herstel-link.
                Controleer ook uw spam-folder.
              </p>
              <Link to="/admin/login" className="inline-flex items-center gap-1 text-primary hover:underline">
                <ArrowLeft className="h-4 w-4" /> Terug naar inloggen
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email" type="email" autoComplete="email" required
                  value={email} onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full bg-gradient-voorbeeld text-primary-foreground shadow-voorbeeld hover:opacity-95" size="lg" disabled={loading}>
                {loading ? "Versturen..." : "Stuur herstel-link"}
              </Button>
              <div className="text-center">
                <Link to="/admin/login" className="text-sm text-muted-foreground hover:underline">
                  Terug naar inloggen
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </main>
  );
};

export default ForgotPassword;
