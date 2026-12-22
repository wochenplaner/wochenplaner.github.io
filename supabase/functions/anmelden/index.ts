// Anmeldung mit Name + PIN. "Verify JWT" muss aus sein: hier meldet man sich ja erst an.
// Aus PIN und einem geheimen Wert in der Datenbank entsteht das eigentliche, lange Passwort.
// Raten geht deshalb nur über diese Funktion, und die Datenbank sperrt nach 5 Fehlversuchen.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const env = (k: string) => Deno.env.get(k) ?? "";
const client = () => createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const db = client();

const cors = {
  "Access-Control-Allow-Origin": env("APP_ORIGIN") || "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const PAUSE = " Nach 5 Fehlversuchen ist mindestens 15 Minuten Pause.";

type Row = { slot: number; user_id: string | null; email: string | null; pepper: string };
async function versuch(p_name: string | null, p_user: string | null, p_code: string | null): Promise<Row | null> {
  const { data, error } = await db.rpc("pin_versuch", { p_name, p_user, p_code });
  if (error) throw error;
  return data?.[0] ?? null;
}
async function erfolg(p_slot: number, p_user: string | null) {
  const { error } = await db.rpc("pin_erfolg", { p_slot, p_user });
  if (error) throw error;
}
async function passwort(r: Row, pin: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(r.pepper), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`${r.slot}:${pin}`)));
  return [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
}
// null = PIN falsch. Andere Fehler (z. B. Dienst gestört) sind keine falsche PIN.
async function sitzung(email: string, password: string) {
  const { data, error } = await client().auth.signInWithPassword({ email, password });
  if (error) { if (error.status === 400) return null; throw error; }
  return { access_token: data.session.access_token, refresh_token: data.session.refresh_token };
}
const istPin = (p: unknown): p is string => typeof p === "string" && /^\d{6}$/.test(p);
const zuLeicht = (p: string) => /^(\d)\1{5}$/.test(p) || "01234567890".includes(p) || "09876543210".includes(p)
  || /^(\d\d)\1\1$/.test(p) || /^(\d{3})\1$/.test(p);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "method" });
  try {
    const { art, name, pin, code, neu } = await req.json();
    const text = (v: unknown, n: number) => typeof v === "string" && v.trim().length > 0 && v.length <= n;

    if (art === "pin") {
      if (!text(name, 40) || !istPin(pin)) return reply(401, { error: "Name oder PIN stimmt nicht." + PAUSE });
      const r = await versuch(name, null, null);
      const s = r?.email ? await sitzung(r.email, await passwort(r, pin)) : null;
      if (!r || !s) return reply(401, { error: "Name oder PIN stimmt nicht." + PAUSE });
      await erfolg(r.slot, null);
      return reply(200, s);
    }

    if (art === "start") {
      if (!istPin(neu)) return reply(400, { error: "Bitte eine PIN aus 6 Ziffern wählen." });
      if (zuLeicht(neu)) return reply(400, { error: "Diese PIN ist zu leicht zu erraten. Bitte eine andere wählen." });
      const r = text(name, 40) && text(code, 20) ? await versuch(name, null, code) : null;
      if (!r) return reply(401, { error: "Name oder Startcode stimmt nicht." + PAUSE });
      const password = await passwort(r, neu);
      let id = r.user_id, email = r.email;
      if (id && email) {
        const { error } = await db.auth.admin.updateUserById(id, { password });
        if (error) throw error;
      } else {
        // Technische Adresse, an die nie etwas geschickt wird. ".invalid" gibt es im Internet nicht.
        email = `platz-${r.slot}-${crypto.randomUUID().slice(0, 8)}@wochenplaner.invalid`;
        const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
        if (error) throw error;
        id = data.user.id;
      }
      await erfolg(r.slot, id);
      const s = await sitzung(email, password);
      if (!s) throw new Error("login after start failed");
      return reply(200, s);
    }

    if (art === "aendern") {
      const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer /i, "");
      const { data: auth } = await db.auth.getUser(jwt);
      if (!auth?.user) return reply(401, { error: "Bitte neu anmelden." });
      if (!istPin(neu)) return reply(400, { error: "Bitte eine PIN aus 6 Ziffern wählen." });
      if (zuLeicht(neu)) return reply(400, { error: "Diese PIN ist zu leicht zu erraten. Bitte eine andere wählen." });
      const r = istPin(pin) ? await versuch(null, auth.user.id, null) : null;
      const alt = r?.email ? await sitzung(r.email, await passwort(r, pin)) : null;
      if (!r?.email || !alt) return reply(401, { error: "Bisherige PIN stimmt nicht." + PAUSE });
      const password = await passwort(r, neu);
      const { error } = await db.auth.admin.updateUserById(auth.user.id, { password });
      if (error) throw error;
      await erfolg(r.slot, null);
      const s = await sitzung(r.email, password); // Die Änderung meldet alle Geräte ab, dieses gleich wieder an.
      if (!s) throw new Error("login after change failed");
      return reply(200, s);
    }
    return reply(400, { error: "art" });
  } catch (e) {
    console.error(e);
    return reply(500, { error: "Anmeldung gerade nicht möglich. Bitte später nochmal versuchen." });
  }
});
