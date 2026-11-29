"use client";

import Link from "next/link";
import { AlarmClock, AlertTriangle, CalendarCheck2, Check, FileText, HeartHandshake } from "lucide-react";
import { AudioPlayback } from "@/components/audio-playback";
import { Button } from "@/components/ui/button";
import { StatusBadge, type BadgeTone } from "@/components/ui/states";
import type { AppNotification, LanguageCode, NotificationKind } from "@/lib/types";
import { cn } from "@/lib/utils";

const KIND_META: Record<NotificationKind, { label: string; tone: BadgeTone; icon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean | "true" | "false" }> }> = {
  upcoming: { label: "Upcoming Dose", tone: "info", icon: AlarmClock },
  missed: { label: "Missed Dose", tone: "danger", icon: AlertTriangle },
  prescription: { label: "Prescription", tone: "success", icon: FileText },
  appointment: { label: "Appointment", tone: "info", icon: CalendarCheck2 },
  "follow-up": { label: "Follow-up", tone: "warning", icon: CalendarCheck2 },
  caregiver: { label: "Caregiver Alert", tone: "warning", icon: HeartHandshake },
};

export function NotificationCard({
  notification,
  language,
  onMarkRead,
}: {
  notification: AppNotification;
  language: LanguageCode;
  onMarkRead: (id: string) => void;
}) {
  const meta = KIND_META[notification.kind];
  const Icon = meta.icon;
  const audioText = notification.regionalPreview[language] ?? notification.message;

  return (
    <article className={cn("bc-notif-card", !notification.read && "is-unread")} aria-label={notification.title}>
      <div className="bc-notif-icon">
        <Icon size={20} aria-hidden="true" />
      </div>
      <div className="bc-notif-body">
        <div className="bc-notif-top">
          <div className="bc-notif-badges">
            <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
            {!notification.read && <span className="bc-unread-dot" aria-label="Unread notification" />}
          </div>
          <time className="bc-notif-time">{notification.timestamp}</time>
        </div>
        <h3>{notification.title}</h3>
        <p>{notification.message}</p>
        <p className="bc-notif-regional">{audioText}</p>
        <div className="bc-notif-actions">
          <AudioPlayback text={audioText} language={language} label="Play regional alert" compact />
          {notification.actionHref && notification.actionLabel && (
            <Button variant="sky" asChild>
              <Link href={notification.actionHref}>{notification.actionLabel}</Link>
            </Button>
          )}
          {!notification.read && (
            <Button type="button" onClick={() => onMarkRead(notification.id)}>
              <Check size={15} aria-hidden="true" />Mark as read
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
