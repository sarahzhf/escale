// Eskalys : envoi des notifications vers les applis des stores.
// v2.19.5 : l'iPhone passe directement par Apple (apns.ts, copié à côté de ce fichier), Android par Firebase Cloud Messaging (API v1).
// Secret Android : FCM_SERVICE_ACCOUNT = le fichier JSON « compte de service » du projet Firebase (Paramètres > Comptes de service),
// tel quel ou encodé en base64 sur une ligne (c'est ce que fait serveur-stores/ajouter-cle-firebase.sh).
// Sans ce secret, rien n'est envoyé vers Android ; sans les secrets APNS_*, rien vers l'iPhone. Les notifications web continuent de marcher.
// deno-lint-ignore-file no-explicit-any
import { apnsReady, sendApns } from "./apns.ts";
type SA = { project_id: string; client_email: string; private_key: string };
let sa: SA | null = null;
try { let raw = (Deno.env.get("FCM_SERVICE_ACCOUNT") ?? "").trim(); if (raw && !raw.startsWith("{")) raw = atob(raw); if (raw) sa = JSON.parse(raw); } catch (e) { console.error("FCM_SERVICE_ACCOUNT illisible :", (e as Error).message); }
export const fcmReady = () => !!sa;

const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer);
  let s = ""; for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
let cached: { token: string; exp: number } | null = null;
async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({ iss: sa!.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const pem = sa!.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${head}.${claim}`));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claim}.${b64url(sig)}` }) });
  const j = await r.json();
  if (!r.ok || !j.access_token) throw new Error("Jeton Google refusé : " + (j.error_description || j.error || r.status));
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return cached.token;
}

/** Envoie une notification à tous les téléphones (applis natives) d'un compte. Retourne le nombre d'envois réussis. */
export async function sendNative(db: any, user: string, m: { title: string; body: string; url?: string; tag?: string }, urgent = false): Promise<number> {
  if (!sa && !apnsReady()) return 0;
  const { data: toks } = await db.from("native_push_tokens").select("id, token, platform").eq("user_id", user);
  if (!toks?.length) return 0;
  let sent = 0;
  // iPhone : directement chez Apple
  await Promise.all(toks.filter((t: any) => t.platform === "ios").map(async (t: { id: number; token: string }) => {
    const r = await sendApns(t.token, m, urgent);
    if (r === "ok") sent++; else if (r === "gone") await db.from("native_push_tokens").delete().eq("id", t.id);
  }));
  // Android : par Firebase
  const android = toks.filter((t: any) => t.platform !== "ios");
  if (!sa || !android.length) return sent;
  let at: string; try { at = await accessToken(); } catch (e) { console.error((e as Error).message); return sent; }
  await Promise.all(android.map(async (t: { id: number; token: string; platform: string }) => {
    const message = {
      token: t.token,
      notification: { title: m.title, body: m.body },
      data: { url: m.url ?? "/", tag: m.tag ?? "" },
      android: { priority: urgent ? "HIGH" : "NORMAL", notification: { tag: m.tag || undefined, channel_id: "eskalys", color: "#2F4A3A" } },
    };
    try {
      const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa!.project_id}/messages:send`, {
        method: "POST", headers: { authorization: `Bearer ${at}`, "content-type": "application/json" }, body: JSON.stringify({ message }) });
      if (r.ok) { sent++; return; }
      const err = await r.json().catch(() => ({}));
      const code = err?.error?.details?.find((d: any) => d.errorCode)?.errorCode || err?.error?.status;
      // téléphone désinstallé ou jeton périmé : on l'oublie
      if (r.status === 404 || code === "UNREGISTERED" || (r.status === 400 && /registration token/i.test(err?.error?.message || ""))) await db.from("native_push_tokens").delete().eq("id", t.id);
      else console.error("FCM", r.status, code);
    } catch (e) { console.error("FCM", (e as Error).message); }
  }));
  return sent;
}
