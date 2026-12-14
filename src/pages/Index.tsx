import { Link } from "react-router-dom";
import { ArrowRight, FileText, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { useSettings, getText } from "@/hooks/use-settings";
import logoBlack from "@/assets/generic-logo.svg";

const Index = () => {
  const { settings } = useSettings();
  const homeText = getText(
    settings,
    "text_homepage",
    "Heeft u een garantieclaim? Dien deze eenvoudig in via ons portaal of controleer de status van uw bestaande claim.",
  );
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader variant="minimal" />

      {/* Hero */}
      <main className="flex-1">
        <section className="relative overflow-hidden">
          {/* Decorative gradient backdrop */}
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-secondary/60 via-background to-background" />
          <div className="absolute -top-40 left-1/2 -z-10 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />

          <div className="container px-4 sm:px-6 py-10 sm:py-14 lg:py-16">
            <div className="mx-auto max-w-3xl text-center">
              <img
                src={logoBlack}
                alt="Voorbeeld Autobedrijf"
                className="mx-auto mb-8 h-16 w-auto sm:h-20 dark:invert"
              />


              <h1 className="font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                Garantieclaim indienen <br className="hidden sm:block" />
                <span className="text-primary">snel en eenvoudig</span>
              </h1>

              <p className="mx-auto mt-6 max-w-xl text-base text-muted-foreground sm:text-lg whitespace-pre-wrap">
                {homeText}
              </p>

              <div className="mt-10 flex flex-col items-stretch gap-3 sm:flex-row sm:justify-center sm:gap-4">
                <Button
                  asChild
                  size="lg"
                  className="h-auto bg-gradient-voorbeeld px-8 py-6 text-base font-semibold text-primary-foreground shadow-voorbeeld hover:opacity-95"
                >
                  <Link to="/claim/nieuw">
                    <FileText className="mr-2 h-5 w-5" />
                    Nieuwe claim indienen
                    <ArrowRight className="ml-1 h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-auto border-2 px-8 py-6 text-base font-semibold hover:bg-secondary"
                >
                  <Link to="/claim/status">
                    <Search className="mr-2 h-5 w-5" />
                    Status van mijn claim
                  </Link>
                </Button>
              </div>

            </div>

            {/* Feature row — typografisch, zonder kaarten */}
            <div className="mx-auto mt-12 flex max-w-3xl flex-col items-center justify-center gap-8 text-center sm:flex-row sm:items-start sm:gap-20 sm:text-left">
              <FeaturePoint
                title="Correcte afhandeling"
                description="Persoonlijke updates per e-mail en in uw portaal."
              />
              <FeaturePoint
                title="Transparant"
                description="Volg de status van uw claim van begin tot eind."
              />
            </div>
          </div>
        </section>

        {/* Disclaimer — strakke horizontale informatieregel */}
        <aside
          role="note"
          className="border-y border-border bg-muted/40"
        >
          <div className="container px-4 sm:px-6">
            <div className="flex items-center gap-3 border-l-2 border-primary py-3 pl-4">
              <span aria-hidden className="font-display text-xl leading-none text-primary">*</span>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground sm:text-xs">
                Alleen claims ingediend via dit portaal worden in behandeling genomen.
              </p>
            </div>
          </div>
        </aside>
      </main>

      <SiteFooter />
    </div>
  );
};

function FeaturePoint({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex max-w-xs flex-col items-center sm:items-start">
      <span aria-hidden className="mb-4 h-[2px] w-8 bg-primary" />
      <h3 className="font-display text-base font-bold text-foreground">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{description}</p>
    </div>
  );
}

export default Index;
