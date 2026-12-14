import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { ChatRoom } from "@/components/ChatRoom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

export default function ClaimChat() {
  const [params] = useSearchParams();
  const appointmentId = params.get("appointment") ?? "";
  const invoice = params.get("inv") ?? "";
  const plate = params.get("plate") ?? "";

  const [valid, setValid] = useState<boolean | null>(null);
  const [tooEarly, setTooEarly] = useState(false);
  const [ended, setEnded] = useState(false);
  const [apptAt, setApptAt] = useState<string | null>(null);

  useEffect(() => {
    if (!appointmentId || !invoice || !plate) {
      setValid(false);
      return;
    }
    (async () => {
      const { data, error } = await supabase.functions.invoke("chat-get-messages", {
        body: { appointment_id: appointmentId, viewer_role: "customer", invoice_number: invoice, license_plate: plate },
      });
      // 410 = afgesloten door behandelaar
      if (error) {
        try {
          const ctx = (error as unknown as { context?: Response })?.context;
          if (ctx?.status === 410) {
            setValid(true);
            setEnded(true);
            return;
          }
        } catch { /* ignore */ }
        setValid(false);
        return;
      }
      if (!data?.ok) {
        setValid(false);
        return;
      }
      setValid(true);
      const at = data.appointment?.appointment_at;
      setApptAt(at);
      if (data.appointment?.ended_at) {
        setEnded(true);
        return;
      }
      // Klant mag chat openen vanaf 5 min voor de tijd
      const startMs = new Date(at).getTime() - 5 * 60_000;
      setTooEarly(Date.now() < startMs);
    })();
  }, [appointmentId, invoice, plate]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 px-4 py-8">
        <div className="mx-auto max-w-2xl">
          <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
            <Link to={`/claim/status`}>
              <ArrowLeft className="h-4 w-4" /> Terug naar status
            </Link>
          </Button>

          {valid === null && (
            <p className="text-sm text-muted-foreground">Laden...</p>
          )}
          {valid === false && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              Deze chatlink is ongeldig of verlopen. Open de chat via uw statuspagina.
            </div>
          )}
          {valid && ended && (
            <div className="rounded-xl border border-border bg-card p-4 text-sm">
              <p className="font-medium text-foreground">Dit gesprek is afgesloten</p>
              <p className="mt-1 text-muted-foreground">
                Uw behandelaar heeft het chatgesprek beëindigd. Heeft u nog vragen?
                Plan dan eventueel een nieuwe afspraak in via uw statuspagina.
              </p>
            </div>
          )}
          {valid && !ended && tooEarly && (
            <div className="rounded-xl border border-border bg-card p-4 text-sm">
              <p className="font-medium text-foreground">Chat is nog niet geopend</p>
              <p className="mt-1 text-muted-foreground">
                U kunt deze chat openen vanaf 5 minuten voor uw afspraak
                {apptAt ? ` (${new Date(apptAt).toLocaleString("nl-NL", { weekday: "long", day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit" })})` : ""}.
              </p>
            </div>
          )}
          {valid && !ended && !tooEarly && (
            <div className="h-[70vh]">
              <ChatRoom
                appointmentId={appointmentId}
                role="customer"
                invoiceNumber={invoice}
                licensePlate={plate}
              />
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
