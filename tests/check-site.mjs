// Chequeo del sitio estático de diegodev.com.ar. Corre sin dependencias: `npm test`.
// Revisa lo que, si se rompe, nadie lo nota hasta que un cliente no puede escribir:
// links internos, sitemap, SEO básico, el WhatsApp, el JSON-LD y que el JavaScript inline compile.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(import.meta.dirname, "..");
const SITE = "https://www.diegodev.com.ar";
const WHATSAPP = "5491124555499";

const errores = [];
const fallar = (archivo, msg) => errores.push(`${archivo}: ${msg}`);

// Todas las páginas .html del sitio (sin node_modules ni carpetas ocultas)
function paginas(dir = ROOT) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name.startsWith(".") || e.name === "node_modules" || e.name === "tests") return [];
    const p = path.join(dir, e.name);
    return e.isDirectory() ? paginas(p) : e.name.endsWith(".html") ? [p] : [];
  });
}

// Con cleanUrls de Vercel: "/x" sirve x.html o x/index.html; "/" sirve index.html
function existe(ruta) {
  const limpia = decodeURIComponent(ruta.split(/[?#]/)[0]);
  if (limpia === "/") return fs.existsSync(path.join(ROOT, "index.html"));
  const p = path.join(ROOT, limpia);
  return [p, `${p}.html`, path.join(p, "index.html")].some((f) => fs.existsSync(f) && fs.statSync(f).isFile());
}

const archivos = paginas();
if (!archivos.length) fallar("sitio", "no hay páginas .html");

for (const archivo of archivos) {
  const rel = path.relative(ROOT, archivo);
  const html = fs.readFileSync(archivo, "utf8");

  // SEO básico
  if (!/<html[^>]*lang="es-AR"/.test(html)) fallar(rel, 'falta lang="es-AR" en <html>');
  if (!/<title>[^<]{10,}<\/title>/.test(html)) fallar(rel, "falta el <title>");
  if (!/<meta name="description" content="[^"]{50,}"/.test(html)) fallar(rel, "falta la meta description (o es muy corta)");
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (!canonical) fallar(rel, "falta el link canonical");
  else if (!canonical.startsWith(SITE)) fallar(rel, `el canonical no es del sitio: ${canonical}`);
  else if (!existe(canonical.slice(SITE.length) || "/")) fallar(rel, `el canonical apunta a una página que no existe: ${canonical}`);
  const og = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
  if (!og) fallar(rel, "falta og:image (la imagen al compartir el link)");
  else if (og.startsWith(SITE) && !existe(og.slice(SITE.length))) fallar(rel, `og:image no existe: ${og}`);

  // Links internos y recursos
  for (const [, url] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|tel:|data:|#|javascript:)/.test(url)) continue;
    const abs = url.startsWith("/") ? url : "/" + path.posix.join(path.posix.dirname(rel), url);
    if (!existe(abs)) fallar(rel, `link roto: ${url}`);
  }
  for (const [, url] of html.matchAll(/(?:href|src)="(https:\/\/www\.diegodev\.com\.ar[^"]*)"/g)) {
    if (!existe(url.slice(SITE.length) || "/")) fallar(rel, `link roto: ${url}`);
  }

  // WhatsApp: siempre el número oficial
  for (const [, num] of html.matchAll(/wa\.me\/(\d+)/g)) {
    if (num !== WHATSAPP) fallar(rel, `WhatsApp con otro número: ${num} (el oficial es ${WHATSAPP})`);
  }

  // JSON-LD válido y JavaScript inline que compile
  for (const [, attrs, code] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/application\/ld\+json/.test(attrs)) {
      try {
        JSON.parse(code);
      } catch (e) {
        fallar(rel, `JSON-LD inválido: ${e.message}`);
      }
    } else if (!/\bsrc=/.test(attrs) && !/type="module"/.test(attrs) && code.trim()) {
      try {
        new vm.Script(code, { filename: rel });
      } catch (e) {
        fallar(rel, `error de JavaScript: ${e.message}`);
      }
    }
  }
}

// Sitemap: cada URL tiene que existir y cada página tiene que estar en el sitemap
const sitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
for (const loc of locs) {
  if (!loc.startsWith(SITE)) fallar("sitemap.xml", `URL de otro dominio: ${loc}`);
  else if (!existe(loc.slice(SITE.length) || "/")) fallar("sitemap.xml", `página que no existe: ${loc}`);
}
for (const archivo of archivos) {
  const rel = path.relative(ROOT, archivo).replace(/\\/g, "/");
  const url = rel === "index.html" ? `${SITE}/` : `${SITE}/${rel.replace(/(\/index)?\.html$/, "")}`;
  if (!locs.includes(url)) fallar("sitemap.xml", `falta la página ${url}`);
}

// robots.txt apunta al sitemap
const robots = fs.readFileSync(path.join(ROOT, "robots.txt"), "utf8");
if (!robots.includes(`Sitemap: ${SITE}/sitemap.xml`)) fallar("robots.txt", "no apunta al sitemap");

if (errores.length) {
  console.error(`✗ ${errores.length} problema(s):\n` + errores.map((e) => `  - ${e}`).join("\n"));
  process.exit(1);
}
console.log(`✓ ${archivos.length} páginas revisadas: links, sitemap, SEO, WhatsApp, JSON-LD y JavaScript OK`);
