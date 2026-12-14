import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuSub,
  DropdownMenuSubTrigger, DropdownMenuSubContent, DropdownMenuPortal,
} from "@/components/ui/dropdown-menu";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { logAudit } from "@/lib/audit";
import {
  ArrowLeft, LogOut, LayoutDashboard, Users, Bell, FileText, ListChecks,
  ShieldAlert, Ban, ToggleLeft, Archive, History, Plus, Trash2, Save,
  MoreHorizontal, KeyRound, Mail, UserCog, Power, BellOff, BellRing, Copy,
  CalendarClock, ChevronLeft, ChevronRight, Sparkles, Calendar as CalendarIcon,
} from "lucide-react";

type TabKey =
  | "overview" | "employees" | "availability" | "notifications" | "texts" | "statuses"
  | "spam" | "ips" | "form" | "claims" | "audit" | "ai_clauses" | "ai_skills";

const TABS: { key: TabKey; label: string; icon: React.ElementType }[] = [
  { key: "overview",      label: "Overzicht",         icon: LayoutDashboard },
  { key: "employees",     label: "Medewerkers",       icon: Users },
  { key: "availability",  label: "Beschikbaarheid",   icon: CalendarClock },
  { key: "notifications", label: "Notificaties",      icon: Bell },
  { key: "texts",         label: "Teksten",           icon: FileText },
  { key: "ai_clauses",    label: "AI clausules",      icon: Sparkles },
  { key: "ai_skills",     label: "AI skills",         icon: Sparkles },
  { key: "statuses",      label: "Claimstatussen",    icon: ListChecks },
  { key: "spam",          label: "Spamregels",        icon: ShieldAlert },
  { key: "ips",           label: "IP-blokkades",      icon: Ban },
  { key: "form",          label: "Formulier & bezwaar", icon: ToggleLeft },
  { key: "claims",        label: "Claims (archief)",  icon: Archive },
  { key: "audit",         label: "Auditlog",          icon: History },
];

