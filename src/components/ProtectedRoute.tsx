import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

type Status = "loading" | "anon" | "non-staff" | "staff";

/**
 * Guards admin routes. Requires a valid Supabase session AND a row in
 * `user_roles` with role 'staff' or 'admin'. A logged-in customer (or any
 * non-staff auth user) is redirected back to /admin and signed out.
 */
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    let active = true;

    const evaluate = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        if (active) setStatus("anon");
        return;
      }
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id);
      const found = (roles ?? []).map((r) => String(r.role));
      const isStaff = found.includes("staff") || found.includes("admin");
      if (!active) return;
      if (isStaff) {
        setStatus("staff");
      } else {
        await supabase.auth.signOut();
        setStatus("non-staff");
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      void evaluate();
    });
    void evaluate();
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  if (status === "loading") {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Laden...</p>
      </main>
    );
  }
  if (status !== "staff") return <Navigate to="/admin" replace />;
  return <>{children}</>;
};

export default ProtectedRoute;
