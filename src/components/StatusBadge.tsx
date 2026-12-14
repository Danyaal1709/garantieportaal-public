import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";

const STANDARD_STATUSES: Record<string, { label: string; className: string }> = {
  submitted: {
    label: "Ingediend",
    className: "bg-muted text-muted-foreground hover:bg-muted border border-border",
  },
  in_progress: {
    label: "In behandeling",
    className: "bg-petrol/15 text-petrol-dark hover:bg-petrol/15 border border-petrol/30 dark:bg-petrol/25 dark:text-petrol-light dark:border-petrol/40",
  },
  in_review: {
    label: "In behandeling",
    className: "bg-petrol/15 text-petrol-dark hover:bg-petrol/15 border border-petrol/30 dark:bg-petrol/25 dark:text-petrol-light dark:border-petrol/40",
  },
  approved: {
    label: "Definitief — Gehonoreerd",
    className: "bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-200 dark:border-emerald-800",
  },
  rejected: {
    label: "Definitief — Afgewezen",
    className: "bg-voorbeeld-red/15 text-voorbeeld-red-dark hover:bg-voorbeeld-red/15 border border-voorbeeld-red/30 dark:bg-voorbeeld-red/25 dark:text-voorbeeld-red-light dark:border-voorbeeld-red/40",
  },
};

// Cache custom labels uit DB zodat we admin-aanpassingen tonen.
let dynamicLabels: Record<string, string> = {};
let labelsLoaded = false;
const subscribers = new Set<() => void>();

async function loadLabels() {
  const { data } = await supabase.from("claim_statuses").select("slug, label");
  dynamicLabels = {};
  (data ?? []).forEach((r) => { dynamicLabels[r.slug] = r.label; });
  labelsLoaded = true;
  subscribers.forEach((cb) => cb());
}

export function StatusBadge({ status }: { status: string }) {
  const [, force] = useState(0);
  useEffect(() => {
    if (!labelsLoaded) loadLabels();
    const cb = () => force((n) => n + 1);
    subscribers.add(cb);
    return () => { subscribers.delete(cb); };
  }, []);

  const known = STANDARD_STATUSES[status];
  const customLabel = dynamicLabels[status];
  if (known) {
    // Voor finale statussen behouden we het "Definitief — " prefix
    const isFinal = status === "approved" || status === "rejected";
    const label = isFinal ? known.label : (customLabel ?? known.label);
    return <Badge className={known.className}>{label}</Badge>;
  }
  return (
    <Badge className="bg-orange-100 text-orange-800 hover:bg-orange-100 border border-orange-200 dark:bg-orange-900/40 dark:text-orange-200 dark:border-orange-800">
      {customLabel ?? status}
    </Badge>
  );
}

// Bewaard voor backwards compat (oude code importeert dit nog).
export const ASSIGNEES = ["Medewerker Een", "Medewerker Drie", "Medewerker Twee"] as const;

