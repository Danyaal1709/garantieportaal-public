// Shared helper to authenticate an incoming request as a staff/admin user.
// Returns the user record if the caller has a valid JWT AND is in user_roles
// with role 'staff' or 'admin'. Returns null otherwise.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export type StaffCheck =
  | { ok: true; userId: string; email: string | null; role: "staff" | "admin" }
  | { ok: false; reason: "missing_token" | "invalid_token" | "not_staff" };

/** Verifies that the Authorization header carries a JWT whose user is a staff/admin. */
export async function requireStaff(req: Request, opts?: { adminOnly?: boolean }): Promise<StaffCheck> {
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) return { ok: false, reason: "missing_token" };

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
  const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const userClient = createClient(SUPABASE_URL, ANON, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) return { ok: false, reason: "invalid_token" };

  const admin = createClient(SUPABASE_URL, SERVICE);
  const { data: roles } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userData.user.id);

  const found = (roles ?? []).map((r: any) => r.role as string);
  const isAdmin = found.includes("admin");
  const isStaff = found.includes("staff") || isAdmin;
  if (!isStaff) return { ok: false, reason: "not_staff" };
  if (opts?.adminOnly && !isAdmin) return { ok: false, reason: "not_staff" };
  return {
    ok: true,
    userId: userData.user.id,
    email: userData.user.email ?? null,
    role: isAdmin ? "admin" : "staff",
  };
}
