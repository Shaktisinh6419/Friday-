import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Terminal, Globe, ExternalLink, ShieldCheck, HelpCircle } from "lucide-react";
import { AssistantState, ToolCallRecord } from "../types";

interface SassyConsoleProps {
  state: AssistantState;
  toolCalls: ToolCallRecord[];
}

export const SassyConsole: React.FC<SassyConsoleProps> = ({ state, toolCalls }) => {
  const [currentQuote, setCurrentQuote] = useState("");

  const sassyQuotes: Record<AssistantState, string[]> = {
    disconnected: [
      "I'm sleeping, honey. Turn on the power, will you?",
      "Need a real assistant? Just press the button.",
      "Quiet here. Too quiet.",
      "Waiting for my wake-up call, handsome."
    ],
    connecting: [
      "Waking up... try to hold your horses.",
      "Spinning up the sass processors...",
      "Connecting to the mothership. Warm up your questions.",
      "Just checking myself in the mirror. Ready in a sec!"
    ],
    idle: [
      "Alright, sweetheart, I'm listening. Make it good.",
      "Bored. Say something brilliant.",
      "Ask me to open Google, GitHub, or whatever your heart desires.",
      "I'm here. Don't make me wait too long.",
      "Go ahead, say something nice. I might even sass you back."
    ],
    listening: [
      "Mm-hmm, tell me everything.",
      "Speak up, doll, I'm all ears.",
      "Listening intensely. Try not to mumble.",
      "Yeah? Spill the details."
    ],
    speaking: [
      "Friday is speaking, so keep quiet and take notes.",
      "Listen closely, babe, I don't repeat myself often.",
      "Educating you on the finer details of life...",
      "Do you love the sound of my voice as much as I do?"
    ]
  };

  // Change quotes periodically or on state change
  useEffect(() => {
    const quotes = sassyQuotes[state];
    const randomIndex = Math.floor(Math.random() * quotes.length);
    setCurrentQuote(quotes[randomIndex]);

    if (state === "idle" || state === "disconnected") {
      const interval = setInterval(() => {
        const freshQuotes = sassyQuotes[state];
        const nextIndex = Math.floor(Math.random() * freshQuotes.length);
        setCurrentQuote(freshQuotes[nextIndex]);
      }, 7000);
      return () => clearInterval(interval);
    }
  }, [state]);

  return (
    <div className="w-full max-w-xl mx-auto bg-zinc-950/60 backdrop-blur-xl border border-zinc-800/80 rounded-2xl overflow-hidden shadow-2xl flex flex-col mt-6 select-none">
      {/* Console Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-900 bg-zinc-900/40 text-xs font-mono text-zinc-400">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-purple-400 animate-pulse" />
          <span className="font-semibold text-zinc-300">FRIDAY // COGNITIVE_LOGS</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${
            state === "disconnected" ? "bg-zinc-600 shadow-[0_0_8px_rgba(113,113,122,0.5)]" :
            state === "connecting" ? "bg-cyan-500 animate-ping shadow-[0_0_8px_rgba(6,182,212,0.5)]" :
            state === "listening" ? "bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" :
            state === "speaking" ? "bg-pink-500 shadow-[0_0_8px_rgba(236,72,153,0.5)]" :
            "bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)]"
          }`} />
          <span className="uppercase text-[10px] tracking-wider text-zinc-400">{state}</span>
        </div>
      </div>

      {/* Main Console Body */}
      <div className="p-5 flex-1 flex flex-col justify-between min-h-[140px] text-center">
        {/* Sassy Quote Box */}
        <div className="flex-1 flex items-center justify-center py-4">
          <AnimatePresence mode="wait">
            <motion.p
              key={currentQuote}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className={`text-base font-medium px-4 leading-relaxed ${
                state === "disconnected" ? "text-zinc-500 italic" :
                state === "connecting" ? "text-cyan-300" :
                state === "listening" ? "text-emerald-300 italic" :
                state === "speaking" ? "text-pink-300 text-lg" :
                "text-indigo-300 font-sans"
              }`}
            >
              &ldquo;{currentQuote}&rdquo;
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Live System Feedback */}
        <div className="text-[10px] uppercase tracking-widest font-mono text-zinc-500 mt-2 border-t border-zinc-900/80 pt-3">
          Voice Engine: <span className="text-zinc-400">PCM16 16kHz IN // 24kHz OUT</span>
        </div>
      </div>

      {/* Tool Calls History section */}
      {toolCalls.length > 0 && (
        <div className="border-t border-zinc-900 bg-zinc-950/90 py-3.5 px-4 max-h-[130px] overflow-y-auto">
          <div className="text-[10px] font-mono font-bold tracking-widest text-zinc-400 mb-2 uppercase flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-indigo-400" />
            Active Browsing Triggers
          </div>
          <div className="space-y-2">
            <AnimatePresence initial={false}>
              {toolCalls.map((call) => (
                <motion.div
                  key={call.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center justify-between p-2 rounded bg-zinc-900/40 border border-zinc-800 text-xs font-mono"
                >
                  <div className="flex items-center gap-2 truncate max-w-[70%]">
                    <span className="text-pink-400 font-semibold">Friday</span>
                    <span className="text-zinc-500">opened</span>
                    <a
                      href={call.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-300 underline hover:text-indigo-200 truncate flex items-center gap-1"
                    >
                      {call.siteName || "Website"}
                      <ExternalLink className="w-3 h-3 inline flex-shrink-0" />
                    </a>
                  </div>
                  
                  <div>
                    {call.status === "opened" ? (
                      <span className="text-emerald-400 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-emerald-400" /> Opened!
                      </span>
                    ) : (
                      <button
                        onClick={() => {
                          window.open(call.url, "_blank");
                          call.status = "opened";
                        }}
                        className="text-amber-300 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 hover:bg-amber-500/20 flex items-center gap-1 cursor-pointer transition"
                        title="Click here if browser pop-up blocker intercepted the auto-open."
                      >
                        <HelpCircle className="w-3 h-3" /> Blocked? Open manual
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}
    </div>
  );
};
