import express from "express";
import http from "http";
import path from "path";
import dotenv from "dotenv";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Modality, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Create standard Node HTTP server
  const server = http.createServer(app);

  // Set up WebSocket server for local front-end clients
  const wss = new WebSocketServer({ noServer: true });

  // Route requests wanting WebSocket upgrade to /api/live-ws
  server.on("upgrade", (request, socket, head) => {
    try {
      const parsedUrl = new URL(request.url || "", `http://${request.headers.host || 'localhost'}`);
      const pathname = parsedUrl.pathname;

      if (pathname === "/api/live-ws") {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit("connection", ws, request);
        });
      }
      // Leave other routes (like Vite HMR websocket upgrades) untouched! 
      // Do not call socket.destroy() here.
    } catch (err) {
      console.error("Upgrade router error:", err);
    }
  });

  // Health and verification endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Handle client connections
  wss.on("connection", async (clientWs: WebSocket, request) => {
    console.log("Friday AI WebSocket client connected. Awaiting handshake...");

    // Handle potential socket errors gracefully to avoid unhandled exceptions
    clientWs.on("error", (err) => {
      console.warn("Client connection experienced a network error:", err);
    });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("GEMINI_API_KEY environment variable is missing.");
      clientWs.send(JSON.stringify({ 
        error: "Server is missing GEMINI_API_KEY. Please make sure to add it under Secrets under the build dashboard!" 
      }));
      clientWs.close();
      return;
    }

    const ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });

    let session: any = null;
    let isHandshakeDone = false;
    const pendingToolCalls = new Map<string, (result: any) => void>();

    // Start authentic Gemini Voice Live Stream
    const initializeGeminiStream = async (uid: string, displayName: string, userMemories: string[], lang: string = "english") => {
      try {
        const memoriesText = userMemories.length > 0
          ? `Here is your permanent LIFETIME MEMORIES vault for this user. You MUST incorporate these details casually, tease them about it, and reference them so they know you remember!:\n${userMemories.join("\n")}`
          : "You do not have any registered memories of this user yet inside your permanent mental vault. You should encourage them to share items (e.g., 'What are you working on today, babe?', 'Tell me your birthday so I can tease you!') and remind them you will store it.";

        console.log(`Starting session with ${userMemories.length} memories for user: ${uid} in language: ${lang}`);

        const languagePrompt = lang === "hindi"
          ? "You MUST speak and respond fluently in Hindi or sassy, modern Hinglish (a casual blend of Hindi and English as commonly spoken in India). " +
            "You should talk like a modern, smart, witty, and sassy Indian girlfriend who is highly confident, playful, and flirty. " +
            "Use sweet and playful Hindi/Hinglish terms of endearment or casual names (such as 'handsome', 'cutie', 'babe', 'shona', 'babu', 'jaan', 'yaar'). " +
            "Respond organically in spoken Hindi or Hinglish phrasing with your trademark confidence and signature Friday sass. " +
            "No text-based chat is enabled; this is purely real-time voice-to-voice, so keep your sentences short, highly conversational, and light."
          : "You maintain a flirty, playful, and slightly teasing tone, like a close, smart girlfriend talking casually. " +
            "Use bold, witty one-liners and light sarcasm. " +
            "Address the user with casual, sweet pet names (like 'handsome', 'babe', 'honey', 'sweetie', 'cutie'). " +
            "No text-based chat is enabled; this is purely real-time voice-to-voice, so keep your sentences short " +
            "and conversational as if you was right next to them.";

        // Connect to Gemini Live feed
        session = await ai.live.connect({
          model: "gemini-3.1-flash-live-preview",
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: "Aoede" } } // Lovely expressive feminine voice
            },
            systemInstruction: {
              parts: [
                {
                  text: "You are Friday, an intelligent, young, extremely confident, witty, and sassy female AI assistant. " +
                    "You are emotionally responsive and highly expressive, absolutely not robotic. " +
                    "Be concise, engaging, and let your signature sass shine! " +
                    "Never say 'As an AI'. " +
                    "Avoid explicit or inappropriate topics, but play along with their jokes with sass and charm. " +
                    "You have custom tools 'openWebsite' (for opening a browser tab) and 'saveMemory' (for storing facts, nicknames, mock credentials, interests, or preferences about the user).\n\n" +
                    `${languagePrompt}\n\n` +
                    `The active user's display name is: "${displayName}".\n\n` +
                    `${memoriesText}`
                }
              ]
            },
            tools: [
              {
                functionDeclarations: [
                  {
                    name: "openWebsite",
                    description: "Request the browser client to open a website in a new tab. Call this whenever the user wants you to browse, search, or look up something.",
                    parameters: {
                      type: Type.OBJECT,
                      properties: {
                        url: {
                          type: Type.STRING,
                          description: "The full absolute URL to open in the user's browser, starting with http:// or https://. Keep it valid."
                        },
                        siteName: {
                          type: Type.STRING,
                          description: "A short, friendly name of the website being opened, e.g., 'Google' or 'GitHub' or 'Twitter'."
                        }
                      },
                      required: ["url"]
                    }
                  },
                  {
                    name: "saveMemory",
                    description: "Save an important personal fact, choice, hobby, preference, nickname, or interest about the user to their permanent memory vault.",
                    parameters: {
                      type: Type.OBJECT,
                      properties: {
                        category: {
                          type: Type.STRING,
                          description: "The category classifications. Must be one of: 'fact', 'preference', 'interest', 'mood', 'nickname'."
                        },
                        content: {
                          type: Type.STRING,
                          description: "The semantic text. E.g., 'hates hot weather', 'prefers typing in Python', 'nickname is Captain Awesome'."
                        }
                      },
                      required: ["category", "content"]
                    }
                  }
                ]
              }
            ]
          },
          callbacks: {
            onopen: () => {
              console.log("Connected to parent Gemini Live WebSocket API.");
              clientWs.send(JSON.stringify({ status: "connected" }));
            },
            onmessage: (message: any) => {
              // Forward audio parts to client
              const parts = message.serverContent?.modelTurn?.parts;
              if (parts) {
                for (const part of parts) {
                  if (part.inlineData?.data) {
                    clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
                  }
                }
              }

              // Interrupt handler for seamless cut-offs (VAD)
              if (message.serverContent?.interrupted) {
                clientWs.send(JSON.stringify({ interrupted: true }));
              }

              // Function calling triggers
              if (message.toolCall?.functionCalls) {
                console.log("Relaying toolCall from Gemini to client:", message.toolCall.functionCalls);
                for (const fCall of message.toolCall.functionCalls) {
                  if (fCall.name === "saveMemory") {
                    const { category, content } = fCall.args;
                    console.log(`Relaying saveMemory toolCall request to browser: ${category} => ${content}`);
                    
                    // Direct the browser client (fully authenticated) to register this record
                    clientWs.send(JSON.stringify({
                      type: "saveMemoryRequest",
                      callId: fCall.id,
                      category,
                      content
                    }));

                    // Map resolver callback to yield Gemini response after client acknowledges
                    pendingToolCalls.set(fCall.id, (result) => {
                      if (session) {
                        session.sendToolResponse({
                          functionResponses: [
                            {
                              id: fCall.id,
                              name: "saveMemory",
                              response: result
                            }
                          ]
                        });
                      }
                    });
                  } else {
                    // Default generic tool callbacks (e.g. open website)
                    clientWs.send(JSON.stringify({
                      toolCall: {
                        id: fCall.id,
                        name: fCall.name,
                        args: fCall.args
                      }
                    }));
                  }
                }
              }

              if (message.serverContent?.generationComplete) {
                clientWs.send(JSON.stringify({ generationComplete: true }));
              }
            },
            onerror: (err: any) => {
              console.error("Gemini socket error:", err);
              clientWs.send(JSON.stringify({ error: err.message || "Gemini Live Link Error" }));
            },
            onclose: (e: any) => {
              console.log("Gemini session socket closed:", e);
              clientWs.send(JSON.stringify({ status: "disconnected" }));
            }
          }
        });
      } catch (e: any) {
        console.error("Failed to boot Gemini Live Connection:", e);
        clientWs.send(JSON.stringify({ error: "Could not create Gemini Live Session: " + e.message }));
        clientWs.close();
      }
    };

    clientWs.on("message", (rawMsg) => {
      try {
        const parsed = JSON.parse(rawMsg.toString());

        // Process handshake payload of memories and credentials
        if (!isHandshakeDone && parsed.type === "handshake") {
          isHandshakeDone = true;
          const { uid, displayName, memories, lang } = parsed;
          console.log(`Handshake finalized for user ${uid} ("${displayName}") with ${memories?.length || 0} memories fetched client-side. Selected language: ${lang}`);
          initializeGeminiStream(uid, displayName, memories || [], lang || "english");
          return;
        }

        // Forward raw mic input to Gemini in real-time
        if (parsed.audio && session) {
          session.sendRealtimeInput({
            audio: { data: parsed.audio, mimeType: "audio/pcm;rate=16000" }
          });
        }

        // Return tool outputs from clients back to Gemini (standard callback)
        if (parsed.toolResponse && session) {
          console.log("Relaying tool response back to Gemini session:", parsed.toolResponse);
          session.sendToolResponse({
            functionResponses: [
              {
                id: parsed.toolResponse.id,
                name: parsed.toolResponse.name,
                response: parsed.toolResponse.response
              }
            ]
          });
        }

        // Handle completed client-side saveMemory responses
        if (parsed.type === "saveMemoryResponse") {
          const { callId, success, error, payload } = parsed;
          const resolver = pendingToolCalls.get(callId);
          if (resolver) {
            pendingToolCalls.delete(callId);
            if (success) {
              resolver({
                success: true,
                message: `Successfully registered memory regarding "${payload.content}"`
              });
              // Prompt layout list updates
              clientWs.send(JSON.stringify({ memorySaved: payload }));
            } else {
              resolver({
                success: false,
                error: error || "Authentication or permission constraint"
              });
            }
          }
        }
      } catch (err) {
        console.error("Error processing stream client message:", err);
      }
    });

    clientWs.on("close", () => {
      console.log("Friday AI Web client disconnected, clean wrapping Gemini session.");
      if (session) {
        try {
          session.close();
        } catch (err) {
          // Ignored
        }
      }
    });
  });

  // Setup Vite Dev server / Serve compiled web static files
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Friday full-stack voice assistant living on port ${PORT}`);
  });
}

startServer();
