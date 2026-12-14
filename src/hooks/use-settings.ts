import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type SettingsMap = Record<string, unknown>;

export function useSettings() {
  const [settings, setSettings] = useState<SettingsMap>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("settings").select("key, value");
      const map: SettingsMap = {};
      (data ?? []).forEach((r) => {
        map[r.key] = r.value;
      });
      setSettings(map);
      setLoading(false);
    })();
  }, []);

  return { settings, loading };
}

export function getText(s: SettingsMap, key: string, fallback = ""): string {
  const v = s[key];
  return typeof v === "string" ? v : fallback;
}

export function getBool(s: SettingsMap, key: string, fallback = false): boolean {
  const v = s[key];
  return typeof v === "boolean" ? v : fallback;
}

export function getNum(s: SettingsMap, key: string, fallback = 0): number {
  const v = s[key];
  return typeof v === "number" ? v : fallback;
}
