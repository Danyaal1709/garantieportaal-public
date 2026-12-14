import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { toast } from "@/hooks/use-toast";
import { AlertCircle, Calendar, CheckCircle2, Clock, MessageCircle, ShieldCheck } from "lucide-react";

type Day = { date: string; weekday: number; label: string; slots: string[] };

type InviteClaim = {
  invoice_number: string;
  license_plate: string;
  first_name?: string;
  last_name?: string;
};

export default function ClaimChatInvitation() {
  const { token: pathToken } = useParams();
  const [searchParams] = useSearchParams();
  const token = (pathToken ?? searchParams.get("invite") ?? searchParams.get("token") ?? "").trim();
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [claim, setClaim] = useState<InviteClaim | null>(null);
  const [employeeName, setEmployeeName] = useState("");
  const [assigned, setAssigned] = useState(true);
  const [days, setDays] = useState<Day[]>([]);
  const [activeDay, setActiveDay] = useState("");
  const [selectedSlot, setSelectedSlot] = useState<string>("");
  const [bookedAppointmentId, setBookedAppointmentId] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError("Deze uitnodigingslink is ongeldig.");
      setLoading(false);
      return;
    }

    (async () => {
      setLoading(true);
      const { data, error: redeemError } = await supabase.functions.invoke("redeem-chat-invitation", {
        body: { token },
      });

      if (redeemError || !data?.ok) {
        setError("Deze uitnodiging is verlopen of al gebruikt.");
        setLoading(false);
        return;
      }

      const inviteClaim = {
        invoice_number: data.invoice_number,
        license_plate: data.license_plate,
        first_name: data.first_name,
        last_name: data.last_name,
      };
      setClaim(inviteClaim);
      setLoading(false);
      await loadSlots();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const loadSlots = async () => {
    setSlotsLoading(true);
    try {
      const { data, error: slotsError } = await supabase.functions.invoke("get-invitation-slots", {
        body: { token },
      });

      if (slotsError || !data) {
        setError("Beschikbaarheid laden is niet gelukt. Probeer het later opnieuw.");
        return;
      }

      setAssigned(!!data.assigned);
      setEmployeeName(data.employee_name ?? "");
      const availableDays = (data.days ?? []) as Day[];
      setDays(availableDays);
      const firstWithSlots = availableDays.find((day) => day.slots.length > 0);
      setActiveDay(firstWithSlots?.date ?? availableDays[0]?.date ?? "");
    } finally {
      setSlotsLoading(false);
    }
  };

  const book = async (date: string, time: string) => {
    setSubmitting(true);
    try {
      const { data, error: bookError } = await supabase.functions.invoke("book-invitation-appointment", {
        body: {
          appointment_date: date,
          appointment_time: time,
          invitation_token: token,
        },
      });

      if (bookError || !data?.ok) {
        let description = "Inplannen mislukt. Probeer het later opnieuw.";
        try {
          const ctx = (bookError as unknown as { context?: Response })?.context;
          if (ctx && typeof ctx.json === "function") {
            const body = await ctx.json();
            if (body?.error) description = body.error;
          }
        } catch {
          // ignore
        }
        toast({ title: "Inplannen mislukt", description, variant: "destructive" });
        return;
      }

      setBookedAppointmentId(data.id);
      toast({ title: "Afspraak ingepland", description: "Deze afspraak is vanuit onze uitnodiging ingepland." });
    } finally {
      setSubmitting(false);
    }
  };

  const active = days.find((day) => day.date === activeDay);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 px-4 py-10 sm:py-14">
        <section className="mx-auto max-w-4xl space-y-6">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-elegant sm:p-8">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/5 px-3 py-1 text-xs font-medium text-accent">
              <ShieldCheck className="h-3.5 w-3.5" />
              Persoonlijke uitnodiging van Voorbeeld
            </div>
            <div className="grid gap-6 lg:grid-cols-[1fr_280px] lg:items-end">
              <div className="space-y-3">
                <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  Kies uw chat-afspraak
                </h1>
                <p className="text-muted-foreground">
                  Deze pagina is speciaal geopend via onze uitnodiging. U hoeft geen factuurnummer of kenteken in te vullen en deze afspraak telt niet mee voor uw eigen 3 chat-afspraken.
                </p>
              </div>
              {claim && !loading && !error && (
                <div className="rounded-xl border border-border bg-secondary/40 p-4 text-sm">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Claim</p>
                  <p className="font-semibold text-foreground">{claim.first_name} {claim.last_name}</p>
                  <p className="mt-1 text-muted-foreground">Factuur {claim.invoice_number}</p>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-elegant">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-secondary/40 px-3 py-1 text-xs font-medium text-muted-foreground">
              <MessageCircle className="h-3.5 w-3.5 text-primary" />
              Persoonlijke afspraakplanner
            </div>
            {loading ? (
              <p className="text-sm text-muted-foreground">Uitnodiging controleren...</p>
            ) : error ? (
              <div className="flex gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <p>{error}</p>
              </div>
            ) : bookedAppointmentId && claim ? (
              <div className="space-y-4 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />
                <div>
                  <h2 className="font-display text-2xl font-semibold text-foreground">Uw afspraak staat gepland</h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Uw behandelaar is geïnformeerd. Rond het afgesproken moment kunt u de chat openen.
                  </p>
                </div>
                <Button asChild className="bg-gradient-voorbeeld text-primary-foreground shadow-voorbeeld hover:opacity-95">
                  <Link to={`/claim/chat?appointment=${bookedAppointmentId}&inv=${encodeURIComponent(claim.invoice_number)}&plate=${encodeURIComponent(claim.license_plate)}`}>
                    <MessageCircle className="h-4 w-4" /> Chat openen
                  </Link>
                </Button>
              </div>
            ) : !assigned ? (
              <p className="rounded-xl border border-border bg-muted p-4 text-sm text-muted-foreground">
                Uw claim heeft nog geen behandelaar. Zodra deze is toegewezen kunt u via een nieuwe uitnodiging een afspraak inplannen.
              </p>
            ) : slotsLoading ? (
              <p className="text-sm text-muted-foreground">Beschikbaarheid laden...</p>
            ) : days.length === 0 ? (
              <p className="text-sm text-muted-foreground">Er zijn momenteel geen beschikbare tijdslots.</p>
            ) : (
              <div className="space-y-5">
                {claim && (
                  <div className="grid gap-3 rounded-xl border border-border bg-secondary/40 p-4 text-sm sm:grid-cols-3">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">Klant</p>
                      <p className="font-medium text-foreground">{claim.first_name} {claim.last_name}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">Factuurnummer</p>
                      <p className="font-medium text-foreground">{claim.invoice_number}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">Behandelaar</p>
                      <p className="font-medium text-foreground">{employeeName || "Voorbeeld"}</p>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {days.map((day) => (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => { setActiveDay(day.date); setSelectedSlot(""); }}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                        activeDay === day.date
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-foreground hover:bg-secondary"
                      }`}
                    >
                      <Calendar className="h-3 w-3" />
                      {day.label}
                    </button>
                  ))}
                </div>

                {!active || active.slots.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Geen beschikbare tijdslots op deze dag.</p>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {active.slots.map((slot) => {
                        const isSelected = selectedSlot === slot;
                        return (
                          <Button
                            key={slot}
                            type="button"
                            variant={isSelected ? "default" : "outline"}
                            size="sm"
                            disabled={submitting}
                            onClick={() => setSelectedSlot(slot)}
                            className="justify-center"
                          >
                            <Clock className="h-3.5 w-3.5" />
                            {slot}
                          </Button>
                        );
                      })}
                    </div>
                    {selectedSlot && (
                      <div className="rounded-lg border bg-secondary/30 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="text-sm">
                          <p className="font-medium text-foreground">Gekozen tijdstip</p>
                          <p className="text-muted-foreground">
                            {active.label} om {selectedSlot}{employeeName ? ` — ${employeeName}` : ""}
                          </p>
                        </div>
                        <Button
                          type="button"
                          disabled={submitting}
                          onClick={() => book(active.date, selectedSlot)}
                        >
                          {submitting ? "Bezig met inplannen…" : "Bevestig afspraak"}
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
