import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { Send, X, Paperclip, FileIcon } from "lucide-react";
import { useSignedAttachmentUrl } from "@/lib/attachments";


type Msg = {
  id: string;
  sender_role: "customer" | "admin" | "system";
  sender_name: string | null;
  message: string;
  created_at: string;
};

interface Props {
  appointmentId: string;
  role: "customer" | "admin";
  invoiceNumber?: string;
  licensePlate?: string;
  onClose?: () => void;
  showEndButton?: boolean;
  hideHeader?: boolean;
}

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });

const ATTACH_PREFIX = "[ATTACHMENT]";
const isImageUrl = (u: string) => /\.(png|jpe?g|gif|webp|svg|avif)(\?|$)/i.test(u);

function parseAttachment(message: string): { url: string; name: string; mime: string } | null {
  if (!message.startsWith(ATTACH_PREFIX)) return null;
  const rest = message.slice(ATTACH_PREFIX.length);
  const [url, name, mime] = rest.split("|");
  if (!url) return null;
  return { url, name: name || "bijlage", mime: mime || "" };
}

function mergeMessages(current: Msg[], incoming: Msg[]): Msg[] {
  const byId = new Map<string, Msg>();
  for (const message of current) byId.set(message.id, message);
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );
}

function AttachmentBubble({
  url: pathOrUrl,
  name,
  mime,
  creds,
}: {
  url: string;
  name: string;
  mime: string;
  creds?: { invoiceNumber: string; licensePlate: string };
}) {
  const signed = useSignedAttachmentUrl(pathOrUrl, creds);
  const url = signed ?? "";
  const isImg = mime.startsWith("image/") || isImageUrl(pathOrUrl);
  if (!signed) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-border bg-background/50 p-2 text-sm opacity-60">
        <FileIcon className="h-4 w-4 shrink-0" />
        <span className="truncate">{name}</span>
      </div>
    );
  }
  if (isImg) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="block">
        <img src={url} alt={name} className="max-h-48 rounded-md border border-border object-cover" loading="lazy" />
        <span className="mt-1 block text-[10px] opacity-80">{name}</span>
      </a>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-md border border-border bg-background/50 p-2 text-sm hover:bg-background">
      <FileIcon className="h-4 w-4 shrink-0" />
      <span className="truncate">{name}</span>
    </a>
  );
}


