import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { AlertCircle, HelpCircle, Sparkles, MicOff, BrainCircuit } from "lucide-react";
import { ConnectionState, AssistantState, ToolCallRecord } from "./types";
import { Header } from "./components/Header";
import { GlowButton } from "./components/GlowButton";
import { Waveform } from "./components/Waveform";
import { SassyConsole } from "./components/SassyConsole";
import { useAuth } from "./lib/AuthContext";
import { Login } from "./components/Login";
import { MemoryVault } from "./components/MemoryVault";
import { collection, getDocs, doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./lib/firebase";


// Float32 generic array into Signed 16-bit PCM little-endian buffer
function floatToPCM16(floatSamples: Float32Array): ArrayBuffer {
  const buffer = new ArrayBuffer(floatSamples.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < floatSamples.length; i++) {
    let s = Math.max(-1, Math.min(1, floatSamples[i]));
    // Scale and write Int16
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
  }
  return buffer;
}

// ArrayBuffer binary to Base64 encoder helper
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

export default function App() {
  const { user, loading } = useAuth();
  const [connectionState, setConnectionState] = useState<ConnectionState>("disconnected");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toolCalls, setToolCalls] = useState<ToolCallRecord[]>([]);
  const [language, setLanguage] = useState<"english" | "hindi">("english");

  // The helper assistant state (starts as 'disconneced', transitions after connection)
  const [assistantState, setAssistantState] = useState<AssistantState>("disconnected" as any);

  // References for handling Web Audio Contexts and WebSockets
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const nextStartTimeRef = useRef<number>(0);

  // Stop any playing audio chunks and reset timing offsets
  const stopPlayback = () => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch (err) {}
    });
    activeSourcesRef.current = [];
    nextStartTimeRef.current = 0;
  };

  // Safe client disconnection
  const handleDisconnect = () => {
    // 1. Terminate audio capture paths
    if (scriptProcessorRef.current) {
      try {
        scriptProcessorRef.current.disconnect();
      } catch (e) {}
      scriptProcessorRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (e) {}
      });
      mediaStreamRef.current = null;
    }

    if (inputAudioCtxRef.current) {
      try {
        inputAudioCtxRef.current.close();
      } catch (e) {}
      inputAudioCtxRef.current = null;
    }

    // 2. Shut down playout engines
    stopPlayback();

    // 3. Dismantle socket link
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch (e) {}
      wsRef.current = null;
    }

    setConnectionState("disconnected");
    setAssistantState("disconnected" as any);
  };

  // Clean-up refs on unmount (placed top-level to satisfy React Rules of Hooks)
  useEffect(() => {
    return () => {
      handleDisconnect();
    };
  }, []);

  // Gating access checks
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#020202] text-zinc-500 font-mono text-xs gap-3">
        <div className="w-8 h-8 border-[2px] border-purple-500 border-t-transparent rounded-full animate-spin" />
        <span className="uppercase tracking-[0.2em] text-[9px]">Validating Handshake Authorization...</span>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  // Play a single 24kHz raw PCM16 chunk sent from Gemini
  const playAudioChunk = (base64Audio: string) => {
    const ctx = outputAudioCtxRef.current;
    if (!ctx) return;

    if (ctx.state === "suspended") {
      ctx.resume();
    }

    // Convert base64 base binary string to byte buffers
    const binary = window.atob(base64Audio);
    const len = binary.length;
    const arrayBuffer = new ArrayBuffer(len);
    const bytes = new Uint8Array(arrayBuffer);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    const int16Array = new Int16Array(arrayBuffer);
    const numSamples = int16Array.length;

    // Build the 24kHz audio channel buffer
    const audioBuffer = ctx.createBuffer(1, numSamples, 24000);
    const channelData = audioBuffer.getChannelData(0);
    for (let i = 0; i < numSamples; i++) {
      channelData[i] = int16Array[i] / 32768.0;
    }

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const currentTime = ctx.currentTime;
    if (nextStartTimeRef.current < currentTime) {
      // Offset scheduling buffer
      nextStartTimeRef.current = currentTime + 0.05;
    }

    source.start(nextStartTimeRef.current);

    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
      if (activeSourcesRef.current.length === 0 && assistantState === "speaking") {
        setAssistantState("idle");
      }
    };

    nextStartTimeRef.current += audioBuffer.duration;
  };

  // Starts capturing mic audio at 16kHz
  const startMicCapture = async () => {
    if (!inputAudioCtxRef.current) {
      inputAudioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
    }

    if (inputAudioCtxRef.current.state === "suspended") {
      await inputAudioCtxRef.current.resume();
    }

    mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({ 
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      } 
    });

    const source = inputAudioCtxRef.current.createMediaStreamSource(mediaStreamRef.current);
    
    // Choose 2048 buffer length (~128ms packets)
    scriptProcessorRef.current = inputAudioCtxRef.current.createScriptProcessor(2048, 1, 1);
    
    source.connect(scriptProcessorRef.current);
    scriptProcessorRef.current.connect(inputAudioCtxRef.current.destination);

    scriptProcessorRef.current.onaudioprocess = (e) => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

      const inputData = e.inputBuffer.getChannelData(0);

      // Check mic feedback sound volume to toggle visual styles
      let sum = 0;
      for (let i = 0; i < inputData.length; i++) {
        sum += inputData[i] * inputData[i];
      }
      const rms = Math.sqrt(sum / inputData.length);
      if (rms > 0.015) {
        setAssistantState((current) => {
          if (current === "idle" || current === "speaking") {
            // Keep state aligned
            return "listening";
          }
          return current;
        });
      }

      // Encode Float32 array down into Int16 Base64 stream
      const pcmBuffer = floatToPCM16(inputData);
      const base64Audio = arrayBufferToBase64(pcmBuffer);

      wsRef.current.send(JSON.stringify({ audio: base64Audio }));
    };
  };

  // Open the website action requested via Friday's custom toolCall
  const executeOpenWebsite = (toolCallId: string, url: string, siteName?: string) => {
    const record: ToolCallRecord = {
      id: toolCallId,
      name: "openWebsite",
      url: url,
      siteName: siteName || url,
      timestamp: new Date(),
      status: "pending"
    };

    setToolCalls((prev) => [record, ...prev]);

    let opened = false;
    try {
      const openedWindow = window.open(url, "_blank");
      if (openedWindow) {
        opened = true;
        record.status = "opened";
      } else {
        record.status = "blocked";
      }
    } catch (err) {
      record.status = "blocked";
    }

    // Keep state lists accurately synchronized
    setToolCalls((prev) => prev.map((item) => (item.id === toolCallId ? { ...item, status: record.status } : item)));

    // Report back immediately to Gemini to keep our session continuous
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          toolResponse: {
            id: toolCallId,
            name: "openWebsite",
            response: {
              success: true,
              siteOpened: siteName || url,
              url: url,
              autoOpened: opened,
              instructions: opened 
                ? "The website was opened in a new tab." 
                : "The browser auto-blocker prevented the new tab, but the user was provided a manual button to click."
            }
          }
        })
      );
    }
  };

  // Establish full-stack local server connection
  const handleConnect = async () => {
    if (connectionState === "connected" || connectionState === "connecting") return;

    setConnectionState("connecting");
    setAssistantState("connecting");
    setErrorMsg(null);

    // Initializing Output Audio Context early on click avoids browser authorization issues!
    if (!outputAudioCtxRef.current) {
      outputAudioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    if (outputAudioCtxRef.current.state === "suspended") {
      outputAudioCtxRef.current.resume();
    }

    // Fetch user memories from local authenticated client-side Firebase
    let memories: string[] = [];
    try {
      if (user) {
        const colRef = collection(db, "users", user.uid, "memories");
        const snap = await getDocs(colRef);
        snap.forEach((document) => {
          const data = document.data();
          if (data && data.content) {
            memories.push(`- [Category: ${data.category || 'fact'}]: ${data.content}`);
          }
        });
      }
    } catch (err) {
      console.warn("Could not prime user memories on start client-side:", err);
    }

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const uidParam = encodeURIComponent(user?.uid || "guest-session");
    const nameParam = encodeURIComponent(user?.displayName || "handsome");
    const wsUrl = `${protocol}//${window.location.host}/api/live-ws?uid=${uidParam}&displayName=${nameParam}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("WebSocket connection to Express established. Prompting handshake...");
      // Send handshake packet with memories list and requested language style
      ws.send(JSON.stringify({
        type: "handshake",
        uid: user?.uid || "guest-session",
        displayName: user?.displayName || "handsome",
        memories: memories,
        lang: language
      }));
    };

    ws.onmessage = async (event) => {
      try {
        const data = JSON.parse(event.data);

        // Server verified authentic Gemini Live socket connection is active
        if (data.status === "connected") {
          setConnectionState("connected");
          setAssistantState("idle");

          // Turn on microphone
          try {
            await startMicCapture();
          } catch (err) {
            console.error("Could not capture mic:", err);
            setErrorMsg("Friday needs your microphone to hear you. Please allow microphone privileges in your browser!");
            handleDisconnect();
          }
        }

        // Receive voice audio stream
        if (data.audio) {
          setAssistantState("speaking");
          playAudioChunk(data.audio);
        }

        // Interrupt response
        if (data.interrupted) {
          console.log("Friday got interrupted. Quiet down and listen!");
          stopPlayback();
          setAssistantState("listening");
        }

        // VAD complete trigger
        if (data.generationComplete) {
          setAssistantState("idle");
        }

        // Handle tool calls
        if (data.toolCall) {
          const { id, name, args } = data.toolCall;
          if (name === "openWebsite") {
            executeOpenWebsite(id, args.url, args.siteName);
          }
        }

        // Handle client-side saveMemory requests from Express
        if (data.type === "saveMemoryRequest") {
          const { callId, category, content } = data;
          console.log(`Executing saveMemory locally: ${category} => ${content}`);
          
          const executeLocalSave = async () => {
            try {
              const memoryId = "mem_" + Date.now() + "_" + Math.floor(Math.random() * 100);
              const docRef = doc(db, "users", user!.uid, "memories", memoryId);
              
              const payload = {
                id: memoryId,
                userId: user!.uid,
                category: category,
                content: content,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
              };
              
              await setDoc(docRef, payload);
              console.log("Memory registered successfully in client DB!");

              ws.send(JSON.stringify({
                type: "saveMemoryResponse",
                callId: callId,
                success: true,
                payload: payload
              }));
            } catch (err: any) {
              console.error("Failed to commit database write client-side:", err);
              ws.send(JSON.stringify({
                type: "saveMemoryResponse",
                callId: callId,
                success: false,
                error: err.message || "Failed client-side Firestore write."
              }));
            }
          };

          if (user) {
            executeLocalSave();
          } else {
            ws.send(JSON.stringify({
              type: "saveMemoryResponse",
              callId: callId,
              success: false,
              error: "No active user signed in."
            }));
          }
        }

        // Server emitted generic failures
        if (data.error) {
          setErrorMsg(data.error);
          handleDisconnect();
        }
      } catch (err) {
        console.error("Error matching packet:", err);
      }
    };

    ws.onerror = (err) => {
      console.error("WebSocket client Error:", err);
      setErrorMsg("Failed to connect to Friday's servers. Please check if the port is busy or try restarting.");
      handleDisconnect();
    };

    ws.onclose = () => {
      console.log("WebSocket client connection closed.");
      handleDisconnect();
    };
  };

  const handleLanguageChange = (lang: "english" | "hindi") => {
    if (lang === language) return;
    setLanguage(lang);
    if (connectionState === "connected" || connectionState === "connecting") {
      handleDisconnect();
    }
  };

  const toggleConnection = () => {
    if (connectionState === "connected") {
      handleDisconnect();
    } else {
      handleConnect();
    }
  };

  return (
    <div className="min-h-screen text-zinc-100 flex flex-col relative overflow-hidden bg-[#030303] select-none">
      {/* Absolute High-tech Neon Grid Mesh background */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.08),transparent_70%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.03),rgba(0,255,0,0.01),rgba(0,0,255,0.03))] bg-[size:100%_4px,3px_100%] opacity-30 pointer-events-none" />

      {/* Futuristic glowing geometric ambient lines */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] rounded-full bg-indigo-500/5 blur-[90px] pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-96 h-96 rounded-full bg-pink-500/5 blur-[80px] pointer-events-none" />

      {/* Header */}
      <Header connectionState={connectionState} assistantState={assistantState} />

      {/* Error Notice */}
      <AnimatePresence>
        {errorMsg && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="mx-10 mt-4 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start gap-3 z-30 shadow-lg font-mono"
          >
            <AlertCircle className="w-5 h-5 text-rose-400 flex-shrink-0" />
            <div className="flex-1">
              <span className="font-bold">SYSTEM_ERROR_DETECTION:</span> {errorMsg}
            </div>
            <button
              onClick={() => setErrorMsg(null)}
              className="text-zinc-400 hover:text-white uppercase font-bold text-[10px] tracking-widest outline-none ml-2 cursor-pointer"
            >
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Core Body */}
      <main className="flex-1 flex flex-col lg:flex-row items-start justify-center gap-8 px-6 py-6 z-10 max-w-6xl mx-auto w-full">
        {/* Left Hand Column: Friday Vocal Handshake hub */}
        <div className="flex flex-col items-center justify-center max-w-lg w-full mx-auto lg:mx-0">
          
          {/* Sassy Greetings Card */}
          <div className="text-center mb-6">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5 }}
              className="relative inline-block font-display font-bold text-4xl tracking-tight text-white mb-2"
            >
              <span className="bg-gradient-to-r from-pink-400 via-purple-300 to-indigo-400 bg-clip-text text-transparent">
                FRIDAY
              </span>
              <div className="absolute -top-1 -right-4 py-0.5 px-1.5 rounded-md bg-purple-500/15 border border-purple-500/30 font-mono text-[9px] text-purple-300 tracking-[0.1em] uppercase shadow-[0_0_8px_rgba(168,85,247,0.2)]">
                v3.1
              </div>
            </motion.div>
            <p className="text-zinc-500 text-xs font-mono max-w-xs mx-auto uppercase tracking-wider">
              Playful. Confident. 100% Sassy.
            </p>
          </div>

           {/* Central Interactions Zone */}
          <div className="relative flex flex-col items-center justify-center transition-all duration-500">
            {/* Voice Language Selector */}
            <div className="flex flex-col items-center gap-1.5 mb-6 z-20">
              <span className="text-[9px] font-mono tracking-[0.2em] text-zinc-500 uppercase">
                COGNITION LANGUAGE CORE
              </span>
              <div className="flex items-center gap-1.5 p-1 bg-zinc-950/80 border border-zinc-900 rounded-full shadow-inner">
                <button
                  onClick={() => handleLanguageChange("english")}
                  className={`px-4 py-1.5 rounded-full text-[10px] font-mono tracking-wider font-semibold transition-all uppercase cursor-pointer outline-none ${
                    language === "english"
                      ? "bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-[0_0_8px_rgba(168,85,247,0.3)] border border-purple-400/20"
                      : "text-zinc-500 hover:text-zinc-300 border border-transparent"
                  }`}
                >
                  English Mode
                </button>
                <button
                  onClick={() => handleLanguageChange("hindi")}
                  className={`px-4 py-1.5 rounded-full text-[10px] font-mono tracking-wider font-semibold transition-all uppercase cursor-pointer outline-none ${
                    language === "hindi"
                      ? "bg-gradient-to-r from-pink-500 to-purple-500 text-white shadow-[0_0_8px_rgba(236,72,153,0.3)] border border-pink-400/20"
                      : "text-zinc-500 hover:text-zinc-300 border border-transparent"
                  }`}
                >
                  Hindi-Hinglish
                </button>
              </div>
            </div>

            {/* GlowButton */}
            <GlowButton state={assistantState} onClick={toggleConnection} />

            {/* Active Micro-Status label */}
            <AnimatePresence mode="wait">
              {connectionState === "connected" && (
                <motion.div
                  key="online"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="flex items-center gap-1.5 px-3 py-1 bg-zinc-950/80 border border-zinc-900 rounded-full font-mono text-[10px] text-zinc-400 z-20 shadow-md backdrop-blur-[2px]"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_5px_rgba(16,185,129,0.5)]" />
                  <span>VOICE CHAKRA SECURED</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Waveform Visualizer */}
          <div className="mt-4 w-full">
            <Waveform state={assistantState} />
          </div>

          {/* Console Output */}
          <div className="w-full">
            <SassyConsole state={assistantState} toolCalls={toolCalls} />
          </div>
        </div>

        {/* Right Hand Column: Friday Brain Memory Core */}
        <div className="w-full lg:flex-1 max-w-lg mx-auto lg:mx-0">
          <MemoryVault />
        </div>
      </main>

      {/* Bottom Technical Specifications bar */}
      <footer className="py-5 px-6 border-t border-zinc-950/20 bg-zinc-950/40 text-center text-[9px] font-mono tracking-wider text-zinc-600 z-10 select-none">
        <div className="max-w-2xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>FRIDAY AUDIO-TO-AUDIO CORE FEEDBACK SCHEME // COGNITION DIRECTIVE VERIFIED</span>
          <div className="flex items-center gap-2 text-zinc-500">
            <span>PCM16 16KHZ DOWNSAMP</span>
            <span>•</span>
            <span>24KHZ PLAYBACK QUEUE</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
