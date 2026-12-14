import { supabase } from "@/integrations/supabase/client";

export async function logAudit(params: {
  action: string;
  entityType?: string;
  entityId?: string;
  oldValue?: unknown;
  newValue?: unknown;
  metadata?: Record<string, unknown>;
}) {
  const { data: userData } = await supabase.auth.getUser();
  await supabase.from("audit_logs").insert({
    actor_email: userData.user?.email ?? "system",
    action: params.action,
    entity_type: params.entityType ?? null,
    entity_id: params.entityId ?? null,
    old_value: (params.oldValue as never) ?? null,
    new_value: (params.newValue as never) ?? null,
    metadata: (params.metadata as never) ?? null,
  });
}
