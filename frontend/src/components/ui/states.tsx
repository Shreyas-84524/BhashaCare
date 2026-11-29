"use client";

import { useEffect } from "react";
import { AlertCircle, Inbox, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function LoadingSkeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("bc-skeleton-stack", className)} role="status" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="bc-skeleton-card">
          <div className="bc-skeleton-line w-1/3" />
          <div className="bc-skeleton-line w-3/4" />
          <div className="bc-skeleton-line w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bc-empty-state">
      <Inbox size={30} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="bc-error-state" role="alert">
      <AlertCircle size={26} aria-hidden="true" />
      <div>
        <h3>Something interrupted this view</h3>
        <p>{message}</p>
      </div>
      {onRetry && (
        <Button type="button" onClick={onRetry}>
          <RefreshCw size={15} aria-hidden="true" />Retry
        </Button>
      )}
    </div>
  );
}

export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

export function StatusBadge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}) {
  return <span className={cn("bc-badge", `bc-badge-${tone}`, className)}>{children}</span>;
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  pending = false,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="bc-modal-backdrop" role="presentation" onClick={onCancel}>
      <div
        className="bc-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bc-dialog-title"
        onClick={event => event.stopPropagation()}
      >
        <div className="bc-modal-head">
          <h2 id="bc-dialog-title">{title}</h2>
          <button type="button" className="bc-icon-btn" aria-label="Close dialog" onClick={onCancel}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {description && <p className="bc-modal-desc">{description}</p>}
        {children}
        <div className="bc-modal-actions">
          <Button type="button" variant="sky" onClick={onCancel} disabled={pending}>
            {cancelLabel}
          </Button>
          <Button type="button" onClick={onConfirm} disabled={pending}>
            {pending ? "Please wait…" : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: { id: number; text: string; tone?: "info" | "success" | "error" } | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;
  return (
    <div className={cn("bc-toast", `bc-toast-${toast.tone ?? "info"}`)} role="status" aria-live="polite">
      <span>{toast.text}</span>
      <button type="button" aria-label="Dismiss notification" onClick={onDismiss}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
