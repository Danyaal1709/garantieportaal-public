import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { PdfCanvasViewer } from "@/components/PdfCanvasViewer";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/StatusBadge";
import { UpdateText } from "@/components/UpdateText";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { FloatingChatWindow } from "@/components/FloatingChatWindow";
import { toast } from "@/hooks/use-toast";
import { logAudit } from "@/lib/audit";
import { signAttachmentUrl, useSignedAttachmentUrl } from "@/lib/attachments";
import { LegalDocumentsSection } from "@/components/LegalDocumentsSection";
import { ArrowLeft, MessageCircle, FileText, Send, Upload, Sparkles, RefreshCw, Save as SaveIcon, Copy as CopyIcon, AlertTriangle, Lock, RotateCcw, Download } from "lucide-react";



// Wrap fire-and-forget email invocations: surface failures so staff weet dat een
// mail niet aangekomen is in plaats van stil te falen.
function sendEmailBackground(args: { body: Record<string, unknown> }) {
  supabase.functions
    .invoke("send-transactional-email", args)
    .then((res) => {
      if (res.error) {
        console.error("send-transactional-email failed", res.error);
        toast({
          title: "E-mail niet verzonden",
          description: "De wijziging is opgeslagen, maar de klant heeft geen mail ontvangen.",
          variant: "destructive",
        });
      }
    })
    .catch((e) => {
      console.error("send-transactional-email threw", e);
      toast({
        title: "E-mail niet verzonden",
        description: "De wijziging is opgeslagen, maar de klant heeft geen mail ontvangen.",
        variant: "destructive",
      });
    });
}

type Employee = { id: string; name: string; email: string; is_active: boolean };
type ClaimStatus = { id: string; slug: string; label: string; is_final: boolean; is_internal: boolean; sort_order: number };

type AiAssessment = {
  warranty_variant?: string;
  warranty_label?: string;
  relevant_clauses?: string[];
  assessment?: string;
  risk?: string;
  reason?: string;
};

type Claim = {
  id: string;
  invoice_number: string;
  first_name: string;
  last_name: string;
  customer_email: string;
  brand: string;
  model: string;
  license_plate: string;
  claim_description: string;
  status: string;
  assigned_to: string | null;
  created_at: string;
  attachment_urls: string[] | null;
  incident_date: string | null;
  incident_country: string | null;
  customer_response_requested_at: string | null;
  customer_response_submitted_at: string | null;
  sale_document_url: string | null;
  sale_document_name: string | null;
  sale_document_uploaded_at: string | null;
  sale_document_uploaded_by: string | null;
  ai_draft_response: string | null;
  ai_assessment: AiAssessment | null;
  ai_generated_at: string | null;
  source?: string | null;
};

