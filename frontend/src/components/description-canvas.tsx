"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Eraser, Maximize2, Minimize2, PenLine, Redo2, Save, Trash2, Undo2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PEN_COLORS = [
  { label: "Ink Charcoal", hex: "#102c2d" },
  { label: "Clinic Teal", hex: "#103e40" },
  { label: "Prescription Blue", hex: "#1d4ed8" },
  { label: "Urgent Red", hex: "#b91c1c" },
];

const WIDTHS = [2, 4, 7, 10];

export function DescriptionCanvas({
  onImageChange,
  onSaveDraft,
}: {
  onImageChange?: (dataUrl: string) => void;
  onSaveDraft: (dataUrl: string, uploadedUrl?: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const undoStackRef = useRef<string[]>([]);
  const redoStackRef = useRef<string[]>([]);

  const [color, setColor] = useState("#102c2d");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [erasing, setErasing] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [uploadedPreview, setUploadedPreview] = useState("");
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(undoStackRef.current.length > 1);
    setCanRedo(redoStackRef.current.length > 0);
  }, []);

  const snapshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    undoStackRef.current.push(url);
    if (undoStackRef.current.length > 25) undoStackRef.current.shift();
    redoStackRef.current = [];
    syncHistoryFlags();
    onImageChange?.(url);
  }, [onImageChange, syncHistoryFlags]);

  const initWhitePaper = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Faint ruled clinic pad guide lines
    ctx.strokeStyle = "#eaf2f3";
    ctx.lineWidth = 1;
    for (let y = 56; y < canvas.height; y += 44) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(canvas.width - 20, y);
      ctx.stroke();
    }
    undoStackRef.current = [canvas.toDataURL("image/png")];
    redoStackRef.current = [];
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  useEffect(() => {
    initWhitePaper();
  }, [initWhitePaper]);

  function restoreDataUrl(dataUrl: string) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      onImageChange?.(dataUrl);
    };
    img.src = dataUrl;
  }

  function undo() {
    if (undoStackRef.current.length <= 1) return;
    const popped = undoStackRef.current.pop();
    if (popped) redoStackRef.current.push(popped);
    const prev = undoStackRef.current[undoStackRef.current.length - 1];
    if (prev) restoreDataUrl(prev);
    syncHistoryFlags();
  }

  function redo() {
    const next = redoStackRef.current.pop();
    if (!next) return;
    undoStackRef.current.push(next);
    restoreDataUrl(next);
    syncHistoryFlags();
  }

  function getPoint(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    lastPointRef.current = getPoint(event);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const pt = getPoint(event);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = erasing ? "#ffffff" : color;
    ctx.lineWidth = erasing ? strokeWidth * 3 : strokeWidth;
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
  }

  function handlePointerUp() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    snapshot();
  }

  function loadSampleNote() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    initWhitePaper();
    ctx.fillStyle = "#102c2d";
    ctx.font = "italic 24px Georgia, serif";
    ctx.fillText("Rx  BhashaCare OPD", 32, 46);
    ctx.font = "italic 22px Georgia, serif";
    ctx.fillText("1) Tab Metformn 500 mg  BD x 30d", 36, 128);
    ctx.fillText("   After breakfast & dinner", 48, 170);
    ctx.fillText("2) Tab Pantoprazol 40 mg  OD AC x 14d", 36, 232);
    ctx.fillText("   30 mins before breakfast", 48, 274);
    snapshot();
  }

  function exportPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `bhashacare-prescription-pad-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setUploadedPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <section className={cn("bc-pad-shell", fullscreen && "is-fullscreen")} aria-label="Digital prescription canvas">
      <div className="bc-pad-toolbar">
        <div className="bc-pad-tools" role="group" aria-label="Pen colors and tools">
          {PEN_COLORS.map(c => (
            <button
              key={c.hex}
              type="button"
              className={cn("bc-color-dot", !erasing && color === c.hex && "is-active")}
              style={{ backgroundColor: c.hex }}
              aria-label={c.label}
              aria-pressed={!erasing && color === c.hex}
              onClick={() => {
                setErasing(false);
                setColor(c.hex);
              }}
            />
          ))}
          <button
            type="button"
            className={cn("bc-tool-pill", erasing && "is-active")}
            aria-pressed={erasing}
            onClick={() => setErasing(v => !v)}
          >
            <Eraser size={15} aria-hidden="true" />Eraser
          </button>
          <label className="bc-stroke-picker">
            <span>Size</span>
            <select value={strokeWidth} onChange={e => setStrokeWidth(Number(e.target.value))}>
              {WIDTHS.map(w => (
                <option key={w} value={w}>{w}px</option>
              ))}
            </select>
          </label>
        </div>

        <div className="bc-pad-tools">
          <button type="button" className="bc-tool-pill" disabled={!canUndo} onClick={undo} aria-label="Undo stroke">
            <Undo2 size={15} aria-hidden="true" />
          </button>
          <button type="button" className="bc-tool-pill" disabled={!canRedo} onClick={redo} aria-label="Redo stroke">
            <Redo2 size={15} aria-hidden="true" />
          </button>
          <button type="button" className="bc-tool-pill" onClick={initWhitePaper}>
            <Trash2 size={15} aria-hidden="true" />Clear
          </button>
          <button type="button" className="bc-tool-pill" onClick={loadSampleNote}>
            <PenLine size={15} aria-hidden="true" />Sample Rx
          </button>
          <button type="button" className="bc-tool-pill" onClick={() => setFullscreen(f => !f)}>
            {fullscreen ? <Minimize2 size={15} aria-hidden="true" /> : <Maximize2 size={15} aria-hidden="true" />}
            <span>{fullscreen ? "Exit" : "Full screen"}</span>
          </button>
        </div>
      </div>

      <div className="bc-canvas-frame">
        <canvas
          ref={canvasRef}
          width={760}
          height={420}
          className="bc-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
      </div>

      <div className="bc-pad-bottom">
        <label className="bc-upload-btn">
          <Upload size={15} aria-hidden="true" />
          <span>Upload Prescription Photo</span>
          <input type="file" accept="image/*" onChange={handleUpload} hidden />
        </label>
        <div className="bc-toolbar-actions">
          <Button
            type="button"
            variant="sky"
            onClick={() => onSaveDraft(canvasRef.current?.toDataURL("image/png") ?? "", uploadedPreview || undefined)}
          >
            <Save size={15} aria-hidden="true" />Save Draft
          </Button>
          <Button type="button" variant="sky" onClick={exportPng}>
            <Download size={15} aria-hidden="true" />Export Image
          </Button>
        </div>
      </div>

      {uploadedPreview && (
        <div className="bc-upload-preview">
          <div className="bc-upload-head">
            <strong>Uploaded Prescription Photo Preview</strong>
            <button type="button" onClick={() => setUploadedPreview("")}>Remove</button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={uploadedPreview} alt="Uploaded handwritten prescription preview" />
        </div>
      )}
    </section>
  );
}
