import type { FirebaseOptions } from 'firebase/app';

/** Keep delayed sign-ins and sign-outs ordered across account changes. */
export function createAuthQueue() {
  let previous: Promise<unknown> = Promise.resolve();
  return function serializeAuth<T>(operation: () => Promise<T>): Promise<T> {
    const result = previous.catch(() => {}).then(operation);
    previous = result;
    return result;
  };
}

export async function connectFirebaseSession(config: FirebaseOptions & { useEmulators: boolean | string }, isCurrent: () => boolean, serialize: ReturnType<typeof createAuthQueue>) {
  if (!config.projectId || !config.apiKey || !config.appId) throw new Error('Complete the Firebase configuration in your .env file.');
  const [{ initializeApp, getApps }, authSdk, firestoreSdk] = await Promise.all([
    import('firebase/app'), import('firebase/auth'), import('firebase/firestore'),
  ]);
  if (!isCurrent()) return null;
  const existing = getApps().find(app => app.name === 'data-analysis-client');
  const app = existing ?? initializeApp(config, 'data-analysis-client');
  const auth = authSdk.getAuth(app), db = firestoreSdk.getFirestore(app);
  if (!existing && String(config.useEmulators) === 'true') {
    authSdk.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    firestoreSdk.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  const session = await $fetch<{ uid: string; token: string }>('/api/firebase/token', { method: 'POST', retry: 0 });
  if (!isCurrent()) return null;
  await serialize(async () => {
    if (!isCurrent()) return;
    await authSdk.setPersistence(auth, authSdk.inMemoryPersistence);
    if (!isCurrent()) return;
    await authSdk.signInWithCustomToken(auth, session.token);
    if (!isCurrent()) await authSdk.signOut(auth);
  });
  return isCurrent() ? { uid: session.uid, auth, db, authSdk, firestoreSdk } : null;
}
