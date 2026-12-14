import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Home, Search } from "lucide-react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.warn("404:", location.pathname);
  }, [location.pathname]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="max-w-lg text-center">
        <p className="mb-3 text-sm font-medium uppercase tracking-widest text-muted-foreground">
          VOORBEELD Claim Portal
        </p>
        <h1 className="mb-4 text-6xl font-bold tracking-tight text-foreground">404</h1>
        <p className="mb-8 text-lg text-muted-foreground">
          Deze pagina bestaat niet of is verplaatst. Controleer de link of ga terug naar de
          startpagina.
        </p>
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild>
            <Link to="/">
              <Home className="mr-2 h-4 w-4" />
              Naar startpagina
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/status">
              <Search className="mr-2 h-4 w-4" />
              Claim status zoeken
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
};

export default NotFound;
