import { Link, useLocation } from "wouter";
import { useGetCurrentUser, useLogoutUser } from "@workspace/api-client-react";
import { Activity, Map, UploadCloud, Bell, LogOut, Home, Menu, X, Megaphone } from "lucide-react";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export function Navbar() {
  const [location, setLocation] = useLocation();
  const { data: user } = useGetCurrentUser();
  const { mutate: logout } = useLogoutUser({
    mutation: {
      onSuccess: () => setLocation("/login")
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!user) return null;

  const isOfficial = (user as any).role === "official";

  const navLinks = [
    { name: "Dashboard", href: "/", icon: Home },
    { name: "Live Map", href: "/map", icon: Map },
    { name: "Risk Predictor", href: "/upload", icon: UploadCloud },
    { name: "Alerts", href: "/alerts", icon: Bell },
    ...(isOfficial ? [{ name: "Broadcast", href: "/broadcast", icon: Megaphone, official: true }] : []),
  ];

  return (
    <>
      <nav className="sticky top-0 z-50 w-full border-b border-white/5 bg-background/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 text-primary border border-primary/20">
                <Activity className="w-6 h-6" />
              </div>
              <span className="font-display font-bold text-xl tracking-tight text-white hidden sm:block">
                Kodagu<span className="text-primary">EWS</span>
              </span>
            </div>

            {/* Desktop Nav */}
            <div className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => {
                const isActive = location === link.href;
                const Icon = link.icon;
                const isOfficialLink = (link as any).official;
                return (
                  <Link
                    key={link.name}
                    href={link.href}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200",
                      isOfficialLink
                        ? isActive
                          ? "bg-amber-400/20 text-amber-300 border border-amber-400/30 shadow-sm"
                          : "text-amber-400/70 hover:bg-amber-400/10 hover:text-amber-300 border border-transparent"
                        : isActive
                          ? "bg-white/10 text-white shadow-sm"
                          : "text-muted-foreground hover:bg-white/5 hover:text-white"
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {link.name}
                  </Link>
                );
              })}
            </div>

            <div className="hidden md:flex items-center gap-4">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/10 bg-black/20">
                <div className={`w-2 h-2 rounded-full animate-pulse ${(user as any).role === 'official' ? 'bg-amber-400' : 'bg-primary'}`} />
                <span className="text-xs font-medium text-muted-foreground">{user.name}</span>
                {(user as any).role === 'official' && (
                  <span className="text-xs font-bold text-amber-400 border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 rounded-md">OFFICIAL</span>
                )}
              </div>
              <button
                onClick={() => logout()}
                className="p-2 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                title="Logout"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>

            {/* Mobile menu button */}
            <div className="md:hidden flex items-center">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg text-muted-foreground hover:bg-white/10 hover:text-white transition-colors"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Nav */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="md:hidden border-b border-white/5 bg-card overflow-hidden"
          >
            <div className="px-4 py-4 flex flex-col gap-2">
              {navLinks.map((link) => {
                const isActive = location === link.href;
                const Icon = link.icon;
                return (
                  <Link
                    key={link.name}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium transition-all",
                      isActive 
                        ? "bg-primary/10 text-primary border border-primary/20" 
                        : "text-muted-foreground hover:bg-white/5"
                    )}
                  >
                    <Icon className="w-5 h-5" />
                    {link.name}
                  </Link>
                );
              })}
              <div className="h-px bg-white/5 my-2" />
              <button
                onClick={() => logout()}
                className="flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium text-destructive hover:bg-destructive/10 transition-colors text-left"
              >
                <LogOut className="w-5 h-5" />
                Logout ({user.name})
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
