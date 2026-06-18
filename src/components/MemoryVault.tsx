import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  collection, 
  query, 
  onSnapshot, 
  deleteDoc, 
  doc, 
  setDoc,
  serverTimestamp,
  orderBy
} from "firebase/firestore";
import { 
  BrainCircuit, 
  Trash2, 
  Tag, 
  PlusCircle, 
  Sparkles, 
  CheckCircle2, 
  Eye, 
  ListRestart, 
  RefreshCw,
  Search,
  Filter
} from "lucide-react";
import { useAuth } from "../lib/AuthContext";
import { db, handleFirestoreError, OperationType } from "../lib/firebase";

interface Memory {
  id: string;
  userId: string;
  category: "fact" | "preference" | "interest" | "mood" | "nickname";
  content: string;
  createdAt: any;
  updatedAt: any;
}

const CATEGORY_COLORS: Record<string, { bg: string, text: string, border: string }> = {
  fact: { bg: "bg-blue-500/10", text: "text-blue-400", border: "border-blue-500/25" },
  preference: { bg: "bg-pink-500/10", text: "text-pink-400", border: "border-pink-500/25" },
  interest: { bg: "bg-emerald-500/10", text: "text-emerald-400", border: "border-emerald-500/25" },
  mood: { bg: "bg-amber-500/10", text: "text-amber-400", border: "border-amber-500/25" },
  nickname: { bg: "bg-purple-500/10", text: "text-purple-400", border: "border-purple-500/25" },
};

