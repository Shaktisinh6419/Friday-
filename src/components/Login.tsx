import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Sparkles, ArrowRight, ShieldCheck, Cpu, KeyRound, AlertTriangle } from "lucide-react";
import { useAuth } from "../lib/AuthContext";

export function Login() {
  const { loginWithGoogle, loginAsGuest } = useAuth();
  const [guestName, setGuestName] = useState("");
  const [isSubmitGuest, setIsSubmitGuest] = useState(false);
  const [isLoadingGoogle, setIsLoadingGoogle] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleGoogleSubmit = async () => {
    setIsLoadingGoogle(true);
    setAuthError(null);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      console.error(err);
      setAuthError(
        err.message?.includes("popup") 
          ? "The login pop-up was blocked or cancelled. Try using the secure Sandbox Agent option!" 
          : "Could not authenticate. Please try using Sandbox Agent instead."
      );
    } finally {
      setIsLoadingGoogle(false);
    }
  };

  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim()) return;
    setIsSubmitGuest(true);
    setAuthError(null);
    try {
      await loginAsGuest(guestName);
    } catch (err: any) {
      console.error(err);
      setAuthError("Failed to initialize sandbox credentials.");
    } finally {
      setIsSubmitGuest(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#020202] text-zinc-100 p-6 relative overflow-hidden select-none">
      {/* High-tech matrix layout */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(168,85,247,0.1),transparent_70%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(168,85,247,0.03),rgba(59,130,246,0.01),rgba(236,72,153,0.03))] bg-[size:100%_4px,3px_100%] opacity-40 pointer-events-none" />

      {/* Futuristic geometric circles */}
      <div className="absolute top-1/4 left-1/4 w-[450px] h-[450px] rounded-full bg-purple-500/5 blur-[120px] pointer-events-none animate-pulse-slow" />
      <div className="absolute bottom-1/4 right-1/4 w-[450px] h-[450px] rounded-full bg-indigo-500/5 blur-[125px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="max-w-md w-full relative z-10"
      >
        <div className="bg-zinc-950/80 border border-zinc-900 rounded-2xl p-8 backdrop-blur-md shadow-2xl relative overflow-hidden">
          {/* Accent neon strip */}
          <div className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 shadow-[0_0_10px_rgba(168,85,247,0.4)]" />

          {/* Futuristic branding header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 mb-4 shadow-[0_0_15px_rgba(168,85,247,0.15)]">
              <Cpu className="w-6 h-6 animate-pulse" />
            </div>
            
            <h1 className="font-display font-bold text-3xl tracking-tight text-white uppercase">
              FRIDAY{" "}
              <span className="text-transparent bg-gradient-to-r from-pink-400 to-indigo-400 bg-clip-text">
                INTELLIGENCE
              </span>
            </h1>
            <p className="font-mono text-[9px] tracking-[0.25em] text-zinc-500 uppercase mt-1">
              SYSTEM GATEWAY // V3.1
            </p>
          </div>

          {/* Error panel */}
          <AnimatePresence mode="wait">
            {authError && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[11px] flex gap-2 font-mono items-center leading-4"
              >
                <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                <span>{authError}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="space-y-6">
            {/* GOOGLE SIGN-IN GATEWAY */}
            <div>
              <button
                id="google-login-btn"
                onClick={handleGoogleSubmit}
                disabled={isLoadingGoogle || isSubmitGuest}
                className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl border border-zinc-800 bg-zinc-950 font-mono text-xs font-bold text-zinc-300 hover:text-white hover:bg-zinc-900/60 transition-all cursor-pointer relative overflow-hidden group outline-none"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-pink-500/5 to-indigo-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                {isLoadingGoogle ? (
                  <span className="w-4 h-4 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="currentColor"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="currentColor"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                )}
                <span>Interlock Secure Google Link</span>
              </button>
            </div>

            {/* SEPARATOR */}
            <div className="relative flex items-center justify-center my-2">
              <div className="absolute inset-x-0 h-[1px] bg-zinc-900" />
              <span className="relative px-3 bg-[#0d0d0d] font-mono text-[9px] text-zinc-600 tracking-widest uppercase">
                OR INTERRUPT
              </span>
            </div>

            {/* SECURE GUEST REGISTRY */}
            <form onSubmit={handleGuestSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block font-mono text-[9px] tracking-wider text-zinc-500 uppercase">
                  ENTER GUEST DISPLAY_NAME
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 font-mono text-xs">
                    $
                  </span>
                  <input
                    id="guest-name-input"
                    type="text"
                    required
                    value={guestName}
                    onChange={(e) => {
                      if (e.target.value.length <= 40) {
                        setGuestName(e.target.value);
                      }
                    }}
                    placeholder="Enter agent custom name..."
                    className="w-full pl-8 pr-4 py-3 rounded-xl border border-zinc-900 bg-zinc-950/50 font-mono text-xs text-white placeholder-zinc-700 outline-none focus:border-purple-500/50 focus:bg-zinc-950/80 transition-all font-bold"
                  />
                </div>
              </div>

              <button
                id="sandbox-login-btn"
                type="submit"
                disabled={isLoadingGoogle || isSubmitGuest || !guestName.trim()}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-purple-600 hover:from-purple-500 to-indigo-600 hover:to-indigo-500 font-mono text-xs font-bold text-white shadow-[0_4px_15px_rgba(168,85,247,0.3)] hover:shadow-[0_4px_25px_rgba(168,85,247,0.5)] transition-all cursor-pointer outline-none relative group"
              >
                <span>Initialize Sandbox Agent</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </form>
          </div>
        </div>

        {/* Security parameters note */}
        <div className="mt-4 flex items-center justify-center gap-2 text-center text-[10px] font-mono text-zinc-600">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>ZERO-TRUST SECURE TRANSACTION // AES-256 LAYERED ENDPOINT</span>
        </div>
      </motion.div>
    </div>
  );
}
