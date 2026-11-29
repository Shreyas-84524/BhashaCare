"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlarmClock,
  ArrowLeft,
  Bell,
  CalendarClock,
  ChevronDown,
  FilePenLine,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Mic,
  Stethoscope,
  UserRound,
  X,
} from "lucide-react";
import { LanguageSelector } from "@/components/language-selector";
import { Button } from "@/components/ui/button";
import { LoadingSkeleton, ToastBanner } from "@/components/ui/states";
import { VoiceAssistant } from "@/components/voice-assistant";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import type { SessionUser, UserRole } from "@/lib/types";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  shortLabel: string;
  roles: UserRole[];
  icon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean | "true" | "false" }>;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", shortLabel: "Home", roles: ["patient", "doctor"], icon: LayoutDashboard },
  { href: "/services/medicine-alarm", label: "Alarms", shortLabel: "Alarms", roles: ["patient", "doctor"], icon: AlarmClock },
  { href: "/services/medicine-notifications", label: "Alerts", shortLabel: "Alerts", roles: ["patient", "doctor"], icon: Bell },
  { href: "/services/doctor-availability", label: "Availability", shortLabel: "Doctors", roles: ["patient", "doctor"], icon: CalendarClock },
  { href: "/services/patient-history", label: "History", shortLabel: "History", roles: ["patient", "doctor"], icon: History },
  { href: "/services/doctor-interface", label: "Clinic", shortLabel: "Clinic", roles: ["doctor"], icon: Stethoscope },
  { href: "/services/description-pad", label: "Pad", shortLabel: "Pad", roles: ["doctor"], icon: FilePenLine },
];

