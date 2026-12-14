import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Calendar, CheckCircle2, Clock, MessageCircle } from "lucide-react";
import robotImg from "@/assets/chat-robot.png";

type Appointment = {
  id: string;
  appointment_date: string;
  appointment_time: string;
  appointment_at: string;
  status: string;
  is_invited?: boolean;
};

type Day = { date: string; weekday: number; label: string; slots: string[] };

interface Props {
  invoiceNumber: string;
  licensePlate: string;
  appointments: Appointment[];
  onBooked: () => void;
  invitationToken?: string;
  autoOpen?: boolean;
}

const MAX_APPOINTMENTS = 3;

const formatApptDate = (iso: string) =>
  new Date(iso).toLocaleString("nl-NL", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });

export function ChatAppointmentBooker({
  invoiceNumber,
  licensePlate,
  appointments,
  onBooked,
  invitationToken,
  autoOpen,
}: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [days, setDays] = useState<Day[]>([]);
  const [activeDay, setActiveDay] = useState<string>("");
  const [selectedSlot, setSelectedSlot] = useState<string>("");
  const [assigned, setAssigned] = useState(true);
  const [employeeName, setEmployeeName] = useState<string>("");

  const bookedCount = appointments.filter((appointment) => !appointment.is_invited).length;
  const reachedMax = !invitationToken && bookedCount >= MAX_APPOINTMENTS;

  const loadSlots = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("get-available-slots", {
        body: { invoice_number: invoiceNumber, license_plate: licensePlate },
      });
      if (error || !data) {
        toast({ title: "Kon beschikbaarheid niet laden", variant: "destructive" });
        return;
      }
      setAssigned(!!data.assigned);
      setEmployeeName(data.employee_name ?? "");
      const ds = (data.days ?? []) as Day[];
      setDays(ds);
      const firstWithSlots = ds.find((d) => d.slots.length > 0);
      setActiveDay(firstWithSlots?.date ?? ds[0]?.date ?? "");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) loadSlots();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (autoOpen) setOpen(true);
  }, [autoOpen]);

  const book = async (date: string, time: string) => {
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("book-chat-appointment", {
        body: {
          invoice_number: invoiceNumber,
          license_plate: licensePlate,
          appointment_date: date,
          appointment_time: time,
          invitation_token: invitationToken ?? undefined,
        },
      });
      let serverMsg = "Inplannen mislukt.";
      if (error) {
        try {
          const ctx = (error as unknown as { context?: Response }).context;
          if (ctx && typeof ctx.json === "function") {
            const body = await ctx.json();
            if (body?.error) serverMsg = body.error;
          }
        } catch {
          /* ignore */
        }
        toast({ title: "Inplannen mislukt", description: serverMsg, variant: "destructive" });
        return;
      }
      if (!data?.ok) {
        toast({ title: "Inplannen mislukt", variant: "destructive" });
        return;
      }
      toast({
        title: "Afspraak ingepland",
        description: "Wij hebben uw behandelaar geïnformeerd.",
      });
      setOpen(false);
      setSelectedSlot("");
      onBooked();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Er ging iets mis";
      toast({ title: "Inplannen mislukt", description: message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const active = days.find((d) => d.date === activeDay);

  return (
    <>
      <div className="flex flex-col items-center text-center w-full max-w-[220px]">
        {/* Praatwolk */}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative mb-3 rounded-2xl border-2 border-primary/30 bg-card px-4 py-3 text-left text-sm text-foreground shadow-elegant transition-all hover:border-primary hover:shadow-voorbeeld focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="Plan een chat-afspraak met uw claim behandelaar"
        >
          <p className="font-semibold text-primary">
            Wilt u een Chat afspraak in plannen met uw claim behandelaar?
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Plan deze dan eenvoudig in door op mij te klikken. Let op: u kunt per
            claim maximaal {MAX_APPOINTMENTS} chat afspraken inplannen.
          </p>
          {/* Tail van praatwolk */}
          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 h-4 w-4 rotate-45 border-b-2 border-r-2 border-primary/30 bg-card group-hover:border-primary" />
        </button>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-full"
          aria-label="Open chat-afspraak planner"
        >
          <img
            src={robotImg}
            alt="Chat-afspraak robot"
            width={160}
            height={160}
            loading="lazy"
            className="h-32 w-32 sm:h-40 sm:w-40 object-contain drop-shadow-md"
          />
        </button>

        {appointments.filter((appointment) => !appointment.is_invited).length > 0 && (
          <div className="mt-3 w-full rounded-lg border border-border bg-secondary/40 p-3 text-left">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
              Uw afspraken ({bookedCount}/{MAX_APPOINTMENTS})
            </p>
            <ul className="space-y-2">
              {appointments.filter((appointment) => !appointment.is_invited).map((a) => {
                const apptMs = new Date(a.appointment_at).getTime();
                const canOpen = Date.now() >= apptMs - 5 * 60_000 && Date.now() <= apptMs + 120 * 60_000;
                return (
                  <li key={a.id} className="space-y-1">
                    <div className="flex items-start gap-1.5 text-xs text-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary mt-0.5 flex-shrink-0" />
                      <span>{formatApptDate(a.appointment_at)}</span>
                    </div>
                    {canOpen && (
                      <Button asChild size="sm" variant="default" className="w-full h-7 text-xs">
                        <Link to={`/claim/chat?appointment=${a.id}&inv=${encodeURIComponent(invoiceNumber)}&plate=${encodeURIComponent(licensePlate)}`}>
                          <MessageCircle className="h-3 w-3" /> Chat openen
                        </Link>
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Chat-afspraak inplannen</DialogTitle>
            <DialogDescription>
              {assigned && employeeName
                ? `Kies een tijdslot bij uw behandelaar ${employeeName}.`
                : "Kies hieronder een beschikbaar tijdslot."}{" "}
              U kunt maximaal {MAX_APPOINTMENTS} chat-afspraken per claim inplannen ({bookedCount}/{MAX_APPOINTMENTS} gebruikt).
            </DialogDescription>
          </DialogHeader>

          {reachedMax ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              U heeft het maximum aantal van {MAX_APPOINTMENTS} chat-afspraken voor deze claim bereikt.
            </div>
          ) : !assigned ? (
            <div className="rounded-lg border border-border bg-muted p-4 text-sm text-muted-foreground">
              Uw claim heeft nog geen behandelaar. Zodra deze is toegewezen kunt u een afspraak inplannen.
            </div>
          ) : loading ? (
            <p className="text-sm text-muted-foreground">Beschikbaarheid laden...</p>
          ) : days.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Geen beschikbare tijdslots binnen de komende dagen.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {days.map((d) => (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => { setActiveDay(d.date); setSelectedSlot(""); }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      activeDay === d.date
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:bg-secondary"
                    }`}
                  >
                    <Calendar className="h-3 w-3" />
                    {d.label}
                  </button>
                ))}
              </div>

              <div>
                {!active || active.slots.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Geen beschikbare tijdslots op deze dag (tijden moeten minimaal 3 uur in de toekomst liggen).
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {active.slots.map((s) => {
                      const isSelected = selectedSlot === s;
                      return (
                        <Button
                          key={s}
                          type="button"
                          variant={isSelected ? "default" : "outline"}
                          size="sm"
                          disabled={submitting}
                          onClick={() => setSelectedSlot(s)}
                          className="justify-center"
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {s}
                        </Button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={submitting}>
              Sluiten
            </Button>
            {active && selectedSlot && (
              <Button
                type="button"
                disabled={submitting}
                onClick={() => book(active.date, selectedSlot)}
              >
                {submitting ? "Bezig met inplannen…" : `Bevestig ${active.label} om ${selectedSlot}`}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
