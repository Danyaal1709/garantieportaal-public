import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { LicensePlateInput } from "@/components/LicensePlateInput";
import { CheckCircle2, FileText, Plus, X, Paperclip, Camera } from "lucide-react";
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

// Dutch license plate sidecodes (cleaned: uppercase, no separators)
const DUTCH_PLATE_PATTERNS: RegExp[] = [
  /^[A-Z]{2}\d{4}$/,        // XX-99-99
  /^\d{4}[A-Z]{2}$/,        // 99-99-XX
  /^\d{2}[A-Z]{2}\d{2}$/,   // 99-XX-99
  /^[A-Z]{4}\d{2}$/,        // XX-XX-99
  /^\d{2}[A-Z]{4}$/,        // 99-XX-XX
  /^[A-Z]{2}\d{2}[A-Z]{2}$/,// XX-99-XX
  /^[A-Z]{3}\d{2}[A-Z]$/,   // XXX-99-X
  /^[A-Z]\d{2}[A-Z]{3}$/,   // X-99-XXX
  /^[A-Z]{2}\d{3}[A-Z]$/,   // XX-999-X
  /^[A-Z]\d{3}[A-Z]{2}$/,   // X-999-XX
  /^[A-Z]{3}\d[A-Z]{2}$/,   // XXX-9-XX
  /^\d[A-Z]{3}\d{2}$/,      // 9-XXX-99
  /^\d{2}[A-Z]{3}\d$/,      // 99-XXX-9
];

const PLATE_GROUPS: { test: RegExp; groups: [number, number, number] }[] = [
  { test: /^[A-Z]{2}\d{4}$/, groups: [2, 2, 2] },
  { test: /^\d{4}[A-Z]{2}$/, groups: [2, 2, 2] },
  { test: /^\d{2}[A-Z]{2}\d{2}$/, groups: [2, 2, 2] },
  { test: /^[A-Z]{4}\d{2}$/, groups: [2, 2, 2] },
  { test: /^\d{2}[A-Z]{4}$/, groups: [2, 2, 2] },
  { test: /^[A-Z]{2}\d{2}[A-Z]{2}$/, groups: [2, 2, 2] },
  { test: /^[A-Z]{3}\d{2}[A-Z]$/, groups: [3, 2, 1] },
  { test: /^[A-Z]\d{2}[A-Z]{3}$/, groups: [1, 2, 3] },
  { test: /^[A-Z]{2}\d{3}[A-Z]$/, groups: [2, 3, 1] },
  { test: /^[A-Z]\d{3}[A-Z]{2}$/, groups: [1, 3, 2] },
  { test: /^[A-Z]{3}\d[A-Z]{2}$/, groups: [3, 1, 2] },
  { test: /^\d[A-Z]{3}\d{2}$/, groups: [1, 3, 2] },
  { test: /^\d{2}[A-Z]{3}\d$/, groups: [2, 3, 1] },
];

const cleanPlate = (raw: string) =>
  raw.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 6);

const isValidDutchPlate = (raw: string) =>
  DUTCH_PLATE_PATTERNS.some((re) => re.test(cleanPlate(raw)));

const formatDutchPlate = (raw: string) => {
  const clean = cleanPlate(raw);
  const match = PLATE_GROUPS.find((p) => p.test.test(clean));
  if (match) {
    const [a, b] = match.groups;
    return `${clean.slice(0, a)}-${clean.slice(a, a + b)}-${clean.slice(a + b)}`;
  }
  return clean;
};

const PRIMARY_COUNTRY = "Nederland";
const EU_COUNTRIES = [
  "België", "Bulgarije", "Cyprus", "Denemarken", "Duitsland", "Estland",
  "Finland", "Frankrijk", "Griekenland", "Hongarije", "Ierland", "Italië",
  "Kroatië", "Letland", "Litouwen", "Luxemburg", "Malta",
  "Oostenrijk", "Polen", "Portugal", "Roemenië", "Slovenië", "Slowakije",
  "Spanje", "Tsjechië", "Zweden",
];
const OUTSIDE_EU = "Buiten de Europese Unie";

