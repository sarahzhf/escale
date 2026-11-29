// Eskalys : envoi des notifications sur le téléphone (Web Push), en français ou en anglais selon la langue du compte.
// Fichier autonome, à coller tel quel dans Supabase > Edge Functions > éditeur, nom de la fonction : push
// Appelée uniquement par la base de données (secret partagé x-push-secret), jamais par l'appli.
// Secrets nécessaires : PUSH_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis par Supabase).
import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import webpush from "npm:web-push@3.6.7";

const SECRET = Deno.env.get("PUSH_SECRET") ?? "";
webpush.setVapidDetails("mailto:hello.escale.app@gmail.com", Deno.env.get("VAPID_PUBLIC_KEY") ?? "", Deno.env.get("VAPID_PRIVATE_KEY") ?? "");
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const same = (a: string, b: string) => { if (!a || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const first = (n: string | null | undefined, en: boolean) => { const f = String(n ?? "").trim().split(/\s+/)[0]; return f || (en ? "Someone" : "Quelqu'un"); };
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

// type de notification -> catégorie de préférence, titre, texte, écran à ouvrir
function message(kind: string, who: string, place: string | null, post: string | null, en: boolean) {
  const pl = place ? " : " + cut(place, 80) : "", plEn = place ? ": " + cut(place, 80) : "";
  switch (kind) {
    case "challenge": return { cat: "defis", title: en ? "New challenge" : "Nouveau défi", body: en ? `${who} sent you a challenge${plEn}` : `${who} te lance un défi${pl}`, url: "/?go=defis" };
    case "challenge_done": return { cat: "defis", title: en ? "Challenge completed" : "Défi relevé", body: en ? `${who} completed your challenge${plEn}` : `${who} a relevé ton défi${pl}`, url: "/?go=defis" };
    case "reaction": return { cat: "social", title: en ? "New reaction" : "Nouvelle réaction", body: en ? `${who} reacted to your post` : `${who} a réagi à ta publication`, url: post ? `/?post=${post}` : "/?go=fil" };
    case "comment": return { cat: "social", title: en ? "New comment" : "Nouveau commentaire", body: en ? `${who} commented on your post` : `${who} a commenté ta publication`, url: post ? `/?post=${post}` : "/?go=fil" };
    case "friend_request": return { cat: "amis", title: en ? "Friend request" : "Demande d'ami", body: en ? `${who} wants to be your friend` : `${who} veut devenir ton ami`, url: "/?go=amis" };
    case "friend_accept": return { cat: "amis", title: en ? "New friend" : "Nouvel ami", body: en ? `${who} accepted your friend request` : `${who} a accepté ta demande d'ami`, url: "/?go=amis" };
    default: return null;
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode non autorisée", { status: 405 });
  if (!SECRET || !same(req.headers.get("x-push-secret") ?? "", SECRET)) return new Response("Accès refusé", { status: 401 });
  let id: number;
  try { id = Number((await req.json()).id); if (!Number.isSafeInteger(id)) throw 0; } catch { return new Response("Requête invalide", { status: 400 }); }

  const { data: n } = await db.from("notifications").select("id, user_id, actor_id, kind, post_id, challenge_id, read_at").eq("id", id).maybeSingle();
  if (!n || n.read_at) return Response.json({ sent: 0 });
  const [{ data: actor }, { data: settings }, { data: subs }, ch] = await Promise.all([
    db.from("profiles").select("display_name").eq("id", n.actor_id).maybeSingle(),
    db.from("account_settings").select("push_prefs, lang").eq("user_id", n.user_id).maybeSingle(),
    db.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", n.user_id),
    n.challenge_id ? db.from("challenges").select("place").eq("id", n.challenge_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const en = settings?.lang === "en";
  const m = message(n.kind, first(actor?.display_name, en), (ch as { data: { place?: string } | null }).data?.place ?? null, n.post_id, en);
  if (!m || !subs?.length) return Response.json({ sent: 0 });
  if ((settings?.push_prefs ?? {})[m.cat] === false) return Response.json({ sent: 0, reason: "désactivé" });

  const payload = JSON.stringify({ title: m.title, body: m.body, url: m.url, tag: `${n.kind}-${n.post_id ?? n.challenge_id ?? n.actor_id}` });
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: "normal" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("id", s.id); // appareil désabonné
    }
  }));
  return Response.json({ sent });
});
