import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { Calendar, CheckCircle2, Clock, MapPin, User } from "lucide-react";

type Slot = { start: string; end: string };
type Day = { date: string; slots: Slot[] };
type EmpAvail = { employee_id: string; employee_name: string; days: Day[] };

type AvailResp = {
  claim: {
    invoice_number: string;
    first_name: string;
    last_name: string;
    brand: string;
    model: string;
    license_plate: string;
  } | null;
  settings: { slot_duration_minutes: number; timezone: string; location_name: string; location_address: string };
  employees: { id: string; name: string }[];
  availability: EmpAvail[];
};

const fmtDay = (ymd: string) =>
  new Date(`${ymd}T00:00:00`).toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" });

const fmtTime = (iso: string, tz: string) =>
  new Date(iso).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit", timeZone: tz });

export default function AftersalesBooking() {
  const { token = "" } = useParams();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AvailResp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [empId, setEmpId] = useState<string>("");
  const [activeDay, setActiveDay] = useState<string>("");
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [booked, setBooked] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    const { data: resp, error: err } = await supabase.functions.invoke("aftersales-availability", {
      body: { token },
    });
    setLoading(false);
    if (err || !resp) {
      let msg = "Kon beschikbaarheid niet laden.";
      try {
        const ctx = (err as unknown as { context?: Response })?.context;
        if (ctx && typeof ctx.json === "function") {
          const b = await ctx.json();
          if (b?.error) msg = b.error;
        }
      } catch { /* ignore */ }
      setError(msg);
      return;
    }
    setData(resp as AvailResp);
    const first = (resp as AvailResp).availability[0];
    if (first) {
      setEmpId(first.employee_id);
      setActiveDay(first.days[0]?.date ?? "");
    }
  };

  useEffect(() => { if (token) load(); /* eslint-disable-next-line */ }, [token]);

  const activeEmp = useMemo(
    () => data?.availability.find((a) => a.employee_id === empId) ?? null,
    [data, empId],
  );
  const activeDayObj = useMemo(
    () => activeEmp?.days.find((d) => d.date === activeDay) ?? null,
    [activeEmp, activeDay],
  );

  const book = async (slot: Slot) => {
    if (!data?.claim) return;
    setSubmitting(true);
    const { data: resp, error: err } = await supabase.functions.invoke("aftersales-book", {
      body: {
        token,
        employee_id: empId,
        start_at: slot.start,
        end_at: slot.end,
        customer_notes: notes || undefined,
      },
    });
    setSubmitting(false);
    if (err || !resp?.ok) {
      let msg = "Inplannen mislukt.";
      try {
        const ctx = (err as unknown as { context?: Response })?.context;
        if (ctx && typeof ctx.json === "function") {
          const b = await ctx.json();
          if (b?.error) msg = b.error;
        }
      } catch { /* ignore */ }
      toast({ title: "Inplannen mislukt", description: msg, variant: "destructive" });
      return;
    }
    setBooked(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="container mx-auto flex-1 px-4 py-10 max-w-3xl">
        <h1 className="text-2xl font-semibold text-foreground mb-2">Aftersales-afspraak inplannen</h1>
        <p className="text-sm text-muted-foreground mb-6">
          Kies een medewerker en een tijdstip dat u uitkomt. Na bevestiging ontvangt u een e-mail met de afspraakgegevens.
        </p>

        {loading && <p className="text-sm text-muted-foreground">Beschikbaarheid laden…</p>}
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
        )}

        {booked && (
          <div className="rounded-lg border border-primary/30 bg-primary/5 p-6 text-center">
            <CheckCircle2 className="h-10 w-10 mx-auto text-primary mb-2" />
            <h2 className="text-lg font-semibold">Afspraak bevestigd</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Uw afspraak is ingepland. U ontvangt een bevestiging per e-mail met de datum, tijd en locatie.
            </p>
          </div>
        )}

        {!loading && !error && !booked && data && (
          <div className="space-y-6">
            {data.claim && (
              <div className="rounded-lg border bg-card p-4 text-sm">
                <p><strong>{data.claim.first_name} {data.claim.last_name}</strong></p>
                <p className="text-muted-foreground">
                  {data.claim.brand} {data.claim.model} · {data.claim.license_plate} · Factuur {data.claim.invoice_number}
                </p>
                {(data.settings.location_name || data.settings.location_address) && (
                  <p className="mt-2 inline-flex items-center gap-1 text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" />
                    {[data.settings.location_name, data.settings.location_address].filter(Boolean).join(", ")}
                  </p>
                )}
              </div>
            )}

            {data.availability.length === 0 ? (
              <div className="rounded-lg border bg-muted p-4 text-sm text-muted-foreground">
                Er zijn op dit moment geen medewerkers beschikbaar. Probeer het later opnieuw.
              </div>
            ) : (
              <>
                <div>
                  <Label className="mb-2 block">Medewerker</Label>
                  <div className="flex flex-wrap gap-2">
                    {data.availability.map((a) => (
                      <button
                        key={a.employee_id}
                        type="button"
                        onClick={() => { setEmpId(a.employee_id); setActiveDay(a.days[0]?.date ?? ""); setSelectedSlot(null); }}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          empId === a.employee_id
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:bg-secondary"
                        }`}
                      >
                        <User className="h-3 w-3" />{a.employee_name}
                      </button>
                    ))}
                  </div>
                </div>

                {activeEmp && (
                  <div>
                    <Label className="mb-2 block">Datum</Label>
                    {activeEmp.days.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Geen beschikbare dagen voor deze medewerker.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {activeEmp.days.map((d) => (
                          <button
                            key={d.date}
                            type="button"
                            onClick={() => { setActiveDay(d.date); setSelectedSlot(null); }}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                              activeDay === d.date
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-card text-foreground hover:bg-secondary"
                            }`}
                          >
                            <Calendar className="h-3 w-3" />{fmtDay(d.date)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeDayObj && (
                  <div>
                    <Label className="mb-2 block">Tijdslot</Label>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {activeDayObj.slots.map((s) => {
                        const isSelected = selectedSlot?.start === s.start;
                        return (
                          <Button
                            key={s.start}
                            type="button"
                            variant={isSelected ? "default" : "outline"}
                            size="sm"
                            disabled={submitting}
                            onClick={() => setSelectedSlot(s)}
                            className="justify-center"
                          >
                            <Clock className="h-3.5 w-3.5" />
                            {fmtTime(s.start, data.settings.timezone)}
                          </Button>
                        );
                      })}
                    </div>
                    <div className="mt-4">
                      <Label htmlFor="notes" className="mb-1 block">Notitie (optioneel)</Label>
                      <Textarea
                        id="notes"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Bijv. specifieke vragen of klachten die u wilt bespreken"
                        rows={3}
                      />
                    </div>
                    {selectedSlot && (
                      <div className="mt-4 rounded-lg border bg-secondary/30 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="text-sm">
                          <p className="font-medium text-foreground">Gekozen tijdstip</p>
                          <p className="text-muted-foreground">
                            {fmtDay(activeDay)} om {fmtTime(selectedSlot.start, data.settings.timezone)} — {activeEmp?.employee_name}
                          </p>
                        </div>
                        <Button
                          type="button"
                          disabled={submitting}
                          onClick={() => book(selectedSlot)}
                        >
                          {submitting ? "Bezig met inplannen…" : "Bevestig afspraak"}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
