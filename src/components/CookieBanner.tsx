import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Cookie } from "lucide-react";

const STORAGE_KEY = "voorbeeld_cookie_ack_v1";

export function CookieBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) setShow(true);
    } catch {
      /* localStorage unavailable; skip */
    }
  }, []);

  if (!show) return null;

  const accept = () => {
    try { localStorage.setItem(STORAGE_KEY, new Date().toISOString()); } catch { /* ignore */ }
    setShow(false);
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <div className="container mx-auto flex flex-col items-start gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3 text-sm">
          <Cookie className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <p className="text-muted-foreground">
            Wij gebruiken alleen <strong>functionele cookies</strong> voor de werking van dit portaal
            (login en sessie). Geen tracking. Lees onze{" "}
            <Link to="/privacy" className="text-primary underline hover:no-underline">privacyverklaring</Link>.
          </p>
        </div>
        <Button onClick={accept} size="sm" className="shrink-0">Akkoord</Button>
      </div>
    </div>
  );
}