export default function AdminSettings() {
  const navigate = useNavigate();
  const [active, setActive] = useState<TabKey>("overview");

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/admin");
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader
        rightSlot={
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/admin/dashboard"><ArrowLeft className="h-4 w-4" /> Dashboard</Link>
            </Button>
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="h-4 w-4" /> Uitloggen
            </Button>
          </div>
        }
      />
      <main className="flex-1 px-4 py-8">
        <div className="mx-auto max-w-7xl">
          <header className="mb-6">
            <h1 className="font-display text-3xl font-bold tracking-tight">Beheer & instellingen</h1>
            <p className="mt-1 text-muted-foreground">Centraal bedieningspaneel voor het portaal.</p>
          </header>

          <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
            {/* Sidebar */}
            <nav className="rounded-2xl border border-border bg-card p-2 shadow-sm h-fit lg:sticky lg:top-20">
              {TABS.map((t) => {
                const Icon = t.icon;
                const isActive = active === t.key;
                return (
                  <button
                    key={t.key}
                    onClick={() => setActive(t.key)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-left transition-colors ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-secondary text-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Content */}
            <section className="rounded-2xl border border-border bg-card p-6 shadow-sm min-h-[60vh]">
              {active === "overview"      && <OverviewTab />}
              {active === "employees"     && <EmployeesTab />}
              {active === "availability"  && <AvailabilityTab />}
              {active === "notifications" && <NotificationsTab />}
              {active === "texts"         && <TextsTab />}
              {active === "statuses"      && <StatusesTab />}
              {active === "spam"          && <SpamTab />}
              {active === "ips"           && <IpsTab />}
              {active === "form"          && <FormTab />}
              {active === "claims"        && <ClaimsTab />}
              {active === "audit"         && <AuditTab />}
              {active === "ai_clauses"    && <AiClausesTab />}
              {active === "ai_skills"     && <AiSkillsTab />}
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

/* ============================================================
   1. OVERVIEW
   ============================================================ */
const FINAL_STATUSES = ["approved", "rejected", "afgehandeld", "afgewezen", "goedgekeurd"];
const MONTH_NAMES = [
  "Januari", "Februari", "Maart", "April", "Mei", "Juni",
  "Juli", "Augustus", "September", "Oktober", "November", "December",
];

type OverviewClaim = {
  id: string; status: string; assigned_to: string | null;
  created_at: string; archived_at: string | null; deleted_at: string | null;
  resolved_at: string | null;
};

function OverviewTab() {
  const now = new Date();
  const [month, setMonth] = useState<{ y: number; m: number }>({
    y: now.getFullYear(), m: now.getMonth(),
  });
  const [claims, setClaims] = useState<OverviewClaim[] | null>(null);
  const [spamCount, setSpamCount] = useState(0);
  const [ipsCount, setIpsCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [claimsRes, spamRes, ipsRes] = await Promise.all([
        supabase.from("claims").select("id, status, assigned_to, created_at, archived_at, deleted_at, resolved_at"),
        supabase.from("spam_logs").select("id", { count: "exact", head: true }),
        supabase.from("blocked_ips").select("id", { count: "exact", head: true }),
      ]);
      setClaims((claimsRes.data ?? []) as OverviewClaim[]);
      setSpamCount(spamRes.count ?? 0);
      setIpsCount(ipsRes.count ?? 0);
      setLoading(false);
    })();
  }, []);

  const monthStart = useMemo(() => new Date(month.y, month.m, 1), [month]);
  const monthEnd = useMemo(() => new Date(month.y, month.m + 1, 1), [month]);
  const isCurrentMonth = month.y === now.getFullYear() && month.m === now.getMonth();

  const stats = useMemo(() => {
    if (!claims) return null;
    const all = claims.filter((c) => !c.deleted_at);
    const startMs = monthStart.getTime();
    const endMs = monthEnd.getTime();

    // Claims aangemaakt in deze maand
    const createdThisMonth = all.filter((c) => {
      const t = new Date(c.created_at).getTime();
      return t >= startMs && t < endMs;
    });

    // Claims afgehandeld (resolved) in deze maand
    const resolvedThisMonth = all.filter((c) => {
      if (!c.resolved_at) return false;
      const t = new Date(c.resolved_at).getTime();
      return t >= startMs && t < endMs;
    });

    // Open claims = cumulatief: alles dat aan het einde van de geselecteerde maand
    // bestond en nog niet was afgehandeld (rolt door uit eerdere maanden)
    const openAtMonthEnd = all.filter((c) => {
      const created = new Date(c.created_at).getTime();
      if (created >= endMs) return false; // bestond nog niet
      if (!c.resolved_at) return true; // nog steeds open
      return new Date(c.resolved_at).getTime() >= endMs; // pas later afgehandeld
    });

    const submittedOpen = openAtMonthEnd.filter((c) => c.status === "submitted").length;
    const inProgressOpen = openAtMonthEnd.filter(
      (c) => c.status !== "submitted" && !FINAL_STATUSES.includes(c.status)
    ).length;

    const approved = resolvedThisMonth.filter((c) => c.status === "approved" || c.status === "goedgekeurd").length;
    const rejected = resolvedThisMonth.filter((c) => c.status === "rejected" || c.status === "afgewezen").length;

    // Echte doorlooptijd in dagen
    const durations = resolvedThisMonth
      .map((c) => new Date(c.resolved_at!).getTime() - new Date(c.created_at).getTime())
      .filter((d) => d >= 0);
    const avgDays = durations.length === 0 ? 0
      : durations.reduce((a, b) => a + b, 0) / durations.length / (1000 * 60 * 60 * 24);

    // Per medewerker (claims aangemaakt in deze maand)
    const perMap = new Map<string, number>();
    createdThisMonth.forEach((c) => {
      const k = c.assigned_to ?? "Niet toegewezen";
      perMap.set(k, (perMap.get(k) ?? 0) + 1);
    });
    const perAssignee = Array.from(perMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    return {
      submitted: submittedOpen,
      in_progress: inProgressOpen,
      approved, rejected,
      perAssignee,
      avgDays: Math.round(avgDays * 10) / 10,
      resolvedCount: resolvedThisMonth.length,
      createdCount: createdThisMonth.length,
    };
  }, [claims, monthStart, monthEnd]);

  const goPrev = () => setMonth((p) => p.m === 0 ? { y: p.y - 1, m: 11 } : { y: p.y, m: p.m - 1 });
  const goNext = () => {
    if (isCurrentMonth) return;
    setMonth((p) => p.m === 11 ? { y: p.y + 1, m: 0 } : { y: p.y, m: p.m + 1 });
  };

  if (loading || !stats) return <p className="text-muted-foreground">Statistieken laden...</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Overzicht</h2>
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background p-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={goPrev} aria-label="Vorige maand">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[140px] text-center text-sm font-medium tabular-nums">
            {MONTH_NAMES[month.m]} {month.y}
          </span>
          <Button
            variant="ghost" size="icon" className="h-8 w-8"
            onClick={goNext}
            disabled={isCurrentMonth}
            aria-label="Volgende maand"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Cijfers van deze maand. {stats.createdCount} nieuwe claim(s), {stats.resolvedCount} afgehandeld.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Open (ingediend)"     value={stats.submitted} />
        <Stat label="In behandeling"       value={stats.in_progress} />
        <Stat label="Gehonoreerd"          value={stats.approved} tone="green" />
        <Stat label="Afgewezen"            value={stats.rejected} tone="red" />
        <Stat label="Verdachte pogingen"   value={spamCount} tone="amber" />
        <Stat label="Geblokkeerde IP's"    value={ipsCount} tone="red" />
        <Stat
          label="Gem. doorlooptijd"
          value={stats.resolvedCount === 0 ? "—" : `${stats.avgDays} d`}
        />
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Claims per medewerker ({MONTH_NAMES[month.m]})
        </h3>
        <div className="rounded-xl border border-border">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Medewerker</TableHead><TableHead className="text-right">Aantal</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {stats.perAssignee.length === 0 ? (
                <TableRow><TableCell colSpan={2} className="text-center text-muted-foreground py-4">Geen claims deze maand.</TableCell></TableRow>
              ) : stats.perAssignee.map((p) => (
                <TableRow key={p.name}><TableCell>{p.name}</TableCell><TableCell className="text-right font-medium">{p.count}</TableCell></TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: "green" | "red" | "amber" }) {
  const toneCls =
    tone === "green" ? "text-emerald-600" :
    tone === "red"   ? "text-destructive" :
    tone === "amber" ? "text-amber-600" : "text-foreground";
  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${toneCls}`}>{value}</p>
    </div>
  );
}

/* ============================================================
   2. EMPLOYEES
   ============================================================ */
type Employee = {
  id: string; name: string; email: string; role: string;
  is_active: boolean; receives_notifications: boolean;
  assignment_order: number | null; max_active_claims: number;
  google_email?: string | null;
};

function EmployeesTab() {
  const [list, setList] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState(""); const [email, setEmail] = useState("");
  const [role, setRole] = useState("medewerker");

  // Dialog state
  const [pwTarget, setPwTarget] = useState<Employee | null>(null);
  const [pwValue, setPwValue] = useState("");
  const [pwValue2, setPwValue2] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwShow, setPwShow] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);

  const load = async () => {
    setLoading(true);
    const [{ data }, { data: tokens }] = await Promise.all([
      supabase.from("employees").select("*").order("name"),
      supabase.from("employee_google_tokens").select("employee_id, google_email"),
    ]);
    const tokenMap = new Map<string, string>((tokens ?? []).map((t: { employee_id: string; google_email: string }) => [t.employee_id, t.google_email]));
    const sorted = ((data ?? []) as Employee[]).map((e) => ({ ...e, google_email: tokenMap.get(e.id) ?? null })).slice().sort((a, b) => {
      const ao = a.assignment_order ?? Number.POSITIVE_INFINITY;
      const bo = b.assignment_order ?? Number.POSITIVE_INFINITY;
      if (ao !== bo) return ao - bo;
      return a.name.localeCompare(b.name);
    });
    setList(sorted);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!name.trim() || !email.trim()) { toast.error("Naam en e-mail zijn verplicht"); return; }
    const { error } = await supabase.from("employees").insert({ name: name.trim(), email: email.trim().toLowerCase(), role });
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "employee.create", entityType: "employee", newValue: { name, email, role } });
    toast.success("Medewerker toegevoegd");
    setName(""); setEmail(""); setRole("medewerker"); load();
  };

  const update = async (e: Employee, patch: Partial<Employee>) => {
    const { google_email: _gmail, ...dbPatch } = patch;
    const { error } = await supabase.from("employees").update(dbPatch).eq("id", e.id);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "employee.update", entityType: "employee", entityId: e.id, oldValue: e, newValue: { ...e, ...patch } });
    toast.success("Opgeslagen");
    load();
  };

  const remove = async (e: Employee) => {
    const { error } = await supabase.from("employees").delete().eq("id", e.id);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "employee.delete", entityType: "employee", entityId: e.id, oldValue: e });
    toast.success("Verwijderd"); load();
  };

  // Helper: extract real error message from a non-2xx edge function response
  const extractFnError = async (
    data: unknown,
    error: unknown,
    fallback = "Mislukt",
  ): Promise<string> => {
    const dataErr = (data as { error?: string } | null)?.error;
    if (dataErr) return dataErr;
    const ctxRes = (error as { context?: { response?: Response } } | null)?.context?.response;
    if (ctxRes) {
      try {
        const cloned = ctxRes.clone();
        const body = await cloned.json();
        if (body?.error) return String(body.error);
      } catch {
        try {
          const text = await ctxRes.clone().text();
          if (text) return text;
        } catch {/* ignore */}
      }
    }
    const msg = (error as { message?: string } | null)?.message;
    return msg ?? fallback;
  };

  const sendResetLink = async (e: Employee) => {
    const { data, error } = await supabase.functions.invoke("admin-employee-actions", {
      body: { type: "send_reset", email: e.email, redirect_to: `${window.location.origin}/reset-password` },
    });
    if (error || (data as { error?: string })?.error) {
      toast.error(await extractFnError(data, error, "Versturen mislukt"));
      return;
    }
    await logAudit({ action: "employee.password_reset_sent", entityType: "employee", entityId: e.id });
    toast.success(`Reset-link verstuurd naar ${e.email}`);
  };

  const generatePassword = () => {
    const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const lower = "abcdefghijkmnpqrstuvwxyz";
    const digits = "23456789";
    const symbols = "!@#$%^&*-_=+";
    const all = upper + lower + digits + symbols;
    const pick = (set: string) => set[Math.floor(Math.random() * set.length)];
    const required = [pick(upper), pick(lower), pick(digits), pick(symbols)];
    const rest = Array.from({ length: 12 }, () => pick(all));
    const arr = [...required, ...rest].sort(() => Math.random() - 0.5);
    const pw = arr.join("");
    setPwValue(pw);
    setPwValue2(pw);
    setPwShow(true);
  };

  const setPassword = async () => {
    if (!pwTarget) return;
    if (pwValue.length < 12) { toast.error("Minimaal 12 tekens"); return; }
    if (pwValue !== pwValue2) { toast.error("Wachtwoorden komen niet overeen"); return; }
    setPwSaving(true);
    const { data, error } = await supabase.functions.invoke("admin-employee-actions", {
      body: { type: "set_password", email: pwTarget.email, new_password: pwValue },
    });
    setPwSaving(false);
    if (error || (data as { error?: string })?.error) {
      const msg = await extractFnError(data, error, "Wachtwoord wijzigen mislukt");
      // Friendlier message for HIBP / weak password
      if (/weak|known|guess|pwned|leaked/i.test(msg)) {
        toast.error("Dit wachtwoord is te zwak of bekend uit datalekken. Kies een sterker wachtwoord of gebruik 'Genereer'.", { duration: 6000 });
      } else {
        toast.error(msg);
      }
      return;
    }
    await logAudit({ action: "employee.password_changed", entityType: "employee", entityId: pwTarget.id });
    toast.success(`Wachtwoord bijgewerkt voor ${pwTarget.name}`);
    setPwTarget(null); setPwValue(""); setPwValue2(""); setPwShow(false);
  };

  const copyPassword = async () => {
    if (!pwValue) return;
    try {
      await navigator.clipboard.writeText(pwValue);
      toast.success("Wachtwoord gekopieerd");
    } catch {
      toast.error("Kopiëren mislukt");
    }
  };

  const copyEmail = async (e: Employee) => {
    try {
      await navigator.clipboard.writeText(e.email);
      toast.success("E-mailadres gekopieerd");
    } catch {
      toast.error("Kopiëren mislukt");
    }
  };

  const connectGoogle = async (e: Employee) => {
    const resultUrl = new URL("/admin/google-calendar-result", window.location.origin);
    resultUrl.searchParams.set("next", `${window.location.pathname}${window.location.search}${window.location.hash}`);
    const { data, error } = await supabase.functions.invoke("google-calendar-oauth-start", {
      body: { employee_id: e.id, return_to: resultUrl.toString(), login_hint: e.email },
    });
    if (error || !data?.url) {
      toast.error(await extractFnError(data, error, "OAuth-link kon niet worden aangemaakt"));
      return;
    }
    window.location.href = data.url as string;
  };

  const disconnectGoogle = async (e: Employee) => {
    const { error } = await supabase.from("employee_google_tokens").delete().eq("employee_id", e.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Google Agenda losgekoppeld");
    load();
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Medewerkers</h2>

      <div className="rounded-xl border border-border p-4">
        <h3 className="mb-3 text-sm font-semibold">Nieuwe medewerker toevoegen</h3>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_180px_auto]">
          <Input placeholder="Naam" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="E-mailadres" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="medewerker">Medewerker</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={add}><Plus className="h-4 w-4" /> Toevoegen</Button>
        </div>
      </div>

      <div className="rounded-xl border border-border p-4 bg-muted/30">
        <h3 className="mb-1 text-sm font-semibold">Auto-toewijzing</h3>
        <p className="text-xs text-muted-foreground">
          Claims die langer dan 24 uur niemand opgepakt heeft, worden automatisch toegewezen volgens onderstaande rangschikking.
          De volgende medewerker in de rij wordt overgeslagen wanneer deze het ingestelde maximum aan actieve dossiers heeft bereikt.
        </p>
      </div>

      <div className="rounded-xl border border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-20">Volgorde</TableHead>
              <TableHead>Naam</TableHead><TableHead>E-mail</TableHead><TableHead>Rol</TableHead>
              <TableHead className="w-32 text-center">Max actief</TableHead>
              <TableHead className="text-center">Actief</TableHead>
              <TableHead className="text-center">Notificaties</TableHead>
              <TableHead className="text-right">Acties</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={8} className="text-center py-6 text-muted-foreground">Laden...</TableCell></TableRow>
            ) : list.length === 0 ? (
              <TableRow><TableCell colSpan={8} className="text-center py-6 text-muted-foreground">Nog geen medewerkers.</TableCell></TableRow>
            ) : list.map((e) => (
              <TableRow key={e.id}>
                <TableCell>
                  <Input
                    type="number"
                    min={0}
                    className="h-8 w-16"
                    value={e.assignment_order ?? ""}
                    placeholder="—"
                    onChange={(ev) => {
                      const v = ev.target.value;
                      const n = v === "" ? null : Number(v);
                      setList((prev) => prev.map((x) => x.id === e.id ? { ...x, assignment_order: n } : x));
                    }}
                    onBlur={(ev) => {
                      const v = ev.target.value;
                      const n = v === "" ? null : Number(v);
                      if (n !== e.assignment_order) update(e, { assignment_order: n });
                    }}
                  />
                </TableCell>
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    {e.name}
                    {e.google_email && (
                      <span title={`Google Agenda gekoppeld: ${e.google_email}`} className="inline-flex items-center gap-1 rounded-full bg-green-500/10 px-1.5 py-0.5 text-[10px] font-medium text-green-700 dark:text-green-400">
                        <CalendarIcon className="h-3 w-3" /> Agenda
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell>{e.email}</TableCell>
                <TableCell>
                  <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                    e.role === "admin"
                      ? "bg-primary/10 text-primary"
                      : "bg-secondary text-secondary-foreground"
                  }`}>
                    {e.role === "admin" ? "Admin" : "Medewerker"}
                  </span>
                </TableCell>
                <TableCell className="text-center">
                  <Input
                    type="number"
                    min={1}
                    className="h-8 w-20 mx-auto"
                    value={e.max_active_claims ?? 5}
                    onChange={(ev) => {
                      const n = Number(ev.target.value) || 1;
                      setList((prev) => prev.map((x) => x.id === e.id ? { ...x, max_active_claims: n } : x));
                    }}
                    onBlur={(ev) => {
                      const n = Number(ev.target.value) || 1;
                      if (n !== e.max_active_claims) update(e, { max_active_claims: n });
                    }}
                  />
                </TableCell>
                <TableCell className="text-center">
                  <Switch checked={e.is_active} onCheckedChange={(v) => update(e, { is_active: v })} />
                </TableCell>
                <TableCell className="text-center">
                  <Switch checked={e.receives_notifications} onCheckedChange={(v) => update(e, { receives_notifications: v })} />
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56 bg-popover">
                      <DropdownMenuLabel>{e.name}</DropdownMenuLabel>
                      <DropdownMenuSeparator />

                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger>
                          <UserCog className="mr-2 h-4 w-4" />
                          Rol wijzigen
                          <span className="ml-auto text-xs text-muted-foreground">
                            {e.role === "admin" ? "Admin" : "Medewerker"}
                          </span>
                        </DropdownMenuSubTrigger>
                        <DropdownMenuPortal>
                          <DropdownMenuSubContent className="bg-popover">
                            <DropdownMenuItem
                              disabled={e.role === "medewerker"}
                              onClick={() => update(e, { role: "medewerker" })}
                            >
                              Medewerker
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={e.role === "admin"}
                              onClick={() => update(e, { role: "admin" })}
                            >
                              Admin
                            </DropdownMenuItem>
                          </DropdownMenuSubContent>
                        </DropdownMenuPortal>
                      </DropdownMenuSub>

                      <DropdownMenuItem onClick={() => { setPwTarget(e); setPwValue(""); setPwValue2(""); }}>
                        <KeyRound className="mr-2 h-4 w-4" />
                        Wachtwoord wijzigen
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => sendResetLink(e)}>
                        <Mail className="mr-2 h-4 w-4" />
                        Reset-link versturen
                      </DropdownMenuItem>

                      <DropdownMenuSeparator />

                      {e.google_email ? (
                        <>
                          <DropdownMenuItem onClick={() => connectGoogle(e)}>
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            Google Agenda opnieuw koppelen
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => disconnectGoogle(e)}>
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            Google Agenda loskoppelen
                          </DropdownMenuItem>
                        </>
                      ) : (
                        <DropdownMenuItem onClick={() => connectGoogle(e)}>
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          Koppel Google Agenda
                        </DropdownMenuItem>
                      )}

                      <DropdownMenuSeparator />

                      <DropdownMenuItem onClick={() => update(e, { is_active: !e.is_active })}>
                        <Power className="mr-2 h-4 w-4" />
                        {e.is_active ? "Deactiveren" : "Activeren"}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => update(e, { receives_notifications: !e.receives_notifications })}>
                        {e.receives_notifications
                          ? <><BellOff className="mr-2 h-4 w-4" /> Notificaties uitzetten</>
                          : <><BellRing className="mr-2 h-4 w-4" /> Notificaties aanzetten</>}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => copyEmail(e)}>
                        <Copy className="mr-2 h-4 w-4" />
                        E-mailadres kopiëren
                      </DropdownMenuItem>

                      <DropdownMenuSeparator />

                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={() => setDeleteTarget(e)}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Verwijderen
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Password change dialog */}
      <Dialog open={!!pwTarget} onOpenChange={(o) => { if (!o) { setPwTarget(null); setPwValue(""); setPwValue2(""); setPwShow(false); } }}>
        <DialogContent className="bg-background">
          <DialogHeader>
            <DialogTitle>Wachtwoord wijzigen</DialogTitle>
            <DialogDescription>
              Stel een nieuw wachtwoord in voor <strong>{pwTarget?.name}</strong> ({pwTarget?.email}).
              Minimaal 8 tekens. Wachtwoorden uit bekende datalekken worden geweigerd — gebruik 'Genereer' voor een sterk wachtwoord.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={generatePassword}>
                Genereer sterk wachtwoord
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setPwShow((s) => !s)}>
                {pwShow ? "Verbergen" : "Tonen"}
              </Button>
              {pwValue && (
                <Button type="button" variant="ghost" size="sm" onClick={copyPassword}>
                  <Copy className="h-4 w-4" /> Kopieer
                </Button>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-pw">Nieuw wachtwoord</Label>
              <Input id="new-pw" type={pwShow ? "text" : "password"} autoComplete="new-password"
                value={pwValue} onChange={(ev) => setPwValue(ev.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-pw-2">Bevestig wachtwoord</Label>
              <Input id="new-pw-2" type={pwShow ? "text" : "password"} autoComplete="new-password"
                value={pwValue2} onChange={(ev) => setPwValue2(ev.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPwTarget(null)}>Annuleren</Button>
            <Button onClick={setPassword} disabled={pwSaving}>
              <Save className="h-4 w-4" /> {pwSaving ? "Opslaan..." : "Opslaan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Medewerker verwijderen?</AlertDialogTitle>
            <AlertDialogDescription>
              Weet je zeker dat je <strong>{deleteTarget?.name}</strong> wilt verwijderen?
              Deze actie kan niet ongedaan worden gemaakt.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuleren</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (deleteTarget) { remove(deleteTarget); setDeleteTarget(null); } }}
            >
              Verwijderen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* ============================================================
   3. NOTIFICATIONS
   ============================================================ */
const NOTIF_TYPES: { key: string; label: string }[] = [
  { key: "new_claim",       label: "Nieuwe claim" },
  { key: "claim_assigned",  label: "Claim toegewezen" },
  { key: "status_update",   label: "Statusupdate" },
  { key: "claim_approved",  label: "Claim goedgekeurd" },
  { key: "claim_rejected",  label: "Claim afgewezen" },
  { key: "internal_note",   label: "Interne notitie" },
  { key: "ip_blocked",      label: "IP geblokkeerd" },
];

function NotificationsTab() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [matrix, setMatrix] = useState<Record<string, Set<string>>>({}); // type -> set(employee_id)
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [empRes, recRes] = await Promise.all([
      supabase.from("employees").select("*").eq("is_active", true).order("name"),
      supabase.from("notification_recipients").select("notification_type, employee_id"),
    ]);
    setEmployees((empRes.data ?? []) as Employee[]);
    const m: Record<string, Set<string>> = {};
    NOTIF_TYPES.forEach((t) => { m[t.key] = new Set(); });
    (recRes.data ?? []).forEach((r) => {
      m[r.notification_type]?.add(r.employee_id);
    });
    setMatrix(m);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  // Realtime: update matrix bij wijzigingen door anderen
  useEffect(() => {
    const channel = supabase
      .channel("notification-recipients-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notification_recipients" },
        (payload) => {
          setMatrix((prev) => {
            const next: Record<string, Set<string>> = {};
            Object.keys(prev).forEach((k) => { next[k] = new Set(prev[k]); });
            if (payload.eventType === "INSERT") {
              const r = payload.new as { notification_type: string; employee_id: string };
              if (!next[r.notification_type]) next[r.notification_type] = new Set();
              next[r.notification_type].add(r.employee_id);
            } else if (payload.eventType === "DELETE") {
              const r = payload.old as { notification_type: string; employee_id: string };
              next[r.notification_type]?.delete(r.employee_id);
            } else if (payload.eventType === "UPDATE") {
              const oldR = payload.old as { notification_type: string; employee_id: string };
              const newR = payload.new as { notification_type: string; employee_id: string };
              next[oldR.notification_type]?.delete(oldR.employee_id);
              if (!next[newR.notification_type]) next[newR.notification_type] = new Set();
              next[newR.notification_type].add(newR.employee_id);
            }
            return next;
          });
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const toggle = async (type: string, employeeId: string, checked: boolean) => {
    // Optimistic UI update
    setMatrix((prev) => {
      const next = { ...prev, [type]: new Set(prev[type] ?? []) };
      if (checked) next[type].add(employeeId); else next[type].delete(employeeId);
      return next;
    });

    if (checked) {
      const { error } = await supabase
        .from("notification_recipients")
        .upsert(
          { notification_type: type, employee_id: employeeId },
          { onConflict: "notification_type,employee_id", ignoreDuplicates: true },
        );
      if (error) {
        toast.error(error.message);
        setMatrix((prev) => {
          const next = { ...prev, [type]: new Set(prev[type] ?? []) };
          next[type].delete(employeeId);
          return next;
        });
        return;
      }
    } else {
      const { error } = await supabase
        .from("notification_recipients")
        .delete()
        .eq("notification_type", type)
        .eq("employee_id", employeeId);
      if (error) {
        toast.error(error.message);
        setMatrix((prev) => {
          const next = { ...prev, [type]: new Set(prev[type] ?? []) };
          next[type].add(employeeId);
          return next;
        });
        return;
      }
    }
    await logAudit({ action: "notification.toggle", entityType: "notification", metadata: { type, employeeId, checked } });
  };

  if (loading) return <p className="text-muted-foreground">Laden...</p>;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Notificaties</h2>
      <p className="text-sm text-muted-foreground">Selecteer per notificatietype welke medewerkers een e-mail ontvangen.</p>
      <div className="rounded-xl border border-border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Notificatietype</TableHead>
              {employees.map((e) => (
                <TableHead key={e.id} className="text-center">{e.name}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {NOTIF_TYPES.map((t) => (
              <TableRow key={t.key}>
                <TableCell className="font-medium">{t.label}</TableCell>
                {employees.map((e) => (
                  <TableCell key={e.id} className="text-center">
                    <Checkbox
                      checked={matrix[t.key]?.has(e.id) ?? false}
                      onCheckedChange={(v) => toggle(t.key, e.id, !!v)}
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/* ============================================================
   4. TEXTS
   ============================================================ */
const TEXT_KEYS: { key: string; label: string; multiline?: boolean }[] = [
  { key: "text_homepage",          label: "Homepagina tekst", multiline: true },
  { key: "text_claim_form_notice", label: "Melding boven claimformulier", multiline: true },
  { key: "text_status_page",       label: "Statuspagina tekst", multiline: true },
  { key: "text_approval",          label: "Goedkeuringstekst", multiline: true },
  { key: "text_rejection",         label: "Afwijzingstekst", multiline: true },
  { key: "text_objection",         label: "Bezwaartekst", multiline: true },
  { key: "contact_email",          label: "Contact e-mailadres" },
];

function TextsTab() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [original, setOriginal] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("settings").select("key, value")
        .in("key", TEXT_KEYS.map((t) => t.key));
      const v: Record<string, string> = {};
      (data ?? []).forEach((r) => { v[r.key] = typeof r.value === "string" ? r.value : ""; });
      setValues(v); setOriginal(v); setLoading(false);
    })();
  }, []);

  const save = async (key: string) => {
    const { error } = await supabase.from("settings").upsert({ key, value: values[key] ?? "" });
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "settings.update", entityType: "settings", entityId: key, oldValue: original[key], newValue: values[key] });
    setOriginal((o) => ({ ...o, [key]: values[key] }));
    toast.success("Opgeslagen");
  };

  if (loading) return <p className="text-muted-foreground">Laden...</p>;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Teksten</h2>
      {TEXT_KEYS.map((t) => (
        <div key={t.key} className="rounded-xl border border-border p-4 space-y-3">
          <Label>{t.label}</Label>
          {t.multiline ? (
            <Textarea rows={3} value={values[t.key] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [t.key]: e.target.value }))} />
          ) : (
            <Input value={values[t.key] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [t.key]: e.target.value }))} />
          )}
          <div className="flex justify-end">
            <Button size="sm" onClick={() => save(t.key)} disabled={values[t.key] === original[t.key]}>
              <Save className="h-4 w-4" /> Opslaan
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ============================================================
   5. STATUSES
   ============================================================ */
type ClaimStatus = {
  id: string; slug: string; label: string; is_final: boolean;
  is_system: boolean; is_internal: boolean; sort_order: number;
};

function StatusesTab() {
  const [list, setList] = useState<ClaimStatus[]>([]);
  const [slug, setSlug] = useState(""); const [label, setLabel] = useState("");
  const [internal, setInternal] = useState(false);

  const load = async () => {
    const { data } = await supabase.from("claim_statuses").select("*").order("sort_order");
    setList((data ?? []) as ClaimStatus[]);
  };
  useEffect(() => { load(); }, []);

  const updateLabel = async (s: ClaimStatus, newLabel: string) => {
    if (newLabel === s.label) return;
    const { error } = await supabase.from("claim_statuses").update({ label: newLabel }).eq("id", s.id);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "status.relabel", entityType: "claim_status", entityId: s.id, oldValue: s.label, newValue: newLabel });
    toast.success("Label bijgewerkt"); load();
  };

  const add = async () => {
    if (!slug.trim() || !label.trim()) { toast.error("Slug en label verplicht"); return; }
    const { error } = await supabase.from("claim_statuses").insert({
      slug: slug.trim().toLowerCase().replace(/\s+/g, "_"),
      label: label.trim(), is_internal: internal, sort_order: 100,
    });
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "status.create", entityType: "claim_status", newValue: { slug, label, internal } });
    toast.success("Status toegevoegd"); setSlug(""); setLabel(""); setInternal(false); load();
  };

  const remove = async (s: ClaimStatus) => {
    if (s.is_system) { toast.error("Systeemstatus kan niet verwijderd worden"); return; }
    const { error } = await supabase.from("claim_statuses").delete().eq("id", s.id);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "status.delete", entityType: "claim_status", entityId: s.id, oldValue: s });
    toast.success("Verwijderd"); load();
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Claimstatussen</h2>
      <p className="text-sm text-muted-foreground">
        Standaardstatussen kunnen herlabeld worden maar niet verwijderd. <strong>Gehonoreerd</strong> en <strong>Afgewezen</strong> blijven definitieve uitslagen.
      </p>

      <div className="rounded-xl border border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Slug</TableHead><TableHead>Label</TableHead>
              <TableHead className="text-center">Definitief</TableHead>
              <TableHead className="text-center">Intern</TableHead>
              <TableHead className="text-center">Systeem</TableHead>
              <TableHead className="text-right">Acties</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-mono text-xs">{s.slug}</TableCell>
                <TableCell>
                  <EditableText value={s.label} onSave={(v) => updateLabel(s, v)} />
                </TableCell>
                <TableCell className="text-center">{s.is_final ? "✓" : "—"}</TableCell>
                <TableCell className="text-center">{s.is_internal ? "✓" : "—"}</TableCell>
                <TableCell className="text-center">{s.is_system ? "✓" : "—"}</TableCell>
                <TableCell className="text-right">
                  {!s.is_system && (
                    <ConfirmDelete onConfirm={() => remove(s)} description={`Verwijder status "${s.label}"?`} />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="rounded-xl border border-border p-4">
        <h3 className="mb-3 text-sm font-semibold">Extra (interne) status toevoegen</h3>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto]">
          <Input placeholder="slug (bv. wacht_op_klant)" value={slug} onChange={(e) => setSlug(e.target.value)} />
          <Input placeholder="Label" value={label} onChange={(e) => setLabel(e.target.value)} />
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={internal} onCheckedChange={(v) => setInternal(!!v)} /> Intern
          </label>
          <Button onClick={add}><Plus className="h-4 w-4" /> Toevoegen</Button>
        </div>
      </div>
    </div>
  );
}

function EditableText({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <Input
      value={v} onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== value && onSave(v)}
      className="h-8"
    />
  );
}

/* ============================================================
   6. SPAM RULES
   ============================================================ */
type SpamRules = {
  id: number;
  max_claims_per_email_per_day: number;
  max_attempts_per_ip_per_hour: number;
  ip_block_duration_hours: number;
  min_description_length: number;
  max_file_size_mb: number;
  allowed_file_types: string[];
  detect_repeated_chars: boolean;
  detect_many_digits: boolean;
  check_first_equals_last: boolean;
};

function SpamTab() {
  const [r, setR] = useState<SpamRules | null>(null);
  const [orig, setOrig] = useState<SpamRules | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("spam_rules").select("*").eq("id", 1).maybeSingle();
      if (data) { setR(data as SpamRules); setOrig(data as SpamRules); }
    })();
  }, []);

  const save = async () => {
    if (!r) return;
    setSaving(true);
    const { error } = await supabase.from("spam_rules").update({
      max_claims_per_email_per_day: r.max_claims_per_email_per_day,
      max_attempts_per_ip_per_hour: r.max_attempts_per_ip_per_hour,
      ip_block_duration_hours: r.ip_block_duration_hours,
      min_description_length: r.min_description_length,
      max_file_size_mb: r.max_file_size_mb,
      allowed_file_types: r.allowed_file_types,
      detect_repeated_chars: r.detect_repeated_chars,
      detect_many_digits: r.detect_many_digits,
      check_first_equals_last: r.check_first_equals_last,
    }).eq("id", 1);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "spam_rules.update", entityType: "spam_rules", oldValue: orig, newValue: r });
    setOrig(r); toast.success("Spamregels opgeslagen");
  };

  if (!r) return <p className="text-muted-foreground">Laden...</p>;

  const set = <K extends keyof SpamRules>(k: K, v: SpamRules[K]) => setR({ ...r, [k]: v });

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Spamregels</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <NumField label="Max claims per e-mail per dag" value={r.max_claims_per_email_per_day} onChange={(v) => set("max_claims_per_email_per_day", v)} />
        <NumField label="Max pogingen per IP per uur"   value={r.max_attempts_per_ip_per_hour} onChange={(v) => set("max_attempts_per_ip_per_hour", v)} />
        <NumField label="Blokkeertijd IP (uren)"        value={r.ip_block_duration_hours}      onChange={(v) => set("ip_block_duration_hours", v)} />
        <NumField label="Min. lengte omschrijving"      value={r.min_description_length}       onChange={(v) => set("min_description_length", v)} />
        <NumField label="Max. bestandsgrootte (MB)"     value={r.max_file_size_mb}             onChange={(v) => set("max_file_size_mb", v)} />
        <div>
          <Label>Toegestane bestandstypes (komma-gescheiden mime types)</Label>
          <Input className="mt-1" value={r.allowed_file_types.join(",")} onChange={(e) => set("allowed_file_types", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} />
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-border p-4">
        <ToggleRow label="Detectie herhaalde tekens"   value={r.detect_repeated_chars}  onChange={(v) => set("detect_repeated_chars", v)} />
        <ToggleRow label="Detectie veel cijfers"        value={r.detect_many_digits}    onChange={(v) => set("detect_many_digits", v)} />
        <ToggleRow label="Voornaam = achternaam check" value={r.check_first_equals_last} onChange={(v) => set("check_first_equals_last", v)} />
      </div>

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving || JSON.stringify(r) === JSON.stringify(orig)}>
          <Save className="h-4 w-4" /> {saving ? "Opslaan..." : "Opslaan"}
        </Button>
      </div>
    </div>
  );
}

