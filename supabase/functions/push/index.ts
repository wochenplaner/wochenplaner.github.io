// Schickt der betroffenen Person eine Push-Nachricht, wenn jemand anderes ihren Eintrag geändert hat.
// "Verify JWT" darf aus sein: die Anmeldung wird hier selbst geprüft.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import * as webpush from "npm:web-push@4.0.0";

const env = (k: string) => Deno.env.get(k) ?? "";
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});
webpush.setVapidDetails(env("VAPID_SUBJECT"), env("VAPID_PUBLIC"), env("VAPID_PRIVATE"));

const cors = {
  "Access-Control-Allow-Origin": env("APP_ORIGIN") || "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "method" });
  try {
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer /i, "");
    const { data: auth } = await db.auth.getUser(jwt);
    if (!auth?.user) return reply(401, { error: "auth" });
    const { data: me } = await db.from("members").select("slot,name").eq("user_id", auth.user.id).maybeSingle();
    if (!me) return reply(403, { error: "member" });

    const id = Number((await req.json()).id);
    if (!Number.isSafeInteger(id)) return reply(400, { error: "id" });

    // Nur eigene, frische, noch nicht gemeldete Änderungen an fremden Einträgen.
    const { data: log, error } = await db.from("change_log")
      .update({ pushed_at: new Date().toISOString() })
      .eq("id", id).eq("changed_by", me.slot).neq("slot", me.slot).is("pushed_at", null)
      .gt("changed_at", new Date(Date.now() - 10 * 60_000).toISOString())
      .select("day,slot,changed_at").maybeSingle();
    if (error) throw error;
    if (!log) return reply(200, { sent: 0 });

    const { data: target } = await db.from("members").select("user_id").eq("slot", log.slot).maybeSingle();
    if (!target?.user_id) return reply(200, { sent: 0 });
    const { data: subs } = await db.from("push_subs").select("endpoint,p256dh,auth").eq("user_id", target.user_id);

    // Ein Zeitraum wird in einem Rutsch gespeichert, alle Tage tragen dieselbe Zeit. Daraus wird eine einzige Nachricht.
    const { data: rest, error: e2 } = await db.from("change_log")
      .update({ pushed_at: new Date().toISOString() })
      .eq("changed_by", me.slot).eq("slot", log.slot).eq("changed_at", log.changed_at).is("pushed_at", null)
      .select("day");
    if (e2) throw e2;
    const tage = [log.day, ...(rest ?? []).map((x) => x.day)].sort();
    const kurz = (t: string) => { const [, m, d] = t.split("-"); return `${Number(d)}.${Number(m)}.`; };

    // Bewusst ohne Status: "Krank" gehört nicht auf den Sperrbildschirm.
    const payload = JSON.stringify({
      title: "Dein Plan wurde geändert",
      body: tage.length > 1
        ? `${me.name} hat deine Einträge vom ${kurz(tage[0])} bis ${kurz(tage[tage.length - 1])} geändert.`
        : `${me.name} hat deinen Eintrag für den ${kurz(log.day)} geändert.`,
      tag: `plan-${tage[0]}`,
    });
    const results = await Promise.all((subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 });
        return 1;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint);
        else console.error("push failed", code ?? String(e));
        return 0;
      }
    }));
    return reply(200, { sent: results.reduce((a: number, b) => a + b, 0) });
  } catch (e) {
    console.error(e);
    return reply(500, { error: "server" });
  }
});
