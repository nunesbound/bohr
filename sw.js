// Guarda o app no aparelho para abrir sem internet. A página busca a versão nova primeiro e, sem rede, usa a guardada.
// A planilha online nunca passa por aqui: os registros vão direto para o Google.
const PREFIXO = 'bohr-';
const VERSAO = PREFIXO + '6';
const ARQUIVOS = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png',
  './icons/maskable-192.png', './icons/maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-64.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
// Apaga só as cópias antigas deste app (outros apps no mesmo endereço do GitHub têm as suas)
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIXO) && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function pagina(u) {
  // pede pelo endereço (sem reaproveitar o pedido de navegação), sempre sem cache, para pegar a versão nova na hora
  const rede = fetch(u.origin + u.pathname, { cache: 'no-store', credentials: 'same-origin' }).then(r => {
    // resposta que veio de um redirecionamento não pode ser entregue a uma navegação: copia o conteúdo
    if (r.redirected) r = new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers });
    if (r.ok) { const c = r.clone(); caches.open(VERSAO).then(x => x.put('./index.html', c)); }
    return r.ok ? r : caches.match('./index.html').then(m => m || r);
  });
  rede.catch(() => {});
  // sem internet: abre na hora a cópia guardada
  const semRede = () => caches.match('./index.html').then(m => m || Response.error());
  // sinal fraco: depois de 3 segundos abre a cópia guardada; a versão nova fica guardada para a próxima vez
  const espera = new Promise(res => setTimeout(res, 3000)).then(() => caches.match('./index.html')).then(m => m || rede.catch(semRede));
  return Promise.race([rede.catch(semRede), espera]).catch(semRede);
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate' || /\/(index\.html)?$/.test(u.pathname)) {
    e.respondWith(pagina(u));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
