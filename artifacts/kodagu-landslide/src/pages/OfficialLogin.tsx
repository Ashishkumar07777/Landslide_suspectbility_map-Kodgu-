import { useState, useRef } from "react";
import { Link } from "wouter";
import { Shield, ArrowRight, Loader2, Mail, Lock, User, Building2, BadgeCheck, Eye, EyeOff, X, CheckCircle2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

function OTPInput({ onComplete }: { onComplete: (otp: string) => void }) {
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const refs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];
  const handleChange = (i: number, val: string) => {
    const v = val.replace(/\D/g, "").slice(-1);
    const next = [...digits]; next[i] = v; setDigits(next);
    if (v && i < 5) refs[i + 1].current?.focus();
    if (next.every(d => d)) onComplete(next.join(""));
  };
  const handleKey = (i: number, e: React.KeyboardEvent) => { if (e.key === "Backspace" && !digits[i] && i > 0) refs[i - 1].current?.focus(); };
  const handlePaste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (text.length === 6) { setDigits(text.split("")); refs[5].current?.focus(); onComplete(text); }
    e.preventDefault();
  };
  return (
    <div className="flex gap-2 justify-center" onPaste={handlePaste}>
      {digits.map((d, i) => (
        <input key={i} ref={refs[i]} value={d} onChange={(e) => handleChange(i, e.target.value)} onKeyDown={(e) => handleKey(i, e)} maxLength={1} inputMode="numeric"
          className="w-10 h-12 text-center text-lg font-bold bg-black/30 border border-amber-500/30 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-amber-500/60 focus:border-amber-500 transition-all" />
      ))}
    </div>
  );
}

type VerifyState = "idle" | "sending" | "sent" | "verified";

