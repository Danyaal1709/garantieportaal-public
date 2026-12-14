import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { UpdateText } from "@/components/UpdateText";
import { useSettings, getText, getNum } from "@/hooks/use-settings";
import { LicensePlateInput } from "@/components/LicensePlateInput";
import { CheckCircle2, Search, Paperclip, X, XCircle } from "lucide-react";
import { ChatAppointmentBooker } from "@/components/ChatAppointmentBooker";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Claim = {
  id: string;
  invoice_number: string;
  first_name: string;
  last_name: string;
  brand: string;
  model: string;
  license_plate: string;
  status: string;
  assigned_to: string | null;
};

type Update = {
  id: string;
  update_text: string;
  created_at: string;
  is_final: boolean;
  is_internal: boolean;
  created_by?: string;
};

type Appointment = {
  id: string;
  appointment_date: string;
  appointment_time: string;
  appointment_at: string;
  status: string;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("nl-NL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const ALLOWED_EXT = ["jpg", "jpeg", "png", "webp", "pdf", "mp4", "mov"];
const MAX_SIZE = 25 * 1024 * 1024; // 25MB
const MAX_FILES = 5;

const sanitizeFilename = (name: string) =>
  name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);

const FINAL_STATUS_META: Record<string, {
  title: string;
  eyebrow: string;
  description: string;
  className: string;
  iconClassName: string;
  icon: typeof CheckCircle2;
}> = {
  approved: {
    title: "Uw claim is gehonoreerd",
    eyebrow: "Dossier definitief afgehandeld",
    description: "Wij hebben uw claim beoordeeld en goedgekeurd. Bekijk hieronder de motivatie en eventuele vervolgstappen.",
    className: "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100",
    iconClassName: "bg-emerald-600 text-white",
    icon: CheckCircle2,
  },
  rejected: {
    title: "Uw claim is afgewezen",
    eyebrow: "Dossier definitief afgehandeld",
    description: "Wij hebben uw claim beoordeeld en kunnen deze helaas niet honoreren. Bekijk hieronder de motivatie en informatie over bezwaar maken.",
    className: "border-voorbeeld-red/40 bg-voorbeeld-red/10 text-voorbeeld-red-dark dark:border-voorbeeld-red/50 dark:bg-voorbeeld-red/20 dark:text-voorbeeld-red-light",
    iconClassName: "bg-voorbeeld-red text-white",
    icon: XCircle,
  },
};
const FINAL_STATUSES = new Set(Object.keys(FINAL_STATUS_META));

export default function ClaimStatus() {
  const { settings } = useSettings();
  const intro = getText(settings, "text_status_page", "Vul uw factuurnummer en kenteken in om de status van uw claim op te zoeken.");
  const objectionText = getText(settings, "text_objection", "");
  const objectionDays = getNum(settings, "objection_period_days", 30);
  const contactEmail = getText(settings, "contact_email", "claims@example.com");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [licensePlate, setLicensePlate] = useState("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [claim, setClaim] = useState<Claim | null>(null);
  const [updates, setUpdates] = useState<Update[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [responseRequested, setResponseRequested] = useState(false);

  // Customer response form
  const [responseText, setResponseText] = useState("");
  const [responseFiles, setResponseFiles] = useState<File[]>([]);
  const [responseFilesError, setResponseFilesError] = useState<string>("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submittingResponse, setSubmittingResponse] = useState(false);

  const canSubmit = invoiceNumber.trim().length > 0 && licensePlate.trim().length > 0;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch(invoiceNumber.trim(), licensePlate.trim());
  };

  const runSearch = async (inv: string, plate: string) => {
    if (!inv || !plate) return;

    setLoading(true);
    setSearched(false);
    setNotFound(false);
    setClaim(null);
    setUpdates([]);
    setAppointments([]);
    setResponseRequested(false);
    setResponseText("");
    setResponseFiles([]);

    try {
      const { data, error } = await supabase.functions.invoke("lookup-claim", {
        body: { invoice_number: inv, license_plate: plate },
      });

      if (error || !data?.claim) {
        setNotFound(true);
      } else {
        setClaim(data.claim as Claim);
        setUpdates((data.updates ?? []) as Update[]);
        setAppointments((data.appointments ?? []) as Appointment[]);
        setResponseRequested(!!data.response_requested);
      }
    } catch (err) {
      console.error(err);
      toast({
        title: "Er ging iets mis",
        description: "Probeer het later opnieuw.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
      setSearched(true);
    }
  };

  // Oude uitnodigingslinks direct wegsturen van de normale claimstatus/credit-module.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("invite");
    if (!token) return;
    window.location.replace(`/chat-afspraak-uitnodiging?invite=${encodeURIComponent(token)}`);
  }, []);

  const handleResponseFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    setResponseFilesError("");
    const selected = Array.from(e.target.files ?? []);
    const valid: File[] = [];
    for (const f of selected) {
      const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
      if (!ALLOWED_EXT.includes(ext)) {
        setResponseFilesError(`Bestandstype niet toegestaan: ${f.name}`);
        continue;
      }
      if (f.size > MAX_SIZE) {
        setResponseFilesError(`${f.name} is groter dan 25MB`);
        continue;
      }
      valid.push(f);
    }
    if (valid.length > MAX_FILES) {
      setResponseFilesError(`Maximaal ${MAX_FILES} bijlagen toegestaan`);
      setResponseFiles(valid.slice(0, MAX_FILES));
    } else {
      setResponseFiles(valid);
    }
  };

  const removeResponseFile = (idx: number) => {
    setResponseFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const triggerSubmitResponse = () => {
    if (responseText.trim().length < 10) {
      toast({
        title: "Bericht te kort",
        description: "Voeg minimaal 10 tekens aan informatie toe.",
        variant: "destructive",
      });
      return;
    }
    setConfirmOpen(true);
  };

  const doSubmitResponse = async () => {
    if (!claim) return;
    setConfirmOpen(false);
    setSubmittingResponse(true);
    try {
      // Upload bijlagen — we slaan het bucket-pad op (niet de publieke URL).
      // De bucket is privé; URLs worden bij weergave on-demand getekend.
      const urls: string[] = [];
      const folder = `customer-responses/${claim.invoice_number}/${Date.now()}`;
      for (const file of responseFiles) {
        const path = `${folder}/${sanitizeFilename(file.name)}`;
        const { error: upErr } = await supabase.storage
          .from("claim-attachments")
          .upload(path, file, { contentType: file.type, upsert: false });
        if (upErr) throw upErr;
        urls.push(path);
      }


      const { data, error } = await supabase.functions.invoke("submit-customer-response", {
        body: {
          invoice_number: claim.invoice_number,
          license_plate: claim.license_plate,
          response_text: responseText.trim(),
          attachment_urls: urls,
        },
      });

      if (error) {
        let serverMsg = "Versturen mislukt. Probeer het later opnieuw.";
        try {
          const ctx = (error as unknown as { context?: Response }).context;
          if (ctx && typeof ctx.json === "function") {
            const body = await ctx.json();
            if (body?.error) serverMsg = body.error;
          }
        } catch {
          // ignore
        }
        toast({ title: "Versturen mislukt", description: serverMsg, variant: "destructive" });
        return;
      }
      if (!data?.ok) {
        toast({ title: "Versturen mislukt", variant: "destructive" });
        return;
      }
      toast({ title: "Reactie verstuurd", description: "Bedankt, wij verwerken uw aanvullende informatie." });
      setResponseRequested(false);
      setResponseText("");
      setResponseFiles([]);
      // Refresh tijdlijn
      const { data: fresh } = await supabase.functions.invoke("lookup-claim", {
        body: { invoice_number: claim.invoice_number, license_plate: claim.license_plate },
      });
      if (fresh?.updates) setUpdates(fresh.updates as Update[]);
      if (fresh?.appointments) setAppointments(fresh.appointments as Appointment[]);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Er ging iets mis";
      toast({ title: "Versturen mislukt", description: message, variant: "destructive" });
    } finally {
      setSubmittingResponse(false);
    }
  };

  const refreshAppointments = async () => {
    if (!claim) return;
    const { data: fresh } = await supabase.functions.invoke("lookup-claim", {
      body: { invoice_number: claim.invoice_number, license_plate: claim.license_plate },
    });
    if (fresh?.appointments) setAppointments(fresh.appointments as Appointment[]);
  };

  const lastUpdate = updates[updates.length - 1];
  const isFinal = !!lastUpdate?.is_final || (!!claim && FINAL_STATUSES.has(claim.status));
  const finalMeta = claim ? FINAL_STATUS_META[claim.status] : undefined;
  const FinalIcon = finalMeta?.icon;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 px-4 py-10 sm:py-14">
        <div className="mx-auto max-w-3xl">
          <header className="mb-8 space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <Search className="h-3.5 w-3.5 text-primary" />
              Status opzoeken
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
              Status van uw claim
            </h1>
            <p className="text-muted-foreground whitespace-pre-wrap">
              {intro}
            </p>
          </header>

          <form
            onSubmit={handleSearch}
            className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-elegant"
          >
            <div className="grid max-w-xl gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <div>
                <Label htmlFor="invoice_number">Factuurnummer</Label>
                <Input
                  id="invoice_number"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="Bijv. INV-12345"
                  autoComplete="off"
                  required
                  className="mt-2"
                />
              </div>
              <div>
                <Label htmlFor="license_plate">Kenteken</Label>
                <div className="mt-2">
                  <LicensePlateInput
                    id="license_plate"
                    value={licensePlate}
                    onChange={(e) =>
                      setLicensePlate(e.target.value.toUpperCase())
                    }
                    placeholder="AB-12-CD"
                    maxLength={10}
                    required
                  />
                </div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Beide velden zijn verplicht. Wij tonen alleen resultaten als factuurnummer én kenteken bij dezelfde claim horen.
            </p>
            <Button
              type="submit"
              disabled={loading || !canSubmit}
              className="w-full bg-gradient-voorbeeld text-primary-foreground shadow-voorbeeld hover:opacity-95 sm:w-auto"
            >
              {loading ? "Zoeken..." : "Zoeken"}
            </Button>
          </form>

          {searched && !loading && notFound && (
            <div className="mt-6 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              Geen claim gevonden met dit factuurnummer of kenteken.
              Controleer uw gegevens en probeer het opnieuw.
            </div>
          )}

          {claim && (
            <section className="mt-6 space-y-6 rounded-2xl border border-border bg-card p-6 shadow-elegant">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold text-foreground">
                    {claim.first_name} {claim.last_name}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Factuurnummer: <span className="font-medium text-foreground">{claim.invoice_number}</span>
                  </p>
                </div>
                {!isFinal && <StatusBadge status={claim.status} />}
              </div>

              {isFinal && finalMeta && FinalIcon && (
                <div className={`rounded-2xl border-2 p-5 shadow-sm ${finalMeta.className}`}>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${finalMeta.iconClassName}`}>
                      <FinalIcon className="h-7 w-7" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold uppercase tracking-wide opacity-75">
                        {finalMeta.eyebrow}
                      </p>
                      <h3 className="font-display text-2xl font-bold tracking-tight">
                        {finalMeta.title}
                      </h3>
                      <p className="text-sm leading-6 opacity-85">
                        {finalMeta.description}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid gap-4 rounded-xl border border-border bg-secondary/40 p-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Kenteken</p>
                  <p className="font-medium text-foreground">{claim.license_plate}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Merk</p>
                  <p className="font-medium text-foreground">{claim.brand}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Model</p>
                  <p className="font-medium text-foreground">{claim.model}</p>
                </div>
              </div>

              {claim.assigned_to && (
                <div className="rounded-xl border border-petrol/30 bg-petrol/5 p-3 text-sm text-foreground">
                  Uw claim wordt behandeld door:{" "}
                  <span className="font-semibold text-petrol">{claim.assigned_to}</span>
                </div>
              )}

              <div className={`grid gap-6 md:items-start ${isFinal ? "" : "md:grid-cols-[1fr_auto]"}`}>
                <div>
                  <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    Tijdlijn
                  </h3>
                  {updates.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Er zijn nog geen updates beschikbaar.
                    </p>
                  ) : (
                    <ol className="space-y-4 border-l-2 border-border pl-4">
                      {updates.map((u) => (
                        <li key={u.id} className="relative">
                          <span className="absolute -left-[22px] top-1.5 h-3 w-3 rounded-full bg-primary ring-4 ring-background" />
                          <p className="text-xs text-muted-foreground">
                            {formatDate(u.created_at)}
                            {u.created_by ? ` · ${u.created_by}` : ""}
                          </p>
                          <UpdateText
                            text={u.update_text}
                            className="mt-1 whitespace-pre-wrap text-sm text-foreground"
                          />
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                {!isFinal && (
                  <div className="flex justify-center md:justify-end md:pt-4">
                    <ChatAppointmentBooker
                      invoiceNumber={claim.invoice_number}
                      licensePlate={claim.license_plate}
                      appointments={appointments}
                      onBooked={refreshAppointments}
                    />
                  </div>
                )}
              </div>

              {responseRequested && (
                <div className="rounded-xl border-2 border-primary/40 bg-primary/5 p-4 space-y-3">
                  <div>
                    <h3 className="font-semibold text-foreground">Aanvullende informatie gevraagd</h3>
                    <p className="text-sm text-muted-foreground">
                      Onze medewerker heeft aanvullende informatie nodig. Voeg hieronder uw
                      bericht en eventuele bijlagen toe.
                    </p>
                  </div>
                  <div>
                    <Label htmlFor="response_text">Uw bericht</Label>
                    <Textarea
                      id="response_text"
                      rows={5}
                      value={responseText}
                      onChange={(e) => setResponseText(e.target.value)}
                      maxLength={2000}
                      placeholder="Beschrijf hier uw aanvullende informatie..."
                      className="mt-2"
                      disabled={submittingResponse}
                    />
                    <p className="mt-1 text-xs text-muted-foreground">
                      {responseText.length}/2000 tekens (minimaal 10)
                    </p>
                  </div>
                  <div>
                    <Label htmlFor="response_files">Bijlagen (optioneel)</Label>
                    <Input
                      id="response_files"
                      type="file"
                      multiple
                      accept=".jpg,.jpeg,.png,.webp,.pdf,.mp4,.mov"
                      onChange={handleResponseFiles}
                      disabled={submittingResponse}
                      className="mt-2"
                    />
                    <p className="mt-1 text-xs text-muted-foreground">
                      Max {MAX_FILES} bestanden, 25MB per bestand. JPG, PNG, WEBP, PDF, MP4, MOV.
                    </p>
                    {responseFilesError && (
                      <p className="mt-1 text-xs text-destructive">{responseFilesError}</p>
                    )}
                    {responseFiles.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {responseFiles.map((f, i) => (
                          <li
                            key={i}
                            className="flex items-center justify-between rounded border bg-background px-2 py-1 text-xs"
                          >
                            <span className="flex items-center gap-1 truncate">
                              <Paperclip className="h-3 w-3" /> {f.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeResponseFile(i)}
                              className="ml-2 text-muted-foreground hover:text-destructive"
                              aria-label="Verwijder bijlage"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <Button
                    onClick={triggerSubmitResponse}
                    disabled={submittingResponse || responseText.trim().length < 10}
                    className="bg-gradient-voorbeeld text-primary-foreground shadow-voorbeeld hover:opacity-95"
                  >
                    {submittingResponse ? "Versturen..." : "Reactie versturen"}
                  </Button>
                </div>
              )}

              {isFinal && (
                <div className="rounded-xl bg-muted p-4 text-sm text-muted-foreground space-y-2">
                  {objectionText && <p className="whitespace-pre-wrap">{objectionText}</p>}
                  <p>
                    Bezwaar maken kan binnen <strong>{objectionDays} dagen</strong> via{" "}
                    <a
                      href={`mailto:${contactEmail}`}
                      className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                    >
                      {contactEmail}
                    </a>
                  </p>
                </div>
              )}
            </section>
          )}
        </div>
      </main>
      <SiteFooter />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Weet u zeker dat alles volledig is?</AlertDialogTitle>
            <AlertDialogDescription>
              U kunt na verzending niet nogmaals reageren op dit verzoek. Controleer
              uw bericht en bijlagen goed. Heeft u alles wat u wilt meesturen volledig
              bijgevoegd?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Nee, terug</AlertDialogCancel>
            <AlertDialogAction onClick={doSubmitResponse}>Ja, versturen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