function NumField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <Input type="number" className="mt-1" value={value} onChange={(e) => onChange(Number(e.target.value) || 0)} />
    </div>
  );
}
function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm">{label}</span>
      <Switch checked={value} onCheckedChange={onChange} />
    </div>
  );
}

/* ============================================================
   7. IP BLOCKADES
   ============================================================ */
type BlockedIp = {
  id: string; ip_address: string; reason: string | null; is_permanent: boolean;
  expires_at: string | null; blocked_by: string | null; created_at: string;
};

function IpsTab() {
  const [list, setList] = useState<BlockedIp[]>([]);
  const [ip, setIp] = useState(""); const [reason, setReason] = useState("");
  const [permanent, setPermanent] = useState(false);

  const load = async () => {
    const { data } = await supabase.from("blocked_ips").select("*").order("created_at", { ascending: false });
    setList((data ?? []) as BlockedIp[]);
  };
  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!ip.trim()) { toast.error("IP-adres is verplicht"); return; }
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("blocked_ips").insert({
      ip_address: ip.trim(), reason: reason.trim() || null,
      is_permanent: permanent,
      expires_at: permanent ? null : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      blocked_by: u.user?.email ?? "admin",
    });
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "ip.block", entityType: "blocked_ip", newValue: { ip, reason, permanent } });
    toast.success("IP geblokkeerd"); setIp(""); setReason(""); setPermanent(false); load();
  };

  const togglePermanent = async (b: BlockedIp) => {
    const { error } = await supabase.from("blocked_ips").update({
      is_permanent: !b.is_permanent,
      expires_at: !b.is_permanent ? null : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    }).eq("id", b.id);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "ip.toggle_permanent", entityType: "blocked_ip", entityId: b.id, oldValue: b.is_permanent, newValue: !b.is_permanent });
    load();
  };

  const unblock = async (b: BlockedIp) => {
    const { error } = await supabase.from("blocked_ips").delete().eq("id", b.id);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "ip.unblock", entityType: "blocked_ip", entityId: b.id, oldValue: b });
    toast.success("IP gedeblokkeerd"); load();
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">IP-blokkades</h2>

      <div className="rounded-xl border border-border p-4">
        <h3 className="mb-3 text-sm font-semibold">Nieuw IP blokkeren</h3>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto]">
          <Input placeholder="IP-adres" value={ip} onChange={(e) => setIp(e.target.value)} />
          <Input placeholder="Reden (optioneel)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <label className="flex items-center gap-2 text-sm whitespace-nowrap">
            <Checkbox checked={permanent} onCheckedChange={(v) => setPermanent(!!v)} /> Permanent
          </label>
          <Button onClick={add}><Plus className="h-4 w-4" /> Blokkeren</Button>
        </div>
      </div>

      <div className="rounded-xl border border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>IP</TableHead><TableHead>Reden</TableHead>
              <TableHead>Geblokkeerd</TableHead><TableHead>Verloopt</TableHead>
              <TableHead>Door</TableHead><TableHead className="text-right">Acties</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">Geen geblokkeerde IP's.</TableCell></TableRow>
            ) : list.map((b) => (
              <TableRow key={b.id}>
                <TableCell className="font-mono text-xs">{b.ip_address}</TableCell>
                <TableCell>{b.reason ?? "—"}</TableCell>
                <TableCell>{new Date(b.created_at).toLocaleString("nl-NL")}</TableCell>
                <TableCell>{b.is_permanent ? <span className="text-destructive font-medium">Permanent</span> : (b.expires_at ? new Date(b.expires_at).toLocaleString("nl-NL") : "—")}</TableCell>
                <TableCell>{b.blocked_by ?? "—"}</TableCell>
                <TableCell className="text-right space-x-2">
                  <Button size="sm" variant="outline" onClick={() => togglePermanent(b)}>
                    {b.is_permanent ? "Niet permanent" : "Permanent"}
                  </Button>
                  <ConfirmDelete onConfirm={() => unblock(b)} description={`IP ${b.ip_address} deblokkeren?`} label="Deblokkeren" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/* ============================================================
   8. FORM TOGGLE + 9. OBJECTION PERIOD
   ============================================================ */
function FormTab() {
  const [enabled, setEnabled] = useState(true);
  const [msg, setMsg] = useState("");
  const [days, setDays] = useState(30);
  const [orig, setOrig] = useState({ enabled: true, msg: "", days: 30 });

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("settings").select("key, value")
        .in("key", ["form_enabled", "form_disabled_message", "objection_period_days"]);
      const m: Record<string, unknown> = {};
      (data ?? []).forEach((r) => { m[r.key] = r.value; });
      const e = typeof m.form_enabled === "boolean" ? m.form_enabled : true;
      const dm = typeof m.form_disabled_message === "string" ? m.form_disabled_message : "";
      const d = typeof m.objection_period_days === "number" ? m.objection_period_days : 30;
      setEnabled(e); setMsg(dm); setDays(d);
      setOrig({ enabled: e, msg: dm, days: d });
    })();
  }, []);

  const saveAll = async () => {
    const updates = [
      { key: "form_enabled", value: enabled },
      { key: "form_disabled_message", value: msg },
      { key: "objection_period_days", value: days },
    ];
    const { error } = await supabase.from("settings").upsert(updates);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "form_settings.update", oldValue: orig, newValue: { enabled, msg, days } });
    setOrig({ enabled, msg, days }); toast.success("Opgeslagen");
  };

  const dirty = JSON.stringify({ enabled, msg, days }) !== JSON.stringify(orig);

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Formulier & bezwaartermijn</h2>

      <div className="rounded-xl border border-border p-4 space-y-4">
        <h3 className="text-sm font-semibold">Claimformulier</h3>
        <ToggleRow label="Claimformulier ingeschakeld" value={enabled} onChange={setEnabled} />
        <div>
          <Label>Melding wanneer formulier uit staat</Label>
          <Textarea className="mt-1" rows={2} value={msg} onChange={(e) => setMsg(e.target.value)} />
        </div>
      </div>

      <div className="rounded-xl border border-border p-4 space-y-3">
        <h3 className="text-sm font-semibold">Bezwaartermijn</h3>
        <NumField label="Aantal dagen (gebruikt in e-mails en statuspagina)" value={days} onChange={setDays} />
      </div>

      <div className="flex justify-end">
        <Button onClick={saveAll} disabled={!dirty}><Save className="h-4 w-4" /> Opslaan</Button>
      </div>
    </div>
  );
}