type Update = {
  id: string;
  update_text: string;
  created_at: string;
  created_by: string;
  is_final: boolean;
  is_internal: boolean;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("nl-NL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString("nl-NL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

const isImage = (url: string) => /\.(png|jpe?g|gif|webp|svg|avif)(\?|$)/i.test(url);
const isVideo = (url: string) => /\.(mp4|mov|webm|m4v|avi|mkv)(\?|$)/i.test(url);
const filename = (url: string) => {
  try {
    return decodeURIComponent(url.split("/").pop()?.split("?")[0] ?? url);
  } catch {
    return url;
  }
};
const CHAT_ATTACHMENT_PREFIX = "[ATTACHMENT]";

function parseChatAttachment(message: string): { path: string; name: string; mime: string } | null {
  if (!message.startsWith(CHAT_ATTACHMENT_PREFIX)) return null;
  const rest = message.slice(CHAT_ATTACHMENT_PREFIX.length);
  const [path, name, mime] = rest.split("|");
  if (!path) return null;
  return { path, name: name || filename(path), mime: mime || "" };
}

function formatTranscriptMessage(message: string): string {
  const attachment = parseChatAttachment(message);
  return attachment ? `Bijlage geüpload: ${attachment.name}` : message;
}

function AttachmentTile({ pathOrUrl }: { pathOrUrl: string }) {
  const signed = useSignedAttachmentUrl(pathOrUrl);
  const display = signed ?? pathOrUrl;
  const label = filename(pathOrUrl);
  if (isImage(pathOrUrl)) {
    return (
      <a
        href={signed ?? "#"}
        onClick={(e) => { if (!signed) e.preventDefault(); }}
        target="_blank"
        rel="noreferrer"
        className="group block overflow-hidden rounded-md border bg-muted/40"
      >
        {signed ? (
          <img src={display} alt={label} className="h-32 w-full object-cover transition group-hover:opacity-90" loading="lazy" />
        ) : (
          <div className="flex h-32 w-full items-center justify-center text-xs text-muted-foreground">Laden…</div>
        )}
      </a>
    );
  }
  return (
    <a
      href={signed ?? "#"}
      onClick={(e) => { if (!signed) e.preventDefault(); }}
      target="_blank"
      rel="noreferrer"
      className="group block overflow-hidden rounded-md border bg-muted/40"
    >
      <div className="flex h-32 w-full flex-col items-center justify-center p-2 text-center text-xs text-muted-foreground group-hover:text-foreground">
        <span className="font-medium">{isVideo(pathOrUrl) ? "🎬 Video" : "📎 Bestand"}</span>
        <span className="mt-1 line-clamp-2 break-all">{label}</span>
      </div>
    </a>
  );
}

type ChatAppointment = {
  id: string;
  appointment_date: string;
  appointment_time: string;
  appointment_at: string;
  status: string;
  employee_name: string | null;
  started_at: string | null;
  ended_at: string | null;
  is_invited: boolean;
};
type ChatMessage = {
  id: string;
  sender_role: "customer" | "admin" | "system";
  sender_name: string | null;
  message: string;
  created_at: string;
};

export default function AdminClaimDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [claim, setClaim] = useState<Claim | null>(null);
  const [updates, setUpdates] = useState<Update[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<string>("");

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [statuses, setStatuses] = useState<ClaimStatus[]>([]);

  // assignment
  const [assignee, setAssignee] = useState<string>("");
  const [savingAssign, setSavingAssign] = useState(false);

  // status change (interne / niet-finale statussen)
  const [statusValue, setStatusValue] = useState<string>("");
  const [savingStatus, setSavingStatus] = useState(false);

  // internal note
  const [internalText, setInternalText] = useState("");
  const [postingInternal, setPostingInternal] = useState(false);

  // public update
  const [publicText, setPublicText] = useState("");
  const [isFinal, setIsFinal] = useState(false);
  const [finalDecision, setFinalDecision] = useState<"approved" | "rejected" | "">("");
  const [postingPublic, setPostingPublic] = useState(false);

  // customer response request
  const [savingResponseRequest, setSavingResponseRequest] = useState(false);

  // chat
  const [chatAppts, setChatAppts] = useState<ChatAppointment[]>([]);
  const [chatOpenId, setChatOpenId] = useState<string | null>(null);
  const [transcriptId, setTranscriptId] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<ChatMessage[]>([]);
  const [transcriptLoading, setTranscriptLoading] = useState(false);
  const [sendingTranscript, setSendingTranscript] = useState(false);
  const [downloadingTranscriptAttachments, setDownloadingTranscriptAttachments] = useState(false);

  // sale document upload
  const [uploadingSaleDoc, setUploadingSaleDoc] = useState(false);

  // sale document in-app viewer
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerLoading, setViewerLoading] = useState(false);
  const [viewerBlobUrl, setViewerBlobUrl] = useState<string | null>(null);
  const [viewerMime, setViewerMime] = useState<string>("");
  const [viewerPdfData, setViewerPdfData] = useState<ArrayBuffer | null>(null);

  // AI quick response
  const [aiLoading, setAiLoading] = useState(false);
  const [aiDraft, setAiDraft] = useState<string>("");
  const [aiAssessment, setAiAssessment] = useState<AiAssessment | null>(null);
  const [aiGuidance, setAiGuidance] = useState<string>("");
  const [savingDraft, setSavingDraft] = useState(false);

  // reopen
  const [reopening, setReopening] = useState(false);
  const [invitingChat, setInvitingChat] = useState(false);
  const [invitingAftersales, setInvitingAftersales] = useState(false);

  // edit claim details
  const [editingDetails, setEditingDetails] = useState(false);
  const [savingDetails, setSavingDetails] = useState(false);
  const [editForm, setEditForm] = useState({
    first_name: "",
    last_name: "",
    customer_email: "",
    invoice_number: "",
    license_plate: "",
    brand: "",
    model: "",
    incident_date: "",
    incident_country: "",
    claim_description: "",
  });

  const startEditDetails = () => {
    if (!claim) return;
    setEditForm({
      first_name: claim.first_name ?? "",
      last_name: claim.last_name ?? "",
      customer_email: claim.customer_email ?? "",
      invoice_number: claim.invoice_number ?? "",
      license_plate: claim.license_plate ?? "",
      brand: claim.brand ?? "",
      model: claim.model ?? "",
      incident_date: claim.incident_date ?? "",
      incident_country: claim.incident_country ?? "",
      claim_description: claim.claim_description ?? "",
    });
    setEditingDetails(true);
  };

  const handleSaveDetails = async () => {
    if (!claim) return;
    const trimmed = {
      first_name: editForm.first_name.trim(),
      last_name: editForm.last_name.trim(),
      customer_email: editForm.customer_email.trim().toLowerCase(),
      invoice_number: editForm.invoice_number.trim(),
      license_plate: editForm.license_plate.trim().toUpperCase(),
      brand: editForm.brand.trim(),
      model: editForm.model.trim(),
      incident_date: editForm.incident_date || null,
      incident_country: editForm.incident_country.trim() || null,
      claim_description: editForm.claim_description.trim(),
    };
    if (!trimmed.first_name || !trimmed.last_name || !trimmed.customer_email || !trimmed.invoice_number || !trimmed.license_plate || !trimmed.brand || !trimmed.model || !trimmed.claim_description) {
      toast({ title: "Vul alle verplichte velden in", variant: "destructive" });
      return;
    }
    // Voorkom dat een factuurwijziging bestaande bijlagen onbereikbaar maakt
    // (sign-attachment valideert paden op invoice_number).
    if (trimmed.invoice_number !== claim.invoice_number && (claim.attachment_urls?.length ?? 0) > 0) {
      toast({
        title: "Factuurnummer kan niet worden gewijzigd",
        description: "Deze claim heeft bijlagen. Wijzig het factuurnummer niet, anders kunnen klant en medewerker de bestanden niet meer inzien.",
        variant: "destructive",
      });
      return;
    }
    setSavingDetails(true);
    const { error } = await supabase.from("claims").update(trimmed).eq("id", claim.id);
    setSavingDetails(false);
    if (error) {
      toast({ title: "Opslaan mislukt", description: error.message, variant: "destructive" });
      return;
    }
    const oldVal = {
      first_name: claim.first_name, last_name: claim.last_name, customer_email: claim.customer_email,
      invoice_number: claim.invoice_number, license_plate: claim.license_plate, brand: claim.brand,
      model: claim.model, incident_date: claim.incident_date, incident_country: claim.incident_country,
      claim_description: claim.claim_description,
    };
    logAudit({ action: "claim.details.updated", entityType: "claim", entityId: claim.id, oldValue: oldVal, newValue: trimmed });
    setClaim({ ...claim, ...trimmed });
    setEditingDetails(false);
    toast({ title: "Claimgegevens bijgewerkt" });
  };

  const loadChatAppts = async () => {
    if (!id) return;
    const { data } = await supabase
      .from("chat_appointments")
      .select("id, appointment_date, appointment_time, appointment_at, status, employee_name, started_at, ended_at, is_invited")
      .eq("claim_id", id)
      .neq("status", "cancelled")
      .order("appointment_at", { ascending: true });
    setChatAppts((data ?? []) as ChatAppointment[]);
  };

  const loadAll = async () => {
    if (!id) return;
    setLoading(true);
    const [{ data: c, error: cErr }, { data: ups, error: uErr }, { data: emps }, { data: sts }] = await Promise.all([
      supabase.from("claims").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("claim_updates")
        .select("*")
        .eq("claim_id", id)
        .order("created_at", { ascending: true }),
      supabase.from("employees").select("id, name, email, is_active").eq("is_active", true).order("name"),
      supabase.from("claim_statuses").select("*").order("sort_order"),
    ]);
    if (cErr || uErr) {
      toast({
        title: "Kon claim niet laden",
        description: cErr?.message ?? uErr?.message,
        variant: "destructive",
      });
    }
    if (c) {
      setClaim(c as Claim);
      setAssignee(c.assigned_to ?? "");
      setStatusValue(c.status ?? "");
      setAiDraft((c as Claim).ai_draft_response ?? "");
      setAiAssessment((c as Claim).ai_assessment ?? null);
      setAiGuidance(((c as any).ai_user_guidance as string | null) ?? "");
    }
    setUpdates((ups as Update[] | null) ?? []);
    setEmployees((emps ?? []) as Employee[]);
    setStatuses((sts ?? []) as ClaimStatus[]);
    await loadChatAppts();
    setLoading(false);
  };

  // Map email naar werknemersnaam; "Klant" en andere labels blijven ongewijzigd.
  const displayAuthor = (createdBy: string | null | undefined): string => {
    if (!createdBy) return "";
    if (!createdBy.includes("@")) return createdBy;
    const emp = employees.find((e) => e.email.toLowerCase() === createdBy.toLowerCase());
    return emp?.name ?? createdBy.split("@")[0];
  };

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setCurrentUser(data.user?.email ?? "medewerker");
    });
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Deeplink ?chat=<id> opent direct het chat-venster
  useEffect(() => {
    const c = searchParams.get("chat");
    if (c) setChatOpenId(c);
  }, [searchParams]);

  const loadTranscript = async (appointmentId: string) => {
    setTranscriptLoading(true);
    setTranscriptId(appointmentId);
    const { data } = await supabase
      .from("chat_messages")
      .select("id, sender_role, sender_name, message, created_at")
      .eq("appointment_id", appointmentId)
      .order("created_at", { ascending: true });
    setTranscript((data ?? []) as ChatMessage[]);
    setTranscriptLoading(false);
  };

  const transcriptAttachments = useMemo(
    () => transcript
      .map((message) => parseChatAttachment(message.message))
      .filter((attachment): attachment is { path: string; name: string; mime: string } => !!attachment),
    [transcript],
  );

  const downloadTranscriptAttachments = async () => {
    if (transcriptAttachments.length === 0) return;
    setDownloadingTranscriptAttachments(true);
    try {
      const urls = await Promise.all(
        transcriptAttachments.map(async (attachment) => ({
          ...attachment,
          url: await signAttachmentUrl(attachment.path),
        })),
      );
      const failed = urls.filter((attachment) => !attachment.url).length;
      urls.forEach((attachment, index) => {
        if (!attachment.url) return;
        window.setTimeout(() => {
          const a = document.createElement("a");
          a.href = attachment.url!;
          a.target = "_blank";
          a.rel = "noreferrer";
          a.download = attachment.name;
          document.body.appendChild(a);
          a.click();
          a.remove();
        }, index * 150);
      });
      toast({
        title: failed > 0 ? "Bijlagen deels geopend" : "Bijlagen geopend",
        description: failed > 0
          ? `${failed} bijlage(n) konden niet worden geopend. Probeer ze individueel in het transcript.`
          : "De bijlagen worden in losse tabbladen/downloads geopend.",
      });
    } catch (e) {
      console.error("download transcript attachments failed", e);
      toast({ title: "Download mislukt", description: "Kon de bijlagen niet openen.", variant: "destructive" });
    } finally {
      setDownloadingTranscriptAttachments(false);
    }
  };

  const sendTranscriptToCustomer = async () => {
    if (!claim || !transcriptId) return;
    if (!confirm("Een kopie van het transcript naar de klant sturen?")) return;
    setSendingTranscript(true);
    const lines = transcript
      .filter((m) => m.sender_role !== "system")
      .map((m) => {
        const t = new Date(m.created_at).toLocaleString("nl-NL", {
          day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
        });
        return `[${t}] ${m.sender_name ?? (m.sender_role === "customer" ? "Klant" : "Medewerker")}: ${formatTranscriptMessage(m.message)}`;
      })
      .join("\n");
    const { error } = await supabase.from("claim_updates").insert({
      claim_id: claim.id,
      update_text: `Kopie chat-transcript:\n\n${lines}`,
      created_by: currentUser,
      is_internal: false,
      is_final: false,
    });
    setSendingTranscript(false);
    if (error) {
      toast({ title: "Versturen mislukt", description: error.message, variant: "destructive" });
      return;
    }
    // mail
    sendEmailBackground({
      body: {
        templateName: "claim-public-update",
        recipientEmail: claim.customer_email,
        idempotencyKey: `chat-transcript-${transcriptId}`,
        templateData: {
          firstName: claim.first_name,
          invoiceNumber: claim.invoice_number,
          updateText: `Hierbij een kopie van uw chat-gesprek:\n\n${lines}`,
        },
      },
    });
    toast({ title: "Transcript verstuurd naar klant" });
    loadAll();
  };

  const handleSaveAssignee = async () => {
    if (!claim || !assignee) return;
    setSavingAssign(true);
    const newStatus = claim.status === "submitted" ? "in_progress" : claim.status;
    const { error } = await supabase
      .from("claims")
      .update({ assigned_to: assignee, status: newStatus })
      .eq("id", claim.id);
    setSavingAssign(false);
    if (error) {
      toast({ title: "Opslaan mislukt", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Toewijzing opgeslagen" });
    setClaim({ ...claim, assigned_to: assignee, status: newStatus });

    // E-mail klant: claim opgepakt
    sendEmailBackground({
      body: {
        templateName: "claim-assigned",
        recipientEmail: claim.customer_email,
        idempotencyKey: `claim-assigned-${claim.id}-${assignee}`,
        templateData: {
          firstName: claim.first_name,
          invoiceNumber: claim.invoice_number,
          assigneeName: assignee,
        },
      },
    });
  };

  const handleAddInternal = async () => {
    if (!claim || !internalText.trim()) return;
    setPostingInternal(true);
    const { data: insertedNote, error } = await supabase
      .from("claim_updates")
      .insert({
        claim_id: claim.id,
        update_text: internalText.trim(),
        created_by: currentUser,
        is_internal: true,
        is_final: false,
      })
      .select("*")
      .single();
    setPostingInternal(false);
    if (error) {
      toast({ title: "Kon notitie niet opslaan", description: error.message, variant: "destructive" });
      return;
    }
    setInternalText("");
    toast({ title: "Interne notitie toegevoegd" });

    // Notificeer andere medewerkers (in achtergrond)
    if (insertedNote) {
      setUpdates((prev) => [...prev, insertedNote as Update]);
      supabase.functions.invoke("notify-internal-note", {
        body: {
          claimId: claim.id,
          noteId: insertedNote.id,
          authorEmail: currentUser,
        },
      });
    }
  };

  const handleAddPublic = async () => {
    if (!claim || !publicText.trim()) return;
    if (isFinal && !finalDecision) {
      toast({
        title: "Selecteer een uitslag",
        description: "Kies Gehonoreerd of Afgewezen.",
        variant: "destructive",
      });
      return;
    }
    setPostingPublic(true);
    // Atomair (best-effort): update status EERST, daarna pas de update plaatsen.
    // Als de status-mutatie faalt sturen we GEEN claim_update naar de klant en
    // dus ook geen mail over een uitslag die niet geboekt is.
    if (isFinal && finalDecision) {
      const { error: sErr } = await supabase
        .from("claims")
        .update({ status: finalDecision })
        .eq("id", claim.id);
      if (sErr) {
        setPostingPublic(false);
        toast({ title: "Status bijwerken mislukt", description: sErr.message, variant: "destructive" });
        return;
      }
    }
    const { data: insertedUpdate, error } = await supabase
      .from("claim_updates")
      .insert({
        claim_id: claim.id,
        update_text: publicText.trim(),
        created_by: currentUser,
        is_internal: false,
        is_final: isFinal,
      })
      .select("id")
      .single();
    setPostingPublic(false);
    if (error) {
      toast({ title: "Kon update niet plaatsen", description: error.message, variant: "destructive" });
      return;
    }

    // Leerpunt voor AI: als er een origineel AI-concept bestond en de medewerker
    // heeft een andere tekst naar de klant gestuurd, sla het verschil op.
    const originalDraft = claim.ai_draft_response ?? "";
    const finalText = publicText.trim();
    if (originalDraft && finalText && originalDraft.trim() !== finalText) {
      supabase.from("ai_response_examples").insert({
        claim_id: claim.id,
        ai_draft: originalDraft,
        final_text: finalText,
        created_by: currentUser,
      }).then(({ error: lerr }) => {
        if (lerr) console.warn("ai_response_examples insert failed", lerr);
      });
    }

    // E-mail klant: definitieve uitslag (gehonoreerd/afgewezen) of publieke update.
    const updateText = finalText;
    const updateId = insertedUpdate?.id ?? crypto.randomUUID();
    if (isFinal && finalDecision === "approved") {
      sendEmailBackground({
        body: {
          templateName: "claim-final-approved",
          recipientEmail: claim.customer_email,
          idempotencyKey: `claim-final-${updateId}`,
          templateData: {
            firstName: claim.first_name,
            invoiceNumber: claim.invoice_number,
            motivation: updateText,
          },
        },
      });
    } else if (isFinal && finalDecision === "rejected") {
      sendEmailBackground({
        body: {
          templateName: "claim-final-rejected",
          recipientEmail: claim.customer_email,
          idempotencyKey: `claim-final-${updateId}`,
          templateData: {
            firstName: claim.first_name,
            invoiceNumber: claim.invoice_number,
            motivation: updateText,
          },
        },
      });
    } else {
      sendEmailBackground({
        body: {
          templateName: "claim-public-update",
          recipientEmail: claim.customer_email,
          idempotencyKey: `claim-update-${updateId}`,
          templateData: {
            firstName: claim.first_name,
            invoiceNumber: claim.invoice_number,
            updateText,
          },
        },
      });
    }

    setPublicText("");
    setIsFinal(false);
    setFinalDecision("");
    toast({ title: "Update geplaatst" });
    loadAll();
  };

  const handleToggleResponseRequest = async (enable: boolean) => {
    if (!claim) return;
    setSavingResponseRequest(true);
    const nowIso = new Date().toISOString();
    const patch = enable
      ? { customer_response_requested_at: nowIso, customer_response_submitted_at: null }
      : { customer_response_requested_at: null, customer_response_submitted_at: null };
    const { error } = await supabase.from("claims").update(patch).eq("id", claim.id);
    setSavingResponseRequest(false);
    if (error) {
      toast({ title: "Opslaan mislukt", description: error.message, variant: "destructive" });
      return;
    }
    setClaim({ ...claim, ...patch });
    if (enable) {
      toast({ title: "Verzoek verstuurd", description: "De klant ontvangt een e-mail." });
      sendEmailBackground({
        body: {
          templateName: "claim-response-requested",
          recipientEmail: claim.customer_email,
          idempotencyKey: `claim-response-req-${claim.id}-${nowIso}`,
          templateData: {
            firstName: claim.first_name,
            invoiceNumber: claim.invoice_number,
          },
        },
      });
    } else {
      toast({ title: "Verzoek geannuleerd" });
    }
  };

  const openSaleDocViewer = async () => {
    if (!claim?.sale_document_url) return;
    const willOpen = !viewerOpen;
    setViewerOpen(willOpen);
    if (!willOpen) return;
    setViewerLoading(true);
    setViewerBlobUrl(null);
    setViewerPdfData(null);
    try {
      const raw = claim.sale_document_url;
      const marker = "/claim-attachments/";
      const idx = raw.indexOf(marker);
      // Bare path (new style) or legacy public URL
      const path = idx === -1 ? raw.replace(/^\/+/, "") : decodeURIComponent(raw.substring(idx + marker.length));
      if (!path) throw new Error("Onbekend pad");
      const { data, error } = await supabase.storage.from("claim-attachments").download(path);
      if (error || !data) throw error ?? new Error("Download mislukt");

      const url = URL.createObjectURL(data);
      setViewerBlobUrl(url);
      const ext = (claim.sale_document_name ?? path).split(".").pop()?.toLowerCase() ?? "";
      const mimeMap: Record<string, string> = {
        pdf: "application/pdf",
        jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
        docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      };
      const mime = data.type || mimeMap[ext] || "application/octet-stream";
      setViewerMime(mime);
      if (mime === "application/pdf" || ext === "pdf") {
        setViewerPdfData(await data.arrayBuffer());
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Document kon niet geladen worden";
      toast({ title: "Openen mislukt", description: msg, variant: "destructive" });
      setViewerOpen(false);
    } finally {
      setViewerLoading(false);
    }
  };

  useEffect(() => {
    if (!viewerOpen && viewerBlobUrl) {
      URL.revokeObjectURL(viewerBlobUrl);
      setViewerBlobUrl(null);
      setViewerPdfData(null);
      setViewerMime("");
    }
  }, [viewerOpen, viewerBlobUrl]);

  const handleSaleDocUpload = async (file: File) => {
    if (!claim) return;
    const allowed = ["application/pdf", "image/jpeg", "image/png", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    if (!allowed.includes(file.type) && !/\.(pdf|jpe?g|png|docx)$/i.test(file.name)) {
      toast({ title: "Bestandstype niet toegestaan", description: "PDF, JPG, PNG of DOCX.", variant: "destructive" });
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast({ title: "Bestand te groot (max 20MB)", variant: "destructive" });
      return;
    }
    setUploadingSaleDoc(true);
    const ext = file.name.split(".").pop() ?? "bin";
    const path = `sale-documents/${claim.id}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("claim-attachments").upload(path, file, {
      contentType: file.type, upsert: true,
    });
    if (upErr) {
      setUploadingSaleDoc(false);
      toast({ title: "Upload mislukt", description: upErr.message, variant: "destructive" });
      return;
    }
    // Bucket is private — store the path; viewers use download() / signed URLs.
    const nowIso = new Date().toISOString();
    const { error: updErr } = await supabase.from("claims").update({
      sale_document_url: path,
      sale_document_name: file.name,
      sale_document_uploaded_at: nowIso,
      sale_document_uploaded_by: currentUser,
    }).eq("id", claim.id);

    setUploadingSaleDoc(false);
    if (updErr) {
      toast({ title: "Opslaan mislukt", description: updErr.message, variant: "destructive" });
      return;
    }
    setClaim({
      ...claim,
      sale_document_url: path,
      sale_document_name: file.name,
      sale_document_uploaded_at: nowIso,
      sale_document_uploaded_by: currentUser,
    });

    toast({ title: "Verkoopdocument geüpload" });
  };

  const handleGenerateAi = async () => {
    if (!claim) return;
    if (!claim.sale_document_url) {
      toast({
        title: "Verkoopdocument ontbreekt",
        description: "Upload eerst de verkoopfactuur of koopovereenkomst zodat de juiste garantievoorwaarden kunnen worden gecontroleerd.",
        variant: "destructive",
      });
      return;
    }
    setAiLoading(true);
    const { data, error } = await supabase.functions.invoke("generate-quick-response", {
      body: { claimId: claim.id, userGuidance: aiGuidance.trim() || undefined },
    });
    setAiLoading(false);
    if (error || (data as any)?.error) {
      let msg = (data as any)?.detail ?? (data as any)?.error ?? error?.message ?? "Onbekende fout";
      const context = (error as any)?.context;
      if (context && typeof context.clone === "function") {
        try {
          const body = await context.clone().json();
          msg = body?.detail ?? body?.error ?? msg;
        } catch {
          try {
            msg = await context.clone().text() || msg;
          } catch {
            // Keep the fallback message from Supabase.
          }
        }
      }
      toast({ title: "Genereren mislukt", description: String(msg).slice(0, 500), variant: "destructive" });
      return;
    }
    const result = data as { assessment: AiAssessment; draft_response: string };
    setAiAssessment(result.assessment);
    setAiDraft(result.draft_response);
    setClaim({ ...claim, ai_assessment: result.assessment, ai_draft_response: result.draft_response, ai_generated_at: new Date().toISOString() });
    toast({ title: "Conceptreactie gegenereerd" });
  };

  const handleSaveDraft = async () => {
    if (!claim) return;
    setSavingDraft(true);
    const originalDraft = claim.ai_draft_response ?? "";
    const { error } = await supabase.from("claims").update({ ai_draft_response: aiDraft }).eq("id", claim.id);
    setSavingDraft(false);
    if (error) {
      toast({ title: "Opslaan mislukt", description: error.message, variant: "destructive" });
      return;
    }
    setClaim({ ...claim, ai_draft_response: aiDraft });
    // Leerpunt: alleen opslaan als er een origineel AI-concept was en de tekst echt is aangepast
    if (originalDraft && aiDraft.trim() && originalDraft.trim() !== aiDraft.trim()) {
      supabase.from("ai_response_examples").insert({
        claim_id: claim.id,
        ai_draft: originalDraft,
        final_text: aiDraft,
        created_by: currentUser,
      }).then(({ error: lerr }) => {
        if (lerr) console.warn("ai_response_examples insert failed", lerr);
      });
    }
    toast({ title: "Concept opgeslagen", description: originalDraft && originalDraft.trim() !== aiDraft.trim() ? "Wijzigingen worden meegenomen voor toekomstige AI-concepten." : undefined });
  };

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(aiDraft);
      toast({ title: "Gekopieerd naar klembord" });
    } catch {
      toast({ title: "Kopiëren mislukt", variant: "destructive" });
    }
  };

  const handleReopen = async () => {
    if (!claim) return;
    if (!confirm("Weet u zeker dat u deze definitief afgesloten claim opnieuw wilt openen? De klant ontvangt hierover een e-mail.")) return;
    setReopening(true);
    const oldStatus = claim.status;
    const reopenMessage =
      "Goed nieuws: uw dossier is heropend. Ons team neemt uw zaak opnieuw in behandeling. " +
      "U ontvangt alle vervolgstappen rechtstreeks via uw persoonlijke statuspagina — " +
      "houd deze de komende dagen in de gaten zodat u geen update mist. Heeft u tussentijds aanvullende informatie? Voeg deze toe via het portaal.";

    const { error: sErr } = await supabase
      .from("claims")
      .update({ status: "in_progress", resolved_at: null })
      .eq("id", claim.id);
    if (sErr) {
      setReopening(false);
      toast({ title: "Heropenen mislukt", description: sErr.message, variant: "destructive" });
      return;
    }

    const { data: insertedUpdate, error: uErr } = await supabase
      .from("claim_updates")
      .insert({
        claim_id: claim.id,
        update_text: reopenMessage,
        created_by: currentUser,
        is_internal: false,
        is_final: false,
      })
      .select("id")
      .single();
    if (uErr) {
      setReopening(false);
      toast({ title: "Update plaatsen mislukt", description: uErr.message, variant: "destructive" });
      return;
    }

    await logAudit({
      action: "claim.reopened",
      entityType: "claim",
      entityId: claim.id,
      oldValue: oldStatus,
      newValue: "in_progress",
    });

    sendEmailBackground({
      body: {
        templateName: "claim-public-update",
        recipientEmail: claim.customer_email,
        idempotencyKey: `claim-reopened-${claim.id}-${insertedUpdate?.id ?? Date.now()}`,
        templateData: {
          firstName: claim.first_name,
          invoiceNumber: claim.invoice_number,
          updateText: reopenMessage,
        },
      },
    });

    setReopening(false);
    toast({ title: "Claim heropend", description: "De klant is per e-mail geïnformeerd." });
    await loadAll();
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <SiteHeader />
        <main className="flex flex-1 items-center justify-center">
          <p className="text-sm text-muted-foreground">Laden...</p>
        </main>
      </div>
    );
  }

  if (!claim) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <SiteHeader />
        <main className="flex flex-1 flex-col items-center justify-center gap-4">
          <p className="text-muted-foreground">Claim niet gevonden.</p>
          <Button asChild variant="outline">
            <Link to="/admin/dashboard">Terug naar dashboard</Link>
          </Button>
        </main>
      </div>
    );
  }

  const internalNotes = updates.filter((u) => u.is_internal);
  const publicUpdates = updates.filter((u) => !u.is_internal);
  const statusMeta = statuses.find((s) => s.slug === claim.status);
  const locked =
    statusMeta?.is_final ?? ["approved", "rejected", "afgehandeld", "afgewezen", "goedgekeurd"].includes(claim.status);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 px-4 py-10">
        <div className="mx-auto max-w-5xl space-y-6">
          <Button asChild variant="ghost" size="sm" className="-ml-2">
            <Link to="/admin/dashboard">
              <ArrowLeft className="h-4 w-4" />
              Terug naar dashboard
            </Link>
          </Button>

          {locked && (
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
              <div className="flex items-start gap-3">
                <Lock className="h-5 w-5 mt-0.5 shrink-0" />
                <div className="text-sm">
                  <p className="font-semibold">Dossier definitief afgesloten</p>
                  <p className="mt-1 max-w-2xl">
                    Deze claim heeft een definitieve uitslag en is vergrendeld. U kunt geen wijzigingen meer aanbrengen.
                    Klik op <strong>“Heropen deze claim”</strong> om het dossier opnieuw te openen — de klant wordt dan automatisch per e-mail geïnformeerd.
                  </p>
                </div>
              </div>
              <Button
                onClick={handleReopen}
                disabled={reopening}
                className="bg-gradient-voorbeeld text-primary-foreground shadow-voorbeeld hover:opacity-95"
              >
                <RotateCcw className={`h-4 w-4 ${reopening ? "animate-spin" : ""}`} />
                {reopening ? "Heropenen..." : "Heropen deze claim"}
              </Button>
            </div>
          )}

          {claim.source === "manual" && (
            <div className="flex items-start gap-3 rounded-2xl border border-blue-300 bg-blue-50 p-4 text-blue-900">
              <FileText className="h-5 w-5 mt-0.5 shrink-0" />
              <div className="text-sm">
                <p className="font-semibold">Handmatig ingevoerde claim</p>
                <p className="mt-1 max-w-2xl">
                  Deze claim is niet via het portaal binnengekomen. De klant ontvangt geen automatische e-mails.
                  Stel hieronder een conceptreactie op en verstuur deze zelf via e-mail of WhatsApp.
                </p>
              </div>
            </div>
          )}


          {/* Claim details */}
          <section className="rounded-2xl border border-border bg-card p-6 shadow-elegant">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold text-foreground">
                {claim.first_name} {claim.last_name}
              </h1>
              <p className="text-sm text-muted-foreground">
                Factuurnummer: {claim.invoice_number}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={claim.status} />
              {!editingDetails ? (
                <Button variant="outline" size="sm" onClick={startEditDetails}>
                  Bewerken
                </Button>
              ) : (
                <>
                  <Button variant="ghost" size="sm" onClick={() => setEditingDetails(false)} disabled={savingDetails}>
                    Annuleren
                  </Button>
                  <Button size="sm" onClick={handleSaveDetails} disabled={savingDetails}>
                    {savingDetails ? "Opslaan..." : "Opslaan"}
                  </Button>
                </>
              )}
            </div>
          </div>

          {!editingDetails ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                <Field label="E-mail" value={claim.customer_email} />
                <Field label="Kenteken" value={claim.license_plate} />
                <Field label="Merk" value={claim.brand} />
                <Field label="Model" value={claim.model} />
                <Field label="Datum ingediend" value={formatDate(claim.created_at)} />
                <Field
                  label="Datum gebrek"
                  value={claim.incident_date ? formatDay(claim.incident_date) : "—"}
                />
                <Field label="Land" value={claim.incident_country ?? "—"} />
              </div>

              <div className="mt-6">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Claimomschrijving
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">
                  {claim.claim_description}
                </p>
              </div>
            </>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Voornaam</Label>
                <Input value={editForm.first_name} onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Achternaam</Label>
                <Input value={editForm.last_name} onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">E-mail</Label>
                <Input type="email" value={editForm.customer_email} onChange={(e) => setEditForm({ ...editForm, customer_email: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Factuurnummer</Label>
                <Input
                  value={editForm.invoice_number}
                  onChange={(e) => setEditForm({ ...editForm, invoice_number: e.target.value })}
                  disabled={(claim?.attachment_urls?.length ?? 0) > 0}
                />
                {(claim?.attachment_urls?.length ?? 0) > 0 && (
                  <p className="text-xs text-muted-foreground">Vergrendeld omdat er bijlagen aan deze claim zijn gekoppeld.</p>
                )}
              </div>
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Kenteken</Label>
                <Input value={editForm.license_plate} onChange={(e) => setEditForm({ ...editForm, license_plate: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Merk</Label>
                <Input value={editForm.brand} onChange={(e) => setEditForm({ ...editForm, brand: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Model</Label>
                <Input value={editForm.model} onChange={(e) => setEditForm({ ...editForm, model: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Datum gebrek</Label>
                <Input type="date" value={editForm.incident_date} onChange={(e) => setEditForm({ ...editForm, incident_date: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Land</Label>
                <Input value={editForm.incident_country} onChange={(e) => setEditForm({ ...editForm, incident_country: e.target.value })} />
              </div>
              <div className="sm:col-span-2 md:col-span-3 space-y-1">
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">Claimomschrijving</Label>
                <Textarea rows={4} value={editForm.claim_description} onChange={(e) => setEditForm({ ...editForm, claim_description: e.target.value })} />
              </div>
            </div>
          )}
        </section>

        {/* Attachments */}
        <section className="rounded-lg border bg-card p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-foreground">Bijlagen</h2>
          {!claim.attachment_urls || claim.attachment_urls.length === 0 ? (
            <p className="text-sm text-muted-foreground">Geen bijlagen.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {claim.attachment_urls.map((url) => (
                <AttachmentTile key={url} pathOrUrl={url} />
              ))}

            </div>
          )}
        </section>

        {/* Sale document */}
        <section className="rounded-lg border bg-card p-6 shadow-sm">
          <h2 className="mb-2 text-lg font-semibold text-foreground">Verkoopdocument</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Upload de verkoopfactuur of koopovereenkomst. Dit document wordt gebruikt
            om de juiste garantievariant te bepalen. Toegestane bestanden: PDF, JPG, PNG of DOCX.
          </p>
          {claim.sale_document_url ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/30 p-3">
                <div className="text-sm">
                  <p className="font-medium text-foreground break-all">{claim.sale_document_name ?? "Document"}</p>
                  <p className="text-xs text-muted-foreground">
                    Geüpload {claim.sale_document_uploaded_at ? formatDate(claim.sale_document_uploaded_at) : "—"}
                    {claim.sale_document_uploaded_by ? ` · door ${displayAuthor(claim.sale_document_uploaded_by)}` : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={openSaleDocViewer}
                  >
                    <FileText className="h-4 w-4" />
                    {viewerOpen ? "Sluiten" : "Bekijken"}
                  </Button>
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.docx,application/pdf,image/jpeg,image/png,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      className="hidden"
                      disabled={uploadingSaleDoc || locked}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleSaleDocUpload(f);
                        e.target.value = "";
                      }}
                    />
                    <span className="inline-flex h-9 items-center gap-1 rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-accent">
                      <Upload className="h-4 w-4" />
                      {uploadingSaleDoc ? "Bezig..." : "Vervangen"}
                    </span>
                  </label>
                </div>
              </div>
              {viewerOpen && (
                <div className="mt-4 overflow-hidden rounded-md border bg-background">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-3 py-2 text-sm">
                    <span className="truncate font-medium text-foreground">{claim.sale_document_name ?? "Verkoopdocument"}</span>
                    {viewerBlobUrl && (
                      <a href={viewerBlobUrl} download={claim.sale_document_name ?? "document"} className="text-primary underline-offset-4 hover:underline">
                        Downloaden
                      </a>
                    )}
                  </div>
                  {viewerLoading || !viewerBlobUrl ? (
                    <div className="flex h-80 items-center justify-center text-sm text-muted-foreground">Document laden...</div>
                  ) : viewerMime.startsWith("image/") ? (
                    <div className="max-h-[78vh] overflow-auto bg-muted/20 p-3">
                      <img src={viewerBlobUrl} alt="Verkoopdocument" className="mx-auto max-h-[75vh] rounded border bg-background" />
                    </div>
                  ) : viewerMime === "application/pdf" && viewerPdfData ? (
                    <PdfCanvasViewer data={viewerPdfData} />
                  ) : (
                    <div className="flex h-60 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
                      <p>Dit bestandstype kan niet in de app worden weergegeven.</p>
                      <Button asChild variant="outline">
                        <a href={viewerBlobUrl} download={claim.sale_document_name ?? "document"}>Bestand downloaden</a>
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : locked ? (
            <p className="text-sm text-muted-foreground">Geen verkoopdocument geüpload. Heropen de claim om alsnog een document toe te voegen.</p>
          ) : (
            <label className="block cursor-pointer rounded-md border border-dashed border-input bg-muted/20 p-6 text-center text-sm text-muted-foreground hover:bg-muted/40">
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.docx,application/pdf,image/jpeg,image/png,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                disabled={uploadingSaleDoc || locked}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleSaleDocUpload(f);
                  e.target.value = "";
                }}
              />
              <Upload className="mx-auto mb-2 h-5 w-5" />
              {uploadingSaleDoc ? "Uploaden..." : "Klik om verkoopfactuur of koopovereenkomst te uploaden"}
            </label>
          )}
        </section>

        {/* Legal / escalation documents */}
        <LegalDocumentsSection
          claimId={claim.id}
          invoiceNumber={claim.invoice_number}
          currentUser={currentUser}
          locked={locked}
        />

        {/* Assignment + status */}
        <section className="rounded-lg border bg-card p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-foreground">Toewijzing & status</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label>Medewerker</Label>
              <div className="mt-1 flex gap-2">
                <Select value={assignee} onValueChange={setAssignee} disabled={locked}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecteer medewerker" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((e) => (
                      <SelectItem key={e.id} value={e.name}>
                        {e.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  onClick={handleSaveAssignee}
                  disabled={!assignee || savingAssign || assignee === claim.assigned_to || locked}
                >
                  {savingAssign ? "..." : "Opslaan"}
                </Button>
              </div>
            </div>
            <div>
              <Label>Status (niet-definitief)</Label>
              <div className="mt-2 flex items-center gap-3">
                <Checkbox
                  id="status-in-progress"
                  checked={claim.status === "in_progress" || ["approved","rejected","afgehandeld","afgewezen","goedgekeurd"].includes(claim.status)}
                  disabled={savingStatus || claim.status !== "submitted" || locked}
                  onCheckedChange={async (checked) => {
                    if (!claim || checked !== true || claim.status !== "submitted") return;
                    setSavingStatus(true);
                    const oldStatus = claim.status;
                    const { error } = await supabase.from("claims").update({ status: "in_progress" }).eq("id", claim.id);
                    setSavingStatus(false);
                    if (error) { toast({ title: "Status wijzigen mislukt", description: error.message, variant: "destructive" }); return; }
                    await logAudit({ action: "claim.status_change", entityType: "claim", entityId: claim.id, oldValue: oldStatus, newValue: "in_progress" });
                    setClaim({ ...claim, status: "in_progress" });
                    setStatusValue("in_progress");
                    toast({ title: "Claim in behandeling genomen" });
                  }}
                />
                <Label htmlFor="status-in-progress" className="cursor-pointer text-sm font-normal">
                  In behandeling
                  {savingStatus && <span className="ml-2 text-muted-foreground">...</span>}
                </Label>
              </div>
            </div>
          </div>
        </section>

        {/* AI quick response */}
        <section className="rounded-lg border bg-card p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <Sparkles className="h-5 w-5" /> AI quick response
              </h2>
              <p className="text-sm text-muted-foreground">
                Genereer een conceptreactie op basis van de claim, het verkoopdocument en de garantievoorwaarden.
              </p>
            </div>
            <Button onClick={handleGenerateAi} disabled={aiLoading || locked}>
              {aiLoading ? (
                <><RefreshCw className="h-4 w-4 animate-spin" /> Bezig met analyseren...</>
              ) : (
                <><Sparkles className="h-4 w-4" /> {aiDraft ? "Opnieuw genereren" : "Genereer quick response"}</>
              )}
            </Button>
          </div>

          <div className="mb-4">
            <Label htmlFor="ai-guidance" className="text-sm font-medium">
              Sturing voor de AI <span className="text-muted-foreground font-normal">(optioneel)</span>
            </Label>
            <Textarea
              id="ai-guidance"
              value={aiGuidance}
              onChange={(e) => setAiGuidance(e.target.value)}
              rows={3}
              placeholder="Bijv.: 'Klant rijdt zonder onderhoudshistorie. Houd vast aan huisgarantie, geen coulance.' of 'Wees coulant, dit is een loyale klant.'"
              className="mt-1"
              disabled={locked}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Deze context wordt meegegeven aan de AI om de toon en richting van het verweer te sturen.
            </p>
          </div>

          {!claim.sale_document_url && (
            <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <p>Upload eerst de verkoopfactuur of koopovereenkomst zodat de juiste garantievoorwaarden kunnen worden gecontroleerd.</p>
            </div>
          )}

          {aiAssessment && (
            <div className="mt-2 rounded-md border bg-muted/30 p-4 space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Beoordeling voor intern gebruik
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">Herkende garantievariant</p>
                  <p className="text-sm font-medium text-foreground">{aiAssessment.warranty_label ?? aiAssessment.warranty_variant ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Eerste beoordeling</p>
                  <p className="text-sm font-medium text-foreground">
                    {aiAssessment.assessment === "binnen_garantie" && "Binnen garantie"}
                    {aiAssessment.assessment === "waarschijnlijk_buiten_garantie" && "Waarschijnlijk buiten garantie"}
                    {aiAssessment.assessment === "aanvullende_info_nodig" && "Aanvullende informatie nodig"}
                    {!["binnen_garantie","waarschijnlijk_buiten_garantie","aanvullende_info_nodig"].includes(aiAssessment.assessment ?? "") && (aiAssessment.assessment ?? "—")}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Risico-indicatie</p>
                  <p className={`text-sm font-medium ${aiAssessment.risk === "hoog" ? "text-destructive" : aiAssessment.risk === "middel" ? "text-amber-700" : "text-emerald-700"}`}>
                    {aiAssessment.risk ? aiAssessment.risk.charAt(0).toUpperCase() + aiAssessment.risk.slice(1) : "—"}
                  </p>
                </div>
                {claim.ai_generated_at && (
                  <div>
                    <p className="text-xs text-muted-foreground">Gegenereerd</p>
                    <p className="text-sm text-foreground">{formatDate(claim.ai_generated_at)}</p>
                  </div>
                )}
              </div>
              {aiAssessment.relevant_clauses && aiAssessment.relevant_clauses.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground">Relevante clausules</p>
                  <ul className="mt-1 list-disc pl-5 text-sm text-foreground">
                    {aiAssessment.relevant_clauses.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                </div>
              )}
              {aiAssessment.reason && (
                <div>
                  <p className="text-xs text-muted-foreground">Reden van beoordeling</p>
                  <p className="text-sm text-foreground whitespace-pre-wrap">{aiAssessment.reason}</p>
                </div>
              )}
            </div>
          )}
        </section>

        {/* AI conceptreactie */}
        <section className="rounded-lg border bg-card p-6 shadow-sm">
          <h2 className="mb-2 text-lg font-semibold text-foreground">Conceptreactie aan klant</h2>
          <p className="mb-3 text-sm text-muted-foreground">
            De AI-reactie wordt nooit automatisch verstuurd. Pas de tekst eerst aan en sla op of kopieer naar e-mail of WhatsApp.
          </p>
          <Textarea
            value={aiDraft}
            onChange={(e) => setAiDraft(e.target.value)}
            rows={14}
            className="font-sans"
            placeholder="Klik hierboven op 'Genereer quick response' — de conceptreactie verschijnt hier en kan worden aangepast vóór kopiëren."
            disabled={locked}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={handleGenerateAi} variant="outline" disabled={aiLoading || locked}>
              <RefreshCw className={`h-4 w-4 ${aiLoading ? "animate-spin" : ""}`} /> {aiDraft ? "Opnieuw genereren" : "Genereer quick response"}
            </Button>
            <Button onClick={handleSaveDraft} disabled={savingDraft || !aiDraft || locked}>
              <SaveIcon className="h-4 w-4" /> {savingDraft ? "Opslaan..." : "Concept opslaan"}
            </Button>
            <Button onClick={handleCopyDraft} variant="secondary" disabled={!aiDraft}>
              <CopyIcon className="h-4 w-4" /> Kopiëren naar klembord
            </Button>
          </div>
        </section>

        {/* Chat appointments */}
        <section className="rounded-lg border bg-card p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-foreground">Chat-afspraken</h2>
            <Button
              size="sm"
              variant="outline"
              disabled={invitingChat || !claim?.customer_email}
              onClick={async () => {
                if (!claim) return;
                setInvitingChat(true);
                const { data: userData } = await supabase.auth.getUser();
                const { error } = await supabase.functions.invoke("create-chat-invitation", {
                  body: {
                    claim_id: claim.id,
                    actor_email: userData.user?.email ?? "admin",
                  },
                });
                setInvitingChat(false);
                if (error) {
                  toast({ title: "Versturen mislukt", description: error.message, variant: "destructive" });
                  return;
                }
                await logAudit({
                  action: "chat_invitation_sent",
                  entityType: "claim",
                  entityId: claim.id,
                  metadata: { recipient: claim.customer_email },
                });
                toast({
                  title: "Uitnodiging verstuurd",
                  description: "De klant ontvangt een e-mail met een persoonlijke link om een chat-afspraak in te plannen.",
                });
              }}
            >
              <Send className="h-4 w-4" />
              {invitingChat ? "Versturen..." : "Stuur uitnodiging naar klant"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={invitingAftersales || !claim?.customer_email}
              onClick={async () => {
                if (!claim) return;
                setInvitingAftersales(true);
                const { data: userData } = await supabase.auth.getUser();
                const { data, error } = await supabase.functions.invoke("aftersales-send-invitation", {
                  body: { claim_id: claim.id, actor_email: userData.user?.email ?? "admin" },
                });
                setInvitingAftersales(false);
                if (error || !data?.ok) {
                  let msg = error?.message ?? "Versturen mislukt";
                  try {
                    const ctx = (error as unknown as { context?: Response })?.context;
                    if (ctx && typeof ctx.json === "function") {
                      const b = await ctx.json();
                      if (b?.error) msg = b.error;
                    }
                  } catch { /* ignore */ }
                  toast({ title: "Versturen mislukt", description: msg, variant: "destructive" });
                  return;
                }
                await logAudit({
                  action: "aftersales_invitation_sent",
                  entityType: "claim",
                  entityId: claim.id,
                  metadata: { recipient: claim.customer_email },
                });
                toast({
                  title: "Aftersales-uitnodiging verstuurd",
                  description: "De klant ontvangt een e-mail met een link om een fysieke afspraak in te plannen.",
                });
              }}
            >
              <Send className="h-4 w-4" />
              {invitingAftersales ? "Versturen..." : "Stuur aftersales boekingsverzoek"}
            </Button>
          </div>
          {chatAppts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nog geen chat-afspraken ingepland.</p>
          ) : (
            <ul className="space-y-2">
              {chatAppts.map((a) => {
                const apptMs = new Date(a.appointment_at).getTime();
                const canChat = !a.ended_at && Date.now() >= apptMs - 5 * 60_000 && Date.now() <= apptMs + 120 * 60_000;
                const ended = !!a.ended_at;
                return (
                  <li
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/30 p-3"
                  >
                    <div className="text-sm">
                      <p className="font-medium text-foreground">
                        {new Date(a.appointment_at).toLocaleString("nl-NL", {
                          weekday: "long", day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit",
                        })}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Behandelaar: {a.employee_name ?? "—"} · Status:{" "}
                        {ended ? "afgesloten" : a.started_at ? "in gesprek" : "geboekt"}
                        {a.is_invited ? " · Op uitnodiging" : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {canChat && (
                        <Button size="sm" onClick={() => setChatOpenId(a.id)}>
                          <MessageCircle className="h-4 w-4" /> Open chat
                        </Button>
                      )}
                      {!ended && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={async () => {
                            if (!confirm("Weet u zeker dat u dit gesprek wilt beëindigen? De klant kan daarna niet meer chatten.")) return;
                            const { error } = await supabase.functions.invoke("chat-end-session", {
                              body: { appointment_id: a.id },
                            });
                            if (error) {
                              toast({ title: "Beëindigen mislukt", variant: "destructive" });
                              return;
                            }
                            toast({ title: "Gesprek beëindigd" });
                            await loadChatAppts();
                          }}
                        >
                          Beëindig gesprek
                        </Button>
                      )}
                      {(ended || a.started_at) && (
                        <Button size="sm" variant="outline" onClick={() => loadTranscript(a.id)}>
                          <FileText className="h-4 w-4" /> Transcript
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Internal notes */}
        <section className="rounded-lg border bg-card p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-foreground">Interne notities</h2>
          {internalNotes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nog geen interne notities.</p>
          ) : (
            <ol className="space-y-3 border-l border-border pl-4">
              {internalNotes.map((u) => (
                <li key={u.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-muted-foreground" />
                  <p className="text-xs text-muted-foreground">
                    {formatDate(u.created_at)} · {displayAuthor(u.created_by)}
                  </p>
                  <UpdateText
                    text={u.update_text}
                    className="mt-1 whitespace-pre-wrap text-sm text-foreground"
                  />
                </li>
              ))}
            </ol>
          )}
          <fieldset disabled={locked} className="mt-4 space-y-2 disabled:opacity-60">
            <Textarea
              value={internalText}
              onChange={(e) => setInternalText(e.target.value)}
              placeholder={locked ? "Dossier is afgesloten — heropen om interne notities toe te voegen." : "Interne notitie (alleen zichtbaar voor medewerkers)..."}
              rows={3}
            />
            <Button
              onClick={handleAddInternal}
              disabled={!internalText.trim() || postingInternal}
              variant="secondary"
            >
              {postingInternal ? "Toevoegen..." : "Notitie toevoegen"}
            </Button>
          </fieldset>
        </section>

        {/* Customer communication */}
        <section className="rounded-lg border bg-card p-6 shadow-sm">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Klantcommunicatie</h2>
              <p className="text-sm text-muted-foreground">
                Plaats een statusupdate, sluit het dossier af of vraag aanvullende informatie op.
              </p>
            </div>
            {(() => {
              const requested = !!claim.customer_response_requested_at;
              const submitted = !!claim.customer_response_submitted_at;
              const open = requested && !submitted;
              if (open) {
                return (
                  <span className="inline-flex w-fit items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                    Aanvullende info open
                  </span>
                );
              }
              if (requested && submitted) {
                return (
                  <span className="inline-flex w-fit items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
                    Klant heeft gereageerd
                  </span>
                );
              }
              return null;
            })()}
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Tijdlijn voor klant</h3>
                <p className="text-xs text-muted-foreground">
                  Deze updates zijn zichtbaar op de statuspagina en kunnen per e-mail worden verzonden.
                </p>
              </div>
              {publicUpdates.length === 0 ? (
                <div className="rounded-md border border-dashed bg-muted/20 p-4 text-sm text-muted-foreground">
                  Nog geen statusupdates.
                </div>
              ) : (
                <ol className="space-y-3 border-l border-border pl-4">
                  {publicUpdates.map((u) => (
                    <li key={u.id} className="relative">
                      <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                      <p className="text-xs text-muted-foreground">
                        {formatDate(u.created_at)} · {displayAuthor(u.created_by)}
                        {u.is_final && " · Definitief"}
                      </p>
                      <UpdateText
                        text={u.update_text}
                        className="mt-1 whitespace-pre-wrap text-sm text-foreground"
                      />
                    </li>
                  ))}
                </ol>
              )}

              <fieldset disabled={locked} className="space-y-3 rounded-md border bg-muted/20 p-4 disabled:opacity-60">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <Send className="h-4 w-4 text-primary" />
                  Nieuwe klantupdate
                </div>
                <Textarea
                  value={publicText}
                  onChange={(e) => setPublicText(e.target.value)}
                  placeholder={locked ? "Dossier is afgesloten — heropen om een nieuwe statusupdate te plaatsen." : "Bericht voor de klant..."}
                  rows={4}
                />
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="is-final"
                    checked={isFinal}
                    onCheckedChange={(v) => {
                      setIsFinal(!!v);
                      if (!v) setFinalDecision("");
                    }}
                  />
                  <Label htmlFor="is-final" className="cursor-pointer">
                    Dit is de definitieve uitslag
                  </Label>
                </div>
                {isFinal && (
                  <div>
                    <Label>Uitslag</Label>
                    <Select
                      value={finalDecision}
                      onValueChange={(v) => setFinalDecision(v as "approved" | "rejected")}
                    >
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder="Selecteer uitslag" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="approved">Gehonoreerd</SelectItem>
                        <SelectItem value="rejected">Afgewezen</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <Button
                  onClick={handleAddPublic}
                  disabled={!publicText.trim() || postingPublic || (isFinal && !finalDecision)}
                >
                  {postingPublic ? "Plaatsen..." : "Update plaatsen"}
                </Button>
              </fieldset>
            </div>

            <aside className="rounded-md border bg-muted/20 p-4">
              <div className="mb-3 flex items-start gap-2">
                <FileText className="mt-0.5 h-4 w-4 text-primary" />
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Aanvullende informatie</h3>
                  <p className="text-xs text-muted-foreground">
                    De klant krijgt een e-mail en kan via de statuspagina tekst of bijlagen toevoegen.
                  </p>
                </div>
              </div>
              {(() => {
                const requested = !!claim.customer_response_requested_at;
                const submitted = !!claim.customer_response_submitted_at;
                const open = requested && !submitted;
                return (
                  <div className="space-y-3">
                    <div className="rounded-md border bg-background p-3 text-sm">
                      {open && (
                        <p>
                          <span className="font-medium text-foreground">Verzoek open</span> sinds{" "}
                          {formatDate(claim.customer_response_requested_at as string)}.
                        </p>
                      )}
                      {requested && submitted && (
                        <p>
                          <span className="font-medium text-foreground">Klant heeft gereageerd</span> op{" "}
                          {formatDate(claim.customer_response_submitted_at as string)}.
                        </p>
                      )}
                      {!requested && (
                        <p className="text-muted-foreground">Geen verzoek actief.</p>
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      <label className="flex cursor-pointer items-start gap-2 text-sm">
                        <Checkbox
                          id="request-response"
                          className="mt-0.5"
                          checked={open}
                          disabled={savingResponseRequest || locked}
                          onCheckedChange={(v) => handleToggleResponseRequest(!!v)}
                        />
                        <span>Laat klant reageren met aanvullende informatie</span>
                      </label>
                      {requested && submitted && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={savingResponseRequest || locked}
                          onClick={() => handleToggleResponseRequest(true)}
                          className="w-fit"
                        >
                          Nieuw verzoek versturen
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </aside>
          </div>
        </section>
        </div>

        {/* Live chat - drijvend, sleepbaar venster */}
        {chatOpenId && (
          <FloatingChatWindow
            appointmentId={chatOpenId}
            role="admin"
            showEndButton
            onClose={() => { setChatOpenId(null); loadChatAppts(); }}
          />
        )}

        {/* Transcript dialog */}
        <Dialog open={!!transcriptId} onOpenChange={(o) => { if (!o) { setTranscriptId(null); setTranscript([]); } }}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Chat-transcript</DialogTitle>
            </DialogHeader>
            {transcriptLoading ? (
              <p className="text-sm text-muted-foreground">Laden...</p>
            ) : transcript.length === 0 ? (
              <p className="text-sm text-muted-foreground">Geen berichten in dit gesprek.</p>
            ) : (
              <div className="max-h-[60vh] overflow-y-auto space-y-2 rounded-md border bg-muted/30 p-3 text-sm">
                {transcript.map((m) => (
                  <div key={m.id} className={m.sender_role === "system" ? "text-center text-xs italic text-muted-foreground" : ""}>
                    {m.sender_role === "system" ? (
                      m.message
                    ) : (
                      <>
                        <span className="text-xs text-muted-foreground">
                          {new Date(m.created_at).toLocaleString("nl-NL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} ·{" "}
                          <strong className="text-foreground">{m.sender_name ?? (m.sender_role === "customer" ? "Klant" : "Medewerker")}</strong>
                        </span>
                        <p className="whitespace-pre-wrap">{formatTranscriptMessage(m.message)}</p>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              {transcriptAttachments.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={downloadTranscriptAttachments}
                  disabled={downloadingTranscriptAttachments}
                >
                  <Download className="h-4 w-4" />
                  {downloadingTranscriptAttachments ? "Openen..." : "Download alle bijlagen"}
                </Button>
              )}
              <Button variant="outline" onClick={() => { setTranscriptId(null); setTranscript([]); }}>Sluiten</Button>
              {transcript.length > 0 && claim?.customer_email && (
                <Button onClick={sendTranscriptToCustomer} disabled={sendingTranscript}>
                  <Send className="h-4 w-4" /> {sendingTranscript ? "Versturen..." : "Stuur kopie naar klant"}
                </Button>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </main>
      <SiteFooter />
    </div>
  );
}




function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}
