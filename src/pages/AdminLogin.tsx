import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { ShieldCheck } from "lucide-react";
import logoBlack from "@/assets/generic-logo.svg";

const AdminLogin = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const verifyStaff = async (userId: string): Promise<boolean> => {
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const found = (roles ?? []).map((r) => String(r.role));
    return found.includes("staff") || found.includes("admin");
  };

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) return;
      const isStaff = await verifyStaff(session.user.id);
      if (isStaff) navigate("/admin/dashboard", { replace: true });
      else await supabase.auth.signOut();
    });
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      setLoading(false);
      toast({
        title: "Inloggen mislukt",
        description: error?.message ?? "Onbekende fout",
        variant: "destructive",
      });
      return;
    }
    const isStaff = await verifyStaff(data.session.user.id);
    setLoading(false);
    if (!isStaff) {
      await supabase.auth.signOut();
      toast({
        title: "Geen toegang",
        description: "Dit account heeft geen medewerkersrechten.",
        variant: "destructive",
      });
      return;
    }
    navigate("/admin/dashboard", { replace: true });
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-secondary/60 to-background" />
      <div className="absolute -top-40 left-1/2 -z-10 h-[400px] w-[400px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />

      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <img src={logoBlack} alt="Voorbeeld Autobedrijf" className="mx-auto h-12 w-auto dark:invert" />
        </div>

        <div className="rounded-2xl border border-border bg-card p-8 shadow-elegant">
          <div className="mb-6 space-y-2 text-center">
            <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h1 className="font-display text-2xl font-bold">Medewerkers login</h1>
            <p className="text-sm text-muted-foreground">Log in om claims te beheren</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Wachtwoord</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              className="w-full bg-gradient-voorbeeld text-primary-foreground shadow-voorbeeld hover:opacity-95"
              size="lg"
              disabled={loading}
            >
              {loading ? "Bezig met inloggen..." : "Inloggen"}
            </Button>
            <div className="text-center">
              <Link to="/admin/wachtwoord-vergeten" className="text-sm text-muted-foreground hover:text-primary hover:underline">
                Wachtwoord vergeten?
              </Link>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
};

export default AdminLogin;
