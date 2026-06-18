import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Mic, Power, Loader2, Sparkles, Volume2 } from "lucide-react";
import { AssistantState } from "../types";

interface GlowButtonProps {
  state: AssistantState;
  onClick: () => void;
}

export const GlowButton: React.FC<GlowButtonProps> = ({ state, onClick }) => {
  // Color presets based on state
  const getGlowColors = () => {
    switch (state) {
      case "connecting":
        return "from-cyan-500 to-blue-600 shadow-[0_0_30px_rgba(6,182,212,0.5)] border-cyan-400";
      case "listening":
        return "from-emerald-500 to-teal-600 shadow-[0_0_40px_rgba(16,185,129,0.6)] border-emerald-400";
      case "speaking":
        return "from-pink-500 to-rose-600 shadow-[0_0_50px_rgba(236,72,153,0.7)] border-pink-400";
      case "idle":
        return "from-indigo-500 to-purple-600 shadow-[0_0_35px_rgba(99,102,241,0.5)] border-indigo-400";
      default: // disconnected
        return "from-zinc-800 to-zinc-900 shadow-[0_0_15px_rgba(0,0,0,0.5)] border-zinc-700 hover:border-purple-500 hover:shadow-[0_0_20px_rgba(168,85,247,0.3)]";
    }
  };

  return (
    <div className="relative flex items-center justify-center h-80 w-80 select-none">
      {/* Background Decorative Rings */}
      <AnimatePresence>
        {state !== "idle" && (
          <>
            {/* Outer Ring 1 */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ 
                scale: [1, 1.4, 1],
                opacity: [0.15, 0.4, 0.15],
                rotate: 360
              }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{
                duration: 4,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className={`absolute inset-0 rounded-full border border-dashed opacity-25 ${
                state === "listening" ? "border-emerald-500" :
                state === "speaking" ? "border-pink-500" :
                state === "connecting" ? "border-cyan-500" : "border-indigo-500"
              }`}
            />

            {/* Inner Ring 2 Pulsing */}
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ 
                scale: state === "listening" ? [1, 1.25, 1] : state === "speaking" ? [1, 1.35, 1] : 1.1,
                opacity: state === "connecting" ? 0.2 : [0.2, 0.6, 0.2]
              }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{
                duration: state === "speaking" ? 1.5 : 2,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className={`absolute inset-4 rounded-full border-2 opacity-50 blur-[2px] ${
                state === "listening" ? "border-emerald-500 bg-emerald-500/5" :
                state === "speaking" ? "border-pink-500 bg-pink-500/5" :
                state === "connecting" ? "border-cyan-500 bg-cyan-500/5" : "border-indigo-500 bg-indigo-500/5"
              }`}
            />
          </>
        )}
      </AnimatePresence>

      {/* Main Core Button */}
      <motion.button
        id="friday-mic-power-trigger"
        onClick={onClick}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className={`relative z-10 flex flex-col items-center justify-center w-52 h-52 rounded-full border-2 bg-gradient-to-br text-white cursor-pointer transition-all duration-500 outline-none select-none ${getGlowColors()}`}
      >
        {/* Glow behind icon */}
        <div className="absolute inset-4 rounded-full bg-black/20 blur-md" />

        {/* Dynamic State Icon */}
        <div className="relative z-20 flex flex-col items-center">
          <AnimatePresence mode="wait">
            {state === "connecting" && (
              <motion.div
                key="connecting"
                initial={{ rotate: 0, scale: 0.8, opacity: 0 }}
                animate={{ rotate: 360, scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              >
                <Loader2 className="w-16 h-16 text-cyan-200" />
              </motion.div>
            )}

            {state === "listening" && (
              <motion.div
                key="listening"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: [1, 1.1, 1], opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                className="flex items-center justify-center"
              >
                <Mic className="w-16 h-16 text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]" />
              </motion.div>
            )}

            {state === "speaking" && (
              <motion.div
                key="speaking"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: [1, 1.15, 1], opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
              >
                <Volume2 className="w-16 h-16 text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.6)]" />
              </motion.div>
            )}

            {state === "idle" && (
              <motion.div
                key="idle"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                className="flex flex-col items-center justify-center text-center"
              >
                <Sparkles className="w-16 h-16 text-indigo-200 drop-shadow-[0_0_8px_rgba(255,255,255,0.3)] animate-pulse" />
              </motion.div>
            )}

            {state === "disconnected" && (
              <motion.div
                key="disconnected"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                className="flex flex-col items-center justify-center text-center"
              >
                <Power className="w-16 h-16 text-zinc-400 group-hover:text-purple-400 transition-colors" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Sub Label */}
          <span className="text-[10px] uppercase tracking-widest font-mono mt-3 opacity-80 min-h-[15px]">
            {state === "disconnected" && "Power On"}
            {state === "connecting" && "Wiring up..."}
            {state === "listening" && "Friday is Listening"}
            {state === "speaking" && "Friday is Speaking"}
            {state === "idle" && "Tap to Stop"}
          </span>
        </div>
      </motion.button>
    </div>
  );
};
