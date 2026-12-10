// Eskalys : envoi des notifications vers l'appli iPhone, directement par le service d'Apple (APNs), sans Firebase.
// Secrets nécessaires (voir supabase/serveur-stores/ajouter-cle-apple.sh) :
//   APNS_KEY     = le fichier .p8 de la clé « Eskalys APNs » (tel quel ou encodé en base64 sur une ligne)
//   APNS_KEY_ID  = son identifiant (10 caractères, dans le nom du fichier AuthKey_XXXXXXXXXX.p8)
//   APNS_TEAM_ID = l'identifiant d'équipe Apple (RQ568645RU)
//   APNS_TOPIC   = l'identifiant de l'appli (com.eskalys.app, par défaut)
// Sans ces secrets, rien n'est envoyé vers les iPhone, et le reste continue de marcher.
// L'appli lancée depuis Xcode parle au serveur de test d'Apple (sandbox), celle de TestFlight et de l'App Store au serveur normal :
// on essaie le serveur normal, et si Apple ne connaît pas le jeton, le serveur de test.
// deno-lint-ignore-file no-explicit-any
const env = (k: string) => (Deno.env.get(k) ?? "").trim();
let pem = env("APNS_KEY");
try { if (pem && !pem.includes("BEGIN")) pem = atob(pem); } catch (_) { pem = ""; }
const KEY_ID = env("APNS_KEY_ID"), TEAM_ID = env("APNS_TEAM_ID"), TOPIC = env("APNS_TOPIC") || "com.eskalys.app";
export const apnsReady = () => !!(pem && KEY_ID && TEAM_ID);

const HOSTS = { prod: "https://api.push.apple.com", sandbox: "https://api.sandbox.push.apple.com" } as const;
const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer);
  let s = ""; for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
let key: CryptoKey | null = null, jwt: { t: string; at: number } | null = null;
/** Jeton signé avec la clé .p8 (ES256). Apple demande de le renouveler entre 20 et 60 minutes : on le garde 40 minutes. */
export async function apnsJwt(now = Date.now()): Promise<string> {
  if (jwt && now - jwt.at < 40 * 60_000) return jwt.t;
  if (!key) {
    const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
    key = await crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  }
  const head = b64url(JSON.stringify({ alg: "ES256", kid: KEY_ID })), claim = b64url(JSON.stringify({ iss: TEAM_ID, iat: Math.floor(now / 1000) }));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(`${head}.${claim}`));
  jwt = { t: `${head}.${claim}.${b64url(sig)}`, at: now };
  return jwt.t;
}

export type Msg = { title: string; body: string; url?: string; tag?: string };
/** Le contenu envoyé à Apple : titre, texte, son, regroupement, et l'écran à ouvrir. */
export const apnsPayload = (m: Msg) => ({ aps: { alert: { title: m.title, body: m.body }, sound: "default", "thread-id": m.tag || "eskalys" }, url: m.url ?? "/", tag: m.tag ?? "" });

const sandboxTokens = new Set<string>(); // jetons des applis lancées depuis Xcode
/** Envoie à un iPhone. Retourne "ok", "gone" (jeton à oublier) ou "error". */
export async function sendApns(token: string, m: Msg, urgent = false): Promise<"ok" | "gone" | "error"> {
  if (!apnsReady()) return "error";
  let auth: string; try { auth = await apnsJwt(); } catch (e) { console.error("APNs clé illisible :", (e as Error).message); return "error"; }
  const body = JSON.stringify(apnsPayload(m));
  const headers: Record<string, string> = { authorization: `bearer ${auth}`, "apns-topic": TOPIC, "apns-push-type": "alert", "apns-priority": urgent ? "10" : "5", "content-type": "application/json" };
  if (m.tag) headers["apns-collapse-id"] = m.tag.slice(0, 64);
  const order: (keyof typeof HOSTS)[] = sandboxTokens.has(token) ? ["sandbox", "prod"] : ["prod", "sandbox"];
  let unknown = 0;
  for (const h of order) {
    try {
      const r = await fetch(`${HOSTS[h]}/3/device/${token}`, { method: "POST", headers, body });
      if (r.ok) { if (h === "sandbox") sandboxTokens.add(token); else sandboxTokens.delete(token); return "ok"; }
      const reason = (await r.json().catch(() => ({})))?.reason ?? "";
      if (r.status === 410 || reason === "Unregistered") return "gone"; // appli désinstallée
      if (reason === "BadDeviceToken") { unknown++; continue; } // jeton inconnu de ce serveur : peut-être l'autre (test ou normal)
      if (reason === "ExpiredProviderToken" || reason === "InvalidProviderToken") jwt = null;
      console.error("APNs", h, r.status, reason); return "error";
    } catch (e) { console.error("APNs", h, (e as Error).message); return "error"; }
  }
  return unknown === order.length ? "gone" : "error";
}