export function ChatRoom({
  appointmentId, role, invoiceNumber, licensePlate, onClose, showEndButton, hideHeader,
}: Props) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState<{ appointment_at?: string; ended_at?: string | null } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = async ({ silent = false }: { silent?: boolean } = {}) => {
    const { data } = await supabase.functions.invoke("chat-get-messages", {
      body: {
        appointment_id: appointmentId,
        viewer_role: role,
        invoice_number: invoiceNumber,
        license_plate: licensePlate,
      },
    });
    if (data?.ok) {
      setMessages((prev) => mergeMessages(prev, (data.messages ?? []) as Msg[]));
      setMeta(data.appointment ?? null);
    }
    if (!silent) setLoading(false);
  };

  useEffect(() => {
    load();
    const poll = window.setInterval(() => {
      void load({ silent: true });
    }, 3000);
    const ch = supabase
      .channel(`chat-${appointmentId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `appointment_id=eq.${appointmentId}` },
        (payload) => {
          const m = payload.new as Msg;
          setMessages((prev) => mergeMessages(prev, [m]));
        },
      )
      .subscribe();
    return () => {
      window.clearInterval(poll);
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointmentId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  const sendRaw = async (msg: string): Promise<Msg | null> => {
    const { data, error } = await supabase.functions.invoke("chat-send-message", {
      body: {
        appointment_id: appointmentId,
        role,
        message: msg,
        invoice_number: invoiceNumber,
        license_plate: licensePlate,
      },
    });
    if (error || !data?.ok) {
      let serverMsg = "Bericht kon niet verstuurd worden.";
      try {
        const ctx = (error as unknown as { context?: Response })?.context;
        if (ctx && typeof ctx.json === "function") {
          const body = await ctx.json();
          if (body?.error) serverMsg = body.error;
        }
      } catch { /* ignore */ }
      toast({ title: "Versturen mislukt", description: serverMsg, variant: "destructive" });
      return null;
    }
    return {
      id: data.id,
      sender_role: role,
      sender_name: data.sender_name ?? null,
      message: msg,
      created_at: data.created_at,
    };
  };

  const send = async () => {
    const msg = text.trim();
    if (!msg) return;
    setSending(true);
    const sent = await sendRaw(msg);
    setSending(false);
    if (sent) {
      setMessages((prev) => mergeMessages(prev, [sent]));
      setText("");
      void load({ silent: true });
    }
  };

  const onPickFile = () => fileInputRef.current?.click();

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast({ title: "Bestand te groot", description: "Maximaal 15MB per bijlage.", variant: "destructive" });
      return;
    }
    setUploading(true);
    const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `chat/${appointmentId}/${Date.now()}-${safe}`;
    const { error: upErr } = await supabase.storage
      .from("claim-attachments")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) {
      setUploading(false);
      toast({ title: "Upload mislukt", description: upErr.message, variant: "destructive" });
      return;
    }
    // Store the bucket-relative path; AttachmentBubble signs it for display.
    const payload = `${ATTACH_PREFIX}${path}|${file.name}|${file.type}`;
    const sent = await sendRaw(payload);
    if (sent) {
      setMessages((prev) => mergeMessages(prev, [sent]));
      void load({ silent: true });
    }
    setUploading(false);

  };

  const endSession = async () => {
    if (!confirm("Weet u zeker dat u het gesprek wilt afsluiten?")) return;
    const { error } = await supabase.functions.invoke("chat-end-session", {
      body: { appointment_id: appointmentId },
    });
    if (error) {
      toast({ title: "Afsluiten mislukt", variant: "destructive" });
      return;
    }
    toast({ title: "Gesprek afgesloten" });
    onClose?.();
  };

  const ended = !!meta?.ended_at;

  return (
    <div className="flex h-full flex-col rounded-xl border border-border bg-card">
      {!hideHeader && (
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-foreground">Chat-afspraak</p>
            {meta?.appointment_at && (
              <p className="text-xs text-muted-foreground">
                {new Date(meta.appointment_at).toLocaleString("nl-NL", {
                  weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
                })}
                {ended && " · afgesloten"}
              </p>
            )}
          </div>
          {onClose && (
            <Button size="icon" variant="ghost" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      )}
      {hideHeader && meta?.appointment_at && (
        <div className="border-b border-border px-4 py-2 text-xs text-muted-foreground">
          {new Date(meta.appointment_at).toLocaleString("nl-NL", {
            weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
          })}
          {ended && " · afgesloten"}
        </div>
      )}

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-secondary/30">
        {loading ? (
          <p className="text-sm text-muted-foreground">Laden...</p>
        ) : messages.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            Nog geen berichten. Stuur het eerste bericht om het gesprek te starten.
          </p>
        ) : (
          messages.map((m) => {
            if (m.sender_role === "system") {
              return (
                <div key={m.id} className="text-center">
                  <span className="text-xs text-muted-foreground italic">{m.message}</span>
                </div>
              );
            }
            const mine = m.sender_role === role;
            const displayName = m.sender_role === "customer"
              ? (role === "customer" && mine ? "U (klant)" : "Klant")
              : (m.sender_name ?? "Medewerker");
            const att = parseAttachment(m.message);
            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm shadow-sm ${
                  mine ? "bg-primary text-primary-foreground" : "bg-card border border-border text-foreground"
                }`}>
                  <p className={`text-[10px] mb-0.5 ${mine ? "opacity-80" : "text-muted-foreground"}`}>
                    {displayName} · {formatTime(m.created_at)}
                  </p>
                  {att ? (
                    <AttachmentBubble
                      url={att.url}
                      name={att.name}
                      mime={att.mime}
                      creds={role === "customer" && invoiceNumber && licensePlate
                        ? { invoiceNumber, licensePlate }
                        : undefined}
                    />
                  ) : (
                    <p className="whitespace-pre-wrap break-words">{m.message}</p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {ended ? (
        <div className="border-t border-border bg-muted px-4 py-3 text-center text-sm text-muted-foreground">
          Dit gesprek is afgesloten.
        </div>
      ) : (
        <div className="border-t border-border p-3 space-y-2">
          <Textarea
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Typ uw bericht... (Enter om te versturen)"
            disabled={sending}
            maxLength={4000}
          />
          <div className="flex items-center justify-between gap-2">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt"
              onChange={handleFile}
            />
            <div className="flex items-center gap-2">
              {showEndButton && !ended && role === "admin" && (
                <Button type="button" size="sm" variant="outline" onClick={endSession}>
                  Gesprek afsluiten
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onPickFile} disabled={uploading || sending}>
                <Paperclip className="h-4 w-4" />
                {uploading ? "Uploaden..." : "Bijlage"}
              </Button>
              <Button onClick={send} disabled={sending || !text.trim()}>
                <Send className="h-4 w-4" /> Versturen
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
