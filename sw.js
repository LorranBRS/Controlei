/*
 * Guarda os arquivos da página para abrir sem internet. Não toca nos lançamentos.
 * VERSAO é calculada a partir dos arquivos: "node --test" acusa quando precisa mudar.
 */
"use strict";
const VERSAO = "04c181d40fb3";
const PREFIXO = "controlei-"; // o endereço github.io é dividido com outros projetos da conta
const CACHE = PREFIXO + VERSAO;
const ARQUIVOS = ["index.html", "style.css", "regras.js", "app.js", "manifest.webmanifest", "icone-180.png", "icone-192.png", "icone-512.png"];
const BASE = new URL("./", self.location).href;

self.addEventListener("install", (e) => {
  // "reload" ignora o cache do navegador: ou guarda o conjunto novo inteiro, ou nada
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(ARQUIVOS.map((a) => new Request(BASE + a, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith(PREFIXO) && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = e.request.url.split(/[?#]/)[0];
  const arquivo = url === BASE ? "index.html" : url.slice(BASE.length);
  if (e.request.method !== "GET" || !url.startsWith(BASE) || !ARQUIVOS.includes(arquivo)) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(BASE + arquivo)).then((r) => r || fetch(e.request)));
});
