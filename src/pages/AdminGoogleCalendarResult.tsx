import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, CalendarCheck2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import logoBlack from "@/assets/generic-logo.svg";

export default function AdminGoogleCalendarResult() {
  const [params] = useSearchParams();
  const status = params.get("google_calendar");
  const email = params.get("email");
  const message = params.get("message");
  const next = params.get("next") || "/admin/beheer";
  const success = status === "connected";
  const cancelled = status === "cancelled";

  const icon = success ? (
    <CalendarCheck2 className="h-8 w-8" />
  ) : cancelled ? (
    <AlertTriangle className="h-8 w-8" />
  ) : status ? (
    <AlertTriangle className="h-8 w-8" />
  ) : (
    <Loader2 className="h-8 w-8 animate-spin" />
  );

  const title = success
    ? "Google Agenda gekoppeld"
    : cancelled
      ? "Koppeling geannuleerd"
      : status
        ? "Koppeling mislukt"
        : "Koppeling controleren";

  const description = success
    ? `De agenda${email ? ` van ${email}` : ""} is gekoppeld aan het garantieportaal.`
    : cancelled
      ? "De Google Agenda-koppeling is geannuleerd. Er is niets gewijzigd."
      : message || "De koppeling kon niet worden afgerond. Probeer opnieuw vanuit medewerkersbeheer.";

  return (
    <main className="flex min-h-screen items-center justify-center bg-secondary/40 px-4 py-10">
      <section className="w-full max-w-md rounded-lg border border-border bg-background p-8 text-center shadow-sm">
        <img src={logoBlack} alt="Voorbeeld Premium Automotive" className="mx-auto mb-8 h-12 w-auto dark:invert" />
        <div
          className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full ${
            success ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
          }`}
        >
          {icon}
        </div>
        <h1 className="font-display text-2xl font-bold text-foreground">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{description}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button asChild className="bg-gradient-voorbeeld text-primary-foreground shadow-voorbeeld hover:opacity-95">
            <Link to={next}>Terug naar beheer</Link>
          </Button>
          {!success && (
            <Button asChild variant="outline">
              <Link to="/admin/beheer">Opnieuw proberen</Link>
            </Button>
          )}
        </div>
      </section>
    </main>
  );
}
