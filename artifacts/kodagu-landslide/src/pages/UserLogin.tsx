import { useState, useRef, useEffect } from "react";
import { Link } from "wouter";
import { Activity, ArrowRight, Loader2, Mail, Lock, User, MapPin, Phone, Eye, EyeOff, X, CheckCircle2, ShieldCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

type Tab = "login" | "register";
type LoginMethod = "email" | "phone";
type VerifyState = "idle" | "sending" | "sent" | "verified";

function validateEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
function validatePhone(phone: string) {
  return /^(\+91|91|0)?[6-9]\d{9}$/.test(phone.replace(/\s+/g, ""));
}

function OTPInput({ onComplete }: { onComplete: (otp: string) => void }) {
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const refs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];

  const handleChange = (i: number, val: string) => {
    const v = val.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[i] = v;
    setDigits(next);
    if (v && i < 5) refs[i + 1].current?.focus();
    if (next.every(d => d)) onComplete(next.join(""));
  };
  const handleKey = (i: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) refs[i - 1].current?.focus();
  };
  const handlePaste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (text.length === 6) {
      const next = text.split("");
      setDigits(next);
      refs[5].current?.focus();
      onComplete(text);
    }
    e.preventDefault();
  };

  return (
    <div className="flex gap-2 justify-center" onPaste={handlePaste}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={refs[i]}
          value={d}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKey(i, e)}
          maxLength={1}
          inputMode="numeric"
          className="w-10 h-12 text-center text-lg font-bold bg-black/30 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-primary/60 focus:border-primary transition-all"
        />
      ))}
    </div>
  );
}

async function sendOTP(type: "email" | "phone", value: string, name?: string) {
  const res = await fetch("/api/auth/send-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, value, name }),
  });
  return res.json();
}

async function verifyOTP(type: "email" | "phone", value: string, otp: string) {
  const res = await fetch("/api/auth/verify-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, value, otp }),
  });
  return { ok: res.ok, data: await res.json() };
}

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured: "Google Sign-In is not yet configured for this system. Please use email/password.",
  google_cancelled:      "Google Sign-In was cancelled. Please try again.",
  google_token_failed:   "Google authentication failed. Please try again or use email/password.",
  google_failed:         "Google Sign-In encountered an error. Please try again.",
  google_no_email:       "Google account has no email. Please use email/password.",
  official_use_portal:   "Official accounts must use the Official Login portal.",
};

