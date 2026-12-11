import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigin = Deno.env.get("ADMIN_MANAGEMENT_ALLOWED_ORIGIN") ??
  "https://admin.afastore.lk";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const encoder = new TextEncoder();
const ITERATIONS = 310000;
const VERIFIED_MINUTES = 30;
const MAX_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

function sessionIdFromToken(token: string): string | null {
  try {
    const payload = JSON.parse(
      atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
    );

    return typeof payload.session_id === "string" ? payload.session_id : null;
  } catch {
    return null;
  }
}

function validPin(pin: unknown): pin is string {
  return typeof pin === "string" && /^\d{4}$/.test(pin);
}

function randomSalt() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

async function hashPin(pin: string, salt: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: Uint8Array.from(atob(salt), (c) => c.charCodeAt(0)),
      iterations: ITERATIONS,
      hash: "SHA-256",
    },
    key,
    256,
  );

  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;

  let diff = 0;

  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return diff === 0;
}

/**
 * Record an incorrect PIN attempt using the database RPC.
 * The database function controls the attempt counter and lockout.
 */
async function recordFailure(admin: any, userId: string) {
  const { data, error } = await admin.rpc(
    "admin_pin_record_failure",
    { p_user_id: userId },
  );

  if (error) throw error;

  const row = Array.isArray(data) ? data[0] : data;

  if (!row) {
    throw new Error("Could not record the PIN verification attempt.");
  }

  return {
    failedAttempts: Number(row.failed_attempts ?? 0),
    lockedUntil: row.locked_until as string | null,
  };
}

/**
 * Clear failed PIN attempts using the database RPC.
 */
async function clearFailures(admin: any, userId: string) {
  const { error } = await admin.rpc(
    "admin_pin_clear_failures",
    { p_user_id: userId },
  );

  if (error) throw error;
}

/**
 * Commit PIN setup, change or recovery atomically.
 * The database function also records the audit event and
 * saves the current session verification.
 */
