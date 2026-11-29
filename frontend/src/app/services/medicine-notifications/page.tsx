"use client";

import { useEffect, useMemo, useState } from "react";
import { BellPlus, CheckCheck, Info } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { NotificationCard } from "@/components/notification-card";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingSkeleton, StatusBadge } from "@/components/ui/states";
import { getNotifications, markNotificationAsRead } from "@/lib/services";
import { useAppStore } from "@/lib/store";
import type { AppNotification } from "@/lib/types";

type FilterKey = "all" | "unread" | "medicines" | "appointments" | "follow-up";

const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "medicines", label: "Medicines" },
  { key: "appointments", label: "Appointments" },
  { key: "follow-up", label: "Follow-up" },
];

export default function MedicineNotificationsPage() {
  const { state, hydrated, setState, updateNotificationPrefs, showToast } = useAppStore();
  const [filter, setFilter] = useState<FilterKey>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadNotifications() {
    setLoading(true);
    setError("");
    try {
      await getNotifications(state, state.activePatientId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!hydrated) return;
    void loadNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, state.activePatientId]);

  const allNotifications = useMemo(
    () => state.notifications.filter(n => n.patientId === state.activePatientId),
    [state.notifications, state.activePatientId],
  );

  const visible = useMemo(() => {
    if (filter === "all") return allNotifications;
    if (filter === "unread") return allNotifications.filter(n => !n.read);
    return allNotifications.filter(n => n.category === filter);
  }, [allNotifications, filter]);

  const unreadCount = allNotifications.filter(n => !n.read).length;

  async function handleMarkRead(id: string) {
    try {
      const next = await markNotificationAsRead(state, id);
      setState(next);
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : "Could not update notification.", "error");
    }
  }

  function markAllRead() {
    setState(curr => ({
      ...curr,
      notifications: curr.notifications.map(n =>
        n.patientId === curr.activePatientId ? { ...n, read: true } : n,
      ),
    }));
    showToast("All notifications marked as read.", "success");
  }

  function simulateIncoming(kind: "missed" | "caregiver" | "upcoming") {
    const sample: AppNotification =
      kind === "missed"
        ? {
            id: `notif-${Date.now()}`,
            patientId: state.activePatientId,
            category: "medicines",
            kind: "missed",
            title: "Simulated: Missed afternoon tablet reminder",
            message: "Amlodipine 5 mg scheduled for 13:30 has not been logged yet.",
            regionalPreview: {
              en: "Reminder: You have not logged your 1:30 PM Amlodipine 5 mg dose.",
              hi: "याद दिला दें: दोपहर 1:30 बजे की एम्लोडिपिन 5 मिलीग्राम अभी तक दर्ज नहीं हुई है।",
              mr: "आठवण: दुपारी 1:30 ची अमलोडिपिन 5 मिलीग्रॅम अजून नोंदवली नाही.",
              gu: "યાદ: બપોરે 1:30 ની એમ્લોડિપિન 5 મિગ્રા હજી નોંધાઈ નથી.",
              bho: "याद राखीं: दुपहर 1:30 बजे वाली एम्लोडिपिन 5 एमजी अभी दर्ज नइखे भइल।",
              pa: "ਯਾਦ: ਦੁਪਹਿਰ 1:30 ਵਜੇ ਦੀ ਐਮਲੋਡੀਪਿਨ 5 ਮਿਲੀਗ੍ਰਾਮ ਹਾਲੇ ਦਰਜ ਨਹੀਂ ਹੋਈ।",
            },
            timestamp: "Just now",
            read: false,
            actionLabel: "Open Medicine Alarms",
            actionHref: "/services/medicine-alarm",
          }
        : kind === "caregiver"
          ? {
              id: `notif-${Date.now()}`,
              patientId: state.activePatientId,
              category: "follow-up",
              kind: "caregiver",
              title: "Simulated: Caregiver escalation check-in",
              message: "Family caregiver notified to help verify evening medication routine.",
              regionalPreview: {
                en: "Caregiver check-in sent regarding evening medication adherence.",
                hi: "शाम की दवा सुनिश्चित करने के लिए परिवार के सदस्य को संदेश भेजा गया।",
                mr: "संध्याकाळच्या औषधासाठी काळजीवाहकांना संदेश पाठवला.",
                gu: "સાંજની દવા માટે પરિવારજનને સંદેશ મોકલ્યો.",
                bho: "साँझ के दवाई खातिर परिवार के सदस्य के संदेश भेजल गइल।",
                pa: "ਸ਼ਾਮ ਦੀ ਦਵਾਈ ਲਈ ਪਰਿਵਾਰਕ ਮੈਂਬਰ ਨੂੰ ਸੁਨੇਹਾ ਭੇਜਿਆ ਗਿਆ।",
              },
              timestamp: "Just now",
              read: false,
              actionLabel: "Review Preferences",
              actionHref: "/services/medicine-notifications#prefs",
            }
          : {
              id: `notif-${Date.now()}`,
              patientId: state.activePatientId,
              category: "medicines",
              kind: "upcoming",
              title: "Simulated: Upcoming evening dose in 15 mins",
              message: "Atorvastatin 10 mg (1 tablet) is coming up at 19:00.",
              regionalPreview: {
                en: "Upcoming reminder: Atorvastatin 10 mg is due in 15 minutes.",
                hi: "आगामी अलार्म: 15 मिनट में एटोरवास्टेटिन 10 मिलीग्राम लेने का समय है।",
                mr: "पुढील रिमाइंडर: 15 मिनिटांत अ‍ॅटोर्वास्टॅटिन 10 मिलीग्रॅम घ्यायची आहे.",
                gu: "આગળનું રિમાઇન્ડર: 15 મિનિટમાં એટોર્વાસ્ટેટિન 10 મિગ્રા લેવાની છે.",
                bho: "अगिला अलार्म: 15 मिनट में एटोरवास्टेटिन 10 एमजी लेवे के बा।",
                pa: "ਅਗਲਾ ਰਿਮਾਈਂਡਰ: 15 ਮਿੰਟਾਂ ਵਿੱਚ ਐਟੋਰਵਾਸਟੈਟਿਨ 10 ਮਿਲੀਗ੍ਰਾਮ ਲੈਣੀ ਹੈ।",
              },
              timestamp: "Just now",
              read: false,
              actionLabel: "Open Alarms",
              actionHref: "/services/medicine-alarm",
            };

    setState(curr => ({ ...curr, notifications: [sample, ...curr.notifications] }));
    showToast("Simulated incoming notification added.", "info");
  }

  async function toggleBrowserAlerts(checked: boolean) {
    if (checked && typeof window !== "undefined" && "Notification" in window) {
      const perm = await Notification.requestPermission().catch(() => "denied");
      if (perm !== "granted") {
        showToast("Browser notification permission not granted; keeping preference off.", "info");
        updateNotificationPrefs({ browser: false });
        return;
      }
    }
    updateNotificationPrefs({ browser: checked });
  }

  return (
    <AppShell
      tag="Service 2 · Medicine Notifications"
      title="Notification Center"
      subtitle={`${unreadCount} unread alerts · Play regional audio explanations or manage delivery channels.`}
      breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Medicine Notifications" }]}
    >
      <div className="bc-toolbar">
        <div className="bc-filter-pills" role="group" aria-label="Filter notifications">
          {FILTERS.map(item => (
            <button
              key={item.key}
              type="button"
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
            >
              {item.label}
              {item.key === "unread" && unreadCount > 0 ? ` (${unreadCount})` : ""}
            </button>
          ))}
        </div>

        <div className="bc-toolbar-actions">
          <Button type="button" variant="sky" onClick={() => simulateIncoming("upcoming")}>
            <BellPlus size={15} aria-hidden="true" />Simulate Alert
          </Button>
          <Button type="button" variant="sky" onClick={() => simulateIncoming("caregiver")}>
            Simulate Caregiver
          </Button>
          <Button type="button" disabled={unreadCount === 0} onClick={markAllRead}>
            <CheckCheck size={15} aria-hidden="true" />Mark all as read
          </Button>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadNotifications} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="You’re all caught up"
          description="No notifications match this filter right now."
          action={filter !== "all" ? <Button type="button" onClick={() => setFilter("all")}>View all notifications</Button> : undefined}
        />
      ) : (
        <div className="bc-notif-list">
          {visible.map(item => (
            <NotificationCard
              key={item.id}
              notification={item}
              language={state.language}
              onMarkRead={id => void handleMarkRead(id)}
            />
          ))}
        </div>
      )}

      <section id="prefs" className="bc-prefs-card" aria-labelledby="prefs-title">
        <div>
          <span className="section-tag">Channels</span>
          <h2 id="prefs-title">Notification Preferences</h2>
        </div>
        <div className="bc-prefs-grid">
          <label className="bc-pref-row">
            <div>
              <strong>In-App Notifications</strong>
              <span>Live banner alerts & badge count across BhashaCare</span>
            </div>
            <input
              type="checkbox"
              checked={state.notificationPrefs.inApp}
              onChange={e => updateNotificationPrefs({ inApp: e.target.checked })}
            />
          </label>

          <label className="bc-pref-row">
            <div>
              <strong>Browser Notifications</strong>
              <span>Desktop / mobile web permission when open</span>
            </div>
            <input
              type="checkbox"
              checked={state.notificationPrefs.browser}
              onChange={e => void toggleBrowserAlerts(e.target.checked)}
            />
          </label>

          <label className="bc-pref-row">
            <div>
              <strong>
                WhatsApp Family Alerts <StatusBadge tone="warning">Not connected yet</StatusBadge>
              </strong>
              <span>Placeholder preference — requires backend WhatsApp Business API integration</span>
            </div>
            <input
              type="checkbox"
              checked={state.notificationPrefs.whatsapp}
              onChange={e => {
                updateNotificationPrefs({ whatsapp: e.target.checked });
                showToast("WhatsApp delivery is a mock preference until backend API integration.", "info");
              }}
            />
          </label>

          <label className="bc-pref-row">
            <div>
              <strong>Spoken Regional Alerts</strong>
              <span>Read reminders aloud in your chosen language</span>
            </div>
            <input
              type="checkbox"
              checked={state.notificationPrefs.spokenAlerts}
              onChange={e => updateNotificationPrefs({ spokenAlerts: e.target.checked })}
            />
          </label>
        </div>
        <p className="bc-disclaimer-note">
          <Info size={15} aria-hidden="true" />
          <span>External SMS/WhatsApp escalation requires backend webhook configuration.</span>
        </p>
      </section>
    </AppShell>
  );
}