export default function UserLogin() {
  const [tab, setTab] = useState<Tab>("login");
  const [loginMethod, setLoginMethod] = useState<LoginMethod>("email");
  const [showPassword, setShowPassword] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [forgotPending, setForgotPending] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSent, setForgotSent] = useState(false);
  const [error, setError] = useState("");
  const [forgotError, setForgotError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("error");
    if (err && GOOGLE_ERROR_MESSAGES[err]) {
      setError(GOOGLE_ERROR_MESSAGES[err]);
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [userLocation, setUserLocation] = useState("");
  const [regPhone, setRegPhone] = useState("");

  const [emailVerify, setEmailVerify] = useState<VerifyState>("idle");
  const [phoneVerify, setPhoneVerify] = useState<VerifyState>("idle");
  const [emailOtpError, setEmailOtpError] = useState("");
  const [phoneOtpError, setPhoneOtpError] = useState("");
  const [devEmailOtp, setDevEmailOtp] = useState("");
  const [devPhoneOtp, setDevPhoneOtp] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (loginMethod === "email") {
      if (!email) return setError("Email is required");
      if (!validateEmail(email)) return setError("Please enter a valid email address (e.g. name@gmail.com)");
    } else {
      if (!phone) return setError("Phone number is required");
      if (!validatePhone(phone)) return setError("Please enter a valid 10-digit Indian mobile number");
    }
    if (!password) return setError("Password is required");

    setIsPending(true);
    try {
      const body: Record<string, string> = { password };
      if (loginMethod === "email") body.email = email;
      else body.phone = phone;
      const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Login failed");
      else window.location.href = "/";
    } catch { setError("Network error. Please try again."); }
    finally { setIsPending(false); }
  };

  const handleSendEmailOTP = async () => {
    setEmailOtpError("");
    if (!email || !validateEmail(email)) return setEmailOtpError("Enter a valid email first");
    setEmailVerify("sending");
    const data = await sendOTP("email", email, name);
    if (data.error) { setEmailOtpError(data.error); setEmailVerify("idle"); }
    else { setEmailVerify("sent"); if (data.devOtp) setDevEmailOtp(data.devOtp); }
  };

  const handleVerifyEmailOTP = async (otp: string) => {
    setEmailOtpError("");
    const { ok, data } = await verifyOTP("email", email, otp);
    if (!ok) setEmailOtpError(data.error || "Invalid code");
    else setEmailVerify("verified");
  };

  const handleSendPhoneOTP = async () => {
    setPhoneOtpError("");
    if (!regPhone || !validatePhone(regPhone)) return setPhoneOtpError("Enter a valid phone number first");
    setPhoneVerify("sending");
    const data = await sendOTP("phone", regPhone);
    if (data.error) { setPhoneOtpError(data.error); setPhoneVerify("idle"); }
    else { setPhoneVerify("sent"); if (data.devOtp) setDevPhoneOtp(data.devOtp); }
  };

  const handleVerifyPhoneOTP = async (otp: string) => {
    setPhoneOtpError("");
    const { ok, data } = await verifyOTP("phone", regPhone, otp);
    if (!ok) setPhoneOtpError(data.error || "Invalid code");
    else setPhoneVerify("verified");
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Full name is required");
    if (!email) return setError("Email is required");
    if (!validateEmail(email)) return setError("Please enter a valid email address");
    if (emailVerify !== "verified") return setError("Please verify your email address before registering");
    if (regPhone && !validatePhone(regPhone)) return setError("Please enter a valid 10-digit Indian mobile number");
    if (!password || password.length < 6) return setError("Password must be at least 6 characters");

    setIsPending(true);
    try {
      const res = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ name, email, password, phone: regPhone, location: userLocation, role: "user" }) });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Registration failed");
      else window.location.href = "/";
    } catch { setError("Network error. Please try again."); }
    finally { setIsPending(false); }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError("");
    if (!forgotEmail || !validateEmail(forgotEmail)) return setForgotError("Please enter a valid email address");
    setForgotPending(true);
    try {
      const res = await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: forgotEmail }) });
      if (res.ok) setForgotSent(true);
      else { const data = await res.json(); setForgotError(data.error || "Failed to send reset email"); }
    } catch { setForgotError("Network error. Please try again."); }
    finally { setForgotPending(false); }
  };

  const inputClass = "w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all";

  return (
    <div className="min-h-[90vh] flex rounded-3xl overflow-hidden border border-white/10 shadow-2xl bg-card">
      {/* Left: Form */}
      <div className="w-full lg:w-1/2 p-8 sm:p-12 flex flex-col justify-center relative">
        <div className="absolute top-8 left-8 flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 text-primary border border-primary/20">
            <Activity className="w-6 h-6" />
          </div>
          <span className="font-display font-bold text-xl tracking-tight text-white">Kodagu<span className="text-primary">EWS</span></span>
        </div>

        <div className="max-w-md w-full mx-auto mt-14">
          <div className="flex bg-black/20 rounded-xl p-1 mb-8 border border-white/10">
            {(["login", "register"] as Tab[]).map((t) => (
              <button key={t} onClick={() => { setTab(t); setError(""); }}
                className={cn("flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all", tab === t ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-white")}>
                {t === "login" ? "Sign In" : "Register"}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            {tab === "login" ? (
              <motion.form key="login" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} onSubmit={handleLogin} className="space-y-4">
                <div>
                  <h1 className="text-2xl font-display font-bold text-white">Welcome Back</h1>
                  <p className="text-muted-foreground text-sm mt-1">Sign in to your citizen account</p>
                </div>
                <div className="flex gap-2">
                  {(["email", "phone"] as LoginMethod[]).map((m) => (
                    <button key={m} type="button" onClick={() => setLoginMethod(m)}
                      className={cn("flex-1 py-2 text-sm rounded-lg border transition-all flex items-center justify-center gap-2", loginMethod === m ? "border-primary/50 bg-primary/10 text-primary" : "border-white/10 text-muted-foreground hover:border-white/20")}>
                      {m === "email" ? <><Mail className="w-4 h-4" /> Email</> : <><Phone className="w-4 h-4" /> Phone</>}
                    </button>
                  ))}
                </div>
                {loginMethod === "email" ? (
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-white/80">Email Address</label>
                    <div className="relative"><Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@gmail.com" className={inputClass} />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-white/80">Mobile Number</label>
                    <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-medium">+91</span>
                      <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" maxLength={10} className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-12 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all" />
                    </div>
                  </div>
                )}
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <label className="text-sm font-medium text-white/80">Password</label>
                    <button type="button" onClick={() => setShowForgot(true)} className="text-xs text-primary hover:underline">Forgot Password?</button>
                  </div>
                  <div className="relative"><Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-10 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white">{showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                  </div>
                </div>
                {error && <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">{error}</div>}
                <button type="submit" disabled={isPending} className="w-full py-3.5 rounded-xl font-semibold bg-primary text-primary-foreground flex items-center justify-center gap-2 shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                  {isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <><span>Sign In</span><ArrowRight className="w-4 h-4" /></>}
                </button>
                <div className="relative flex items-center gap-3"><div className="flex-1 h-px bg-white/10" /><span className="text-xs text-muted-foreground">or continue with</span><div className="flex-1 h-px bg-white/10" /></div>
                <button
                  type="button"
                  onClick={() => { window.location.href = "/api/auth/google"; }}
                  className="w-full py-3 rounded-xl font-medium border border-white/10 bg-white/5 text-white hover:bg-white/10 flex items-center justify-center gap-3 transition-all"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" /><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" /><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" /><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" /></svg>
                  Continue with Google
                </button>
                <p className="text-center text-xs text-muted-foreground">Are you a system official?{" "}<Link href="/official-login" className="text-primary hover:underline font-medium">Official Login →</Link></p>
              </motion.form>
            ) : (
              <motion.form key="register" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} onSubmit={handleRegister} className="space-y-4">
                <div>
                  <h1 className="text-2xl font-display font-bold text-white">Create Account</h1>
                  <p className="text-muted-foreground text-sm mt-1">Register to receive landslide alerts</p>
                </div>

                {/* Name */}
                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/80">Full Name *</label>
                  <div className="relative"><User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your Full Name" className={inputClass} />
                  </div>
                </div>

                {/* Email + OTP */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/80 flex items-center gap-2">
                    Email Address *
                    {emailVerify === "verified" && <span className="flex items-center gap-1 text-xs text-green-400 font-normal"><CheckCircle2 className="w-3.5 h-3.5" /> Verified</span>}
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1"><Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setEmailVerify("idle"); setDevEmailOtp(""); }} placeholder="name@gmail.com" disabled={emailVerify === "verified"} className={cn(inputClass, "pr-3", emailVerify === "verified" && "opacity-60 cursor-not-allowed")} />
                    </div>
                    {emailVerify !== "verified" && (
                      <button type="button" onClick={handleSendEmailOTP} disabled={emailVerify === "sending" || !email || !validateEmail(email)}
                        className="shrink-0 px-4 py-2 rounded-xl text-sm font-semibold bg-primary/20 text-primary border border-primary/30 hover:bg-primary/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all whitespace-nowrap">
                        {emailVerify === "sending" ? <Loader2 className="w-4 h-4 animate-spin" /> : emailVerify === "sent" ? "Resend" : "Send Code"}
                      </button>
                    )}
                  </div>
                  {email && !validateEmail(email) && <p className="text-xs text-destructive">Please enter a valid email (e.g. name@gmail.com)</p>}
                  {emailOtpError && <p className="text-xs text-destructive">{emailOtpError}</p>}

                  <AnimatePresence>
                    {emailVerify === "sent" && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="space-y-2 overflow-hidden">
                        <p className="text-xs text-muted-foreground text-center">Enter the 6-digit code sent to <strong className="text-white">{email}</strong></p>
                        {devEmailOtp && <div className="text-xs text-center text-amber-400 bg-amber-400/10 border border-amber-400/20 rounded-lg py-2 px-3">⚡ Dev mode — OTP: <strong>{devEmailOtp}</strong></div>}
                        <OTPInput onComplete={handleVerifyEmailOTP} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Phone + OTP */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/80 flex items-center gap-2">
                    Phone Number
                    {phoneVerify === "verified" && <span className="flex items-center gap-1 text-xs text-green-400 font-normal"><CheckCircle2 className="w-3.5 h-3.5" /> Verified</span>}
                    <span className="text-xs text-muted-foreground font-normal">(optional, for SMS alerts)</span>
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">+91</span>
                      <input type="tel" value={regPhone} onChange={(e) => { setRegPhone(e.target.value); setPhoneVerify("idle"); setDevPhoneOtp(""); }} placeholder="9876543210" maxLength={10} disabled={phoneVerify === "verified"}
                        className={cn("w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-12 pr-3 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all text-sm", phoneVerify === "verified" && "opacity-60 cursor-not-allowed")} />
                    </div>
                    {regPhone && phoneVerify !== "verified" && (
                      <button type="button" onClick={handleSendPhoneOTP} disabled={phoneVerify === "sending" || !validatePhone(regPhone)}
                        className="shrink-0 px-4 py-2 rounded-xl text-sm font-semibold bg-primary/20 text-primary border border-primary/30 hover:bg-primary/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all whitespace-nowrap">
                        {phoneVerify === "sending" ? <Loader2 className="w-4 h-4 animate-spin" /> : phoneVerify === "sent" ? "Resend" : "Verify"}
                      </button>
                    )}
                  </div>
                  {regPhone && !validatePhone(regPhone) && <p className="text-xs text-destructive">Please enter a valid 10-digit Indian mobile number</p>}
                  {phoneOtpError && <p className="text-xs text-destructive">{phoneOtpError}</p>}

                  <AnimatePresence>
                    {phoneVerify === "sent" && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="space-y-2 overflow-hidden">
                        <p className="text-xs text-muted-foreground text-center">Enter the OTP sent to <strong className="text-white">+91 {regPhone}</strong></p>
                        {devPhoneOtp && <div className="text-xs text-center text-amber-400 bg-amber-400/10 border border-amber-400/20 rounded-lg py-2 px-3">⚡ Dev mode — OTP: <strong>{devPhoneOtp}</strong></div>}
                        <OTPInput onComplete={handleVerifyPhoneOTP} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Location */}
                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/80">Location <span className="text-muted-foreground font-normal">(optional)</span></label>
                  <div className="relative"><MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input type="text" value={userLocation} onChange={(e) => setUserLocation(e.target.value)} placeholder="Madikeri, Kushalnagar..." className={inputClass} />
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/80">Password *</label>
                  <div className="relative"><Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min. 6 characters" className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-10 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white">{showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                  </div>
                  {password && password.length < 6 && <p className="text-xs text-destructive">Password must be at least 6 characters</p>}
                </div>

                {error && <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">{error}</div>}

                <button type="submit" disabled={isPending}
                  className="w-full py-3.5 rounded-xl font-semibold bg-primary text-primary-foreground flex items-center justify-center gap-2 shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                  {isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <><ShieldCheck className="w-4 h-4" /><span>Create Account</span><ArrowRight className="w-4 h-4" /></>}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Right: Image panel */}
      <div className="hidden lg:flex w-1/2 relative bg-black flex-col">
        <img src={`${import.meta.env.BASE_URL}images/auth-bg.png`} alt="Kodagu Mountains" className="absolute inset-0 w-full h-full object-cover opacity-70 mix-blend-luminosity" />
        <div className="absolute inset-0 bg-gradient-to-r from-card via-card/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
        <div className="absolute bottom-12 left-12 right-12 backdrop-blur-xl bg-black/30 border border-white/10 p-6 rounded-2xl">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center shrink-0">
              <Activity className="w-6 h-6 text-primary animate-pulse" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Citizen Early Warning System</h3>
              <p className="text-white/60 text-sm mt-1">Get real-time landslide alerts, live susceptibility maps, and weather monitoring for the Kodagu district.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      <AnimatePresence>
        {showForgot && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={(e) => e.target === e.currentTarget && setShowForgot(false)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card border border-white/10 rounded-2xl p-8 w-full max-w-md shadow-2xl relative">
              <button onClick={() => { setShowForgot(false); setForgotSent(false); setForgotEmail(""); setForgotError(""); }} className="absolute top-4 right-4 text-muted-foreground hover:text-white transition-colors"><X className="w-5 h-5" /></button>
              {forgotSent ? (
                <div className="text-center py-4">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center"><Mail className="w-8 h-8 text-primary" /></div>
                  <h2 className="text-xl font-bold text-white mb-2">Check Your Email</h2>
                  <p className="text-muted-foreground text-sm">If <strong className="text-white">{forgotEmail}</strong> is registered, a password reset link has been sent.</p>
                  <button onClick={() => { setShowForgot(false); setForgotSent(false); setForgotEmail(""); }} className="mt-6 px-6 py-2.5 rounded-xl bg-primary text-primary-foreground font-medium text-sm hover:opacity-90 transition-opacity">Done</button>
                </div>
              ) : (
                <form onSubmit={handleForgotPassword}>
                  <h2 className="text-xl font-bold text-white mb-2">Forgot Password?</h2>
                  <p className="text-muted-foreground text-sm mb-6">Enter your registered email and we'll send you a reset link.</p>
                  <div className="space-y-1 mb-4">
                    <label className="text-sm font-medium text-white/80">Email Address</label>
                    <div className="relative"><Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input type="email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} placeholder="name@gmail.com" className={inputClass} />
                    </div>
                  </div>
                  {forgotError && <p className="text-sm text-destructive mb-4">{forgotError}</p>}
                  <button type="submit" disabled={forgotPending} className="w-full py-3 rounded-xl font-semibold bg-primary text-primary-foreground flex items-center justify-center gap-2 disabled:opacity-50">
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
