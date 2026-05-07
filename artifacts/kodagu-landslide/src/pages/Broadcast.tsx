import { useState, useEffect } from "react";
import { useGetCurrentUser } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import {
  Radio, Users, Send, CheckCircle2, AlertTriangle, ShieldAlert,
  ChevronRight, RefreshCw, Clock, Megaphone, FileText, Loader2,
  Info, Shield, Flame, Siren
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

type RiskLevel = "low" | "moderate" | "high" | "critical";

interface BroadcastLog {
  id: string;
  message: string;
  riskLevel: RiskLevel;
  sent: number;
  failed: number;
  devMode: boolean;
  timestamp: Date;
}

const RISK_CONFIG: Record<RiskLevel, {
  label: string;
  color: string;
  border: string;
  bg: string;
  glow: string;
  icon: React.ElementType;
  templates: string[];
}> = {
  low: {
    label: "Low",
    color: "text-emerald-400",
    border: "border-emerald-500/40",
    bg: "bg-emerald-500/10",
    glow: "shadow-emerald-500/20",
    icon: Shield,
    templates: [
      "KODAGU EWS: Routine monitoring active. No immediate landslide risk detected in your area. Stay informed at kodagu.ews.gov.in",
      "KODAGU EWS: Weather conditions normal. Low landslide risk today. Continue regular activities but remain alert to sudden rainfall.",
      "KODAGU EWS: All sensor networks operational. Current threat assessment: LOW. No evacuation required.",
    ],
  },
  moderate: {
    label: "Moderate",
    color: "text-amber-400",
    border: "border-amber-500/40",
    bg: "bg-amber-500/10",
    glow: "shadow-amber-500/20",
    icon: Info,
    templates: [
      "KODAGU EWS ALERT: Moderate landslide risk detected. Avoid steep slopes & unstable terrain. Monitor local conditions. Stay tuned for updates.",
      "KODAGU EWS: Rainfall above threshold. Soil saturation elevated. Exercise caution near hillsides. Prepare emergency kit. Do NOT travel to risk zones.",
      "KODAGU EWS MODERATE ALERT: Increased landslide probability in Kodagu district. Keep emergency contacts ready. Follow official updates.",
    ],
  },
  high: {
    label: "High",
    color: "text-orange-400",
    border: "border-orange-500/40",
    bg: "bg-orange-500/10",
    glow: "shadow-orange-500/20",
    icon: AlertTriangle,
    templates: [
      "⚠ KODAGU EWS HIGH ALERT: Significant landslide risk. EVACUATE low-lying & hillside areas NOW. Move to designated shelters. Call 112 if in danger.",
      "⚠ KODAGU HIGH RISK ALERT: Heavy rainfall + unstable terrain. DO NOT travel on mountain roads. Evacuate immediately if near slopes. Dial 112.",
      "⚠ KODAGU EWS: HIGH landslide risk in your taluk. Officials are mobilised. Proceed to nearest relief camp. Bring documents & essentials.",
    ],
  },
  critical: {
    label: "Critical",
    color: "text-red-400",
    border: "border-red-500/40",
    bg: "bg-red-500/10",
    glow: "shadow-red-500/20",
    icon: Flame,
    templates: [
      "🚨 KODAGU CRITICAL ALERT: IMMINENT LANDSLIDE RISK. EVACUATE IMMEDIATELY. Do not wait. Leave now. Dial 112. This is an emergency.",
      "🚨 EMERGENCY — KODAGU EWS: CRITICAL landslide conditions. ALL residents in risk zones MUST evacuate NOW. Roads closing. Dial 112 or 1077.",
      "🚨 KODAGU DISASTER ALERT: Multiple landslide triggers active. EVACUATE ALL HILLSIDE & VALLEY AREAS NOW. Emergency services deployed. Call 112.",
    ],
  },
};

const SMS_LIMIT = 160;

export default function Broadcast() {
  const { data: user, isLoading: userLoading } = useGetCurrentUser();
  const [, setLocation] = useLocation();

  const [recipientCount, setRecipientCount] = useState<number | null>(null);
  const [countLoading, setCountLoading] = useState(true);

  const [riskLevel, setRiskLevel] = useState<RiskLevel>("moderate");
  const [message, setMessage] = useState(RISK_CONFIG.moderate.templates[0]);
  const [step, setStep] = useState<"compose" | "confirm" | "sending" | "done">("compose");
  const [result, setResult] = useState<{ sent: number; failed: number; devMode: boolean; message: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [log, setLog] = useState<BroadcastLog[]>([]);

  useEffect(() => {
    if (!userLoading && user && (user as any).role !== "official") {
      setLocation("/");
    }
  }, [user, userLoading, setLocation]);

  useEffect(() => {
    fetch("/api/alerts/recipients-count", { credentials: "include" })
      .then(r => r.json())
      .then(d => setRecipientCount(d.count ?? 0))
      .catch(() => setRecipientCount(0))
      .finally(() => setCountLoading(false));
  }, []);

  const handleRiskChange = (level: RiskLevel) => {
    setRiskLevel(level);
    setMessage(RISK_CONFIG[level].templates[0]);
    setStep("compose");
    setErrorMsg(null);
  };

  const handleSend = async () => {
    setStep("sending");
    setErrorMsg(null);
    try {
      const resp = await fetch("/api/alerts/sms-blast", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim(), riskLevel }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data.error ?? "Broadcast failed.");
        setStep("compose");
        return;
      }
      setResult(data);
      setLog(prev => [{
        id: crypto.randomUUID(),
        message: message.trim(),
        riskLevel,
        sent: data.sent,
        failed: data.failed,
        devMode: data.devMode,
        timestamp: new Date(),
      }, ...prev.slice(0, 9)]);
      setStep("done");
    } catch {
      setErrorMsg("Network error. Please try again.");
      setStep("compose");
    }
  };

  const resetForm = () => {
    setStep("compose");
    setResult(null);
    setErrorMsg(null);
    setMessage(RISK_CONFIG[riskLevel].templates[0]);
  };

  if (userLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const cfg = RISK_CONFIG[riskLevel];
  const RiskIcon = cfg.icon;
  const charsLeft = SMS_LIMIT - message.length;

  return (
    <div className="max-w-5xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-amber-400/10 border border-amber-400/20 flex items-center justify-center">
              <Megaphone className="w-4 h-4 text-amber-400" />
            </div>
            <span className="text-xs font-bold text-amber-400 uppercase tracking-widest">Official Portal</span>
          </div>
          <h1 className="text-3xl font-display font-bold text-white">SMS Broadcast Center</h1>
          <p className="text-muted-foreground mt-1">Compose and dispatch emergency alerts to all registered citizens.</p>
        </div>

        {/* Recipient badge */}
        <div className="shrink-0 glass-panel rounded-2xl px-6 py-4 flex items-center gap-4 border border-white/10">
          <div className="w-12 h-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center">
            <Users className="w-6 h-6 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-0.5">Registered Recipients</p>
            {countLoading
              ? <div className="w-16 h-7 bg-white/10 rounded-lg animate-pulse" />
              : <p className="text-3xl font-display font-bold text-white">{recipientCount?.toLocaleString()}</p>
            }
            <p className="text-xs text-muted-foreground mt-0.5">citizens with verified phones</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── LEFT: Compose panel ── */}
        <div className="lg:col-span-2 space-y-5">

          {/* Risk Level Selector */}
          <div className="glass-panel rounded-2xl p-6">
            <p className="text-xs font-bold text-white/70 uppercase tracking-widest mb-4 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-primary" /> Alert Level
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(Object.keys(RISK_CONFIG) as RiskLevel[]).map(level => {
                const c = RISK_CONFIG[level];
                const LvlIcon = c.icon;
                const active = riskLevel === level;
                return (
                  <button
                    key={level}
                    onClick={() => handleRiskChange(level)}
                    className={cn(
                      "flex flex-col items-center gap-2 py-4 px-3 rounded-xl border-2 transition-all font-bold text-sm",
                      active
                        ? `${c.bg} ${c.border} ${c.color} shadow-lg ${c.glow}`
                        : "border-white/10 text-muted-foreground hover:border-white/20 hover:text-white bg-black/20"
                    )}
                  >
                    <LvlIcon className={cn("w-5 h-5", active ? c.color : "opacity-50")} />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Message Templates */}
          <div className="glass-panel rounded-2xl p-6">
            <p className="text-xs font-bold text-white/70 uppercase tracking-widest mb-4 flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" /> Message Templates
            </p>
            <div className="space-y-2">
              {cfg.templates.map((tpl, i) => (
                <button
                  key={i}
                  onClick={() => setMessage(tpl)}
                  className={cn(
                    "w-full text-left px-4 py-3 rounded-xl border transition-all text-sm",
                    message === tpl
                      ? `${cfg.bg} ${cfg.border} ${cfg.color}`
                      : "border-white/10 text-muted-foreground hover:border-white/20 hover:text-white bg-black/10"
                  )}
                >
                  <div className="flex items-start gap-2">
                    <ChevronRight className={cn("w-4 h-4 mt-0.5 shrink-0", message === tpl ? cfg.color : "opacity-30")} />
                    <span className="leading-snug">{tpl}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Editor */}
          <div className="glass-panel rounded-2xl p-6">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-white/70 uppercase tracking-widest flex items-center gap-2">
                <Radio className="w-4 h-4 text-primary" /> Custom Message
              </p>
              <span className={cn(
                "text-xs font-mono font-bold",
                charsLeft < 0 ? "text-destructive" : charsLeft < 20 ? "text-amber-400" : "text-muted-foreground"
              )}>
                {charsLeft} chars left
              </span>
            </div>
            <textarea
              value={message}
              onChange={e => setMessage(e.target.value)}
              rows={4}
              disabled={step !== "compose"}
              placeholder="Type a custom alert message..."
              className="w-full bg-black/30 border border-white/10 rounded-xl p-4 text-white text-sm font-mono resize-none focus:border-primary focus:outline-none transition-colors placeholder:text-muted-foreground"
            />
            {charsLeft < 0 && (
              <p className="text-xs text-destructive mt-1 font-medium">
                Message exceeds SMS limit. Long messages may be split into multiple SMS parts.
              </p>
            )}
          </div>

          {/* Error */}
          {errorMsg && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 px-4 py-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm font-medium"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {errorMsg}
            </motion.div>
          )}

          {/* CTA */}
          <AnimatePresence mode="wait">
            {step === "compose" && (
              <motion.button
                key="send-btn"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setStep("confirm")}
                disabled={!message.trim() || message.trim().length < 10 || recipientCount === 0}
                className={cn(
                  "w-full py-4 rounded-2xl font-bold text-lg flex items-center justify-center gap-3 transition-all shadow-xl disabled:opacity-40 disabled:cursor-not-allowed",
                  riskLevel === "critical"
                    ? "bg-red-600 hover:bg-red-500 text-white shadow-red-600/30"
                    : riskLevel === "high"
                    ? "bg-orange-500 hover:bg-orange-400 text-white shadow-orange-500/30"
                    : riskLevel === "moderate"
                    ? "bg-amber-500 hover:bg-amber-400 text-white shadow-amber-500/30"
                    : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30"
                )}
              >
                <Send className="w-5 h-5" />
                Broadcast to {countLoading ? "..." : recipientCount?.toLocaleString()} Recipients
              </motion.button>
            )}

            {step === "confirm" && (
              <motion.div
                key="confirm-panel"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className={cn(
                  "rounded-2xl p-6 border-2 space-y-4",
                  cfg.bg, cfg.border
                )}
              >
                <div className="flex items-center gap-3">
                  <div className={cn("w-10 h-10 rounded-full flex items-center justify-center border", cfg.bg, cfg.border)}>
                    <Siren className={cn("w-5 h-5", cfg.color)} />
                  </div>
                  <div>
                    <p className={cn("font-bold text-base", cfg.color)}>Confirm Broadcast</p>
                    <p className="text-xs text-muted-foreground">This will send an SMS to all {recipientCount?.toLocaleString()} registered citizens.</p>
                  </div>
                </div>

                <div className="bg-black/30 rounded-xl p-4 text-sm font-mono text-white/90 leading-relaxed border border-white/10">
                  {message}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setStep("compose")}
                    className="py-3 rounded-xl border border-white/20 text-sm font-bold text-muted-foreground hover:text-white hover:border-white/40 transition-all"
                  >
                    Back to Edit
                  </button>
                  <button
                    onClick={handleSend}
                    className={cn(
                      "py-3 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 transition-all",
                      riskLevel === "critical" ? "bg-red-600 hover:bg-red-500" :
                      riskLevel === "high" ? "bg-orange-500 hover:bg-orange-400" :
                      riskLevel === "moderate" ? "bg-amber-500 hover:bg-amber-400" :
                      "bg-emerald-600 hover:bg-emerald-500"
                    )}
                  >
                    <Send className="w-4 h-4" /> Confirm & Send
                  </button>
                </div>
              </motion.div>
            )}

            {step === "sending" && (
              <motion.div
                key="sending"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="w-full py-4 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center gap-3 text-white font-bold text-lg"
              >
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
                Dispatching alerts…
              </motion.div>
            )}

            {step === "done" && result && (
              <motion.div
                key="done"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-2xl p-6 bg-emerald-500/10 border-2 border-emerald-500/40 space-y-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-emerald-400 font-bold text-lg">Broadcast Complete</p>
                    <p className="text-muted-foreground text-sm">{result.message}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-black/30 rounded-xl p-3 text-center border border-white/10">
                    <p className="text-2xl font-display font-bold text-white">{result.sent}</p>
                    <p className="text-xs text-muted-foreground mt-1">Sent</p>
                  </div>
                  <div className="bg-black/30 rounded-xl p-3 text-center border border-white/10">
                    <p className={cn("text-2xl font-display font-bold", result.failed > 0 ? "text-destructive" : "text-white")}>{result.failed}</p>
                    <p className="text-xs text-muted-foreground mt-1">Failed</p>
                  </div>
                  <div className="bg-black/30 rounded-xl p-3 text-center border border-white/10">
                    <p className="text-2xl font-display font-bold text-white">{result.sent + result.failed}</p>
                    <p className="text-xs text-muted-foreground mt-1">Total</p>
                  </div>
                </div>

                {result.devMode && (
                  <div className="flex items-center gap-2 text-xs text-amber-400 bg-amber-400/10 border border-amber-400/20 rounded-xl px-4 py-2.5">
                    <Info className="w-4 h-4 shrink-0" />
                    Dev mode — no real SMS sent. Configure Twilio credentials to enable live dispatch.
                  </div>
                )}

                <button onClick={resetForm}
                  className="w-full py-2.5 rounded-xl border border-white/20 text-sm font-bold text-white hover:bg-white/10 transition-all flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4" /> New Broadcast
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── RIGHT: Preview + Log ── */}
        <div className="space-y-5">

          {/* SMS Preview */}
          <div className="glass-panel rounded-2xl p-6">
            <p className="text-xs font-bold text-white/70 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Send className="w-4 h-4 text-primary" /> Citizen Preview
            </p>

            {/* Phone mockup */}
            <div className="mx-auto w-fit">
              <div className="w-56 bg-[#1a1a2e] rounded-[2rem] border-4 border-white/10 shadow-2xl p-4 pt-8 pb-6 relative">
                <div className="absolute top-3 left-1/2 -translate-x-1/2 w-16 h-1.5 bg-white/20 rounded-full" />
                <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center border border-primary/30">
                      <ShieldAlert className="w-3.5 h-3.5 text-primary" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">KodaguEWS</p>
                      <p className="text-[10px] text-muted-foreground">Government Alert Service</p>
                    </div>
                  </div>
                  <div className={cn(
                    "rounded-xl rounded-tl-sm p-3 text-xs leading-relaxed font-medium break-words",
                    cfg.bg, `border ${cfg.border}`, cfg.color
                  )}>
                    {message || "Your message will appear here…"}
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-2 text-right">
                    {format(new Date(), "hh:mm a")}
                  </p>
                </div>
              </div>
            </div>

            {/* Character count bar */}
            <div className="mt-4">
              <div className="flex justify-between text-xs text-muted-foreground mb-1">
                <span>{message.length} characters</span>
                <span>{Math.ceil(message.length / SMS_LIMIT)} SMS part{Math.ceil(message.length / SMS_LIMIT) !== 1 ? "s" : ""}</span>
              </div>
              <div className="w-full bg-white/10 rounded-full h-1.5">
                <div
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    message.length > SMS_LIMIT ? "bg-destructive" : cfg.color.replace("text-", "bg-")
                  )}
                  style={{ width: `${Math.min((message.length / SMS_LIMIT) * 100, 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Broadcast Log */}
          <div className="glass-panel rounded-2xl p-6">
            <p className="text-xs font-bold text-white/70 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" /> Broadcast Log
            </p>

            {log.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Radio className="w-8 h-8 mx-auto mb-2 opacity-20" />
                <p className="text-xs">No broadcasts sent this session.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {log.map(entry => {
                  const c = RISK_CONFIG[entry.riskLevel];
                  return (
                    <div key={entry.id} className={cn("rounded-xl p-3 border", c.bg, c.border)}>
                      <div className="flex items-center justify-between mb-1">
                        <span className={cn("text-xs font-bold uppercase tracking-wider", c.color)}>
                          {c.label} Alert
                        </span>
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {format(entry.timestamp, "HH:mm:ss")}
                        </span>
                      </div>
                      <p className="text-xs text-white/80 line-clamp-2 mb-2">{entry.message}</p>
                      <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                        <span className="text-emerald-400 font-bold">✓ {entry.sent} sent</span>
                        {entry.failed > 0 && <span className="text-destructive font-bold">✗ {entry.failed} failed</span>}
                        {entry.devMode && <span className="text-amber-400">[dev]</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
