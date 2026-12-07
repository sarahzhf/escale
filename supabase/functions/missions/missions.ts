// Eskalys : notification de la mission surprise du jour, en français ou en anglais selon la langue du compte.
// À coller tel quel dans Supabase > Edge Functions > nouvelle fonction nommée exactement : missions
// Réglage de la fonction : désactiver « Verify JWT » (elle est appelée par la base de données, protégée par son propre secret).
// Secrets utilisés (déjà en place pour la fonction push) : PUSH_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY.
import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import webpush from "npm:web-push@3.6.7";
import { sendNative } from "./fcm.ts"; // applis App Store et Google Play (v2.19)

const SECRET = Deno.env.get("PUSH_SECRET") ?? "";
try { webpush.setVapidDetails("mailto:eskalys.app@gmail.com", Deno.env.get("VAPID_PUBLIC_KEY") ?? "", Deno.env.get("VAPID_PRIVATE_KEY") ?? ""); } catch (e) { console.error("Clés VAPID à corriger dans les secrets :", (e as Error).message); }
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const same = (a: string, b: string) => { if (!a || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

// texte anglais des missions (même liste que l'appli, js/i18n.js) ; {ville} = la ville du voyage
const MISSION_EN: Record<string, string> = {
    ami: 'Group photo with your travel companions, mid-jump.', banc: 'Sit on a bench for 5 minutes and photograph what you see.', boisson: 'Try a local drink you’ve never had.', cafe: 'Have a coffee on a terrace and photograph your cup with the street behind it.', carte: 'Write a postcard (even to yourself) and photograph it.', chien: 'Photograph a local dog or cat.', ciel: 'Look up: photograph the sky between two buildings or two trees.', coucher: 'Catch the sunset, wherever you are.', couleur: 'Find something the colour of your T-shirt.', dessert: 'Try a typical dessert and photograph the first bite.', detail: 'Photograph a detail nobody notices.', eau: 'Find some water: a fountain, the sea, a lake, a river.', enseigne: 'Find the funniest or prettiest shop sign in {ville}.', escalier: 'Find the most beautiful staircase in {ville}.', fenetre: 'Photograph a window that tells a story.', fleur: 'Find the most beautiful flower of the day.', glace: 'An ice cream or sorbet in a flavour you’ve never tried.', heure: 'Photograph a clock or a sundial.', livre: 'Find a bookshop or a newsstand and photograph a title in the local language.', local: 'Order a dish you can’t pronounce, and photograph it.', lumiere: 'Photograph the most beautiful light of the day.', marche: 'Go to the market and photograph the strangest fruit.', mot: 'Learn a word in the local language and photograph the place where you learned it.', motif: 'Find a typical pattern: tiles, fabric, mosaic.', musique: 'Find someone playing music in the street.', ombre: 'Photograph your shadow on cobblestones, sand or a wall.', pain: 'Buy some local bread or pastry and photograph it.', panneau: 'Photograph a sign you don’t understand.', pieds: 'Photograph your feet on the most unusual ground of the day.', porte: 'Find the most beautiful door in {ville}.', reflet: 'Photograph a reflection: a shop window, a puddle, sunglasses, a river.', rue: 'Pick a random street, walk for 5 minutes and photograph what you find.', selfie: 'A selfie with the most famous monument, but from behind.', sourire: 'Make a stranger smile (a thank you in their language is enough) and photograph the place.', souvenir: 'Find a souvenir for under €3 and photograph it.', street: 'Find a piece of street art.', transport: 'Take a local transport you’ve never taken here.', velo: 'Photograph the coolest bike or scooter.', vert: 'Find a hidden green spot in the middle of the city.', vue: 'Climb as high as you can and photograph the view.',
  };
const MISSION_FR: Record<string, string> = { enseigne: "Trouve l'enseigne la plus drôle ou la plus jolie de {ville}.", escalier: "Trouve le plus bel escalier de {ville}.", porte: "Trouve la plus belle porte de {ville}." };
function missionEn(k: string, txt: string) {
  let en = MISSION_EN[k]; if (!en) return txt;
  if (en.includes("{ville}")) {
    const fr = MISSION_FR[k] ?? "", i = fr.indexOf("{ville}"), head = fr.slice(0, i), tail = fr.slice(i + 7);
    let city = txt.startsWith(head) && txt.endsWith(tail) ? txt.slice(head.length, txt.length - tail.length) : "";
    if (!city || city === "ta ville") city = "your city";
    en = en.replace("{ville}", city);
  }
  return en;
}
const langs = async (ids: string[]) => {
  const { data } = await db.from("account_settings").select("user_id, lang").in("user_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  return new Map((data ?? []).map((r: { user_id: string; lang: string | null }) => [r.user_id, r.lang === "en"]));
};

Deno.serve(async (req) => {
  if (req.method !== "POST" || !same(req.headers.get("x-push-secret") ?? "", SECRET)) return new Response("non", { status: 401 });
  let ids: string[] = [], grp: string[] = [], caps: string[] = [];
  const list = (v: unknown) => Array.isArray(v) ? v.filter((x: unknown) => typeof x === "string").slice(0, 500) as string[] : [];
  try { const b = await req.json(); ids = list(b.ids); grp = list(b.group); caps = list(b.capsules); } catch { return new Response("json", { status: 400 }); }
  if (!ids.length && !grp.length && !caps.length) return new Response("ok");
  let sent = 0;
  const push = async (uid: string, payload: string, ttl = 10800) => {
    const { data: subs } = await db.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", uid);
    for (const s of subs ?? []) {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: ttl, urgency: "high" }); sent++; }
      catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint); }
    }
    try { const m = JSON.parse(payload); sent += await sendNative(db, uid, { title: m.title, body: m.body, url: m.url, tag: m.tag }, true); } catch (_) { /* rien vers les applis natives */ }
  };
  // missions de groupe : l'organisatrice et tout l'équipage, chacun dans sa langue
  if (grp.length) {
    const { data: gs } = await db.from("group_missions").select("id, trip_id, k, txt").in("id", grp);
    for (const g of gs ?? []) {
      const { data: t } = await db.from("trips").select("owner_id").eq("id", g.trip_id).single();
      const { data: crew } = await db.from("trip_crews").select("user_id").eq("trip_id", g.trip_id);
      const who = [t?.owner_id, ...(crew ?? []).map((c: { user_id: string }) => c.user_id)].filter(Boolean) as string[];
      const L = await langs(who);
      for (const u of who) {
        const en = L.get(u);
        await push(u, JSON.stringify(en
          ? { title: "👥 Group mission", body: `${missionEn(g.k, g.txt)} You have 3 hours, then everyone votes!`, tag: "gmission", url: `/?gmission=${g.id}` }
          : { title: "👥 Mission de groupe", body: `${g.txt} Vous avez 3 heures, puis on vote !`, tag: "gmission", url: `/?gmission=${g.id}` }));
      }
    }
  }
  // capsules temporelles qui s'ouvrent aujourd'hui
  if (caps.length) {
    const { data: cs } = await db.from("capsules").select("id, user_id, created_at").in("id", caps);
    const L = await langs((cs ?? []).map((c: { user_id: string }) => c.user_id));
    for (const c of cs ?? []) {
      const months = Math.max(1, Math.round((Date.now() - new Date(c.created_at).getTime()) / 2629800000));
      await push(c.user_id, JSON.stringify(L.get(c.user_id)
        ? { title: "💌 A note from you", body: `${months} month${months > 1 ? "s" : ""} ago, you wrote yourself a note at the end of a trip. Time to open it.`, tag: "capsule", url: `/?capsule=${c.id}` }
        : { title: "💌 Un mot de toi", body: `Il y a ${months} mois, tu t'es écrit un mot à la fin d'un voyage. Il est temps de l'ouvrir.`, tag: "capsule", url: `/?capsule=${c.id}` }));
    }
  }
  if (ids.length) {
    const { data: ms } = await db.from("missions").select("id, user_id, k, txt").in("id", ids).is("done_at", null);
    const L = await langs((ms ?? []).map((m: { user_id: string }) => m.user_id));
    for (const m of ms ?? []) {
      await push(m.user_id, JSON.stringify(L.get(m.user_id)
        ? { title: "📸 Your mission of the day", body: `${missionEn(m.k, m.txt)} You have 2 hours!`, tag: "mission", url: `/?mission=${m.id}` }
        : { title: "📸 Ta mission du jour", body: `${m.txt} Tu as 2 heures !`, tag: "mission", url: `/?mission=${m.id}` }), 7200);
    }
  }
  return new Response(JSON.stringify({ sent }), { headers: { "content-type": "application/json" } });
});
