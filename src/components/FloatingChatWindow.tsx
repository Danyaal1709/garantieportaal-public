import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChatRoom } from "@/components/ChatRoom";
import { Minus, MessageCircle, X, GripHorizontal, Square } from "lucide-react";

interface Props {
  appointmentId: string;
  role: "customer" | "admin";
  invoiceNumber?: string;
  licensePlate?: string;
  showEndButton?: boolean;
  onClose: () => void;
}

type Mode = "normal" | "maximized" | "minimized";

const NORMAL_W = 480;
const NORMAL_H = 620;
const PILL_W = 220;
const PILL_H = 52;
const MARGIN = 16;

const centerPos = (w: number, h: number) => ({
  x: Math.max(MARGIN, Math.round((window.innerWidth - w) / 2)),
  y: Math.max(MARGIN, Math.round((window.innerHeight - h) / 2)),
});

const bottomRightPos = (w: number, h: number) => ({
  x: Math.max(MARGIN, window.innerWidth - w - MARGIN),
  y: Math.max(MARGIN, window.innerHeight - h - MARGIN),
});

export function FloatingChatWindow({
  appointmentId, role, invoiceNumber, licensePlate, showEndButton, onClose,
}: Props) {
  const [mode, setMode] = useState<Mode>("normal");
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === "undefined") return { x: 100, y: 100 };
    return centerPos(NORMAL_W, NORMAL_H);
  });
  const dragState = useRef<{ dx: number; dy: number; dragging: boolean }>({ dx: 0, dy: 0, dragging: false });

  // Current dimensions
  const dims = (() => {
    if (mode === "minimized") return { w: PILL_W, h: PILL_H };
    if (mode === "maximized") {
      return {
        w: Math.min(window.innerWidth - MARGIN * 2, 1100),
        h: Math.min(window.innerHeight - MARGIN * 2, 820),
      };
    }
    return { w: NORMAL_W, h: NORMAL_H };
  })();

  const onMouseDown = (e: React.MouseEvent) => {
    if (mode === "maximized") return; // niet sleepbaar in maximized
    dragState.current = {
      dx: e.clientX - pos.x,
      dy: e.clientY - pos.y,
      dragging: true,
    };
    e.preventDefault();
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragState.current.dragging) return;
      const nx = Math.min(Math.max(0, e.clientX - dragState.current.dx), window.innerWidth - dims.w);
      const ny = Math.min(Math.max(0, e.clientY - dragState.current.dy), window.innerHeight - dims.h);
      setPos({ x: nx, y: ny });
    };
    const onUp = () => { dragState.current.dragging = false; };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [dims.w, dims.h]);

  const goNormal = () => {
    setMode("normal");
    setPos(centerPos(NORMAL_W, NORMAL_H));
  };
  const goMaximized = () => {
    setMode("maximized");
    const w = Math.min(window.innerWidth - MARGIN * 2, 1100);
    const h = Math.min(window.innerHeight - MARGIN * 2, 820);
    setPos(centerPos(w, h));
  };
  const goMinimized = () => {
    setMode("minimized");
    setPos(bottomRightPos(PILL_W, PILL_H));
  };

  if (mode === "minimized") {
    return (
      <button
        type="button"
        onClick={goNormal}
        className="fixed z-50 flex items-center gap-2 rounded-full border border-border bg-card px-4 shadow-xl transition hover:bg-accent"
        style={{ left: pos.x, top: pos.y, width: PILL_W, height: PILL_H }}
        title="Chat openen"
      >
        <MessageCircle className="h-5 w-5 text-primary" />
        <span className="flex-1 text-left text-sm font-semibold text-foreground">Live chat</span>
        <span
          role="button"
          tabIndex={0}
          onClick={(e) => { e.stopPropagation(); onClose(); }}
          className="rounded-full p-1 hover:bg-muted"
          aria-label="Sluiten"
        >
          <X className="h-4 w-4 text-muted-foreground" />
        </span>
      </button>
    );
  }

  return (
    <div
      className="fixed z-50 flex flex-col rounded-xl border border-border bg-card shadow-2xl"
      style={{ left: pos.x, top: pos.y, width: dims.w, height: dims.h }}
    >
      <div
        className={`flex items-center justify-between rounded-t-xl border-b border-border bg-secondary/40 px-3 py-2 ${mode === "maximized" ? "" : "cursor-move"}`}
        onMouseDown={onMouseDown}
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <GripHorizontal className="h-4 w-4 text-muted-foreground" />
          Live chat
        </div>
        <div className="flex items-center gap-1" onMouseDown={(e) => e.stopPropagation()}>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={goMinimized} title="Verkleinen">
            <Minus className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={mode === "maximized" ? goNormal : goMaximized}
            title={mode === "maximized" ? "Herstellen" : "Vergroten"}
          >
            <Square className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={onClose} title="Sluiten">
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="flex-1 overflow-hidden">
        <ChatRoom
          appointmentId={appointmentId}
          role={role}
          invoiceNumber={invoiceNumber}
          licensePlate={licensePlate}
          showEndButton={showEndButton}
          hideHeader
          onClose={onClose}
        />
      </div>
    </div>
  );
}
