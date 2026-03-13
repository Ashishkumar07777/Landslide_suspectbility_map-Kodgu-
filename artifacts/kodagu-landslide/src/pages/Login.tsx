import { useState } from "react";
import { useLocation } from "wouter";
import { useLoginUser, useRegisterUser } from "@workspace/api-client-react";
import { Activity, ArrowRight, Loader2, Mail, Lock, User, MapPin, Phone } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export default function Login() {
  const [isLogin, setIsLogin] = useState(true);
  const [, setLocation] = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [userLocation, setUserLocation] = useState("");

  const { mutate: login, isPending: isLoggingIn, error: loginError } = useLoginUser({
    mutation: {
      onSuccess: () => setLocation("/"),
    }
  });

  const { mutate: register, isPending: isRegistering, error: registerError } = useRegisterUser({
    mutation: {
      onSuccess: () => setLocation("/"),
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLogin) {
      login({ data: { email, password } });
    } else {
      register({ data: { name, email, password, phone, location: userLocation } });
    }
  };

  const isPending = isLoggingIn || isRegistering;
  const errorMsg = (loginError as any)?.error || (registerError as any)?.error;

  return (
    <div className="min-h-[90vh] flex rounded-3xl overflow-hidden border border-white/10 shadow-2xl bg-card">
      {/* Left side form */}
      <div className="w-full lg:w-1/2 p-8 sm:p-12 lg:p-16 flex flex-col justify-center relative">
        <div className="absolute top-8 left-8 flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 text-primary border border-primary/20">
            <Activity className="w-6 h-6" />
          </div>
          <span className="font-display font-bold text-xl tracking-tight text-white">
            Kodagu<span className="text-primary">EWS</span>
          </span>
        </div>

        <div className="max-w-md w-full mx-auto mt-12">
          <motion.div
            initial={false}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-2 mb-8"
          >
            <h1 className="text-3xl sm:text-4xl font-display font-bold text-white">
              {isLogin ? "Welcome Back" : "Create Account"}
            </h1>
            <p className="text-muted-foreground text-sm sm:text-base">
              {isLogin 
                ? "Access the early warning system and real-time radar data." 
                : "Join the emergency network to receive alerts and report incidents."}
            </p>
          </motion.div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <AnimatePresence mode="popLayout">
              {!isLogin && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-4"
                >
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-white/80">Full Name</label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <input 
                        required
                        type="text" 
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Dr. Rajesh Kumar"
                        className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-white/80">Phone</label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                        <input 
                          type="tel" 
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91..."
                          className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-white/80">Location</label>
                      <div className="relative">
                        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                        <input 
                          type="text" 
                          value={userLocation}
                          onChange={(e) => setUserLocation(e.target.value)}
                          placeholder="Madikeri"
                          className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="space-y-2">
              <label className="text-sm font-medium text-white/80">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <input 
                  required
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@kodagu-ews.in"
                  className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm font-medium text-white/80">Password</label>
                {isLogin && <a href="#" className="text-xs text-primary hover:text-primary/80 transition-colors">Forgot?</a>}
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <input 
                  required
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-black/20 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm font-medium">
                {errorMsg}
              </div>
            )}

            <button 
              type="submit"
              disabled={isPending}
              className="w-full py-3.5 mt-4 rounded-xl font-semibold bg-primary text-primary-foreground flex items-center justify-center gap-2 shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : (isLogin ? "Sign In" : "Register")}
              {!isPending && <ArrowRight className="w-5 h-5" />}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-muted-foreground">
            {isLogin ? "Don't have access?" : "Already registered?"}{" "}
            <button 
              type="button"
              onClick={() => setIsLogin(!isLogin)} 
              className="text-primary font-medium hover:underline focus:outline-none"
            >
              {isLogin ? "Request access" : "Sign in"}
            </button>
          </p>
        </div>
      </div>

      {/* Right side background image */}
      <div className="hidden lg:block w-1/2 relative bg-black">
        <img 
          src={`${import.meta.env.BASE_URL}images/auth-bg.png`} 
          alt="Kodagu Mountains" 
          className="absolute inset-0 w-full h-full object-cover opacity-80 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-card to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
        
        <div className="absolute bottom-12 left-12 right-12 glass-panel p-6 rounded-2xl">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-destructive/20 border border-destructive/30 flex items-center justify-center shrink-0">
              <Activity className="w-6 h-6 text-destructive animate-pulse" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">System Status: Active Monitoring</h3>
              <p className="text-white/60 text-sm mt-1">Currently tracking 14 high-risk zones across the Kodagu district. Network latency: 12ms.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
