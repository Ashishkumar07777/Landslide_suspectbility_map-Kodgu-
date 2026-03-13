import { Navbar } from "./Navbar";
import { ReactNode } from "react";
import { motion } from "framer-motion";
import { useGetCurrentUser } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";

interface AppLayoutProps {
  children: ReactNode;
  loginPaths?: string[];
}

export function AppLayout({ children, loginPaths = ["/login"] }: AppLayoutProps) {
  const [location] = useLocation();
  const isLoginPage = loginPaths.some((p) => location === p);

  const { data: user, isLoading, isError } = useGetCurrentUser({
    query: {
      retry: false,
      staleTime: 30000,
    }
  });

  useEffect(() => {
    if (!isLoading && isError && !isLoginPage) {
      window.location.href = "/login";
    }
  }, [isLoading, isError, isLoginPage]);

  if (isLoading && !isLoginPage) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center text-primary">
        <div className="relative flex items-center justify-center">
          <div className="absolute w-32 h-32 border-2 border-primary/20 rounded-full animate-ping" />
          <div className="absolute w-24 h-24 border-2 border-primary/40 rounded-full animate-pulse" />
          <Loader2 className="w-10 h-10 animate-spin text-primary" />
        </div>
        <p className="mt-8 font-display text-lg animate-pulse text-muted-foreground">Initializing Systems...</p>
      </div>
    );
  }

  if (!isLoading && isError && !isLoginPage) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col relative overflow-hidden">
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-primary/5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-accent/5 blur-[120px] pointer-events-none" />

      {!isLoginPage && user && <Navbar />}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 z-10">
        <motion.div
          key={location}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="h-full"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
