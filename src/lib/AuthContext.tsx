import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { 
  User, 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut as firebaseSignOut, 
  signInAnonymously 
} from "firebase/auth";
import { 
  doc, 
  getDoc, 
  setDoc, 
  serverTimestamp 
} from "firebase/firestore";
import { auth, db, googleProvider, handleFirestoreError, OperationType } from "./firebase";

interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  isGuest?: boolean;
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  loginWithGoogle: () => Promise<void>;
  loginAsGuest: (name: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Sync authentication state with Firebase
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      try {
        if (fbUser) {
          // Check if this is an anonymous firebase guest
          const isAnonymous = fbUser.isAnonymous;
          const userDocRef = doc(db, "users", fbUser.uid);
          let userProfileSnap;
          
          try {
            userProfileSnap = await getDoc(userDocRef);
          } catch (e) {
            console.warn("Permission restricted, trying server sync...");
          }

          if (userProfileSnap && userProfileSnap.exists()) {
            const data = userProfileSnap.data();
            setUser({
              uid: fbUser.uid,
              email: fbUser.email || (isAnonymous ? `${data.displayName || 'Guest'}@guest.local` : "guest@mail.com"),
              displayName: data.displayName || fbUser.displayName || "Agent",
              photoURL: fbUser.photoURL || null,
              isGuest: isAnonymous,
            });
          } else {
            // Document doesn't exist, create it if we have info
            const displayName = fbUser.displayName || (isAnonymous ? "Guest Agent" : "Friday Agent");
            const email = fbUser.email || (isAnonymous ? `${fbUser.uid.substring(0, 5)}@guest.local` : "guest@mail.com");
            
            const newProfile = {
              uid: fbUser.uid,
              email: email,
              displayName: displayName,
              photoURL: fbUser.photoURL || null,
              createdAt: serverTimestamp()
            };

            try {
              await setDoc(userDocRef, newProfile);
            } catch (err) {
              console.error("Failed to write profile, might be rules constraint:", err);
            }

            setUser({
              uid: fbUser.uid,
              email: email,
              displayName: displayName,
              photoURL: fbUser.photoURL || null,
              isGuest: isAnonymous,
            });
          }
        } else {
          // No user, check if we have custom local session backup
          const cachedSession = localStorage.getItem("friday_sandbox_session");
          if (cachedSession) {
            setUser(JSON.parse(cachedSession));
          } else {
            setUser(null);
          }
        }
      } catch (err) {
        console.error("Auth state synchronization failure:", err);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const loginWithGoogle = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        const u = result.user;
        const userDocRef = doc(db, "users", u.uid);
        
        // Register doc
        try {
          await setDoc(userDocRef, {
            uid: u.uid,
            email: u.email || "",
            displayName: u.displayName || "Agent",
            photoURL: u.photoURL || null,
            createdAt: serverTimestamp()
          });
        } catch (e) {
          // If already exists or blocked by write schema, try an update
          console.warn("Google direct profile register fallback", e);
        }
      }
    } catch (error) {
      console.error("Google authentication failed:", error);
      throw error;
    }
  };

  const loginAsGuest = async (name: string) => {
    const formattedName = name.trim() || "Handsome Guest";
    try {
      // Create native secure anonymous Firebase credentials so Firestore matches on request.auth.uid!
      const cred = await signInAnonymously(auth);
      if (cred.user) {
        const u = cred.user;
        const userDocRef = doc(db, "users", u.uid);

        try {
          await setDoc(userDocRef, {
            uid: u.uid,
            email: `${u.uid.substring(0, 6)}@guest.local`,
            displayName: formattedName,
            photoURL: null,
            createdAt: serverTimestamp()
          });
        } catch (err) {
          console.error("Could not record guest Firestore profile info:", err);
        }

        const guestProfile: AppUser = {
          uid: u.uid,
          email: `${u.uid.substring(0, 6)}@guest.local`,
          displayName: formattedName,
          photoURL: null,
          isGuest: true
        };

        setUser(guestProfile);
        localStorage.setItem("friday_sandbox_session", JSON.stringify(guestProfile));
      }
    } catch (error) {
      console.warn("Direct Auth blocked or offline. Registering local sandbox credentials.", error);
      // Perfect Sandbox mode fallback for offline/isolated states
      const mockUid = "guest-" + Date.now() + "-" + Math.floor(Math.random() * 100);
      const customProfile: AppUser = {
        uid: mockUid,
        email: `${mockUid.substring(0, 10)}@sandbox.local`,
        displayName: formattedName,
        photoURL: null,
        isGuest: true
      };
      
      setUser(customProfile);
      localStorage.setItem("friday_sandbox_session", JSON.stringify(customProfile));
    }
  };

  const logout = async () => {
    try {
      localStorage.removeItem("friday_sandbox_session");
      await firebaseSignOut(auth);
    } catch (e) {
      console.warn("Firebase signout error:", e);
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, loginWithGoogle, loginAsGuest, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be called inside AuthProvider");
  }
  return context;
}
