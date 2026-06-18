import React from "react";
import { Sparkles, Radio, LogOut, User as UserIcon } from "lucide-react";
import { ConnectionState, AssistantState } from "../types";
import { useAuth } from "../lib/AuthContext";

interface HeaderProps {
  connectionState: ConnectionState;
  assistantState: AssistantState;
}

export const Header: React.FC<HeaderProps> = ({ connectionState, assistantState }) => {
  const { user, logout } = useAuth();

  const getStatusText = () => {
    if (connectionState === "disconnected") return "Disconnected";
    if (connectionState === "connecting") return "Connecting Live API...";
    if (connectionState === "error") return "System Error";
    if (assistantState === "listening") return "Friday is Listening...";
    if (assistantState === "speaking") return "Friday is Replying...";
    if (assistantState === "idle") return "Friday is ready";
    return "Online";
  };

  const getStatusColor = () => {
    switch (connectionState) {
      case "connected":
        if (assistantState === "listening") return "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]";
        if (assistantState === "speaking") return "bg-pink-400 shadow-[0_0_8px_rgba(244,114,182,0.5)]";
        return "bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.5)]";
      case "connecting":
        return "bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.5)] animate-pulse";
      case "error":
        return "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)] animate-pulse";
      default:
        return "bg-zinc-600 shadow-[0_0_5px_rgba(113,113,122,0.5)]";
    }
  };

  return (
    <header className="w-full flex flex-col sm:flex-row items-center justify-between py-6 px-10 gap-4 border-b border-zinc-950/20 bg-gradient-to-b from-zinc-950/50 to-transparent z-40 select-none">
      {/* Branding */}
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-pink-500 via-purple-500 to-indigo-500 p-[1.5px] shadow-lg shadow-purple-900/10">
          <div className="w-full h-full rounded-[10px] bg-zinc-950 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-purple-300 animate-pulse" />
          </div>
        </div>
        <div className="flex flex-col">
          <h1 className="text-sm font-bold tracking-[0.25em] text-zinc-100 font-sans uppercase leading-none">
            Friday
          </h1>
          <span className="text-[9px] font-mono tracking-wider text-zinc-500 uppercase mt-1">
            Voice-to-Voice AI
          </span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Network / Connection Pill */}
        <div className="flex items-center gap-3 py-1.5 px-3 rounded-full bg-zinc-900/50 border border-zinc-800/40 text-xs font-mono font-medium">
          <Radio className={`w-3.5 h-3.5 text-zinc-400 ${connectionState === "connected" ? "animate-pulse" : ""}`} />
          <span className="text-zinc-300 tracking-wide text-[10px]">
            {getStatusText()}
          </span>
          <span className={`w-2 h-2 rounded-full transition-all duration-500 ${getStatusColor()}`} />
        </div>

        {/* User profile module and logout */}
        {user && (
          <div className="flex items-center gap-2.5 pl-3 border-l border-zinc-900">
            <div className="flex flex-col items-end hidden xs:flex">
              <span className="text-xs font-medium text-zinc-200">{user.displayName}</span>
              <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest leading-none mt-0.5">
                {user.isGuest ? "Sandbox Agent" : "Verified Host"}
              </span>
            </div>
            
            <div className="w-8 h-8 rounded-full border border-zinc-800 bg-zinc-950 flex items-center justify-center text-xs font-bold text-zinc-400 uppercase shadow-inner" title={user.displayName}>
              {user.photoURL ? (
                <img referrerPolicy="no-referrer" src={user.photoURL} alt={user.displayName} className="w-full h-full rounded-full object-cover" />
              ) : (
                <span>{user.displayName.substring(0, 2)}</span>
              )}
            </div>

            <button
              id="logout-btn"
              onClick={logout}
              className="p-2 rounded-lg border border-zinc-900 bg-zinc-950 text-zinc-500 hover:text-rose-400 hover:border-rose-500/10 transition-all cursor-pointer outline-none"
              title="Terminate Auth Link"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};

