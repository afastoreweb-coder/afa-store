import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'

/**
 * Returns the Firebase Auth instance when the public web-app configuration
 * is present. Keeping this nullable allows the app to render before Firebase
 * has been configured, as expected by AuthContext and authService.
 */
let firebaseApp: FirebaseApp | null = null
let firebaseAuth: Auth | null = null

function getFirebaseConfig() {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim()
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim()
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim()
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim()

  if (!apiKey || !authDomain || !projectId || !appId) return null

  return {
    apiKey,
    authDomain,
    projectId,
    appId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
  }
}

export function getFirebaseAuth(): Auth | null {
  const config = getFirebaseConfig()
  if (!config) return null

  if (!firebaseApp) {
    firebaseApp = getApps().length ? getApp() : initializeApp(config)
  }

  if (!firebaseAuth) {
    firebaseAuth = getAuth(firebaseApp)
  }

  return firebaseAuth
}
