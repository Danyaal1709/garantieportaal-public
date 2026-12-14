import { Link } from "react-router-dom";
import logoBlack from "@/assets/generic-logo.svg";
import { useSettings, getText } from "@/hooks/use-settings";

interface SiteHeaderProps {
  variant?: "default" | "minimal";
  rightSlot?: React.ReactNode;
}

export function SiteHeader({ variant = "default", rightSlot }: SiteHeaderProps) {
  return (
    <header className="border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-40">
      <div className="container flex h-16 items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-3">
          <img src={logoBlack} alt="Voorbeeld Autobedrijf" className="h-9 w-auto dark:invert" />
          {variant === "default" && (
            <span className="hidden sm:inline-block font-display text-sm font-semibold tracking-wide text-foreground">
              Garantieportaal
            </span>
          )}
        </Link>
        {rightSlot}
      </div>
    </header>
  );
}

export function SiteFooter() {
  const { settings } = useSettings();
  const contactEmail = getText(settings, "contact_email", "");
  return (
    <footer className="border-t border-border bg-secondary/40 py-4">
      <div className="container flex flex-col items-center gap-2 px-4 sm:px-6">
        <p className="text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} Voorbeeld Autobedrijf
          {contactEmail && (
            <>
              {" "}— Voor vragen:{" "}
              <a
                href={`mailto:${contactEmail}`}
                className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
              >
                {contactEmail}
              </a>
            </>
          )}
        </p>
        <Link
          to="/privacy"
          className="text-xs text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
        >
          Privacyverklaring
        </Link>
      </div>
    </footer>
  );
}
