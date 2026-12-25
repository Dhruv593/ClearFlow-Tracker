import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

interface FirebaseAppletConfig {
  projectId?: string;
  appId?: string;
  apiKey?: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

function cleanEnv(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
}

/**
 * Optionally load local firebase-applet-config.json when present (AI Studio preview).
 * Using import.meta.glob keeps Vercel/GitHub builds green when firebase-applet-config.json
 * is excluded via .gitignore and configuration is supplied through VITE_FIREBASE_* env vars.
 */
const localConfigModules = import.meta.glob<FirebaseAppletConfig>(
  '../../firebase-applet-config.json',
  { eager: true, import: 'default' }
);
const localConfig: FirebaseAppletConfig =
  localConfigModules['../../firebase-applet-config.json'] ?? {};

const firebaseConfig = {
  apiKey: cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY) || cleanEnv(localConfig.apiKey),
  authDomain: cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN) || cleanEnv(localConfig.authDomain),
  projectId: cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID) || cleanEnv(localConfig.projectId),
  storageBucket:
    cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET) || cleanEnv(localConfig.storageBucket),
  messagingSenderId:
    cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID) ||
    cleanEnv(localConfig.messagingSenderId),
  appId: cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID) || cleanEnv(localConfig.appId),
};

const rawDatabaseId =
  cleanEnv(import.meta.env.VITE_FIREBASE_DATABASE_ID) || cleanEnv(localConfig.firestoreDatabaseId);
const customDatabaseId =
  !rawDatabaseId || rawDatabaseId.toLowerCase() === 'default' || rawDatabaseId === '(default)'
    ? undefined
    : rawDatabaseId;

if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.authDomain) {
  console.error(
    'Firebase configuration is missing. Set VITE_FIREBASE_* environment variables in your host (e.g., Vercel) or provide a local firebase-applet-config.json.'
  );
}

const app = initializeApp(firebaseConfig);

/**
 * Initialize Firestore with:
 * - Named database ID when configured (e.g. AI Studio Enterprise DB), or default DB for standard projects
 * - Auto-detect long polling so mobile/proxy networks never get stuck offline on WebChannel
 * - IndexedDB persistent local cache with graceful fallback to memory cache
 */
function createFirestore() {
  const persistentSettings = {
    experimentalAutoDetectLongPolling: true,
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  };

  try {
    return customDatabaseId
      ? initializeFirestore(app, persistentSettings, customDatabaseId)
      : initializeFirestore(app, persistentSettings);
  } catch (err) {
    console.warn('Persistent Firestore cache unavailable; falling back to memory cache.', err);
    const memorySettings = {
      experimentalAutoDetectLongPolling: true,
      localCache: memoryLocalCache(),
    };
    return customDatabaseId
      ? initializeFirestore(app, memorySettings, customDatabaseId)
      : initializeFirestore(app, memorySettings);
  }
}

export const db = createFirestore();

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_METADATA = {
  projectId: firebaseConfig.projectId,
  databaseId: customDatabaseId ?? '(default)',
} as const;

let connectionTested = false;

export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration or network connection.');
    }
  }
}

void testFirestoreConnection();
