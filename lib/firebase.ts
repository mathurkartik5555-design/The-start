import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { getFirestore, collection, doc, setDoc, getDocs, deleteDoc, query, orderBy, Firestore } from 'firebase/firestore';
import { WatchlistItem } from './types';

// Read config from auto-generated config file or fallbacks
let firebaseConfig: Record<string, string> = {
  projectId: "hazel-ceremony-5rmnt",
  appId: "1:545479990188:web:d6f573b5137b556e4f7809",
  apiKey: "AIzaSyApERSaxbdux20NUrlC8ju6aNLjxD39Rzo",
  authDomain: "hazel-ceremony-5rmnt.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-financialist-b7ff6293-3d16-4e41-9bc2-8505ec4fb180",
  storageBucket: "hazel-ceremony-5rmnt.firebasestorage.app",
};

try {
  const appletConfig = require('../firebase-applet-config.json');
  firebaseConfig = { ...firebaseConfig, ...appletConfig };
} catch {
  // Use fallback values
}

let app: FirebaseApp;
let auth: ReturnType<typeof getAuth>;
let db: Firestore;

if (typeof window !== 'undefined') {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(app);
  // Support custom firestoreDatabaseId if specified
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  db = databaseId && databaseId !== '(default)' ? getFirestore(app, databaseId) : getFirestore(app);
}

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export { app, auth, db, googleProvider, signInWithPopup, signOut, onAuthStateChanged };
export type { User };

// Firestore Watchlist Helpers
const LOCAL_STORAGE_KEY = 'financialist_local_watchlist_v1';

export async function saveToWatchlist(user: User | null, item: Omit<WatchlistItem, 'id'>): Promise<string> {
  const itemId = `${item.ticker.toUpperCase()}`;
  const fullItem: WatchlistItem = {
    ...item,
    id: itemId,
  };

  if (user && db) {
    try {
      const userWatchlistRef = doc(db, 'users', user.uid, 'watchlists', itemId);
      await setDoc(userWatchlistRef, fullItem, { merge: true });
      return itemId;
    } catch (e) {
      console.warn('Failed to save to Firestore, saving locally:', e);
    }
  }

  // Local fallback
  if (typeof window !== 'undefined') {
    const list = getLocalWatchlist();
    const filtered = list.filter((i) => i.id !== itemId);
    const updated = [fullItem, ...filtered];
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
  }
  return itemId;
}

export async function removeFromWatchlist(user: User | null, itemId: string): Promise<void> {
  if (user && db) {
    try {
      const userWatchlistRef = doc(db, 'users', user.uid, 'watchlists', itemId);
      await deleteDoc(userWatchlistRef);
    } catch (e) {
      console.warn('Failed to delete from Firestore, deleting locally:', e);
    }
  }

  if (typeof window !== 'undefined') {
    const list = getLocalWatchlist();
    const updated = list.filter((i) => i.id !== itemId);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
  }
}

export async function fetchWatchlist(user: User | null): Promise<WatchlistItem[]> {
  if (user && db) {
    try {
      const colRef = collection(db, 'users', user.uid, 'watchlists');
      const q = query(colRef, orderBy('addedAt', 'desc'));
      const snapshot = await getDocs(q);
      const items: WatchlistItem[] = [];
      snapshot.forEach((d) => {
        items.push(d.data() as WatchlistItem);
      });
      if (items.length > 0) {
        return items;
      }
    } catch (e) {
      console.warn('Failed to fetch from Firestore, reading locally:', e);
    }
  }

  return getLocalWatchlist();
}

export function getLocalWatchlist(): WatchlistItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