async function commitPin(
  admin: any,
  userId: string,
  salt: string,
  pinHash: string,
  action: "setup" | "change" | "reset",
  sessionId: string,
  verifiedUntil: string,
) {
  const { error } = await admin.rpc("admin_pin_commit", {
    p_user_id: userId,
    p_pin_salt: salt,
    p_pin_hash: pinHash,
    p_action: action,
    p_session_id: sessionId,
    p_verified_until: verifiedUntil,
  });

  if (error) throw error;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!url || !anonKey || !serviceKey) {
    return json(
      { error: "PIN security is not configured on the server." },
      500,
    );
  }

  const authorization = req.headers.get("Authorization") ?? "";

  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";

  if (!token) {
    return json({ error: "Authentication required." }, 401);
  }

  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data: authData, error: authError } = await caller.auth.getUser();

  if (
    authError ||
    !authData.user ||
    authData.user.app_metadata?.role !== "admin"
  ) {
    return json({ error: "Administrator access required." }, 403);
  }

  const sessionId = sessionIdFromToken(token);

  if (!sessionId) {
    return json({
      error: "Could not validate the current login session. Sign in again.",
    }, 401);
  }

  const admin: any = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  try {
    const body = await req.json();
    const userId = authData.user.id;

    // ---------------------------------------------------------
    // STATUS
    // ---------------------------------------------------------

    if (body.action === "status") {
      const [
        { data: credential, error: credentialError },
        { data: verification, error: verificationError },
      ] = await Promise.all([
        admin
          .from("admin_pin_credentials")
          .select("user_id,locked_until")
          .eq("user_id", userId)
          .maybeSingle(),

        admin
          .from("admin_pin_verifications")
          .select("verified_until")
          .eq("user_id", userId)
          .eq("auth_session_id", sessionId)
          .gt("verified_until", new Date().toISOString())
          .maybeSingle(),
      ]);

      if (credentialError) throw credentialError;
      if (verificationError) throw verificationError;

      return json({
        pinConfigured: Boolean(credential),
        verified: Boolean(verification),
        lockedUntil: credential?.locked_until ?? null,
      });
    }

    // ---------------------------------------------------------
    // SETUP / CHANGE / RESET
    // ---------------------------------------------------------

    if (
      body.action === "setup" ||
      body.action === "change" ||
      body.action === "reset"
    ) {
      const action = body.action as "setup" | "change" | "reset";

      if (!validPin(body.pin)) {
        return json({
          error: "PIN must contain exactly four digits.",
        }, 400);
      }

      // Password re-verification for PIN recovery.
      if (action === "reset") {
        if (
          typeof body.currentPassword !== "string" ||
          !body.currentPassword
        ) {
          return json({
            error: "Enter your current account password to reset your PIN.",
          }, 400);
        }

        if (
          !authData.user.email ||
          !authData.user.email_confirmed_at
        ) {
          return json({
            error: "Your admin account does not have a verified email address.",
          }, 400);
        }

        const reauth = createClient(url, anonKey, {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        });

        const { data: reauthData, error: reauthError } = await reauth.auth
          .signInWithPassword({
            email: authData.user.email,
            password: body.currentPassword,
          });

        if (reauthError || reauthData.user?.id !== userId) {
          return json({
            error:
              "Account password verification failed. Your PIN was not changed.",
          }, 403);
        }
      }

      // First-time setup must never overwrite an existing PIN.
      if (action === "setup") {
        const { data: existing, error: existingError } = await admin
          .from("admin_pin_credentials")
          .select("user_id")
          .eq("user_id", userId)
          .maybeSingle();

        if (existingError) throw existingError;

        if (existing) {
          return json({
            error:
              "A PIN is already configured. Use Change PIN or Forgot PIN instead.",
          }, 409);
        }
      }

      // Verify the existing PIN before allowing a PIN change.
      if (action === "change") {
        if (!validPin(body.currentPin)) {
          return json({
            error: "Enter your current four-digit PIN.",
          }, 400);
        }

        const { data: row, error } = await admin
          .from("admin_pin_credentials")
          .select("pin_salt,pin_hash,failed_attempts,locked_until")
          .eq("user_id", userId)
          .maybeSingle();

        if (error) throw error;

        if (!row) {
          return json({
            error: "Set up your PIN before changing it.",
          }, 400);
        }

        if (
          row.locked_until &&
          new Date(row.locked_until).getTime() > Date.now()
        ) {
          return json({
            error: "PIN verification is temporarily locked. Try again later.",
          }, 429);
        }

        const currentHash = await hashPin(body.currentPin, row.pin_salt);

        if (!safeEqual(currentHash, row.pin_hash)) {
          const failure = await recordFailure(admin, userId);
          const locked = Boolean(
            failure.lockedUntil &&
              new Date(failure.lockedUntil).getTime() > Date.now(),
          );

          return json({
            error: locked
              ? "Too many incorrect attempts. PIN changes are locked for 15 minutes."
              : `Current PIN is incorrect. ${
                Math.max(0, MAX_ATTEMPTS - failure.failedAttempts)
              } attempt(s) remaining.`,
          }, locked ? 429 : 403);
        }
      }

      const salt = randomSalt();
      const pinHash = await hashPin(body.pin, salt);

      const verifiedUntil = new Date(
        Date.now() + VERIFIED_MINUTES * 60_000,
      ).toISOString();

      // One atomic database operation for the PIN, audit log
      // and current session verification.
      await commitPin(
        admin,
        userId,
        salt,
        pinHash,
        action,
        sessionId,
        verifiedUntil,
      );

      return json({
        verified: true,
        verifiedUntil,
        message: action === "setup"
          ? "PIN created successfully."
          : action === "reset"
          ? "PIN reset successfully."
          : "PIN changed successfully.",
      });
    }

    // ---------------------------------------------------------
    // VERIFY
    // ---------------------------------------------------------

    if (body.action === "verify") {
      if (!validPin(body.pin)) {
        return json({
          error: "Enter your four-digit PIN.",
        }, 400);
      }

      const { data: row, error } = await admin
        .from("admin_pin_credentials")
        .select("pin_salt,pin_hash,failed_attempts,locked_until")
        .eq("user_id", userId)
        .maybeSingle();

      if (error) throw error;

      if (!row) {
        return json({ error: "PIN_SETUP_REQUIRED" }, 409);
      }

      if (
        row.locked_until &&
        new Date(row.locked_until).getTime() > Date.now()
      ) {
        return json({
          error:
            "Too many incorrect attempts. Try again after the temporary lockout.",
        }, 429);
      }

      const matches = safeEqual(
        await hashPin(body.pin, row.pin_salt),
        row.pin_hash,
      );

      if (!matches) {
        const failure = await recordFailure(admin, userId);

        const locked = Boolean(
          failure.lockedUntil &&
            new Date(failure.lockedUntil).getTime() > Date.now(),
        );

        return json({
          error: locked
            ? "Too many incorrect attempts. PIN verification is locked for 15 minutes."
            : `Incorrect PIN. ${
              Math.max(0, MAX_ATTEMPTS - failure.failedAttempts)
            } attempt(s) remaining.`,
        }, locked ? 429 : 403);
      }

      // Clear failed attempts through the database RPC.
      await clearFailures(admin, userId);

      const verifiedUntil = new Date(
        Date.now() + VERIFIED_MINUTES * 60_000,
      ).toISOString();

      // Save verification for this authenticated session only.
      const { error: saveError } = await admin
        .from("admin_pin_verifications")
        .upsert({
          user_id: userId,
          auth_session_id: sessionId,
          verified_until: verifiedUntil,
        }, {
          onConflict: "user_id,auth_session_id",
        });

      if (saveError) throw saveError;

      return json({
        verified: true,
        verifiedUntil,
      });
    }

    // ---------------------------------------------------------
    // CLEAR CURRENT SESSION VERIFICATION
    // ---------------------------------------------------------

    if (body.action === "clear") {
      const { error } = await admin
        .from("admin_pin_verifications")
        .delete()
        .eq("user_id", userId)
        .eq("auth_session_id", sessionId);

      if (error) throw error;

      return json({ cleared: true });
    }

    return json({
      error: "Unsupported PIN action.",
    }, 400);
  } catch (error) {
    console.error("manage-admin-pin:", error);

    return json({
      error: "The PIN operation could not be completed. Please try again.",
    }, 500);
  }
});