export function AppShell({
  title,
  subtitle,
  tag,
  requiredRole,
  breadcrumbs,
  children,
}: {
  title: string;
  subtitle?: string;
  tag?: string;
  requiredRole?: UserRole;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { state, hydrated, demoMode, toast, dismissToast, setLanguage, setSession, syncWorkspace, signOut: storeSignOut, showToast } = useAppStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const role: UserRole = state.session?.role ?? "patient";
  const unreadCount = state.notifications.filter(
    n => n.patientId === state.activePatientId && !n.read,
  ).length;

  const visibleNav = NAV_ITEMS.filter(item => item.roles.includes(role));

  async function switchDemoRole(nextRole: UserRole) {
    setProfileOpen(false);
    try {
      const result = await apiFetch<{ user: SessionUser; token?: string }>("/api/auth/demo", {
        method: "POST",
        body: JSON.stringify({ role: nextRole }),
      });
      setSession(result.user, result.token ?? null);
      await syncWorkspace();
      showToast(`Switched active demo profile to ${nextRole === "doctor" ? "Doctor" : "Patient"}.`, "info");
      if (nextRole === "patient" && (pathname === "/services/doctor-interface" || pathname === "/services/description-pad")) {
        router.push("/dashboard");
      }
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : "Could not switch demo role.", "error");
    }
  }

  async function signOut() {
    setProfileOpen(false);
    await storeSignOut();
    showToast("Signed out of BhashaCare demo session.", "info");
    router.push("/signin");
  }

  const roleBlocked = Boolean(hydrated && requiredRole && (!state.session || state.session.role !== requiredRole));
  const needsAuthGate = hydrated && !state.session;

  return (
    <div className="page-shell bc-app-shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <ToastBanner toast={toast} onDismiss={dismissToast} />

      <header className="bc-app-header">
        <div className="bc-app-header-left">
          <Link className="wordmark" href="/" aria-label="BhashaCare landing page">
            BhashaCare<span>+</span>
          </Link>
          <nav className="bc-desktop-nav" aria-label="Workspace navigation">
            {visibleNav.map(item => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
                  <Icon size={15} aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.href === "/services/medicine-notifications" && unreadCount > 0 && (
                    <span className="bc-nav-pill">{unreadCount}</span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="bc-app-header-right">
          <LanguageSelector value={state.language} onChange={setLanguage} compact className="bc-header-lang" />

          <button
            type="button"
            className="bc-voice-trigger"
            onClick={() => setVoiceOpen(v => !v)}
            aria-expanded={voiceOpen}
            aria-label="Toggle voice assistant"
          >
            <Mic size={16} aria-hidden="true" />
            <span className="hidden md:inline">Voice</span>
          </button>

          <Link
            href="/services/medicine-notifications"
            className="bc-notif-btn"
            aria-label={`Notifications, ${unreadCount} unread`}
          >
            <Bell size={18} aria-hidden="true" />
            {unreadCount > 0 && <span className="bc-notif-count">{unreadCount}</span>}
          </Link>

          <div className="bc-profile-wrap">
            <button
              type="button"
              className="bc-profile-btn"
              onClick={() => setProfileOpen(v => !v)}
              aria-expanded={profileOpen}
              aria-haspopup="menu"
            >
              {role === "doctor" ? <Stethoscope size={15} aria-hidden="true" /> : <UserRound size={15} aria-hidden="true" />}
              <span className="hidden sm:inline">{state.session?.name ?? "Guest"}</span>
              <ChevronDown size={14} aria-hidden="true" />
            </button>
            {profileOpen && (
              <div className="bc-profile-menu" role="menu">
                <div className="bc-profile-meta">
                  <strong>{state.session?.name ?? "Demo Guest"}</strong>
                  <span>{state.session ? `${state.session.role.toUpperCase()} · ${state.session.email}` : "Not signed in"}</span>
                </div>
                <div className="bc-profile-lang-mobile">
                  <LanguageSelector value={state.language} onChange={setLanguage} />
                </div>
                {demoMode && (
                  <>
                    <button type="button" role="menuitem" onClick={() => void switchDemoRole("patient")}>
                      <UserRound size={15} aria-hidden="true" />Use Patient View (Asha)
                    </button>
                    <button type="button" role="menuitem" onClick={() => void switchDemoRole("doctor")}>
                      <Stethoscope size={15} aria-hidden="true" />Use Doctor View (Dr. Kulkarni)
                    </button>
                  </>
                )}
                <Link href="/" role="menuitem" onClick={() => setProfileOpen(false)}>
                  <ArrowLeft size={15} aria-hidden="true" />Landing Page
                </Link>
                {state.session ? (
                  <button type="button" role="menuitem" onClick={() => void signOut()}>
                    <LogOut size={15} aria-hidden="true" />Sign out
                  </button>
                ) : (
                  <Link href="/signin" role="menuitem" onClick={() => setProfileOpen(false)}>
                    Sign in / Sign up
                  </Link>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className="bc-mobile-menu-btn"
            onClick={() => setMenuOpen(v => !v)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close navigation drawer" : "Open navigation drawer"}
          >
            {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </header>

      {menuOpen && (
        <nav className="bc-mobile-drawer" aria-label="Mobile workspace navigation">
          {visibleNav.map(item => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
                onClick={() => setMenuOpen(false)}
              >
                <Icon size={17} aria-hidden="true" />
                <span>{item.label}</span>
                {item.href === "/services/medicine-notifications" && unreadCount > 0 && (
                  <span className="bc-nav-pill">{unreadCount}</span>
                )}
              </Link>
            );
          })}
        </nav>
      )}

      {voiceOpen && (
        <div className="bc-voice-drawer">
          <VoiceAssistant compact />
        </div>
      )}

      <main id="main" className="bc-app-main">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <div className="bc-breadcrumbs-bar">
            {pathname !== "/dashboard" && (
              <Link href="/dashboard" className="bc-back-link">
                <ArrowLeft size={15} aria-hidden="true" />Back to Dashboard
              </Link>
            )}
            <nav aria-label="Breadcrumb" className="bc-breadcrumbs">
              {breadcrumbs.map((crumb, idx) => (
                <span key={crumb.label}>
                  {idx > 0 && <span aria-hidden="true"> / </span>}
                  {crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : <span aria-current="page">{crumb.label}</span>}
                </span>
              ))}
            </nav>
          </div>
        )}

        <div className="bc-page-banner">
          <div>
            {tag && <span className="section-tag">{tag}</span>}
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
        </div>

        {!hydrated ? (
          <LoadingSkeleton rows={3} />
        ) : needsAuthGate ? (
          <section className="bc-gate-card" aria-label="Authentication required">
            <Lock size={28} aria-hidden="true" />
            <h2>Sign in to open your BhashaCare workspace</h2>
            <p>Choose your role for an instant hackathon walkthrough, or sign in with your own demo credentials.</p>
            <div className="bc-gate-actions">
              {demoMode && (
                <>
                  <Button type="button" onClick={() => void switchDemoRole("patient")}>
                    <UserRound size={16} aria-hidden="true" />Continue as Patient (Asha)
                  </Button>
                  <Button type="button" variant="sky" onClick={() => void switchDemoRole("doctor")}>
                    <Stethoscope size={16} aria-hidden="true" />Continue as Doctor (Dr. Kulkarni)
                  </Button>
                </>
              )}
              <Button variant="sky" asChild>
                <Link href="/signin">Go to Sign in</Link>
              </Button>
            </div>
          </section>
        ) : roleBlocked ? (
          <section className="bc-gate-card" aria-label="Clinician access required">
            <Lock size={28} aria-hidden="true" />
            <h2>Clinician Workspace Protected</h2>
            <p>
              This clinical interface is restricted to authenticated doctors so private patient records remain protected.
              You are currently viewing as a <strong>{state.session?.role}</strong>.
            </p>
            <div className="bc-gate-actions">
              {demoMode && (
                <Button type="button" onClick={() => void switchDemoRole("doctor")}>
                  <Stethoscope size={16} aria-hidden="true" />Switch to Doctor Demo Account
                </Button>
              )}
              <Button variant="sky" asChild>
                <Link href="/dashboard">Return to Dashboard</Link>
              </Button>
            </div>
          </section>
        ) : (
          children
        )}
      </main>

      <nav className="bc-bottom-nav" aria-label="Quick mobile navigation">
        {visibleNav.slice(0, 5).map(item => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
              <Icon size={19} aria-hidden="true" />
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
