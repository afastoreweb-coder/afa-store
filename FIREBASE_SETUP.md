# Firebase Authentication setup

1. `npm install` (adds the `firebase` package that was added to package.json).
2. Firebase Console > Project settings > General > Your apps > add a **Web app**. Copy its config into `.env.local`
   (see `.env.example`: `VITE_FIREBASE_API_KEY`, `..._AUTH_DOMAIN`, `..._PROJECT_ID`, `..._APP_ID`). These are public client values, not secrets.
3. Authentication > Sign-in method: enable **Email/Password** and **Google**. **Apple** also needs an Apple Developer
   Services ID, Team ID and key (Firebase's Apple provider page walks through it).
4. Authentication > Settings > Authorized domains: add your live domain (`localhost` is there by default).
5. Authentication > Templates: edit the password-reset and email-verification emails (sender name, language, reset URL).

Until step 2 is done the login/sign-up pages show "Sign-in is not set up yet" instead of pretending to work.
Google and Apple sign-in are untested until their providers are enabled and tried with a real account.

Not wired yet (backend phase): saving first name / last name / phone to a Supabase profile row keyed by the Firebase UID
(`src/lib/profileStore.ts`), and the newsletter subscription call (`onSubscribe` prop of `NewsletterSection`).