/* ============================================================
   10. CLAIMS (archive / delete)
   ============================================================ */
type ClaimRow = {
  id: string; invoice_number: string; first_name: string; last_name: string;
  status: string; created_at: string; archived_at: string | null; deleted_at: string | null;
};

function ClaimsTab() {
  const [list, setList] = useState<ClaimRow[]>([]);
  const [filter, setFilter] = useState<"active" | "archived">("active");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("claims")
      .select("id, invoice_number, first_name, last_name, status, created_at, archived_at, deleted_at")
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    setList((data ?? []) as ClaimRow[]);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => list.filter((c) => filter === "active" ? !c.archived_at : !!c.archived_at), [list, filter]);

  const archive = async (c: ClaimRow) => {
    const { error } = await supabase.from("claims").update({ archived_at: new Date().toISOString() }).eq("id", c.id);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "claim.archive", entityType: "claim", entityId: c.id });
    toast.success("Gearchiveerd"); load();
  };
  const unarchive = async (c: ClaimRow) => {
    const { error } = await supabase.from("claims").update({ archived_at: null }).eq("id", c.id);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "claim.unarchive", entityType: "claim", entityId: c.id });
    toast.success("Gedearchiveerd"); load();
  };
  const remove = async (c: ClaimRow) => {
    const { error } = await supabase.from("claims").update({ deleted_at: new Date().toISOString() }).eq("id", c.id);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "claim.delete", entityType: "claim", entityId: c.id, oldValue: c });
    toast.success("Verwijderd"); load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Claims (archief)</h2>
        <Select value={filter} onValueChange={(v) => setFilter(v as "active" | "archived")}>
          <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Actieve claims</SelectItem>
            <SelectItem value="archived">Gearchiveerde claims</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-xl border border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Factuur</TableHead><TableHead>Klant</TableHead><TableHead>Status</TableHead>
              <TableHead>Datum</TableHead><TableHead className="text-right">Acties</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Laden...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Geen claims.</TableCell></TableRow>
            ) : filtered.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium"><Link to={`/admin/claim/${c.id}`} className="hover:text-primary hover:underline">{c.invoice_number}</Link></TableCell>
                <TableCell>{c.first_name} {c.last_name}</TableCell>
                <TableCell>{c.status}</TableCell>
                <TableCell>{new Date(c.created_at).toLocaleDateString("nl-NL")}</TableCell>
                <TableCell className="text-right space-x-2">
                  {filter === "active" ? (
                    <ConfirmDelete onConfirm={() => archive(c)} description={`Claim ${c.invoice_number} archiveren?`} label="Archiveren" variant="outline" icon={<Archive className="h-4 w-4" />} />
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => unarchive(c)}>Dearchiveren</Button>
                  )}
                  <ConfirmDelete onConfirm={() => remove(c)} description={`Claim ${c.invoice_number} permanent verwijderen? Dit kan niet ongedaan worden gemaakt.`} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/* ============================================================
   11. AUDIT LOG
   ============================================================ */
