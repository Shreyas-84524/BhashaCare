"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent, type MouseEvent } from "react";
import { ArrowLeft, Check, Eye, EyeOff, ShieldCheck, Stethoscope, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import type { AuthUser } from "@/lib/auth";
import { useAppStore } from "@/lib/store";
import type { SessionUser, UserRole } from "@/lib/types";

export function AuthView({ mode }: { mode: "signup" | "signin" }) {
  const id = useId();
  const router = useRouter();
  const { demoMode, setSession, syncWorkspace, showToast } = useAppStore();
  const [activeMode, setActiveMode] = useState<"signup" | "signin">(mode);
  const [hasSwitched, setHasSwitched] = useState(false);
  const isSignUp = activeMode === "signup";
  const [role, setRole] = useState<UserRole>("patient");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    setActiveMode(mode);
  }, [mode]);

  useEffect(() => {
    function handlePopState() {
      const nextMode = window.location.pathname === "/signup" ? "signup" : "signin";
      setError("");
      setHasSwitched(true);
      setActiveMode(nextMode);
      document.title = nextMode === "signup" ? "Sign Up | BhashaCare" : "Sign In | BhashaCare";
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function switchMode(nextMode: "signup" | "signin", event?: MouseEvent<HTMLAnchorElement>) {
    if (event) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
    }
    if (nextMode === activeMode) return;
    setError("");
    setHasSwitched(true);
    setActiveMode(nextMode);
    const nextPath = nextMode === "signup" ? "/signup" : "/signin";
    if (typeof window !== "undefined" && window.location.pathname !== nextPath) {
      window.history.pushState(null, "", nextPath);
    }
    document.title = nextMode === "signup" ? "Sign Up | BhashaCare" : "Sign In | BhashaCare";
  }

  async function completeSession(nextUser: SessionUser, token?: string) {
    setSession(nextUser, token ?? null);
    await syncWorkspace().catch(() => {
      // Fallback gracefully if workspace fetch races
    });
    setUser(nextUser);
  }

  async function quickDemoSignIn(demoRole: UserRole) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const result = await apiFetch<{ user: SessionUser; token?: string }>("/api/auth/demo", {
        method: "POST",
        body: JSON.stringify({ role: demoRole }),
      });
      await completeSession(result.user, result.token);
      showToast(`Signed in as ${result.user.name} (${demoRole}).`, "success");
      router.push("/dashboard");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Demo sign-in unavailable.");
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    const payload = { mode: activeMode, role, ...Object.fromEntries(new FormData(event.currentTarget)) };
    try {
      const result = await apiFetch<{ user: SessionUser; token?: string }>("/api/auth", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await completeSession(result.user, result.token);
      showToast(isSignUp ? "Account created. Opening your dashboard." : "Welcome back to BhashaCare.", "success");
      router.push("/dashboard");
    } catch (cause) {
      setError(
        cause instanceof TypeError
          ? "Check your connection and try again."
          : cause instanceof Error
            ? cause.message
            : "Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="page-shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <Link className="wordmark" href="/" aria-label="BhashaCare home">BhashaCare<span>+</span></Link>
        <nav className="auth-nav" aria-label="Account navigation">
          <Button asChild><Link href="/"><ArrowLeft size={16} aria-hidden="true" />Home</Link></Button>
        </nav>
      </header>

      <main id="main" className="auth-main">
        <section className="auth-card" aria-labelledby="auth-title">
          <div className="auth-copy">
            <div key={activeMode} className="auth-copy-swap" data-switched={hasSwitched ? "true" : undefined}>
              <span className="section-tag">{isSignUp ? "Get started" : "Patient & clinician portal"}</span>
              <h1 id="auth-title">{isSignUp ? <>Create Your<br />Care Account</> : <>Welcome Back<br />to BhashaCare</>}</h1>
              <p className="auth-lead">
                {isSignUp
                  ? "Set up one calm, voice-first home for medicine alarms, consultation notes, and live doctor access."
                  : "Sign in to access your personalized medicine reminders, live OPD tokens, and medical history."}
              </p>
            </div>
            <ul className="auth-highlights">
              <li><ShieldCheck size={18} aria-hidden="true" /><span>Voice-guided care across 6 Indian languages</span></li>
              <li><ShieldCheck size={18} aria-hidden="true" /><span>Role-protected workspaces for patients and doctors</span></li>
              <li><ShieldCheck size={18} aria-hidden="true" /><span>Instant demo access with pre-seeded clinical records</span></li>
            </ul>
            {demoMode && (
              <div className="demo-quick-bar" aria-label="Quick demonstration access">
                <span>Quick hackathon demo access:</span>
                <div className="demo-quick-buttons">
                  <Button type="button" disabled={pending} onClick={() => void quickDemoSignIn("patient")}>
                    <UserRound size={16} aria-hidden="true" />Demo as Patient
                  </Button>
                  <Button type="button" variant="sky" disabled={pending} onClick={() => void quickDemoSignIn("doctor")}>
                    <Stethoscope size={16} aria-hidden="true" />Demo as Doctor
                  </Button>
                </div>
                <small className="block mt-2 text-xs opacity-80">
                  Patient: <code>asha@bhashacare.demo</code> / <code>PatientDemo@123</code> · Doctor:{" "}
                  <code>doctor@bhashacare.demo</code> / <code>DoctorDemo@123</code>
                </small>
              </div>
            )}
          </div>

          <div className="auth-panel-wrap">
            <div className="booking-panel">
              <nav className="auth-tabs" data-mode={activeMode} aria-label="Switch between sign up and sign in">
                <span className="auth-tab-pill" aria-hidden="true" />
                <Link href="/signup" aria-current={isSignUp ? "page" : undefined} onClick={event => switchMode("signup", event)}>Sign up</Link>
                <Link href="/signin" aria-current={!isSignUp ? "page" : undefined} onClick={event => switchMode("signin", event)}>Sign in</Link>
              </nav>

              {user ? (
                <div className="booking-receipt">
                  <Check size={32} aria-hidden="true" />
                  <div role="status">
                    <h2>{isSignUp ? "Account created" : "Signed in"}</h2>
                    <p>
                      Welcome, <strong>{user.name}</strong> ({user.role}). Opening your BhashaCare dashboard.
                    </p>
                  </div>
                  <div className="auth-receipt-actions">
                    <Button variant="sky" asChild><Link href="/dashboard">Go to Dashboard</Link></Button>
                    <Button variant="sky" asChild><Link href="/">Return to clinic</Link></Button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={submit}
                  aria-label={isSignUp ? "Create a BhashaCare demo account" : "Sign in to BhashaCare"}
                  aria-describedby={id + "-note"}
                >
                  <div className="auth-signup-collapse" data-open={isSignUp ? "true" : "false"} aria-hidden={!isSignUp}>
                    <div className="auth-signup-inner">
                      <div className="role-picker" data-role={role} role="group" aria-label="Account role">
                        <span className="role-picker-pill" aria-hidden="true" />
                        <button
                          type="button"
                          aria-pressed={role === "patient"}
                          disabled={!isSignUp}
                          tabIndex={isSignUp ? 0 : -1}
                          onClick={() => setRole("patient")}
                        >
                          <UserRound size={15} aria-hidden="true" />Patient / Family
                        </button>
                        <button
                          type="button"
                          aria-pressed={role === "doctor"}
                          disabled={!isSignUp}
                          tabIndex={isSignUp ? 0 : -1}
                          onClick={() => setRole("doctor")}
                        >
                          <Stethoscope size={15} aria-hidden="true" />Doctor
                        </button>
                      </div>
                      <label htmlFor={id + "-name"}>Full name</label>
                      <Input
                        id={id + "-name"}
                        name="name"
                        autoComplete="name"
                        placeholder="Enter your full name"
                        required={isSignUp}
                        disabled={!isSignUp}
                        tabIndex={isSignUp ? 0 : -1}
                        maxLength={100}
                      />
                    </div>
                  </div>
                  <label htmlFor={id + "-email"} className="auth-email-label">Email address</label>
                  <Input id={id + "-email"} name="email" type="email" autoComplete="email" placeholder="Your email address" required maxLength={254} />
                  <label htmlFor={id + "-password"}>Password</label>
                  <div className="password-field">
                    <Input
                      id={id + "-password"}
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={isSignUp ? "new-password" : "current-password"}
                      placeholder={isSignUp ? "At least 8 characters" : "Enter your password"}
                      minLength={isSignUp ? 8 : 1}
                      maxLength={128}
                      className="pr-11"
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword(value => !value)}
                    >
                      {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                    </button>
                  </div>

                  {error && <p role="alert" className="form-error">{error}</p>}
                  <Button type="submit" variant="sky" className="mt-4 w-full" disabled={pending}>
                    <span key={activeMode + String(pending)} className="auth-cta-swap" data-switched={hasSwitched ? "true" : undefined}>
                      {pending ? (isSignUp ? "Creating account…" : "Signing in…") : isSignUp ? "Create account" : "Sign in"}
                    </span>
                  </Button>
                  <p id={id + "-note"} key={activeMode} className="form-note auth-cta-swap" data-switched={hasSwitched ? "true" : undefined}>
                    {isSignUp ? "Already have an account? " : "New to BhashaCare? "}
                    <Link
                      href={isSignUp ? "/signin" : "/signup"}
                      className="auth-switch-link"
                      onClick={event => switchMode(isSignUp ? "signin" : "signup", event)}
                    >
                      {isSignUp ? "Sign in" : "Create an account"}
                    </Link>
                  </p>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