export function MemoryVault() {
  const { user } = useAuth();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  // Manual entry states
  const [isAdding, setIsAdding] = useState(false);
  const [newContent, setNewContent] = useState("");
  const [newCategory, setNewCategory] = useState<"fact" | "preference" | "interest" | "mood" | "nickname">("fact");
  const [isSaving, setIsSaving] = useState(false);

  // Load real-time memories from Firestore
  useEffect(() => {
    if (!user) return;

    setIsLoading(true);
    const memoriesPath = `users/${user.uid}/memories`;
    const colRef = collection(db, "users", user.uid, "memories");
    
    // Listen to real-time additions/deletions/updates
    const unsubscribe = onSnapshot(
      colRef,
      (snapshot) => {
        const loadedList: Memory[] = [];
        snapshot.forEach((document) => {
          const data = document.data();
          loadedList.push({
            id: document.id,
            userId: data.userId || user.uid,
            category: data.category || "fact",
            content: data.content || "",
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          });
        });
        
        // Sort helper locally by timestamp
        loadedList.sort((a, b) => {
          const tA = a.createdAt?.seconds || Date.now();
          const tB = b.createdAt?.seconds || Date.now();
          return tB - tA; // descending
        });

        setMemories(loadedList);
        setIsLoading(false);
        setErrorLocal(null);
      },
      (error) => {
        setIsLoading(false);
        try {
          handleFirestoreError(error, OperationType.LIST, memoriesPath);
        } catch (wrappedErr: any) {
          setErrorLocal("Database access locked. Ensure security rules match authorization parameters.");
        }
      }
    );

    return () => unsubscribe();
  }, [user]);

  // Handle manual memory injection
  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newContent.trim()) return;

    setIsSaving(true);
    setErrorLocal(null);
    const pathForWrite = `users/${user.uid}/memories`;

    try {
      const memoryId = "mem_" + Date.now() + "_" + Math.floor(Math.random() * 100);
      const memoryDocRef = doc(db, "users", user.uid, "memories", memoryId);
      
      const payload = {
        id: memoryId,
        userId: user.uid,
        category: newCategory,
        content: newContent.trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(memoryDocRef, payload);
      setNewContent("");
      setIsAdding(false);
    } catch (err: any) {
      console.error(err);
      try {
        handleFirestoreError(err, OperationType.WRITE, pathForWrite);
      } catch (wrappedErr: any) {
        setErrorLocal("Denied database operation. Strict Zero-Trust schema violated.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Handle deleting a memory
  const handleDeleteMemory = async (id: string) => {
    if (!user) return;
    const pathForDelete = `users/${user.uid}/memories/${id}`;
    
    try {
      const docRef = doc(db, "users", user.uid, "memories", id);
      await deleteDoc(docRef);
    } catch (err: any) {
      console.error(err);
      try {
        handleFirestoreError(err, OperationType.DELETE, pathForDelete);
      } catch (wrappedErr: any) {
        setErrorLocal("Could not execute deletion request.");
      }
    }
  };

  // Filter & Search logic
  const filteredMemories = memories.filter((mem) => {
    const matchesSearch = mem.content.toLowerCase().includes(searchQuery.toLowerCase()) || mem.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = activeFilter === "all" || mem.category === activeFilter;
    return matchesSearch && matchesFilter;
  });

  return (
    <div id="memory-vault-dashboard" className="w-full bg-[#050505] border border-zinc-900 rounded-2xl p-6 backdrop-blur-md shadow-xl flex flex-col gap-6 select-none relative overflow-hidden">
      {/* Glow line header layout */}
      <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-purple-500/20 via-pink-500/20 to-indigo-500/20" />
      
      {/* Title block */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-900 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-lg text-white uppercase tracking-tight">Friday's Memory Vault</h2>
            <p className="font-mono text-[9px] text-zinc-500 uppercase tracking-widest leading-none mt-1">LIFETIME CONTEXT QUANTUM SECURED</p>
          </div>
        </div>

        <button
          id="add-memory-toggle"
          onClick={() => setIsAdding(!isAdding)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono text-[10px] uppercase font-bold text-zinc-400 hover:text-white hover:border-purple-500/30 transition-all cursor-pointer outline-none shadow-md"
        >
          <PlusCircle className="w-3.5 h-3.5 text-purple-400" />
          <span>{isAdding ? "Collapse Console" : "Inject Context Record"}</span>
        </button>
      </div>

      {/* Adding Module Terminal */}
      <AnimatePresence>
        {isAdding && (
          <motion.form
            id="add-memory-form"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleAddMemory}
            className="p-4 rounded-xl bg-[#080808] border border-purple-500/10 space-y-4 overflow-hidden"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-1 space-y-1">
                <label className="block font-mono text-[9px] text-zinc-500 uppercase">Memory Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as any)}
                  className="w-full py-2 px-3 rounded-lg border border-zinc-900 bg-zinc-950 font-mono text-xs text-zinc-300 outline-none focus:border-purple-500/30 transition-all cursor-pointer"
                >
                  <option value="fact">Fact</option>
                  <option value="preference">Preference</option>
                  <option value="interest">Interest</option>
                  <option value="mood">Mood</option>
                  <option value="nickname">Nickname</option>
                </select>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="block font-mono text-[9px] text-zinc-500 uppercase">Semantic Content Statement</label>
                <input
                  type="text"
                  required
                  value={newContent}
                  onChange={(e) => {
                    if (e.target.value.length <= 150) {
                      setNewContent(e.target.value);
                    }
                  }}
                  placeholder="e.g., Prefers drinking hot teas on rainy days..."
                  className="w-full py-2 px-3 rounded-lg border border-zinc-900 bg-zinc-950 font-mono text-xs text-white placeholder-zinc-700 outline-none focus:border-purple-500/30 transition-all font-bold"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSaving || !newContent.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 font-mono text-xs font-bold text-white shadow-md hover:shadow-lg transition-all cursor-pointer"
              >
                {isSaving ? (
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>Register Context Statement</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Local Access Alerts */}
      <AnimatePresence>
        {errorLocal && (
          <motion.div
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            className="p-3 rounded-xl bg-orange-500/5 border border-orange-500/10 text-orange-400 font-mono text-[10px] uppercase tracking-wider flex gap-2 items-center"
          >
            <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{errorLocal}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filters and Search utilities */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="memory-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter memories through keywords..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-zinc-900 bg-zinc-950/40 font-mono text-xs text-white placeholder-zinc-700 outline-none focus:border-zinc-800 transition-all"
          />
        </div>

        {/* Filter Badges slider */}
        <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {["all", "fact", "preference", "interest", "mood", "nickname"].map((category) => (
            <button
              key={category}
              id={`filter-${category}`}
              onClick={() => setActiveFilter(category)}
              className={`px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase font-bold tracking-wider border transition-all cursor-pointer outline-none leading-none ${
                activeFilter === category
                  ? "bg-purple-600 border-purple-500 text-white shadow-sm"
                  : "bg-zinc-950 border-zinc-900 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/40"
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {/* Main Memory Records list */}
      <div className="relative min-h-[180px] max-h-[350px] overflow-y-auto pr-1 space-y-2.5">
        {isLoading ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-zinc-500 font-mono text-xs">
            <RefreshCw className="w-5 h-5 animate-spin text-purple-400" />
            <span className="uppercase tracking-widest text-[9px]">Analyzing neural archives...</span>
          </div>
        ) : filteredMemories.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 gap-2">
            <BrainCircuit className="w-8 h-8 text-zinc-800 animate-pulse" />
            <span className="font-mono text-[10px] text-zinc-600 uppercase tracking-widest">Permanent memory is empty</span>
            <span className="text-[10px] text-zinc-700 max-w-xs leading-4">
              Friday hasn't registered facts about you yet. Connect her voice line and tell her your hobbies or nickname, and she'll store them live!
            </span>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {filteredMemories.map((mem) => {
              const theme = CATEGORY_COLORS[mem.category] || CATEGORY_COLORS.fact;
              return (
                <motion.div
                  key={mem.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="p-3.5 rounded-xl bg-zinc-950/40 border border-zinc-900/50 hover:border-zinc-800/80 transition-colors flex items-start justify-between gap-4 relative group"
                >
                  <div className="flex-1 space-y-2">
                    {/* Badge Category */}
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[8px] font-mono font-bold tracking-widest uppercase leading-none bg-zinc-950">
                      <span className={`w-1 h-1 rounded-full ${theme.text} bg-current`} />
                      <span className="text-zinc-400">{mem.category}</span>
                    </div>

                    <p className="text-zinc-100 text-xs font-medium pl-1 leading-5">
                      {mem.content}
                    </p>
                  </div>

                  <button
                    id={`delete-memory-${mem.id}`}
                    onClick={() => handleDeleteMemory(mem.id)}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-2 rounded-lg hover:bg-rose-500/10 text-zinc-600 hover:text-rose-400 transition-all cursor-pointer outline-none"
                    title="Delete memory statement"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      {/* Footer Info line */}
      <div className="border-t border-zinc-900 pt-3 flex flex-col sm:flex-row items-center justify-between text-[9px] font-mono text-zinc-600 uppercase gap-2">
        <span>Active records synced: {memories.length} item(s)</span>
        <div className="flex items-center gap-1 cursor-help">
          <Eye className="w-3 h-3 text-zinc-500" />
          <span>Read during live voice handshake calls</span>
        </div>
      </div>
    </div>
  );
}
