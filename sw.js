// Garde ColleMon sur le téléphone pour qu'il s'ouvre sans Internet, et passe les demandes de la page au programme qui tourne à côté.
const VERSION = 'collemon-cce4921132c6';
const FICHIERS = ["./","accueil.js","app.js","avatars.js","boitiers.js","coeur.js","connexion.js","envoi.js","examen.js","icone.svg","icones/180.png","icones/192.png","icones/512.png","icones/icone.svg","index.html","joueurs-config.js","joueurs.js","jour.js","licences.txt","logos.js","manifest.webmanifest","monnaie.js","notes.js","paliers.js","paquet.js","partage.js","photo.js","pochettes.js","pokemon.js","qr.js","raretes.js","retours.js","simulateur.css","simulateur.js","sqlite3.wasm","style.css","svg.js","telephone.css","theme.js","tirage.js","titres.woff2","vitrine.js"];
const IMAGES = 'collemon-images';
const MAX_IMAGES = 1500;
const SITES = /^https:\/\/(assets\.tcgdex\.net|limitlesstcg\.nyc3\.cdn\.digitaloceanspaces\.com|www\.pokepedia\.fr|tcgplayer-cdn\.tcgplayer\.com)\//;

addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))).then(() => skipWaiting()));
});
addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((noms) => Promise.all(noms.filter((n) => n.startsWith('collemon-') && n !== VERSION && n !== IMAGES).map((n) => caches.delete(n)))).then(() => clients.claim()));
});

async function demander(e) {
  const page = await clients.get(e.clientId);
  if (!page) return Response.error();
  const url = new URL(e.request.url);
  const lu = e.request.method === 'GET' ? null : new Uint8Array(await e.request.arrayBuffer());
  const { port1, port2 } = new MessageChannel();
  const reponse = new Promise((ok, non) => { port1.onmessage = ({ data }) => ok(data); setTimeout(() => non(new Error('Sans réponse')), 120000); });
  page.postMessage({ type: 'demande', demande: { method: e.request.method, url: url.pathname + url.search, headers: Object.fromEntries([...e.request.headers].filter(([k]) => k === 'content-type' || k === 'x-geste')), body: lu } }, [port2]);
  const r = await reponse;
  if (r.status === 302) return Response.redirect(r.headers.Location, 302);
  return new Response(r.body, { status: r.status, headers: r.headers });
}

async function image(e) {
  const c = await caches.open(IMAGES);
  const deja = await c.match(e.request.url);
  if (deja && (e.request.mode === 'no-cors' || deja.type !== 'opaque')) return deja;
  const r = await fetch(e.request);
  if (r.ok || r.type === 'opaque') {
    const copie = r.clone();
    e.waitUntil((async () => {
      await c.put(e.request.url, copie);
      if (Math.random() < 0.05) { const tout = await c.keys(); await Promise.all(tout.slice(0, Math.max(0, tout.length - MAX_IMAGES)).map((k) => c.delete(k))); }
    })().catch(() => {}));
  }
  return r;
}

addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin === location.origin && url.pathname.startsWith('/api/')) e.respondWith(demander(e));
  else if (e.request.method === 'GET' && SITES.test(url.href)) e.respondWith(image(e));
  else if (e.request.method === 'GET' && url.origin === location.origin && url.pathname.includes('/serie/')) e.respondWith(image(e));
  else if (e.request.method === 'GET' && url.origin === location.origin) e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
