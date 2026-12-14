import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { toast } from "@/hooks/use-toast";
import { logAudit } from "@/lib/audit";
import { ArrowLeft, Upload, Sparkles, Loader2 } from "lucide-react";

const schema = z.object({
  first_name: z.string().trim().min(1, "Voornaam verplicht").max(100),
  last_name: z.string().trim().min(1, "Achternaam verplicht").max(100),
  customer_email: z.string().trim().max(255).optional(),
  phone_number: z.string().trim().max(50).optional(),
  invoice_number: z.string().trim().min(1, "Factuurnummer verplicht").max(50),
  license_plate: z.string().trim().min(1, "Kenteken verplicht").max(20),
  brand: z.string().trim().min(1, "Merk verplicht").max(50),
  model: z.string().trim().min(1, "Model verplicht").max(50),
  mileage_km: z.string().optional(),
  incident_date: z.string().optional(),
  incident_country: z.string().trim().max(60).optional(),
  claim_description: z.string().trim().min(1, "Beschrijving verplicht").max(5000),
});

const EMPTY_FORM = {
  first_name: "",
  last_name: "",
  customer_email: "",
  phone_number: "",
  invoice_number: "",
  license_plate: "",
  brand: "",
  model: "",
  mileage_km: "",
  incident_date: "",
  incident_country: "Nederland",
  claim_description: "",
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const result = r.result as string;
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export default function AdminManualClaim() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [saleDoc, setSaleDoc] = useState<File | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  const set = (k: keyof typeof form, v: string) => setForm((s) => ({ ...s, [k]: v }));

  const handleFileChange = async (file: File | null) => {
    setSaleDoc(file);
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    if (!isImage && !isPdf) {
      toast({ title: "Bestandstype niet ondersteund voor auto-invullen", description: "Gebruik JPG, PNG of PDF." });
      return;
    }
    setExtracting(true);
    try {
      const fileBase64 = await fileToBase64(file);
      const { data, error } = await supabase.functions.invoke("extract-invoice-fields", {
        body: { fileBase64, mimeType: file.type || (isPdf ? "application/pdf" : "image/jpeg"), fileName: file.name },
      });
      if (error) throw error;
      const fields = (data as { fields?: Record<string, string> } | null)?.fields ?? {};
      let filledCount = 0;
      setForm((prev) => {
        const next = { ...prev };
        (["first_name","last_name","customer_email","phone_number","invoice_number","license_plate","brand","model"] as const).forEach((k) => {
          const v = (fields[k] ?? "").toString().trim();
          if (v && !prev[k]) { next[k] = v; filledCount++; }
        });
        return next;
      });
      toast({
        title: filledCount > 0 ? `${filledCount} veld${filledCount === 1 ? "" : "en"} automatisch ingevuld` : "Geen gegevens herkend",
        description: filledCount > 0 ? "Controleer en pas zo nodig aan." : "Vul de velden handmatig in.",
      });
    } catch (e) {
      toast({ title: "Auto-invullen mislukt", description: (e as Error).message, variant: "destructive" });
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      toast({ title: "Controleer het formulier", description: parsed.error.issues[0].message, variant: "destructive" });
      return;
    }
    setSaving(true);
    const { data: userData } = await supabase.auth.getUser();
    const actor = userData.user?.email ?? "admin";

    const insertPayload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      customer_email: form.customer_email.trim().toLowerCase() || `handmatig+${Date.now()}@internal.example.invalid`,
      phone_number: form.phone_number.trim() || null,
      invoice_number: form.invoice_number.trim(),
      license_plate: form.license_plate.trim().toUpperCase(),
      brand: form.brand.trim(),
      model: form.model.trim(),
      mileage_km: form.mileage_km ? Number(form.mileage_km) : null,
      incident_date: form.incident_date || null,
      incident_country: form.incident_country.trim() || null,
      claim_description: form.claim_description.trim(),
      status: "in_progress",
      source: "manual",
    };

    const { data: inserted, error } = await supabase
      .from("claims")
      .insert(insertPayload)
      .select("id, invoice_number")
      .single();

    if (error || !inserted) {
      setSaving(false);
      toast({ title: "Opslaan mislukt", description: error?.message, variant: "destructive" });
      return;
    }

    if (saleDoc) {
      const path = `${inserted.invoice_number}/sale/${Date.now()}-${saleDoc.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error: upErr } = await supabase.storage
        .from("claim-attachments")
        .upload(path, saleDoc, { upsert: false, contentType: saleDoc.type });
      if (upErr) {
        toast({ title: "Verkoopdocument niet geüpload", description: upErr.message, variant: "destructive" });
      } else {
        await supabase.from("claims").update({
          sale_document_url: path,
          sale_document_name: saleDoc.name,
          sale_document_uploaded_at: new Date().toISOString(),
          sale_document_uploaded_by: actor,
        }).eq("id", inserted.id);
      }
    }

    await supabase.from("claim_updates").insert({
      claim_id: inserted.id,
      update_text: `Claim handmatig aangemaakt door ${actor}. Verstuur reacties voor deze claim zelf via e-mail of WhatsApp.`,
      created_by: actor,
      is_internal: true,
      is_final: false,
    });

    logAudit({ action: "claim.manual_created", entityType: "claim", entityId: inserted.id, newValue: insertPayload });

    setSaving(false);
    toast({ title: "Handmatige claim aangemaakt" });
    navigate(`/admin/claim/${inserted.id}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="container mx-auto max-w-3xl px-4 py-8">
        <Link to="/admin/dashboard" className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Terug naar dashboard
        </Link>
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-foreground">Handmatige claim invoeren</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Voor claims die niet via het portaal zijn binnengekomen (e-mail, telefoon, WhatsApp). De klant krijgt géén automatische mails.
            Upload eerst de verkoopfactuur — de gegevens worden automatisch herkend en ingevuld.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 rounded-lg border bg-card p-6 shadow-sm">
          <section className="rounded-md border border-dashed bg-muted/30 p-4">
            <Label htmlFor="sale_doc" className="flex items-center gap-2 text-base font-medium">
              <Upload className="h-4 w-4" /> Verkoopdocument (factuur / koopovereenkomst)
            </Label>
            <p className="mt-1 mb-3 text-xs text-muted-foreground">
              Upload de factuur (PDF, JPG of PNG). Het systeem probeert naam, e-mail, telefoon, factuurnummer, kenteken, merk en model automatisch te herkennen.
            </p>
            <Input
              id="sale_doc"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              disabled={extracting}
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
            />
            {extracting && (
              <div className="mt-2 flex items-center gap-2 text-sm text-primary">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Factuur wordt gelezen…</span>
              </div>
            )}
            {!extracting && saleDoc && (
              <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <Sparkles className="h-3 w-3" /> Velden zijn automatisch ingevuld waar mogelijk — controleer hieronder.
              </div>
            )}
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="first_name">Voornaam *</Label>
              <Input id="first_name" value={form.first_name} onChange={(e) => set("first_name", e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="last_name">Achternaam *</Label>
              <Input id="last_name" value={form.last_name} onChange={(e) => set("last_name", e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="customer_email">E-mail klant (optioneel)</Label>
              <Input id="customer_email" type="email" value={form.customer_email} onChange={(e) => set("customer_email", e.target.value)} placeholder="leeg laten als onbekend" />
            </div>
            <div>
              <Label htmlFor="phone_number">Telefoon / WhatsApp (optioneel)</Label>
              <Input id="phone_number" value={form.phone_number} onChange={(e) => set("phone_number", e.target.value)} />
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="invoice_number">Factuurnummer *</Label>
              <Input id="invoice_number" value={form.invoice_number} onChange={(e) => set("invoice_number", e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="license_plate">Kenteken *</Label>
              <Input id="license_plate" value={form.license_plate} onChange={(e) => set("license_plate", e.target.value.toUpperCase())} required />
            </div>
            <div>
              <Label htmlFor="brand">Merk *</Label>
              <Input id="brand" value={form.brand} onChange={(e) => set("brand", e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="model">Model *</Label>
              <Input id="model" value={form.model} onChange={(e) => set("model", e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="mileage_km">Kilometerstand</Label>
              <Input id="mileage_km" type="number" min={0} value={form.mileage_km} onChange={(e) => set("mileage_km", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="incident_date">Datum gebrek</Label>
              <Input id="incident_date" type="date" value={form.incident_date} onChange={(e) => set("incident_date", e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="incident_country">Land</Label>
              <Input id="incident_country" value={form.incident_country} onChange={(e) => set("incident_country", e.target.value)} />
            </div>
          </section>

          <div>
            <Label htmlFor="claim_description">Claimomschrijving *</Label>
            <Textarea
              id="claim_description"
              value={form.claim_description}
              onChange={(e) => set("claim_description", e.target.value)}
              rows={6}
              required
              placeholder="Wat heeft de klant gemeld? Beschrijf het gebrek zo volledig mogelijk."
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => navigate("/admin/dashboard")}>
              Annuleren
            </Button>
            <Button type="submit" disabled={saving || extracting}>
              {saving ? "Opslaan..." : "Claim aanmaken"}
            </Button>
          </div>
        </form>
      </main>
      <SiteFooter />
    </div>
  );
}
