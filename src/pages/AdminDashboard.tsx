import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { StatusBadge } from "@/components/StatusBadge";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { FloatingChatWindow } from "@/components/FloatingChatWindow";
import { toast } from "@/hooks/use-toast";
import { ChevronDown, LogOut, Settings, MessageCircle, Calendar, Plus } from "lucide-react";

type ClaimRow = {
  id: string;
  invoice_number: string;
  first_name: string;
  last_name: string;
  brand: string;
  model: string;
  license_plate: string;
  status: string;
  assigned_to: string | null;
  created_at: string;
};

type SpamLog = {
  id: string;
  ip_address: string | null;
  trigger_reason: string;
  submitted_data: unknown;
  is_blocked: boolean;
  created_at: string;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("nl-NL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

type ChatApptRow = {
  id: string;
  claim_id: string;
  appointment_at: string;
  status: string;
  employee_name: string | null;
  ended_at: string | null;
  started_at: string | null;
  created_at: string;
  claims: {
    invoice_number: string;
    first_name: string;
    last_name: string;
    license_plate: string;
  } | null;
};

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [claims, setClaims] = useState<ClaimRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<{ name: string }[]>([]);

  // Globale zoekbalk (op enter → resultaten weergeven)
  const [searchInput, setSearchInput] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Per-kolom filters: status (binnen die kolom) + toegewezen aan
  const [newStatusFilter, setNewStatusFilter] = useState<string>("all");
  const [newAssigneeFilter, setNewAssigneeFilter] = useState<string>("all");
  const [pickedStatusFilter, setPickedStatusFilter] = useState<string>("all");
  const [pickedAssigneeFilter, setPickedAssigneeFilter] = useState<string>("all");
  const [doneStatusFilter, setDoneStatusFilter] = useState<string>("all");
  const [doneAssigneeFilter, setDoneAssigneeFilter] = useState<string>("all");

  const [spamLogs, setSpamLogs] = useState<SpamLog[]>([]);
  const [spamLoading, setSpamLoading] = useState(true);

  const [appts, setAppts] = useState<ChatApptRow[]>([]);
  const [completedAppts, setCompletedAppts] = useState<ChatApptRow[]>([]);
  const [apptsLoading, setApptsLoading] = useState(true);

  // Huidige ingelogde admin (email + naam) zodat we per-gebruiker
  // ongelezen-tellers kunnen tonen voor "updates op mijn claims".
  const [currentAdminEmail, setCurrentAdminEmail] = useState<string>("");
  const [currentAdminName, setCurrentAdminName] = useState<string>("");

  // Updates per claim (alleen meta, voor ongelezen-tellers).
  const [claimUpdatesMeta, setClaimUpdatesMeta] = useState<
    { claim_id: string; created_at: string; created_by: string | null }[]
  >([]);
  const [apptsSubTab, setApptsSubTab] = useState<"planned" | "completed">("planned");
  const [apptsSearch, setApptsSearch] = useState("");
  const [viewingChat, setViewingChat] = useState<ChatApptRow | null>(null);
  const [apptsHandlerFilter, setApptsHandlerFilter] = useState<string>("all");
  const [now, setNow] = useState(Date.now());

  // Tik elke 30s zodat "Start chat" automatisch beschikbaar wordt op de juiste tijd.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const loadAppts = async () => {
    setApptsLoading(true);
    const fromIso = new Date(Date.now() - 2 * 60 * 60_000).toISOString();
    const toIso = new Date(Date.now() + 14 * 24 * 60 * 60_000).toISOString();

    // Geplande afspraken
    const { data: plannedRows, error } = await supabase
      .from("chat_appointments")
      .select("id, claim_id, appointment_at, status, employee_name, ended_at, started_at, created_at")
      .is("ended_at", null)
      .neq("status", "cancelled")
      .neq("status", "completed")
      .gte("appointment_at", fromIso)
      .lte("appointment_at", toIso)
      .order("appointment_at", { ascending: true });
    if (error) {
      toast({ title: "Kon afspraken niet laden", description: error.message, variant: "destructive" });
      setApptsLoading(false);
      return;
    }

    // Afgeronde afspraken (ended_at gevuld of status completed) — laatste 100
    const { data: doneRows } = await supabase
      .from("chat_appointments")
      .select("id, claim_id, appointment_at, status, employee_name, ended_at, started_at, created_at")
      .not("ended_at", "is", null)
      .order("ended_at", { ascending: false })
      .limit(100);

    const allRows = [...(plannedRows ?? []), ...(doneRows ?? [])];
    const claimIds = Array.from(new Set(allRows.map((r) => r.claim_id))).filter(Boolean);
    const claimMap = new Map<string, { invoice_number: string; first_name: string; last_name: string; license_plate: string }>();
    if (claimIds.length > 0) {
      const { data: cs } = await supabase
        .from("claims")
        .select("id, invoice_number, first_name, last_name, license_plate")
        .in("id", claimIds);
      for (const c of cs ?? []) {
        claimMap.set(c.id, {
          invoice_number: c.invoice_number,
          first_name: c.first_name,
          last_name: c.last_name,
          license_plate: c.license_plate,
        });
      }
    }
    const attach = (r: typeof allRows[number]): ChatApptRow => ({
      ...r,
      claims: claimMap.get(r.claim_id) ?? null,
    });
    setAppts((plannedRows ?? []).map(attach));
    setCompletedAppts((doneRows ?? []).map(attach));
    setApptsLoading(false);
  };

  useEffect(() => {
    (async () => {
      // Bepaal eerst wie de ingelogde admin is.
      const { data: sessionRes } = await supabase.auth.getSession();
      const email = sessionRes.session?.user?.email ?? "";
      setCurrentAdminEmail(email);

      // Pagination cap: Supabase's default Data-API limit is 1000 rows. Without
      // an explicit cap, the dashboard would silently truncate at 1000 once we
      // grow past that. We set explicit large caps here so the limit is visible
      // and intentional; switch to range()/server-side pagination once we cross
      // these numbers.
      const CLAIMS_HARD_LIMIT = 2000;
      const UPDATES_HARD_LIMIT = 5000;
      const [claimsRes, spamRes, empRes, updatesRes, meEmpRes] = await Promise.all([
        supabase
          .from("claims")
          .select(
            "id, invoice_number, first_name, last_name, brand, model, license_plate, status, assigned_to, created_at",
          )
          .is("deleted_at", null)
          .is("archived_at", null)
          .order("created_at", { ascending: false })
          .limit(CLAIMS_HARD_LIMIT),
        supabase
          .from("spam_logs")
          .select("id, ip_address, trigger_reason, submitted_data, is_blocked, created_at")
          .order("created_at", { ascending: false })
          .limit(500),
        supabase
          .from("employees")
          .select("name")
          .eq("is_active", true)
          .order("name"),
        supabase
          .from("claim_updates")
          .select("claim_id, created_at, created_by")
          .order("created_at", { ascending: false })
          .limit(UPDATES_HARD_LIMIT),
        email
          ? supabase.from("employees").select("name").eq("email", email).maybeSingle()
          : Promise.resolve({ data: null, error: null } as { data: { name: string } | null; error: null }),
      ]);

      if (claimsRes.error) {
        toast({ title: "Kon claims niet laden", description: claimsRes.error.message, variant: "destructive" });
      } else {
        setClaims(claimsRes.data ?? []);
      }
      if (spamRes.error) {
        toast({ title: "Kon verdachte pogingen niet laden", description: spamRes.error.message, variant: "destructive" });
      } else {
        setSpamLogs((spamRes.data ?? []) as SpamLog[]);
      }
      if (!empRes.error) {
        setEmployees((empRes.data ?? []) as { name: string }[]);
      }
      if (!updatesRes.error) {
        setClaimUpdatesMeta(
          (updatesRes.data ?? []) as { claim_id: string; created_at: string; created_by: string | null }[],
        );
      }
      if (meEmpRes && !("error" in meEmpRes && meEmpRes.error) && meEmpRes.data?.name) {
        setCurrentAdminName(meEmpRes.data.name);
      }
      setLoading(false);
      setSpamLoading(false);
      loadAppts();
    })();
  }, []);

  // Ongelezen-teller: afspraken die zijn aangemaakt na de laatste keer dat de admin
  // het Afspraken-tabblad opende. Per admin-sessie opgeslagen in localStorage.
  const [activeTab, setActiveTab] = useState<string>(() => {
    return localStorage.getItem("admin_dashboard_active_tab") ?? "appointments";
  });
  const [lastSeenAppts, setLastSeenAppts] = useState<number>(() => {
    const v = localStorage.getItem("admin_appts_last_seen_at");
    return v ? Number(v) : 0;
  });

  const unreadApptsCount = useMemo(
    () =>
      appts.filter((a) => {
        const apptMs = new Date(a.appointment_at).getTime();
        // alleen toekomstige / lopende afspraken die nieuw zijn sinds laatst gezien
        if (apptMs < now - 5 * 60_000) return false;
        // gebruik created_at als die in de rij zit; anders vallen we terug op appointment_at
        const createdMs = (a as unknown as { created_at?: string }).created_at
          ? new Date((a as unknown as { created_at: string }).created_at).getTime()
          : apptMs;
        return createdMs > lastSeenAppts;
      }).length,
    [appts, lastSeenAppts, now],
  );

  // Per-admin ongelezen-tellers voor het Claims-tabblad.
  // - Nieuwe (niet-toegewezen) claims: voor iedereen zichtbaar.
  // - Updates op claims die aan de huidige admin zijn toegewezen: alleen voor die admin.
  // De "laatst gezien"-timestamps worden per admin-email in localStorage bewaard,
  // zodat verschillende admins op dezelfde browser hun eigen tellers houden.
  const newClaimsKey = currentAdminEmail
    ? `admin_new_claims_last_seen_at:${currentAdminEmail}`
    : "admin_new_claims_last_seen_at";
  const myUpdatesKey = currentAdminEmail
    ? `admin_my_updates_last_seen_at:${currentAdminEmail}`
    : "admin_my_updates_last_seen_at";

  const [lastSeenNewClaims, setLastSeenNewClaims] = useState<number>(0);
  const [lastSeenMyUpdates, setLastSeenMyUpdates] = useState<number>(0);

  // Lees de per-admin timestamps zodra we de email kennen.
  useEffect(() => {
    const a = localStorage.getItem(newClaimsKey);
    const b = localStorage.getItem(myUpdatesKey);
    setLastSeenNewClaims(a ? Number(a) : 0);
    setLastSeenMyUpdates(b ? Number(b) : 0);
  }, [newClaimsKey, myUpdatesKey]);

  // Aantal ongelezen nieuwe (submitted + niet toegewezen) claims sinds laatst gezien.
  const unreadNewClaimsCount = useMemo(() => {
    return claims.filter(
      (c) =>
        c.status === "submitted" &&
        !c.assigned_to &&
        new Date(c.created_at).getTime() > lastSeenNewClaims,
    ).length;
  }, [claims, lastSeenNewClaims]);

  // Set van mijn claim-id's (toegewezen aan de huidige admin op naam).
  const myClaimIds = useMemo(() => {
    if (!currentAdminName) return new Set<string>();
    return new Set(claims.filter((c) => c.assigned_to === currentAdminName).map((c) => c.id));
  }, [claims, currentAdminName]);

  // Updates op mijn claims, gemaakt door iemand anders dan ikzelf, na laatst gezien.
  // Per claim tellen (1 claim met meerdere nieuwe updates = 1 in de teller).
  const claimsWithNewUpdates = useMemo(() => {
    if (myClaimIds.size === 0) return new Set<string>();
    const set = new Set<string>();
    for (const u of claimUpdatesMeta) {
      if (!myClaimIds.has(u.claim_id)) continue;
      if (u.created_by && currentAdminName && u.created_by === currentAdminName) continue;
      if (new Date(u.created_at).getTime() <= lastSeenMyUpdates) continue;
      set.add(u.claim_id);
    }
    return set;
  }, [claimUpdatesMeta, myClaimIds, lastSeenMyUpdates, currentAdminName]);

  const unreadMyUpdatesCount = claimsWithNewUpdates.size;

  // Set van nieuwe-claim ids (voor markering op de kaartjes).
  const newClaimIds = useMemo(() => {
    const set = new Set<string>();
    for (const c of claims) {
      if (
        c.status === "submitted" &&
        !c.assigned_to &&
        new Date(c.created_at).getTime() > lastSeenNewClaims
      ) {
        set.add(c.id);
      }
    }
    return set;
  }, [claims, lastSeenNewClaims]);

  // Totale "rode" teller op het Claims-tabblad.
  const unreadClaimsCount = unreadNewClaimsCount + unreadMyUpdatesCount;

  const apptsHandlers = useMemo(() => {
    const set = new Set<string>();
    [...appts, ...completedAppts].forEach((a) => {
      if (a.employee_name) set.add(a.employee_name);
    });
    return Array.from(set).sort();
  }, [appts, completedAppts]);

  const filterAppts = (list: ChatApptRow[]) => {
    const q = apptsSearch.trim().toLowerCase();
    return list.filter((a) => {
      if (apptsHandlerFilter !== "all" && (a.employee_name ?? "") !== apptsHandlerFilter) return false;
      if (!q) return true;
      const inv = a.claims?.invoice_number?.toLowerCase() ?? "";
      const plate = a.claims?.license_plate?.toLowerCase() ?? "";
      const name = `${a.claims?.first_name ?? ""} ${a.claims?.last_name ?? ""}`.toLowerCase();
      return inv.includes(q) || plate.includes(q) || name.includes(q);
    });
  };

  const filteredPlanned = useMemo(
    () => filterAppts(appts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [appts, apptsSearch, apptsHandlerFilter],
  );
  const filteredCompleted = useMemo(
    () => filterAppts(completedAppts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [completedAppts, apptsSearch, apptsHandlerFilter],
  );

  // Markeer als gelezen zodra de admin het Afspraken-tabblad bekijkt.
  useEffect(() => {
    if (activeTab !== "appointments") return;
    const stamp = Date.now();
    setLastSeenAppts(stamp);
    localStorage.setItem("admin_appts_last_seen_at", String(stamp));
  }, [activeTab, appts.length]);

  // Markeer claims-tellers als gelezen zodra de admin het Claims-tabblad opent.
  useEffect(() => {
    if (activeTab !== "claims") return;
    const stamp = Date.now();
    setLastSeenNewClaims(stamp);
    setLastSeenMyUpdates(stamp);
    localStorage.setItem(newClaimsKey, String(stamp));
    localStorage.setItem(myUpdatesKey, String(stamp));
  }, [activeTab, claims.length, claimUpdatesMeta.length, newClaimsKey, myUpdatesKey]);

  const handleTabChange = (v: string) => {
    setActiveTab(v);
    localStorage.setItem("admin_dashboard_active_tab", v);
  };

  // Categoriseer claims op status
  const isFinalStatus = (s: string) => s === "approved" || s === "rejected";
  const isNewStatus = (s: string) => s === "submitted";

  const newClaims = useMemo(() => claims.filter((c) => isNewStatus(c.status)), [claims]);
  const pickedClaims = useMemo(
    () => claims.filter((c) => !isNewStatus(c.status) && !isFinalStatus(c.status)),
    [claims],
  );
  const doneClaims = useMemo(() => claims.filter((c) => isFinalStatus(c.status)), [claims]);

  // Beschikbare statussen per kolom
  const newStatuses = useMemo(
    () => Array.from(new Set(newClaims.map((c) => c.status))).sort(),
    [newClaims],
  );
  const pickedStatuses = useMemo(
    () => Array.from(new Set(pickedClaims.map((c) => c.status))).sort(),
    [pickedClaims],
  );
  const doneStatuses = useMemo(
    () => Array.from(new Set(doneClaims.map((c) => c.status))).sort(),
    [doneClaims],
  );

  // Beschikbare behandelaars (uit alle claims)
  const allAssignees = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => { if (e.name) set.add(e.name); });
    claims.forEach((c) => { if (c.assigned_to) set.add(c.assigned_to); });
    return Array.from(set).sort();
  }, [claims, employees]);

  const applyColumnFilter = (
    list: ClaimRow[],
    statusF: string,
    assigneeF: string,
  ) =>
    list.filter((c) => {
      if (statusF !== "all" && c.status !== statusF) return false;
      if (assigneeF !== "all") {
        if (assigneeF === "__none__") {
          if (c.assigned_to) return false;
        } else if (c.assigned_to !== assigneeF) return false;
      }
      return true;
    });

  const filteredNew = useMemo(
    () => applyColumnFilter(newClaims, newStatusFilter, newAssigneeFilter),
    [newClaims, newStatusFilter, newAssigneeFilter],
  );
  const filteredPicked = useMemo(
    () => applyColumnFilter(pickedClaims, pickedStatusFilter, pickedAssigneeFilter),
    [pickedClaims, pickedStatusFilter, pickedAssigneeFilter],
  );
  const filteredDone = useMemo(
    () => applyColumnFilter(doneClaims, doneStatusFilter, doneAssigneeFilter),
    [doneClaims, doneStatusFilter, doneAssigneeFilter],
  );

  // Globale zoekresultaten (op enter): doorzoekt alle data van een claim
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return claims.filter((c) => {
      const hay = [
        c.invoice_number,
        c.first_name,
        c.last_name,
        `${c.first_name} ${c.last_name}`,
        c.brand,
        c.model,
        `${c.brand} ${c.model}`,
        c.license_plate,
        c.status,
        c.assigned_to ?? "",
      ].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [claims, searchQuery]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/admin");
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader
        rightSlot={
          <div className="flex items-center gap-2">
            <Button asChild size="sm">
              <Link to="/admin/claim/handmatig">
                <Plus className="h-4 w-4" />
                Handmatige claim
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/beheer">
                <Settings className="h-4 w-4" />
                Beheer & instellingen
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              Uitloggen
            </Button>
          </div>
        }
      />
      <main className="flex-1 px-4 py-10">
        <div className="mx-auto max-w-7xl">
          <header className="mb-8">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
              Claims dashboard
            </h1>
            <p className="mt-2 text-muted-foreground">
              Overzicht van alle ingediende claims.
            </p>
          </header>

          <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="appointments" className="relative">
                Afspraken
                {unreadApptsCount > 0 && (
                  <span
                    aria-label={`${unreadApptsCount} nieuwe afspra${unreadApptsCount === 1 ? "ak" : "ken"}`}
                    className="ml-2 inline-flex min-w-[20px] items-center justify-center rounded-full bg-destructive px-1.5 py-0.5 text-[11px] font-semibold leading-none text-destructive-foreground"
                  >
                    {unreadApptsCount > 3 ? "3+" : unreadApptsCount}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="claims" className="relative">
                Claims
                {unreadClaimsCount > 0 && (
                  <span
                    aria-label={`${unreadClaimsCount} ongelezen claim-meldingen`}
                    title={
                      [
                        unreadNewClaimsCount > 0
                          ? `${unreadNewClaimsCount} nieuwe claim${unreadNewClaimsCount === 1 ? "" : "s"} (nog niet opgepakt)`
                          : null,
                        unreadMyUpdatesCount > 0
                          ? `${unreadMyUpdatesCount} update${unreadMyUpdatesCount === 1 ? "" : "s"} op jouw claims`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" • ")
                    }
                    className="ml-2 inline-flex min-w-[20px] items-center justify-center rounded-full bg-destructive px-1.5 py-0.5 text-[11px] font-semibold leading-none text-destructive-foreground"
                  >
                    {unreadClaimsCount > 3 ? "3+" : unreadClaimsCount}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="spam">
                Verdachte pogingen
                {spamLogs.length > 0 && (
                  <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs">
                    {spamLogs.length}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="appointments">
              <div className="mb-4 flex flex-wrap gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
                <div className="min-w-[240px] flex-1">
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Zoeken
                  </label>
                  <Input
                    placeholder="Factuurnummer, klant of kenteken"
                    value={apptsSearch}
                    onChange={(e) => setApptsSearch(e.target.value)}
                  />
                </div>
                <div className="min-w-[200px]">
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Behandeld door
                  </label>
                  <Select value={apptsHandlerFilter} onValueChange={setApptsHandlerFilter}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Alle behandelaars</SelectItem>
                      {apptsHandlers.map((h) => (
                        <SelectItem key={h} value={h}>{h}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Tabs value={apptsSubTab} onValueChange={(v) => setApptsSubTab(v as "planned" | "completed")}>
                <TabsList className="mb-4">
                  <TabsTrigger value="planned">
                    Gepland
                    <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-xs">
                      {filteredPlanned.length}
                    </span>
                  </TabsTrigger>
                  <TabsTrigger value="completed">
                    Afgerond
                    <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-xs">
                      {filteredCompleted.length}
                    </span>
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="planned">
                  <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-secondary/40">
                          <TableHead>Wanneer</TableHead>
                          <TableHead>Klant</TableHead>
                          <TableHead>Factuurnr.</TableHead>
                          <TableHead>Kenteken</TableHead>
                          <TableHead>Behandelaar</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Actie</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {apptsLoading ? (
                          <TableRow>
                            <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                              Laden...
                            </TableCell>
                          </TableRow>
                        ) : filteredPlanned.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                              Geen geplande chat-afspraken.
                            </TableCell>
                          </TableRow>
                        ) : (
                          filteredPlanned.map((a) => {
                            const apptMs = new Date(a.appointment_at).getTime();
                            const canStart = now >= apptMs - 5 * 60_000 && now <= apptMs + 120 * 60_000;
                            const minsToStart = Math.round((apptMs - now) / 60_000);
                            const label =
                              a.started_at ? "in gesprek" :
                              canStart ? "klaar om te starten" :
                              minsToStart > 0 ? `over ${minsToStart} min` : "verlopen";
                            return (
                              <TableRow key={a.id} className="hover:bg-secondary/40">
                                <TableCell className="whitespace-nowrap">
                                  {new Date(a.appointment_at).toLocaleString("nl-NL", {
                                    weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
                                  })}
                                </TableCell>
                                <TableCell>
                                  {a.claims?.first_name} {a.claims?.last_name}
                                </TableCell>
                                <TableCell>
                                  <Link
                                    to={`/admin/claim/${a.claim_id}`}
                                    className="text-primary hover:underline"
                                  >
                                    {a.claims?.invoice_number}
                                  </Link>
                                </TableCell>
                                <TableCell>{a.claims?.license_plate}</TableCell>
                                <TableCell>{a.employee_name ?? "—"}</TableCell>
                                <TableCell className="text-xs text-muted-foreground">
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar className="h-3 w-3" /> {label}
                                  </span>
                                </TableCell>
                                <TableCell className="text-right">
                                  <Button
                                    size="sm"
                                    disabled={!canStart}
                                    onClick={() => navigate(`/admin/claim/${a.claim_id}?chat=${a.id}`)}
                                  >
                                    <MessageCircle className="h-4 w-4" />
                                    {a.started_at ? "Verdergaan" : "Start chat"}
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </TabsContent>

                <TabsContent value="completed">
                  <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-secondary/40">
                          <TableHead>Afgerond op</TableHead>
                          <TableHead>Klant</TableHead>
                          <TableHead>Factuurnr.</TableHead>
                          <TableHead>Kenteken</TableHead>
                          <TableHead>Behandeld door</TableHead>
                          <TableHead className="text-right">Actie</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {apptsLoading ? (
                          <TableRow>
                            <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                              Laden...
                            </TableCell>
                          </TableRow>
                        ) : filteredCompleted.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                              Geen afgeronde chats gevonden.
                            </TableCell>
                          </TableRow>
                        ) : (
                          filteredCompleted.map((a) => (
                            <TableRow key={a.id} className="hover:bg-secondary/40">
                              <TableCell className="whitespace-nowrap">
                                {a.ended_at ? new Date(a.ended_at).toLocaleString("nl-NL", {
                                  day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
                                }) : "—"}
                              </TableCell>
                              <TableCell>
                                {a.claims?.first_name} {a.claims?.last_name}
                              </TableCell>
                              <TableCell>
                                <Link to={`/admin/claim/${a.claim_id}`} className="text-primary hover:underline">
                                  {a.claims?.invoice_number}
                                </Link>
                              </TableCell>
                              <TableCell>{a.claims?.license_plate}</TableCell>
                              <TableCell>{a.employee_name ?? "—"}</TableCell>
                              <TableCell className="text-right">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setViewingChat(a)}
                                >
                                  <MessageCircle className="h-4 w-4" />
                                  Bekijk
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </TabsContent>
              </Tabs>
            </TabsContent>

            <TabsContent value="claims">
              {/* Globale zoekbalk */}
              <div className="mb-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
                <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Zoeken in alle claims
                </label>
                <div className="flex gap-2">
                  <Input
                    placeholder="Zoek op factuurnummer, klant, kenteken, merk, status, toegewezen aan…"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        setSearchQuery(searchInput);
                      }
                    }}
                  />
                  <Button onClick={() => setSearchQuery(searchInput)}>Zoeken</Button>
                  {searchQuery && (
                    <Button
                      variant="outline"
                      onClick={() => { setSearchInput(""); setSearchQuery(""); }}
                    >
                      Wissen
                    </Button>
                  )}
                </div>
                {searchQuery && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {searchResults.length} resulta{searchResults.length === 1 ? "at" : "ten"} voor “{searchQuery}”
                  </p>
                )}
              </div>

              {searchQuery ? (
                <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-secondary/40">
                        <TableHead>Factuurnummer</TableHead>
                        <TableHead>Klant</TableHead>
                        <TableHead>Kenteken</TableHead>
                        <TableHead>Merk + Model</TableHead>
                        <TableHead>Datum</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Toegewezen aan</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {searchResults.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                            Geen resultaten gevonden.
                          </TableCell>
                        </TableRow>
                      ) : (
                        searchResults.map((c) => (
                          <TableRow
                            key={c.id}
                            className="cursor-pointer hover:bg-secondary/40"
                            onClick={() => navigate(`/admin/claim/${c.id}`)}
                          >
                            <TableCell className="font-medium">
                              <Link
                                to={`/admin/claim/${c.id}`}
                                className="hover:text-primary hover:underline"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {c.invoice_number}
                              </Link>
                            </TableCell>
                            <TableCell>{c.first_name} {c.last_name}</TableCell>
                            <TableCell>{c.license_plate}</TableCell>
                            <TableCell>{c.brand} {c.model}</TableCell>
                            <TableCell>{formatDate(c.created_at)}</TableCell>
                            <TableCell><StatusBadge status={c.status} /></TableCell>
                            <TableCell>
                              {c.assigned_to ?? (
                                <span className="text-muted-foreground italic">Niet toegewezen</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="grid gap-4 lg:grid-cols-3">
                  {([
                    {
                      key: "new",
                      title: "Nieuwe Claims",
                      list: filteredNew,
                      total: newClaims.length,
                      statuses: newStatuses,
                      statusF: newStatusFilter,
                      setStatusF: setNewStatusFilter,
                      assigneeF: newAssigneeFilter,
                      setAssigneeF: setNewAssigneeFilter,
                      accent: "border-t-4 border-t-petrol",
                    },
                    {
                      key: "picked",
                      title: "Opgepakte Claims",
                      list: filteredPicked,
                      total: pickedClaims.length,
                      statuses: pickedStatuses,
                      statusF: pickedStatusFilter,
                      setStatusF: setPickedStatusFilter,
                      assigneeF: pickedAssigneeFilter,
                      setAssigneeF: setPickedAssigneeFilter,
                      accent: "border-t-4 border-t-amber-500",
                    },
                    {
                      key: "done",
                      title: "Afgehandelde Claims",
                      list: filteredDone,
                      total: doneClaims.length,
                      statuses: doneStatuses,
                      statusF: doneStatusFilter,
                      setStatusF: setDoneStatusFilter,
                      assigneeF: doneAssigneeFilter,
                      setAssigneeF: setDoneAssigneeFilter,
                      accent: "border-t-4 border-t-emerald-500",
                    },
                  ] as const).map((col) => (
                    <div
                      key={col.key}
                      className={`rounded-2xl border border-border bg-card shadow-sm overflow-hidden flex flex-col ${col.accent}`}
                    >
                      <div className="border-b border-border p-4">
                        <div className="mb-3 flex items-center justify-between">
                          <h2 className="font-display text-lg font-semibold text-foreground">
                            {col.title}
                          </h2>
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">
                            {col.list.length}{col.list.length !== col.total ? ` / ${col.total}` : ""}
                          </span>
                        </div>
                        <div className="space-y-2">
                          <Select value={col.statusF} onValueChange={col.setStatusF}>
                            <SelectTrigger className="h-9">
                              <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">Alle statussen</SelectItem>
                              {col.statuses.map((s) => (
                                <SelectItem key={s} value={s}>
                                  {s}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Select value={col.assigneeF} onValueChange={col.setAssigneeF}>
                            <SelectTrigger className="h-9">
                              <SelectValue placeholder="Toegewezen aan" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">Alle behandelaars</SelectItem>
                              <SelectItem value="__none__">Niet toegewezen</SelectItem>
                              {allAssignees.map((a) => (
                                <SelectItem key={a} value={a}>{a}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="flex-1 overflow-y-auto max-h-[70vh] divide-y divide-border">
                        {loading ? (
                          <div className="p-6 text-center text-sm text-muted-foreground">Laden…</div>
                        ) : col.list.length === 0 ? (
                          <div className="p-6 text-center text-sm text-muted-foreground">
                            Geen claims.
                          </div>
                        ) : (
                          col.list.map((c) => (
                            <button
                              key={c.id}
                              onClick={() => navigate(`/admin/claim/${c.id}`)}
                              className="block w-full p-4 text-left transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:bg-secondary/60"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="flex items-center gap-2 font-medium text-foreground">
                                  {c.invoice_number}
                                  {newClaimIds.has(c.id) && (
                                    <span
                                      title="Nieuwe claim — nog niet opgepakt"
                                      className="inline-flex items-center rounded-full bg-destructive px-2 py-0.5 text-[10px] font-semibold leading-none text-destructive-foreground"
                                    >
                                      Nieuw
                                    </span>
                                  )}
                                  {claimsWithNewUpdates.has(c.id) && (
                                    <span
                                      title="Nieuwe update op jouw claim"
                                      className="inline-flex items-center rounded-full bg-destructive px-2 py-0.5 text-[10px] font-semibold leading-none text-destructive-foreground"
                                    >
                                      Update
                                    </span>
                                  )}
                                </span>
                                <StatusBadge status={c.status} />
                              </div>
                              <div className="mt-1 text-sm text-foreground">
                                {c.first_name} {c.last_name}
                              </div>
                              <div className="mt-0.5 text-xs text-muted-foreground">
                                {c.license_plate} • {c.brand} {c.model}
                              </div>
                              <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                                <span>{formatDate(c.created_at)}</span>
                                <span>
                                  {c.assigned_to ?? (
                                    <span className="italic">Niet toegewezen</span>
                                  )}
                                </span>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="spam">
              <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-secondary/40">
                      <TableHead>Datum/tijd</TableHead>
                      <TableHead>IP-adres</TableHead>
                      <TableHead>Reden</TableHead>
                      <TableHead>Geblokkeerd</TableHead>
                      <TableHead>Ingediende data</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {spamLoading ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                          Laden...
                        </TableCell>
                      </TableRow>
                    ) : spamLogs.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                          Geen verdachte pogingen geregistreerd.
                        </TableCell>
                      </TableRow>
                    ) : (
                      spamLogs.map((s) => (
                        <TableRow
                          key={s.id}
                          className={
                            s.is_blocked
                              ? "bg-destructive/10 hover:bg-destructive/15"
                              : "hover:opacity-90"
                          }
                          style={
                            !s.is_blocked
                              ? { backgroundColor: "hsl(38 92% 50% / 0.1)" }
                              : undefined
                          }
                        >
                          <TableCell className="whitespace-nowrap">{formatDate(s.created_at)}</TableCell>
                          <TableCell className="font-mono text-xs">{s.ip_address ?? "—"}</TableCell>
                          <TableCell>{s.trigger_reason}</TableCell>
                          <TableCell>
                            {s.is_blocked ? (
                              <span className="inline-flex items-center rounded-full bg-destructive px-2 py-0.5 text-xs font-medium text-destructive-foreground">
                                Ja
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
                                style={{ backgroundColor: "hsl(38 92% 50%)", color: "hsl(0 0% 100%)" }}
                              >
                                Nee
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            {s.submitted_data ? (
                              <Collapsible>
                                <CollapsibleTrigger className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                                  Bekijk <ChevronDown className="h-3 w-3" />
                                </CollapsibleTrigger>
                                <CollapsibleContent>
                                  <pre className="mt-2 max-w-md overflow-auto rounded bg-muted p-2 text-xs">
                                    {JSON.stringify(s.submitted_data, null, 2)}
                                  </pre>
                                </CollapsibleContent>
                              </Collapsible>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </main>
      <SiteFooter />
      {viewingChat && (
        <FloatingChatWindow
          appointmentId={viewingChat.id}
          role="admin"
          invoiceNumber={viewingChat.claims?.invoice_number ?? undefined}
          licensePlate={viewingChat.claims?.license_plate ?? undefined}
          showEndButton={false}
          onClose={() => setViewingChat(null)}
        />
      )}
    </div>
  );
}
