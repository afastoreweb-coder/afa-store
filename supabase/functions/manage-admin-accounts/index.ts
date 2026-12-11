import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin":
    Deno.env.get("ADMIN_MANAGEMENT_ALLOWED_ORIGIN") ??
      "https://admin.afastore.lk",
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) {
    return json(
      { error: "Admin management is not configured on the server." },
      500,
    );
  }

  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) {
    return json({ error: "Authentication required." }, 401);
  }

  const callerClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerData, error: callerError } = await callerClient.auth
    .getUser();
  if (
    callerError || !callerData.user ||
    callerData.user.app_metadata?.role !== "admin"
  ) return json({ error: "Administrator access required." }, 403);

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    const body = await req.json();
    if (body.action === "list") {
      const { data, error } = await admin.auth.admin.listUsers({
        page: 1,
        perPage: 200,
      });
      if (error) throw error;
      const users = data.users.filter((u) => u.app_metadata?.role === "admin")
        .map((u) => ({
          id: u.id,
          email: u.email ?? "",
          name: String(
            u.user_metadata?.full_name ?? u.user_metadata?.name ?? "",
          ),
          created_at: u.created_at,
          last_sign_in_at: u.last_sign_in_at ?? null,
          banned_until: u.banned_until ?? null,
          email_confirmed_at: u.email_confirmed_at ?? null,
        }));
      return json({ users });
    }

    if (body.action === "invite") {
      const email = String(body.email ?? "").trim().toLowerCase();
      const name = String(body.name ?? "").trim();
      if (!/^\S+@\S+\.\S+$/.test(email) || !name || name.length > 100) {
        return json(
          { error: "Enter a valid email address and admin name." },
          400,
        );
      }
      const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
        data: { full_name: name },
      });
      if (error) throw error;
      const { error: roleError } = await admin.auth.admin.updateUserById(
        data.user.id,
        { app_metadata: { ...data.user.app_metadata, role: "admin" } },
      );
      if (roleError) {
        await admin.auth.admin.deleteUser(data.user.id);
        throw roleError;
      }
      return json({
        message:
          "Invitation sent. The admin must use the email invitation to set a password.",
        id: data.user.id,
      });
    }

    if (body.action === "set_active") {
      const id = String(body.id ?? "");
      const active = body.active === true;
      if (!/^[0-9a-f-]{36}$/i.test(id)) {
        return json({ error: "Invalid account ID." }, 400);
      }
      if (id === callerData.user.id && !active) {
        return json({ error: "You cannot deactivate your own account." }, 400);
      }
      const { data: target, error: targetError } = await admin.auth.admin
        .getUserById(id);
      if (
        targetError || !target.user ||
        target.user.app_metadata?.role !== "admin"
      ) return json({ error: "Admin account not found." }, 404);
      const { error } = await admin.auth.admin.updateUserById(id, {
        ban_duration: active ? "none" : "876000h",
      });
      if (error) throw error;
      return json({
        message: active
          ? "Admin account activated."
          : "Admin account deactivated.",
      });
    }

    return json({ error: "Unsupported action." }, 400);
  } catch (error) {
    console.error("manage-admin-accounts:", error);
    return json({
      error: error instanceof Error
        ? error.message
        : "Admin account operation failed.",
    }, 400);
  }
});