type AuditRow = {
  id: string; actor_email: string | null; action: string;
  entity_type: string | null; entity_id: string | null;
  old_value: unknown; new_value: unknown; created_at: string;
};

function AuditTab() {
  const [list, setList] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("audit_logs").select("*")
        .order("created_at", { ascending: false }).limit(500);
      setList((data ?? []) as AuditRow[]); setLoading(false);
    })();
  }, []);

  if (loading) return <p className="text-muted-foreground">Laden...</p>;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Auditlog (laatste 500)</h2>
      <div className="rounded-xl border border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Wanneer</TableHead><TableHead>Wie</TableHead><TableHead>Wat</TableHead>
              <TableHead>Entiteit</TableHead><TableHead>Wijziging</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Nog geen logs.</TableCell></TableRow>
            ) : list.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap text-xs">{new Date(r.created_at).toLocaleString("nl-NL")}</TableCell>
                <TableCell className="text-xs">{r.actor_email ?? "—"}</TableCell>
                <TableCell className="font-mono text-xs">{r.action}</TableCell>
                <TableCell className="text-xs">{r.entity_type ?? "—"}{r.entity_id ? ` (${r.entity_id.slice(0, 8)})` : ""}</TableCell>
                <TableCell className="max-w-md text-xs">
                  {r.old_value || r.new_value ? (
                    <details>
                      <summary className="cursor-pointer text-primary">Bekijk</summary>
                      <pre className="mt-1 max-w-md overflow-auto rounded bg-muted p-2">
                        {JSON.stringify({ old: r.old_value, new: r.new_value }, null, 2)}
                      </pre>
                    </details>
                  ) : "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/* ============================================================
   Confirm-delete helper
   ============================================================ */
function ConfirmDelete({
  onConfirm, description, label = "Verwijderen", variant = "destructive", icon,
}: {
  onConfirm: () => void; description: string; label?: string;
  variant?: "destructive" | "outline"; icon?: React.ReactNode;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant={variant}>
          {icon ?? <Trash2 className="h-4 w-4" />} {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Weet je het zeker?</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annuleren</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Bevestigen</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/* ============================================================
   AVAILABILITY TAB
   ============================================================ */
const WEEKDAYS = [
  { idx: 1, label: "Maandag" },
  { idx: 2, label: "Dinsdag" },
  { idx: 3, label: "Woensdag" },
  { idx: 4, label: "Donderdag" },
  { idx: 5, label: "Vrijdag" },
  { idx: 6, label: "Zaterdag" },
  { idx: 0, label: "Zondag" },
];

type Avail = { employee_id: string; weekday: number; slots: string[] };

function AvailabilityTab() {
  const [employees, setEmployees] = useState<{ id: string; name: string; email: string }[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [avail, setAvail] = useState<Record<number, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newSlot, setNewSlot] = useState<Record<number, string>>({});

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("employees")
        .select("id, name, email, is_active")
        .eq("is_active", true)
        .order("name");
      const list = (data ?? []) as any[];
      setEmployees(list);
      if (list.length && !selected) setSelected(list[0].id);
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selected) return;
    (async () => {
      const { data } = await supabase
        .from("employee_availability")
        .select("weekday, slots")
        .eq("employee_id", selected);
      const map: Record<number, string[]> = {};
      for (const wd of [0, 1, 2, 3, 4, 5, 6]) map[wd] = [];
      for (const r of (data ?? []) as any[]) map[r.weekday] = r.slots ?? [];
      setAvail(map);
    })();
  }, [selected]);

  const addSlot = (wd: number) => {
    const v = (newSlot[wd] ?? "").trim();
    if (!/^\d{2}:\d{2}$/.test(v)) {
      toast.error("Tijd moet in formaat HH:MM");
      return;
    }
    setAvail((prev) => {
      const cur = prev[wd] ?? [];
      if (cur.includes(v)) return prev;
      const next = [...cur, v].sort();
      return { ...prev, [wd]: next };
    });
    setNewSlot((p) => ({ ...p, [wd]: "" }));
  };

  const removeSlot = (wd: number, slot: string) => {
    setAvail((prev) => ({ ...prev, [wd]: (prev[wd] ?? []).filter((s) => s !== slot) }));
  };

  const save = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const rows = [0, 1, 2, 3, 4, 5, 6].map((wd) => ({
        employee_id: selected,
        weekday: wd,
        slots: avail[wd] ?? [],
      }));
      const { error } = await supabase
        .from("employee_availability")
        .upsert(rows, { onConflict: "employee_id,weekday" });
      if (error) throw error;
      toast.success("Beschikbaarheid opgeslagen");
    } catch (e: any) {
      toast.error(e?.message ?? "Opslaan mislukt");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-muted-foreground">Laden...</p>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Beschikbaarheid chat-afspraken</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Stel per medewerker per weekdag de beschikbare tijdslots in. Klanten kunnen alleen tijdslots boeken die hier vermeld staan, en minimaal 3 uur in de toekomst liggen. Maximaal 3 afspraken per claim.
        </p>
      </div>

      <div className="max-w-sm">
        <Label>Medewerker</Label>
        <Select value={selected} onValueChange={setSelected}>
          <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
          <SelectContent>
            {employees.map((e) => (
              <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {WEEKDAYS.map(({ idx, label }) => (
          <div key={idx} className="rounded-xl border border-border p-4 bg-card">
            <h3 className="font-semibold mb-3">{label}</h3>
            <div className="flex flex-wrap gap-2 mb-3 min-h-[32px]">
              {(avail[idx] ?? []).length === 0 && (
                <span className="text-xs text-muted-foreground">Geen tijdslots</span>
              )}
              {(avail[idx] ?? []).map((s) => (
                <span key={s} className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-sm">
                  {s}
                  <button
                    type="button"
                    onClick={() => removeSlot(idx, s)}
                    className="text-muted-foreground hover:text-destructive ml-1"
                    aria-label={`Verwijder ${s}`}
                  >×</button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                type="time"
                value={newSlot[idx] ?? ""}
                onChange={(e) => setNewSlot((p) => ({ ...p, [idx]: e.target.value }))}
                className="max-w-[140px]"
              />
              <Button type="button" size="sm" variant="outline" onClick={() => addSlot(idx)}>
                <Plus className="h-4 w-4" /> Toevoegen
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div>
        <Button onClick={save} disabled={saving}>
          <Save className="h-4 w-4" /> {saving ? "Opslaan..." : "Opslaan"}
        </Button>
      </div>
    </div>
  );
}


/* ============================================================
   AI CLAUSULES — kennisbron voor de AI quick response agent
   ============================================================ */
const AI_CLAUSE_KEYS: { key: string; label: string; description?: string }[] = [
  { key: "ai_clauses_general",      label: "Algemene context / introductie", description: "Algemene context die de AI altijd gebruikt." },
  { key: "ai_clauses_no_warranty",  label: "Verkocht zonder garantie", description: "Volledige clausule zoals vermeld op de koopovereenkomst." },
  { key: "ai_clauses_huis_3",       label: "3 maanden HUIS-garantie", description: "Volledige clausule (3 mnd / 3.750 km)." },
  { key: "ai_clauses_huis_6",       label: "6 maanden HUIS-garantie", description: "Volledige clausule (6 mnd / 7.500 km)." },
  { key: "ai_clauses_huis_9",       label: "9 maanden HUIS-garantie", description: "Volledige clausule (9 mnd / 11.250 km)." },
  { key: "ai_clauses_huis_12",      label: "12 maanden HUIS-garantie", description: "Volledige clausule (12 mnd / 15.000 km)." },
  { key: "ai_clauses_bovag",        label: "12 maanden BOVAG-garantie", description: "Volledige clausule (12 mnd / 15.000 km), inclusief regels voor reparatie door geaccordeerde partner." },
  { key: "ai_clauses_export",       label: "Exportvoorwaarden", description: "Volledige clausule over export, risico-overgang en aansprakelijkheid." },
  { key: "ai_quick_response_system_prompt", label: "Systeemprompt AI-agent", description: "Bepaalt tone of voice en regels voor de conceptreactie." },
];

function AiClausesTab() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [original, setOriginal] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("settings").select("key, value")
        .in("key", AI_CLAUSE_KEYS.map((t) => t.key));
      const v: Record<string, string> = {};
      (data ?? []).forEach((r) => { v[r.key] = typeof r.value === "string" ? r.value : ""; });
      setValues(v); setOriginal(v); setLoading(false);
    })();
  }, []);

  const save = async (key: string) => {
    const { error } = await supabase.from("settings").upsert({ key, value: values[key] ?? "" });
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "settings.update", entityType: "settings", entityId: key, oldValue: original[key], newValue: values[key] });
    setOriginal((o) => ({ ...o, [key]: values[key] }));
    toast.success("Opgeslagen");
  };

  if (loading) return <p className="text-muted-foreground">Laden...</p>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold flex items-center gap-2"><Sparkles className="h-5 w-5" /> AI clausules</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Deze teksten worden door de AI-agent gebruikt bij het beoordelen van claims en het genereren van conceptreacties. Pas hier de garantievoorwaarden aan; wijzigingen worden direct meegenomen bij de volgende generatie.
        </p>
      </div>
      {AI_CLAUSE_KEYS.map((t) => (
        <div key={t.key} className="rounded-xl border border-border p-4 space-y-3">
          <div>
            <Label>{t.label}</Label>
            {t.description && <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>}
          </div>
          <Textarea
            rows={t.key === "ai_quick_response_system_prompt" ? 10 : 6}
            value={values[t.key] ?? ""}
            onChange={(e) => setValues((v) => ({ ...v, [t.key]: e.target.value }))}
            placeholder="Laat leeg om de standaardtekst te gebruiken..."
          />
          <div className="flex justify-end">
            <Button size="sm" onClick={() => save(t.key)} disabled={values[t.key] === original[t.key]}>
              <Save className="h-4 w-4" /> Opslaan
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ============================================================
   AI SKILLS — toggleable denkmodi voor de AI-agent (à la Claude Skills)
   ============================================================ */
type AiSkill = {
  id: string;
  name: string;
  description: string | null;
  instructions: string;
  enabled: boolean;
  sort_order: number;
};

function AiSkillsTab() {
  const [skills, setSkills] = useState<AiSkill[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<AiSkill | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", instructions: "" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("ai_skills")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) toast.error(error.message);
    setSkills((data ?? []) as AiSkill[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const openNew = () => {
    setEditing(null);
    setForm({ name: "", description: "", instructions: "" });
    setDialogOpen(true);
  };

  const openEdit = (s: AiSkill) => {
    setEditing(s);
    setForm({ name: s.name, description: s.description ?? "", instructions: s.instructions });
    setDialogOpen(true);
  };

  const save = async () => {
    if (!form.name.trim() || !form.instructions.trim()) {
      toast.error("Naam en instructies zijn verplicht.");
      return;
    }
    setSaving(true);
    if (editing) {
      const { error } = await supabase.from("ai_skills").update({
        name: form.name.trim(),
        description: form.description.trim() || null,
        instructions: form.instructions.trim(),
      }).eq("id", editing.id);
      if (error) { toast.error(error.message); setSaving(false); return; }
      await logAudit({ action: "ai_skill.update", entityType: "ai_skill", entityId: editing.id, newValue: form });
    } else {
      const maxOrder = skills.reduce((m, s) => Math.max(m, s.sort_order), 0);
      const { data, error } = await supabase.from("ai_skills").insert({
        name: form.name.trim(),
        description: form.description.trim() || null,
        instructions: form.instructions.trim(),
        sort_order: maxOrder + 1,
        enabled: false,
      }).select().single();
      if (error) { toast.error(error.message); setSaving(false); return; }
      await logAudit({ action: "ai_skill.create", entityType: "ai_skill", entityId: data?.id, newValue: form });
    }
    setSaving(false);
    setDialogOpen(false);
    toast.success("Opgeslagen");
    load();
  };

  const toggle = async (s: AiSkill, value: boolean) => {
    const { error } = await supabase.from("ai_skills").update({ enabled: value }).eq("id", s.id);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "ai_skill.toggle", entityType: "ai_skill", entityId: s.id, oldValue: { enabled: s.enabled }, newValue: { enabled: value } });
    setSkills((prev) => prev.map((x) => x.id === s.id ? { ...x, enabled: value } : x));
  };

  const remove = async (s: AiSkill) => {
    const { error } = await supabase.from("ai_skills").delete().eq("id", s.id);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "ai_skill.delete", entityType: "ai_skill", entityId: s.id, oldValue: s });
    toast.success("Verwijderd");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2"><Sparkles className="h-5 w-5" /> AI skills</h2>
          <p className="mt-1 text-sm text-muted-foreground max-w-2xl">
            Skills zijn denkmodus die je aan of uit kunt zetten voor de AI-agent. Zet bijvoorbeeld <em>"Advocaat mindset"</em> aan en de AI redeneert juridisch scherper bij iedere conceptreactie. Actieve skills worden automatisch meegenomen bij elke quick response.
          </p>
        </div>
        <Button onClick={openNew}><Plus className="h-4 w-4" /> Nieuwe skill</Button>
      </div>

      {loading ? (
        <p className="text-muted-foreground">Laden...</p>
      ) : skills.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Nog geen skills. Klik op <strong>Nieuwe skill</strong> om er één toe te voegen.
        </div>
      ) : (
        <div className="space-y-3">
          {skills.map((s) => (
            <div key={s.id} className="rounded-xl border border-border p-4 flex items-start gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium">{s.name}</span>
                  {s.enabled && <span className="text-xs rounded-full bg-primary/10 text-primary px-2 py-0.5">Actief</span>}
                </div>
                {s.description && <p className="mt-1 text-sm text-muted-foreground">{s.description}</p>}
                <p className="mt-2 text-xs text-muted-foreground line-clamp-2 whitespace-pre-wrap">{s.instructions}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Switch checked={s.enabled} onCheckedChange={(v) => toggle(s, v)} />
                <Button variant="outline" size="sm" onClick={() => openEdit(s)}>Bewerken</Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label="Verwijderen"><Trash2 className="h-4 w-4" /></Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Skill verwijderen?</AlertDialogTitle>
                      <AlertDialogDescription>"{s.name}" wordt definitief verwijderd.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Annuleren</AlertDialogCancel>
                      <AlertDialogAction onClick={() => remove(s)}>Verwijderen</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Skill bewerken" : "Nieuwe skill"}</DialogTitle>
            <DialogDescription>
              Geef de skill een duidelijke naam en beschrijf in de instructies hoe de AI moet denken of schrijven wanneer deze skill aanstaat.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Naam</Label>
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="bijv. Advocaat mindset" />
            </div>
            <div>
              <Label>Korte beschrijving (optioneel)</Label>
              <Input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Wat doet deze skill in één zin?" />
            </div>
            <div>
              <Label>Instructies voor de AI</Label>
              <Textarea
                rows={10}
                value={form.instructions}
                onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))}
                placeholder="bijv. Denk en schrijf vanuit het perspectief van een ervaren jurist. Wijs op contractuele bepalingen, bewijslast en aansprakelijkheid. Gebruik formele taal en verwijs naar relevante artikelen of clausules waar mogelijk..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Annuleren</Button>
            <Button onClick={save} disabled={saving}><Save className="h-4 w-4" /> {saving ? "Opslaan..." : "Opslaan"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
