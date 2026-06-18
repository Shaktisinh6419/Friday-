import React from "react";
import { motion } from "motion/react";
import { AssistantState } from "../types";

interface WaveformProps {
  state: AssistantState;
}

export const Waveform: React.FC<WaveformProps> = ({ state }) => {
  const bars = Array.from({ length: 15 }, (_, i) => i);

  // Determine heights and speed ranges based on states
  const getAnimationProps = (index: number) => {
    switch (state) {
      case "speaking":
        return {
          height: [10, Math.sin(index * 0.5) * 45 + 50, 10],
          transition: {
            duration: 0.6 + (index % 3) * 0.15,
            repeat: Infinity,
            ease: "easeInOut",
          },
          className: "bg-gradient-to-t from-pink-500 to-rose-400 shadow-[0_0_8px_rgba(236,72,153,0.5)]",
        };
      case "listening":
        return {
          height: [8, Math.cos(index * 0.8) * 20 + 25, 8],
          transition: {
            duration: 0.8 + (index % 2) * 0.2,
            repeat: Infinity,
            ease: "easeInOut",
          },
          className: "bg-gradient-to-t from-emerald-500 to-teal-400 shadow-[0_0_8px_rgba(16,185,129,0.4)]",
        };
      case "connecting":
        return {
          height: [12, 18, 12],
          transition: {
            duration: 1.5,
            repeat: Infinity,
            ease: "easeInOut",
            delay: index * 0.08,
          },
          className: "bg-gradient-to-t from-cyan-500 to-blue-400",
        };
      case "idle":
        return {
          height: [4, 10, 4],
          transition: {
            duration: 2,
            repeat: Infinity,
            ease: "easeInOut",
            delay: index * 0.1,
          },
          className: "bg-indigo-500/40",
        };
      default: // disconnected
        return {
          height: [4, 4, 4],
          transition: { duration: 1 },
          className: "bg-zinc-700/50",
        };
    }
  };

  return (
    <div className="flex items-center justify-center gap-[6px] h-24 px-6 w-full max-w-sm mx-auto">
      {bars.map((barIndex) => {
        const anim = getAnimationProps(barIndex);
        return (
          <motion.div
            key={barIndex}
            animate={{ height: anim.height }}
            transition={anim.transition}
            className={`w-[5px] rounded-full transition-colors duration-500 ${anim.className}`}
          />
        );
      })}
    </div>
  );
};