async function sendOTP(type: "email" | "phone", value: string, name?: string) {
  const res = await fetch("/api/auth/send-otp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, value, name }) });
  return res.json();
}
async function verifyOTP(type: "email" | "phone", value: string, otp: string) {
  const res = await fetch("/api/auth/verify-otp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, value, otp }) });
  return { ok: res.ok, data: await res.json() };
}

type Tab = "login" | "register";

function validateEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

const DEPARTMENTS = [
  "District Disaster Management Authority (DDMA)",
  "Karnataka State Disaster Management Authority (KSDMA)",
  "Revenue Department",
  "Forest Department",
  "Public Works Department (PWD)",
  "Police Department",
  "Fire & Emergency Services",
  "Health & Medical Services",
  "Karnataka State Natural Disaster Monitoring Centre (KSNDMC)",
  "Other",
];

export default function OfficialLogin() {
  const [tab, setTab] = useState<Tab>("login");
  const [showPassword, setShowPassword] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotPending, setForgotPending] = useState(false);
  const [forgotError, setForgotError] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [name, setName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [department, setDepartment] = useState("");
  const [employeeId, setEmployeeId] = useState("");

  const [emailVerify, setEmailVerify] = useState<VerifyState>("idle");
  const [emailOtpError, setEmailOtpError] = useState("");
  const [devEmailOtp, setDevEmailOtp] = useState("");

  const handleSendEmailOTP = async () => {
    setEmailOtpError("");
    if (!regEmail || !validateEmail(regEmail)) return setEmailOtpError("Enter a valid email first");
    setEmailVerify("sending");
    const data = await sendOTP("email", regEmail, name);
    if (data.error) { setEmailOtpError(data.error); setEmailVerify("idle"); }
    else { setEmailVerify("sent"); if (data.devOtp) setDevEmailOtp(data.devOtp); }
  };

  const handleVerifyEmailOTP = async (otp: string) => {
    setEmailOtpError("");
    const { ok, data } = await verifyOTP("email", regEmail, otp);
    if (!ok) setEmailOtpError(data.error || "Invalid code");
    else setEmailVerify("verified");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email) return setError("Email is required");
    if (!validateEmail(email)) return setError("Please enter a valid email address");
    if (!password) return setError("Password is required");

    setIsPending(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password, loginType: "official" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed. Please check your credentials.");
      } else {
        window.location.href = "/";
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsPending(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Full name is required");
    if (!regEmail || !validateEmail(regEmail)) return setError("Valid official email is required (e.g. officer@karnataka.gov.in)");
    if (emailVerify !== "verified") return setError("Please verify your email address with the code before registering");
    if (!department) return setError("Please select your department");
    if (!employeeId.trim()) return setError("Employee / Officer ID is required");
    if (!regPassword || regPassword.length < 6) return setError("Password must be at least 6 characters");

    setIsPending(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name,
          email: regEmail,
          password: regPassword,
          role: "official",
          department,
          employeeId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed");
      } else {
        window.location.href = "/";
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsPending(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError("");
    if (!forgotEmail || !validateEmail(forgotEmail)) return setForgotError("Please enter a valid email address");
    setForgotPending(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail }),
      });
      if (res.ok) setForgotSent(true);
      else {
        const data = await res.json();
        setForgotError(data.error || "Failed to send reset email");
      }
    } catch {
      setForgotError("Network error. Please try again.");
    } finally {
      setForgotPending(false);
    }
  };

  return (
    <div className="min-h-[90vh] flex rounded-3xl overflow-hidden border border-white/10 shadow-2xl bg-card">
      {/* Left: Official badge panel */}
      <div className="hidden lg:flex w-2/5 relative bg-black flex-col justify-between p-12">
        <img
          src={`${import.meta.env.BASE_URL}images/topo-bg.png`}
          alt="Topographic Map"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900/90 via-slate-800/70 to-transparent" />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-12">
            <div className="flex items-center justify-center w-11 h-11 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Shield className="w-7 h-7" />
            </div>
            <div>
              <span className="font-display font-bold text-xl text-white">Kodagu<span className="text-amber-400">EWS</span></span>
              <p className="text-xs text-amber-400/80 font-medium">Official Portal</p>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-display font-bold text-white leading-tight">Official Access</h2>
              <p className="text-slate-400 text-sm mt-2">Restricted to authorised government officials and emergency responders.</p>
            </div>

            <div className="space-y-3">
              {[
                { icon: BadgeCheck, text: "Government officials only" },
                { icon: Shield, text: "Secure verified access" },
                { icon: Building2, text: "Department-level controls" },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-amber-400" />
                  </div>
                  <span className="text-sm text-slate-300">{text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="relative z-10 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
          <p className="text-xs text-amber-300/80">
            <strong className="text-amber-300">Access Notice:</strong> This portal is for authorised government officials only. Unauthorized access is prohibited and will be reported.
          </p>
        </div>
      </div>

      {/* Right: Form */}
      <div className="w-full lg:w-3/5 p-8 sm:p-12 flex flex-col justify-center">
        {/* Mobile header */}
        <div className="lg:hidden flex items-center gap-3 mb-8">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <span className="font-display font-bold text-lg text-white">KodaguEWS <span className="text-amber-400">Official</span></span>
          </div>
        </div>

        <div className="max-w-md w-full mx-auto">
          {/* Tabs */}
          <div className="flex bg-black/20 rounded-xl p-1 mb-8 border border-white/10">
            {(["login", "register"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => { setTab(t); setError(""); }}
                className={cn(
                  "flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all",
                  tab === t ? "bg-amber-500 text-black shadow" : "text-muted-foreground hover:text-white"
                )}
              >
                {t === "login" ? "Official Sign In" : "Register Official"}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            {tab === "login" ? (
              <motion.form
                key="login"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                onSubmit={handleLogin}
                className="space-y-5"
              >
                <div>
                  <h1 className="text-2xl font-display font-bold text-white">Official Sign In</h1>
                  <p className="text-muted-foreground text-sm mt-1">Use your official government email credentials</p>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/80">Official Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                      placeholder="officer@karnataka.gov.in"
                      className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all" />
                  </div>
                  {email && !validateEmail(email) && (
                    <p className="text-xs text-destructive">Please enter a valid email address</p>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <label className="text-sm font-medium text-white/80">Password</label>
                    <button type="button" onClick={() => setShowForgot(true)} className="text-xs text-amber-400 hover:underline">
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-10 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                    {error}
                  </div>
                )}

                <button type="submit" disabled={isPending}
                  className="w-full py-3.5 rounded-xl font-semibold bg-amber-500 text-black flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25 hover:shadow-xl hover:shadow-amber-500/40 hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                  {isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Shield className="w-4 h-4" /><span>Secure Sign In</span><ArrowRight className="w-4 h-4" /></>}
                </button>

                <p className="text-center text-xs text-muted-foreground">
                  Are you a citizen?{" "}
                  <Link href="/login" className="text-primary hover:underline font-medium">
                    User Login →
                  </Link>
                </p>
              </motion.form>
            ) : (
              <motion.form
                key="register"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                onSubmit={handleRegister}
                className="space-y-4"
              >
                <div>
                  <h1 className="text-2xl font-display font-bold text-white">Register as Official</h1>
                  <p className="text-muted-foreground text-sm mt-1">Government officials and emergency responders</p>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/80">Full Name *</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input type="text" value={name} onChange={(e) => setName(e.target.value)}
                      placeholder="Officer Full Name"
                      className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/80">Official Email *</label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => { setRegEmail(e.target.value); setEmailVerify("idle"); setEmailOtpError(""); }}
                        placeholder="officer@karnataka.gov.in"
                        disabled={emailVerify === "verified"}
                        className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all disabled:opacity-60"
                      />
                    </div>
                    {emailVerify === "verified" ? (
                      <div className="flex items-center gap-1.5 px-3 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 text-xs font-medium shrink-0">
                        <CheckCircle2 className="w-4 h-4" /> Verified
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSendEmailOTP}
                        disabled={emailVerify === "sending" || !regEmail || !validateEmail(regEmail)}
                        className="px-3 py-2 rounded-xl text-xs font-semibold bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                      >
                        {emailVerify === "sending" ? <Loader2 className="w-4 h-4 animate-spin" /> : emailVerify === "sent" ? "Resend" : "Send Code"}
                      </button>
                    )}
                  </div>
                  {regEmail && !validateEmail(regEmail) && (
                    <p className="text-xs text-destructive">Please enter a valid email address</p>
                  )}
                  {emailOtpError && <p className="text-xs text-destructive">{emailOtpError}</p>}
                  {devEmailOtp && emailVerify === "sent" && (
                    <p className="text-xs text-amber-400/80 bg-amber-500/5 border border-amber-500/20 rounded-lg px-3 py-2">
                      Dev mode — OTP: <strong className="font-mono">{devEmailOtp}</strong>
                    </p>
                  )}
                  <AnimatePresence>
                    {emailVerify === "sent" && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="pt-2 space-y-2">
                          <p className="text-xs text-muted-foreground text-center">Enter the 6-digit code sent to your email</p>
                          <OTPInput onComplete={handleVerifyEmailOTP} />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/80">Department *</label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                    <select value={department} onChange={(e) => setDepartment(e.target.value)}
                      className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all appearance-none [&>option]:bg-gray-900">
                      <option value="" disabled>Select Department</option>
                      {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/80">Employee / Officer ID *</label>
                  <div className="relative">
                    <BadgeCheck className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input type="text" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}
                      placeholder="GOV-KA-12345"
                      className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/80">Password *</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input type={showPassword ? "text" : "password"} value={regPassword} onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min. 6 characters"
                      className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-10 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                    {error}
                  </div>
                )}

                <button type="submit" disabled={isPending}
                  className="w-full py-3.5 rounded-xl font-semibold bg-amber-500 text-black flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25 hover:shadow-xl hover:shadow-amber-500/40 hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                  {isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <><BadgeCheck className="w-4 h-4" /><span>Register as Official</span><ArrowRight className="w-4 h-4" /></>}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Forgot Password Modal */}
      <AnimatePresence>
        {showForgot && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={(e) => e.target === e.currentTarget && setShowForgot(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card border border-white/10 rounded-2xl p-8 w-full max-w-md shadow-2xl relative"
            >
              <button onClick={() => { setShowForgot(false); setForgotSent(false); setForgotEmail(""); setForgotError(""); }}
                className="absolute top-4 right-4 text-muted-foreground hover:text-white">
                <X className="w-5 h-5" />
              </button>
              {forgotSent ? (
                <div className="text-center py-4">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                    <Mail className="w-8 h-8 text-amber-400" />
                  </div>
                  <h2 className="text-xl font-bold text-white mb-2">Email Sent</h2>
                  <p className="text-muted-foreground text-sm">A password reset link has been sent to <strong className="text-white">{forgotEmail}</strong>.</p>
                  <button onClick={() => { setShowForgot(false); setForgotSent(false); setForgotEmail(""); }}
                    className="mt-6 px-6 py-2.5 rounded-xl bg-amber-500 text-black font-medium text-sm hover:opacity-90 transition-opacity">
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleForgotPassword}>
                  <h2 className="text-xl font-bold text-white mb-2">Reset Password</h2>
                  <p className="text-muted-foreground text-sm mb-6">Enter your official email to receive a reset link.</p>
                  <div className="space-y-1 mb-4">
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input type="email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="officer@karnataka.gov.in"
                        className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all" />
                    </div>
                  </div>
                  {forgotError && <p className="text-sm text-destructive mb-4">{forgotError}</p>}
                  <button type="submit" disabled={forgotPending}
                    className="w-full py-3 rounded-xl font-semibold bg-amber-500 text-black flex items-center justify-center gap-2 disabled:opacity-50">
                    {forgotPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send Reset Link"}
                  </button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
