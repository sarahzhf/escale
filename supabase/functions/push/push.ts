// Eskalys : envoi des notifications sur le téléphone (Web Push), en français ou en anglais selon la langue du compte.
// Fichier autonome, à coller tel quel dans Supabase > Edge Functions > éditeur, nom de la fonction : push
// Appelée uniquement par la base de données (secret partagé x-push-secret), jamais par l'appli.
// Secrets nécessaires : PUSH_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis par Supabase).
// v2.19 : FCM_SERVICE_ACCOUNT en plus pour les applis des stores (voir fcm.ts, copié à côté de ce fichier).
import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import webpush from "npm:web-push@3.6.7";
import { sendNative } from "./fcm.ts"; // applis App Store et Google Play (v2.19)

const SECRET = Deno.env.get("PUSH_SECRET") ?? "";
try { webpush.setVapidDetails("mailto:eskalys.app@gmail.com", Deno.env.get("VAPID_PUBLIC_KEY") ?? "", Deno.env.get("VAPID_PRIVATE_KEY") ?? ""); } catch (e) { console.error("Clés VAPID à corriger dans les secrets :", (e as Error).message); }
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
    case "story_reaction": return { cat: "social", title: en ? "Your story" : "Ta story", body: en ? `${who} reacted to your story` : `${who} a réagi à ta story`, url: "/?go=fil" };
    case "share": return { cat: "amis", title: en ? "Messages" : "Messages", body: en ? `${who} shared something with you` : `${who} a partagé quelque chose avec toi`, url: "/?go=messages" };
    case "postcard": return { cat: "amis", title: en ? "You've got mail ✉️" : "Une carte postale ✉️", body: en ? `${who} sent you a postcard` : `${who} t'a envoyé une carte postale`, url: "/?go=cartes" };
    default: return null;
  }
}

/* v2.17 : la veille du départ, « bon voyage » avec un rappel drôle selon le pays et la saison (appelé par private.trip_eve_plan) */
const HOT = new Set("TH VN ID MY SG PH KH LA MV LK IN AE QA OM EG MA TN SN MX CU DO CR BR CO PE KE TZ MU RE MG SC PF AU".split(" "));
const MOUST = new Set("TH VN ID MY SG PH KH LA LK IN SN KE TZ MG BR CO PE CR MX CU DO MU RE GP MQ GF PF".split(" "));
const LEFT = new Set("GB IE MT CY JP TH ID MY SG IN LK MV KE TZ ZA MU AU NZ".split(" "));
const PLUG: Record<string, string> = { GB: "G", IE: "G", MT: "G", CY: "G", MY: "G", SG: "G", AE: "G", QA: "G", US: "A/B", CA: "A/B", MX: "A/B", JP: "A/B", AU: "I", NZ: "I", CN: "A/I", CH: "J", IT: "L", BR: "N", ZA: "M", IN: "D" };
function eveMessage(t: { id: string; country_code: string; city: string | null; start_date: string }, en: boolean) {
  const cc = t.country_code, city = (t.city || "").split(",")[0].trim(), m = Number(t.start_date.slice(5, 7));
  const fr: string[] = [], gb: string[] = [];
  if (PLUG[cc]) { fr.push(`Là-bas les prises sont de type ${PLUG[cc]} : sans adaptateur, ton téléphone fera la grève dès le premier soir.`); gb.push(`Plugs there are type ${PLUG[cc]}: without an adapter, your phone goes on strike the very first night.`); }
  if (MOUST.has(cc)) { fr.push("Les moustiques de là-bas t’attendent avec impatience. Ne leur fais pas ce plaisir : anti-moustiques dans la valise."); gb.push("The local mosquitoes can’t wait to meet you. Don’t give them the pleasure: pack the repellent."); }
  if (HOT.has(cc)) { fr.push("Crème solaire en premier dans la valise. Le homard, c’est dans l’assiette, pas sur la plage."); gb.push("Sunscreen goes in first. Lobster belongs on the plate, not on the beach."); }
  if (LEFT.has(cc)) { fr.push("On y roule à gauche : regarde deux fois avant de traverser, et trois si tu loues une voiture."); gb.push("They drive on the left: look twice before crossing, three times if you rent a car."); }
  if (!HOT.has(cc) && (m === 12 || m <= 2)) { fr.push("Bonnet, gants et gros pull : tu ressembleras à un oignon, mais un oignon au chaud."); gb.push("Hat, gloves and a big jumper: you’ll look like an onion, but a warm one."); }
  fr.push("Passeport, chargeur, carte bancaire : le trio sacré. Le reste, ça s’achète sur place.", "Batterie externe chargée, sinon adieu GPS et photos au plus beau moment.");
  gb.push("Passport, charger, bank card: the holy trio. Everything else can be bought there.", "Charge your power bank, or say goodbye to GPS and photos at the best moment.");
  const L = en ? gb : fr, k = [...t.id].reduce((a, c) => a + c.charCodeAt(0), 0) % Math.min(L.length, 3);
  const where = city || (en ? "your trip" : "ton voyage");
  return { title: en ? `Tomorrow: ${where} ✈️` : `Demain, ${where} ✈️`, body: (en ? "Have a great trip! " : "Bon voyage ! ") + L[k], url: "/" };
}
async function sendTo(user: string, payload: string) {
  const { data: subs } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", user);
  let sent = 0;
  await Promise.all((subs ?? []).map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 43200, urgency: "normal" }); sent++; }
    catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("id", s.id); }
  }));
  return sent;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode non autorisée", { status: 405 });
  if (!SECRET || !same(req.headers.get("x-push-secret") ?? "", SECRET)) return new Response("Accès refusé", { status: 401 });
  let id: number, body: { id?: unknown; eve?: unknown };
  try { body = await req.json(); } catch { return new Response("Requête invalide", { status: 400 }); }
  if (Array.isArray(body.eve)) {
    const ids = body.eve.map(String).filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 200); let sent = 0;
    if (!ids.length) return Response.json({ sent });
    const { data: trips } = await db.from("trips").select("id, owner_id, country_code, city, start_date").in("id", ids);
    for (const t of trips ?? []) {
      const { data: st } = await db.from("account_settings").select("lang, push_prefs").eq("user_id", t.owner_id).maybeSingle();
      if ((st?.push_prefs ?? {}).voyage === false) continue;
      const m = eveMessage(t, st?.lang === "en");
      sent += await sendTo(t.owner_id, JSON.stringify({ title: m.title, body: m.body, url: m.url, tag: `eve-${t.id}` }));
      sent += await sendNative(db, t.owner_id, { title: m.title, body: m.body, url: m.url, tag: `eve-${t.id}` });
    }
    return Response.json({ sent });
  }
  try { id = Number(body.id); if (!Number.isSafeInteger(id)) throw 0; } catch { return new Response("Requête invalide", { status: 400 }); }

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
  if (!m) return Response.json({ sent: 0 });
  if ((settings?.push_prefs ?? {})[m.cat] === false) return Response.json({ sent: 0, reason: "désactivé" });

  const tag = `${n.kind}-${n.post_id ?? n.challenge_id ?? n.actor_id}`;
  const payload = JSON.stringify({ title: m.title, body: m.body, url: m.url, tag });
  let sent = await sendNative(db, n.user_id, { title: m.title, body: m.body, url: m.url, tag }, n.kind.startsWith("challenge"));
  await Promise.all((subs ?? []).map(async (s) => {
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
