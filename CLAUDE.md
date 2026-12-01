# diegodev.com.ar — reglas del repo

## Qué es
- La web madre de diegodev: software a medida para comercios y pymes de Buenos Aires. Su objetivo es que un dueño de negocio pida presupuesto (asesoramiento gratis) por WhatsApp o el brief.
- Textos en español rioplatense con voseo, para dueños de negocio (no para developers).
- WhatsApp oficial: +54 9 11 2455-5499 (`wa.me/5491124555499`). El test falla si aparece otro número.

## Stack
- Sitio estático, sin build. `index.html` tiene CSS y JS inline; las subpáginas usan `assets/sub.css`.
- Vercel lo sirve tal cual con URLs limpias (`/servicios/pedidos-online` sirve `servicios/pedidos-online.html`). `.vercelignore` deja afuera los archivos del CI.
- Página nueva: sumarla a `sitemap.xml`, con title, meta description, canonical y og:image (el test lo exige).

## Flujo de trabajo
- Cada cambio en una rama + PR. Vercel arma una vista previa por PR; Diego la prueba en el celular y hace el merge.
- `main` = producción.
- Antes de cerrar una tarea: `npm run check` sin errores.

## CI (GitHub Actions)
- Cada PR corre `.github/workflows/ci.yml`, que usa el CI compartido de `DieegoF/diegodev-ci` (`node-web.yml`). Los pasos se cambian allá, no acá.
- Un PR no está terminado hasta que el CI esté en verde. Si falla, leé el log del paso que falló, corregí, pusheá y repetí hasta que pase. Recién ahí pasale a Diego el link de la vista previa de Vercel.
- No borres chequeos de `tests/check-site.mjs` para que el CI pase: arreglá la causa.