const ALLOWED_TYPES = [
  "image/jpeg", "image/jpg", "image/png", "image/webp",
  "video/mp4", "video/quicktime", "video/x-msvideo",
];
const ALLOWED_EXT = ["jpg", "jpeg", "png", "webp", "mp4", "mov", "avi"];
const MAX_SIZE = 50 * 1024 * 1024; // 50MB

// Always compute "today" at call-time (NOT at module load) so the form keeps
// working correctly across midnight without a page reload.
const todayStr = () => new Date().toISOString().split("T")[0];

const schema = z.object({
  invoice_number: z
    .string()
    .trim()
    .min(8, "Factuurnummer moet minimaal 8 tekens zijn")
    .max(10, "Factuurnummer mag maximaal 10 tekens zijn")
    .regex(/^[A-Za-z0-9_-]+$/, "Factuurnummer mag alleen letters, cijfers, _ en - bevatten"),
  first_name: z
    .string()
    .trim()
    .min(2, "Voer een geldige naam in")
    .max(50, "Voer een geldige naam in")
    .regex(/^[A-Za-zÀ-ÖØ-öø-ÿ' \-]+$/, "Voer een geldige naam in"),
  last_name: z
    .string()
    .trim()
    .min(2, "Voer een geldige naam in")
    .max(50, "Voer een geldige naam in")
    .regex(/^[A-Za-zÀ-ÖØ-öø-ÿ' \-]+$/, "Voer een geldige naam in"),
  customer_email: z.string().trim().email("Ongeldig e-mailadres").max(255),
  phone_number: z
    .string()
    .trim()
    .min(6, "Voer een geldig telefoonnummer in")
    .max(20, "Voer een geldig telefoonnummer in")
    .regex(/^[+0-9 ()\-]+$/, "Voer een geldig telefoonnummer in"),
  brand: z
    .string()
    .trim()
    .min(2, "Voer een geldig automerk in")
    .max(30, "Voer een geldig automerk in")
    .regex(/^[A-Za-z0-9 \-]+$/, "Voer een geldig automerk in"),
  model: z
    .string()
    .trim()
    .min(1, "Voer een geldig model in")
    .max(30, "Voer een geldig model in")
    .regex(/^[A-Za-z0-9 .\-]+$/, "Voer een geldig model in"),
  license_plate: z
    .string()
    .trim()
    .min(1, "Verplicht")
    .max(20)
    .refine(isValidDutchPlate, "Voer een geldig Nederlands kenteken in"),
  mileage_km: z
    .string()
    .trim()
    .min(1, "Verplicht")
    .regex(/^\d{1,7}$/, "Voer een geldige kilometerstand in (alleen cijfers)")
    .refine((v) => {
      const n = Number(v);
      return n >= 0 && n <= 2000000;
    }, "Voer een realistische kilometerstand in"),
  claim_description: z
    .string()
    .trim()
    .min(20, "Omschrijf uw claim uitgebreider, minimaal 20 tekens")
    .max(2000, "Maximaal 2000 tekens"),
  incident_date: z
    .string()
    .min(1, "Verplicht")
    .refine((d) => d <= todayStr(), "Datum mag niet in de toekomst liggen"),
  incident_country: z.string().min(1, "Verplicht"),
});

type FormData = z.infer<typeof schema>;
type FormErrors = Partial<Record<keyof FormData | "files", string>>;

const initialForm: FormData = {
  invoice_number: "",
  first_name: "",
  last_name: "",
  customer_email: "",
  phone_number: "",
  brand: "",
  model: "",
  license_plate: "",
  mileage_km: "",
  claim_description: "",
  incident_date: "",
  incident_country: "",
};

const sanitizeFilename = (name: string) =>
  name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);

const ClaimNew = () => {
  const [form, setForm] = useState<FormData>(initialForm);
  const [files, setFiles] = useState<File[]>([]);
  const [mileagePhoto, setMileagePhoto] = useState<File | null>(null);
  const [mileagePhotoError, setMileagePhotoError] = useState<string | undefined>(undefined);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedInvoice, setSubmittedInvoice] = useState<string | null>(null);
  const [confirmInvoiceOpen, setConfirmInvoiceOpen] = useState(false);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const navigate = useNavigate();

  const [formEnabled, setFormEnabled] = useState(true);
  const [disabledMsg, setDisabledMsg] = useState("Het claimformulier is tijdelijk niet beschikbaar.");
  const [formNotice, setFormNotice] = useState("Vul onderstaand formulier zo volledig mogelijk in.");
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("settings").select("key, value")
        .in("key", ["form_enabled", "form_disabled_message", "text_claim_form_notice"]);
      (data ?? []).forEach((r) => {
        if (r.key === "form_enabled" && typeof r.value === "boolean") setFormEnabled(r.value);
        if (r.key === "form_disabled_message" && typeof r.value === "string") setDisabledMsg(r.value);
        if (r.key === "text_claim_form_notice" && typeof r.value === "string") setFormNotice(r.value);
      });
      setSettingsLoaded(true);
    })();
  }, []);

  const update = (k: keyof FormData) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const validateField = (k: keyof FormData) => {
    const trimmed = (form[k] ?? "").trim();
    setForm((f) => ({ ...f, [k]: trimmed }));
    const fieldSchema = (schema.shape as Record<string, z.ZodTypeAny>)[k];
    const result = fieldSchema.safeParse(trimmed);
    setErrors((e) => ({
      ...e,
      [k]: result.success ? undefined : result.error.issues[0]?.message,
    }));
  };

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    setErrors((er) => ({ ...er, files: undefined }));
    const valid: File[] = [];
    for (const f of selected) {
      const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
      if (!ALLOWED_EXT.includes(ext) && !ALLOWED_TYPES.includes(f.type)) {
        setErrors((er) => ({ ...er, files: `Bestandstype niet toegestaan: ${f.name}` }));
        continue;
      }
      if (f.size > MAX_SIZE) {
        setErrors((er) => ({ ...er, files: `${f.name} is groter dan 50MB` }));
        continue;
      }
      valid.push(f);
    }
    setFiles((prev) => {
      const existing = new Set(prev.map((p) => `${p.name}_${p.size}`));
      const merged = [...prev];
      for (const v of valid) {
        const key = `${v.name}_${v.size}`;
        if (!existing.has(key)) {
          merged.push(v);
          existing.add(key);
        }
      }
      return merged;
    });
    // reset input zodat zelfde bestand opnieuw toegevoegd kan worden indien gewenst
    e.target.value = "";
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const MILEAGE_PHOTO_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  const MILEAGE_PHOTO_EXT = ["jpg", "jpeg", "png", "webp"];

  const handleMileagePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setMileagePhotoError(undefined);
    if (!file) {
      setMileagePhoto(null);
      return;
    }
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!MILEAGE_PHOTO_EXT.includes(ext) && !MILEAGE_PHOTO_TYPES.includes(file.type)) {
      setMileagePhotoError("Alleen jpg, png of webp toegestaan");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_SIZE) {
      setMileagePhotoError("Foto is groter dan 50MB");
      e.target.value = "";
      return;
    }
    setMileagePhoto(file);
    e.target.value = "";
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const fe: FormErrors = {};
      parsed.error.issues.forEach((i) => {
        fe[i.path[0] as keyof FormData] = i.message;
      });
      setErrors(fe);
      return;
    }
    if (!mileagePhoto) {
      setMileagePhotoError("Foto van de kilometerstand is verplicht");
      return;
    }
    // Ask the user to verify their invoice number before submitting.
    setConfirmInvoiceOpen(true);
  };

  const doSubmit = async () => {
    setConfirmInvoiceOpen(false);
    const parsed = schema.safeParse(form);
    if (!parsed.success) return;

    setSubmitting(true);
    try {
      // Upload attachments first (to a temp folder keyed by invoice + timestamp).
      // We store the bucket-relative PATH (not a public URL) — the bucket is private
      // and URLs are signed on demand via the sign-attachment edge function.
      const urls: string[] = [];
      const folder = `pending/${Date.now()}_${parsed.data.invoice_number}`;

      // Mileage photo first (prefixed so staff herkennen)
      if (mileagePhoto) {
        const ext = mileagePhoto.name.split(".").pop()?.toLowerCase() ?? "jpg";
        const path = `${folder}/kilometerstand_${sanitizeFilename(mileagePhoto.name)}`.replace(/\.[^.]+$/, `.${ext}`);
        const { error: upErr } = await supabase.storage
          .from("claim-attachments")
          .upload(path, mileagePhoto, { contentType: mileagePhoto.type, upsert: false });
        if (upErr) throw upErr;
        urls.push(path);
      }

      for (const file of files) {
        const path = `${folder}/${sanitizeFilename(file.name)}`;
        const { error: upErr } = await supabase.storage
          .from("claim-attachments")
          .upload(path, file, { contentType: file.type, upsert: false });
        if (upErr) throw upErr;
        urls.push(path);
      }


      // Server-side spam/abuse checks + insert
      const { data, error } = await supabase.functions.invoke("submit-claim", {
        body: { ...parsed.data, attachment_urls: urls },
      });

      if (error) {
        // Try to extract server-provided error message
        let serverMsg = "Er is iets misgegaan bij het verwerken van uw claim. Controleer uw gegevens en probeer het opnieuw.";
        try {
          const ctx = (error as unknown as { context?: Response }).context;
          if (ctx && typeof ctx.json === "function") {
            const body = await ctx.json();
            if (body?.error) serverMsg = body.error;
          }
        } catch {
          // ignore
        }
        if (serverMsg.toLowerCase().includes("bestaat al een claim")) {
          setDuplicateOpen(true);
        } else {
          toast({ title: "Indienen mislukt", description: serverMsg, variant: "destructive" });
        }
        return;
      }

      if (!data?.invoice_number) {
        toast({
          title: "Indienen mislukt",
          description: "Er is iets misgegaan bij het verwerken van uw claim. Controleer uw gegevens en probeer het opnieuw.",
          variant: "destructive",
        });
        return;
      }

      setSubmittedInvoice(data.invoice_number);
      setForm(initialForm);
      setFiles([]);
      setMileagePhoto(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Er ging iets mis";
      toast({ title: "Indienen mislukt", description: message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedInvoice) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <SiteHeader />
        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-xl rounded-2xl border border-border bg-card p-8 text-center shadow-elegant">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              Claim succesvol ingediend
            </h1>
            <p className="mt-3 text-muted-foreground">
              Uw claim met factuurnummer{" "}
              <span className="font-semibold text-foreground">{submittedInvoice}</span> is ontvangen.
            </p>
            <p className="mt-2 text-muted-foreground">
              U ontvangt binnenkort een bevestigingsmail op het opgegeven e-mailadres.
            </p>
            <Button asChild variant="outline" className="mt-6">
              <Link to="/">Ga terug naar het beginscherm</Link>
            </Button>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (settingsLoaded && !formEnabled) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <SiteHeader />
        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-xl rounded-2xl border border-border bg-card p-8 text-center shadow-elegant">
            <h1 className="font-display text-2xl font-bold text-foreground">Claimformulier tijdelijk gesloten</h1>
            <p className="mt-3 whitespace-pre-wrap text-muted-foreground">{disabledMsg}</p>
            <Button asChild variant="outline" className="mt-6">
              <Link to="/">Terug naar beginscherm</Link>
            </Button>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 px-4 py-10 sm:py-14">
        <div className="max-w-2xl mx-auto">
          <header className="mb-8 space-y-3">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
              Garantieclaim indienen
            </h1>
            <p className="text-muted-foreground whitespace-pre-wrap">
              {formNotice}
            </p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-6 bg-card border border-border rounded-2xl p-6 sm:p-8 shadow-elegant">
            <Field label="Factuurnummer" error={errors.invoice_number} htmlFor="invoice_number">
            <Input
              id="invoice_number"
              value={form.invoice_number}
              maxLength={10}
              placeholder="8 t/m 10 tekens"
              onChange={(e) => update("invoice_number")(e.target.value)}
            />
          </Field>

          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Voornaam" error={errors.first_name} htmlFor="first_name">
              <Input
                id="first_name"
                value={form.first_name}
                maxLength={50}
                onChange={(e) => update("first_name")(e.target.value)}
                onBlur={() => validateField("first_name")}
              />
            </Field>
            <Field label="Achternaam" error={errors.last_name} htmlFor="last_name">
              <Input
                id="last_name"
                value={form.last_name}
                maxLength={50}
                onChange={(e) => update("last_name")(e.target.value)}
                onBlur={() => validateField("last_name")}
              />
            </Field>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="E-mailadres" error={errors.customer_email} htmlFor="customer_email">
              <Input
                id="customer_email"
                type="email"
                value={form.customer_email}
                onChange={(e) => update("customer_email")(e.target.value)}
                onBlur={() => validateField("customer_email")}
              />
            </Field>
            <Field label="Telefoonnummer" error={errors.phone_number} htmlFor="phone_number">
              <Input
                id="phone_number"
                type="tel"
                placeholder="Bijv. +31 6 12345678"
                value={form.phone_number}
                maxLength={20}
                onChange={(e) => update("phone_number")(e.target.value)}
                onBlur={() => validateField("phone_number")}
              />
            </Field>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Merk" error={errors.brand} htmlFor="brand">
              <Input
                id="brand"
                value={form.brand}
                maxLength={30}
                onChange={(e) => update("brand")(e.target.value)}
                onBlur={() => validateField("brand")}
              />
            </Field>
            <Field label="Model" error={errors.model} htmlFor="model">
              <Input
                id="model"
                value={form.model}
                maxLength={30}
                onChange={(e) => update("model")(e.target.value)}
                onBlur={() => validateField("model")}
              />
            </Field>
          </div>

          <Field label="Kenteken" error={errors.license_plate} htmlFor="license_plate">
            <div>
              <LicensePlateInput
                id="license_plate"
                value={form.license_plate}
                placeholder="AB-12-CD"
                maxLength={8}
                onChange={(e) => update("license_plate")(formatDutchPlate(e.target.value))}
                onBlur={() => validateField("license_plate")}
              />
            </div>
          </Field>

          <Field label="Huidige kilometerstand" error={errors.mileage_km || mileagePhotoError} htmlFor="mileage_km">
            <div className="flex gap-2">
              <Input
                id="mileage_km"
                type="text"
                inputMode="numeric"
                placeholder="Bijv. 125000"
                value={form.mileage_km}
                maxLength={7}
                onChange={(e) => update("mileage_km")(e.target.value.replace(/\D/g, ""))}
                onBlur={() => validateField("mileage_km")}
                className="flex-1"
              />
              <input
                id="mileage_photo"
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                capture="environment"
                className="sr-only"
                onChange={handleMileagePhoto}
              />
              <label
                htmlFor="mileage_photo"
                className={
                  mileagePhoto
                    ? "inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-50 px-3 text-sm font-medium text-emerald-700 transition hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-300"
                    : "inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-md border-2 border-dashed border-primary/60 bg-primary/5 px-3 text-sm font-medium text-primary transition hover:bg-primary/10 animate-pulse-soft"
                }
                title="Voeg een foto van de kilometerteller toe"
              >
                <Paperclip className="h-4 w-4" />
                {mileagePhoto ? "Foto toegevoegd" : "Foto toevoegen *"}
              </label>
            </div>
            <div className="mt-1 flex justify-end">
              <p className="text-xs text-muted-foreground text-right">
                Toegestaan: jpg, png, webp — max 50MB.
              </p>
            </div>
            {mileagePhoto && (
              <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2 text-sm">
                <div className="flex min-w-0 items-center gap-2">
                  <Paperclip className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="truncate text-foreground">{mileagePhoto.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(mileagePhoto.size)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMileagePhoto(null)}
                  aria-label="Verwijder foto van kilometerstand"
                  className="rounded-md p-1 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </Field>

          <Field
            label="Claimomschrijving"
            error={errors.claim_description}
            htmlFor="claim_description"
          >
            <Textarea
              id="claim_description"
              rows={5}
              value={form.claim_description}
              maxLength={2000}
              onChange={(e) => update("claim_description")(e.target.value)}
              onBlur={() => validateField("claim_description")}
            />
          </Field>

          <Field
            label="Wanneer heeft u het gebrek voor het eerst opgemerkt?"
            error={errors.incident_date}
            htmlFor="incident_date"
          >
            <Input
              id="incident_date"
              type="date"
              max={todayStr()}
              value={form.incident_date}
              onChange={(e) => {
                e.target.setCustomValidity("");
                update("incident_date")(e.target.value);
              }}
              onInvalid={(e) => {
                (e.target as HTMLInputElement).setCustomValidity("Voer een geldige datum in");
              }}
            />
          </Field>

          <Field
            label="In welk land heeft het gebrek plaatsgevonden?"
            error={errors.incident_country}
            htmlFor="incident_country"
          >
            <Select
              value={form.incident_country}
              onValueChange={update("incident_country")}
            >
              <SelectTrigger id="incident_country">
                <SelectValue placeholder="Selecteer een land" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={PRIMARY_COUNTRY}>{PRIMARY_COUNTRY}</SelectItem>
                </SelectGroup>
                <SelectSeparator />
                <SelectGroup>
                  {EU_COUNTRIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectGroup>
                <SelectSeparator />
                <SelectItem value={OUTSIDE_EU}>{OUTSIDE_EU}</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field label="Bijlagen (foto's of video's)" error={errors.files} htmlFor="files">
            <input
              id="files"
              type="file"
              multiple
              className="sr-only"
              accept=".jpg,.jpeg,.png,.webp,.mp4,.mov,.avi,image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/x-msvideo"
              onChange={handleFiles}
            />
            {files.length === 0 ? (
              <label
                htmlFor="files"
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-background px-4 py-6 text-center text-sm text-muted-foreground transition hover:border-primary/60 hover:bg-accent/30"
              >
                <Paperclip className="h-5 w-5 text-primary" />
                <span><span className="font-medium text-foreground">Klik om bestanden te kiezen</span> — u kunt er meerdere tegelijk selecteren</span>
              </label>
            ) : (
              <div className="space-y-2">
                <ul className="space-y-2">
                  {files.map((f, idx) => (
                    <li
                      key={`${f.name}_${f.size}_${idx}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2 text-sm"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Paperclip className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate text-foreground">{f.name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(f.size)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFile(idx)}
                        aria-label={`Verwijder ${f.name}`}
                        className="rounded-md p-1 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
                <label
                  htmlFor="files"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition hover:border-primary hover:bg-accent/40"
                >
                  <Plus className="h-4 w-4 text-primary" />
                  Nog een bestand toevoegen
                </label>
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-2">
              Toegestaan: jpg, jpeg, png, webp, mp4, mov, avi — max 50MB per bestand.
            </p>
          </Field>

          <Button
            type="submit"
            className="w-full bg-gradient-voorbeeld text-primary-foreground shadow-voorbeeld hover:opacity-95"
            size="lg"
            disabled={submitting}
          >
            {submitting ? "Bezig met indienen..." : "Claim indienen"}
          </Button>
          </form>
        </div>
      </main>
      <SiteFooter />

      <AlertDialog open={confirmInvoiceOpen} onOpenChange={setConfirmInvoiceOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Controleer of uw factuurnummer klopt</AlertDialogTitle>
            <AlertDialogDescription>
              U heeft factuurnummer{" "}
              <span className="font-semibold text-foreground">{form.invoice_number}</span>{" "}
              ingevuld. Klopt dit nummer? Een onjuist factuurnummer kan de
              afhandeling van uw claim vertragen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Aanpassen</AlertDialogCancel>
            <AlertDialogAction onClick={doSubmit}>
              Ja, klopt — indienen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={duplicateOpen} onOpenChange={setDuplicateOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Claim bestaat al</AlertDialogTitle>
            <AlertDialogDescription>
              Er bestaat al een claim met dit factuurnummer. Heeft u al eerder een claim ingediend? Controleer de status van uw claim via de statuspagina.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Sluiten</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setDuplicateOpen(false); navigate("/claim/status"); }}>
              Naar statuspagina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

const Field = ({
  label,
  error,
  htmlFor,
  children,
}: {
  label: string;
  error?: string;
  htmlFor: string;
  children: React.ReactNode;
}) => (
  <div className="space-y-2">
    <Label htmlFor={htmlFor}>{label}</Label>
    {children}
    {error && <p className="text-sm text-destructive">{error}</p>}
  </div>
);

export default ClaimNew;
