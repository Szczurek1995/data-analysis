import { readFileSync } from "node:fs";
import { applicationDefault, cert, getApps, initializeApp, type ServiceAccount } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

export function firebaseAdmin() {
  const config = useRuntimeConfig();
  const projectId = config.public.firebase.projectId;
  if (!projectId) throw createError({ statusCode: 503, statusMessage: "Firebase is not configured" });
  const emulator = String(config.public.firebase.useEmulators) === "true";
  if (emulator) {
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
    process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
  }
  const app = getApps().find((app) => app.name === "data-analysis") ?? initializeApp({
    projectId,
    ...(emulator ? {} : {
      credential: config.firebaseServiceAccountPath
        ? cert(JSON.parse(readFileSync(config.firebaseServiceAccountPath, "utf8")) as ServiceAccount)
        : applicationDefault(),
    }),
  }, "data-analysis");
  return { auth: getAuth(app), db: getFirestore(app) };
}
