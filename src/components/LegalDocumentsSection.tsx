import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { logAudit } from "@/lib/audit";
import { Upload, FileText, Trash2, Download, Scale, Eye } from "lucide-react";
import { PdfCanvasViewer } from "@/components/PdfCanvasViewer";

type LegalDoc = {
  id: string;
  claim_id: string;
  file_path: string;
  file_name: string;
  file_size: number | null;
  mime_type: string | null;
  label: string | null;
  note: string | null;
  uploaded_by: string | null;
  uploaded_at: string;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("nl-NL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const formatSize = (bytes: number | null) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const MAX_SIZE = 50 * 1024 * 1024; // 50MB — juridische PDFs kunnen groot zijn

interface Props {
  claimId: string;
  invoiceNumber: string;
  currentUser: string;
  locked?: boolean;
}

export function LegalDocumentsSection({ claimId, invoiceNumber, currentUser, locked }: Props) {
  const [docs, setDocs] = useState<LegalDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [label, setLabel] = useState("");
  const [note, setNote] = useState("");
  const [viewerDocId, setViewerDocId] = useState<string | null>(null);
  const [viewerLoading, setViewerLoading] = useState(false);
  const [viewerBlobUrl, setViewerBlobUrl] = useState<string | null>(null);
  const [viewerMime, setViewerMime] = useState<string>("");
  const [viewerPdfData, setViewerPdfData] = useState<ArrayBuffer | null>(null);

  useEffect(() => () => {
    if (viewerBlobUrl) URL.revokeObjectURL(viewerBlobUrl);
  }, [viewerBlobUrl]);

  const guessMime = (doc: LegalDoc, blobType: string): string => {
    if (blobType && blobType !== "application/octet-stream") return blobType;
    if (doc.mime_type) return doc.mime_type;
    const ext = (doc.file_name.split(".").pop() ?? "").toLowerCase();
    const m: Record<string, string> = {
      pdf: "application/pdf",
      jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
    return m[ext] ?? "application/octet-stream";
  };

  const handleView = async (doc: LegalDoc) => {
    if (viewerDocId === doc.id) {
      setViewerDocId(null);
      if (viewerBlobUrl) URL.revokeObjectURL(viewerBlobUrl);
      setViewerBlobUrl(null);
      setViewerPdfData(null);
      setViewerMime("");
      return;
    }
    setViewerDocId(doc.id);
    setViewerLoading(true);
    if (viewerBlobUrl) URL.revokeObjectURL(viewerBlobUrl);
    setViewerBlobUrl(null);
    setViewerPdfData(null);
    setViewerMime("");
    try {
      const { data, error } = await supabase.storage.from("claim-attachments").download(doc.file_path);
      if (error || !data) throw error ?? new Error("Download mislukt");
      const mime = guessMime(doc, data.type);
      setViewerMime(mime);
      setViewerBlobUrl(URL.createObjectURL(data));
      if (mime === "application/pdf") {
        setViewerPdfData(await data.arrayBuffer());
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Document kon niet geladen worden";
      toast({ title: "Openen mislukt", description: msg, variant: "destructive" });
      setViewerDocId(null);
    } finally {
      setViewerLoading(false);
    }
  };

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("claim_legal_documents")
      .select("*")
      .eq("claim_id", claimId)
      .order("uploaded_at", { ascending: false });
    if (!error) setDocs((data ?? []) as LegalDoc[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claimId]);

  const handleUpload = async (file: File) => {
    if (file.size > MAX_SIZE) {
      toast({ title: "Bestand te groot", description: "Maximaal 50MB per document.", variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 160);
      const path = `${invoiceNumber}/legal/${Date.now()}-${safeName}`;
      const { error: upErr } = await supabase.storage
        .from("claim-attachments")
        .upload(path, file, { upsert: false, contentType: file.type });
      if (upErr) throw upErr;

      const { data: inserted, error: insErr } = await supabase
        .from("claim_legal_documents")
        .insert({
          claim_id: claimId,
          file_path: path,
          file_name: file.name,
          file_size: file.size,
          mime_type: file.type || null,
          label: label.trim() || null,
          note: note.trim() || null,
          uploaded_by: currentUser,
        })
        .select("id")
        .single();
      if (insErr) throw insErr;

      logAudit({ action: "claim.legal_doc_uploaded", entityType: "claim", entityId: claimId, newValue: { file_name: file.name, label } });
      setLabel("");
      setNote("");
      toast({ title: "Document geüpload", description: file.name });
      await load();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Upload mislukt";
      toast({ title: "Upload mislukt", description: message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc: LegalDoc) => {
    try {
      const { data, error } = await supabase.storage.from("claim-attachments").download(doc.file_path);
      if (error || !data) throw error ?? new Error("Download mislukt");
      const url = URL.createObjectURL(data);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.file_name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Download mislukt";
      toast({ title: "Download mislukt", description: message, variant: "destructive" });
    }
  };

  const handleDelete = async (doc: LegalDoc) => {
    if (!confirm(`Document "${doc.file_name}" verwijderen?`)) return;
    const { error } = await supabase.from("claim_legal_documents").delete().eq("id", doc.id);
    if (error) {
      toast({ title: "Verwijderen mislukt", description: error.message, variant: "destructive" });
      return;
    }
    await supabase.storage.from("claim-attachments").remove([doc.file_path]);
    logAudit({ action: "claim.legal_doc_deleted", entityType: "claim", entityId: claimId, newValue: { file_name: doc.file_name } });
    toast({ title: "Document verwijderd" });
    await load();
  };

  return (
    <section className="rounded-lg border bg-card p-6 shadow-sm">
      <div className="mb-2 flex items-center gap-2">
        <Scale className="h-5 w-5 text-amber-600" />
        <h2 className="text-lg font-semibold text-foreground">Juridische documenten</h2>
      </div>
      <p className="mb-4 text-sm text-muted-foreground">
        Upload hier documenten voor juridische geschillen (bijv. dagvaarding, advocatencorrespondentie, vonnis,
        sommatie). Alleen zichtbaar voor medewerkers — niet voor de klant.
      </p>

      {!locked && (
        <div className="mb-4 rounded-md border border-dashed bg-muted/20 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="legal-label">Type / label (optioneel)</Label>
              <Input
                id="legal-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Bijv. Dagvaarding, Sommatie advocaat"
                maxLength={100}
              />
            </div>
            <div>
              <Label htmlFor="legal-note">Korte notitie (optioneel)</Label>
              <Input
                id="legal-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Bijv. ontvangen via deurwaarder 5-6"
                maxLength={250}
              />
            </div>
          </div>
          <div className="mt-3">
            <label className="block cursor-pointer rounded-md border border-dashed border-input bg-background p-4 text-center text-sm text-muted-foreground hover:bg-muted/40">
              <input
                type="file"
                className="hidden"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.doc,.eml,.msg"
                disabled={uploading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUpload(f);
                  e.target.value = "";
                }}
              />
              <Upload className="mx-auto mb-1 h-5 w-5" />
              {uploading ? "Uploaden..." : "Klik om juridisch document te uploaden (max 50MB)"}
            </label>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Laden...</p>
      ) : docs.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nog geen juridische documenten geüpload.</p>
      ) : (
        <ul className="space-y-2">
          {docs.map((d) => (
            <li key={d.id} className="rounded-md border bg-muted/20 p-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <span className="break-all font-medium text-foreground">{d.file_name}</span>
                    {d.label && (
                      <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                        {d.label}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDate(d.uploaded_at)}
                    {d.uploaded_by ? ` · door ${d.uploaded_by}` : ""}
                    {d.file_size ? ` · ${formatSize(d.file_size)}` : ""}
                  </p>
                  {d.note && <p className="mt-1 text-xs text-muted-foreground whitespace-pre-wrap">{d.note}</p>}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleView(d)}>
                    <Eye className="h-4 w-4" />
                    {viewerDocId === d.id ? "Sluiten" : "Bekijken"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleDownload(d)}>
                    <Download className="h-4 w-4" />
                    Download
                  </Button>
                  {!locked && (
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(d)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </div>
              </div>
              {viewerDocId === d.id && (
                <div className="mt-3 overflow-hidden rounded-md border bg-background">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-3 py-2 text-sm">
                    <span className="truncate font-medium text-foreground">{d.file_name}</span>
                    {viewerBlobUrl && (
                      <a href={viewerBlobUrl} download={d.file_name} className="text-primary underline-offset-4 hover:underline">
                        Downloaden
                      </a>
                    )}
                  </div>
                  {viewerLoading || !viewerBlobUrl ? (
                    <div className="flex h-80 items-center justify-center text-sm text-muted-foreground">Document laden...</div>
                  ) : viewerMime.startsWith("image/") ? (
                    <div className="max-h-[78vh] overflow-auto bg-muted/20 p-3">
                      <img src={viewerBlobUrl} alt={d.file_name} className="mx-auto max-h-[75vh] rounded border bg-background" />
                    </div>
                  ) : viewerMime === "application/pdf" && viewerPdfData ? (
                    <PdfCanvasViewer data={viewerPdfData} />
                  ) : (
                    <div className="flex h-60 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
                      <p>Dit bestandstype kan niet in de app worden weergegeven.</p>
                      <Button asChild variant="outline">
                        <a href={viewerBlobUrl} download={d.file_name}>Bestand downloaden</a>
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
