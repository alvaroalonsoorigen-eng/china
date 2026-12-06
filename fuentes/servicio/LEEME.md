# Servicio de datos compartidos (Cloudflare)

Alternativa a guardar los checks en GitHub: sin cuenta de GitHub para el compañero y sin
una clave con permiso sobre todo el repositorio. Plan gratuito de Cloudflare Workers y D1.

**Estado: preparado, no desplegado.** Hace falta una cuenta de Cloudflare, que crea Álvaro
(la contraseña y la verificación son suyas). Mientras tanto la app guarda en GitHub.

## Desplegar (una vez)

```bash
cd fuentes/servicio
npx wrangler login
npx wrangler d1 create china27          # copiar el database_id a wrangler.toml
npx wrangler d1 execute china27 --remote --file=schema.sql
npx wrangler secret put ALTA            # un secreto largo inventado, solo para crear viajes
npx wrangler deploy                     # da la dirección https://china27.<cuenta>.workers.dev
curl -X POST -H "X-Alta: <el secreto>" https://china27.<cuenta>.workers.dev/viaje   # da el código del viaje
```

En la app: Plan, Ajustes, Emparejar los dos móviles, «Servicio propio en Cloudflare», la
dirección y el código. Guardar y «Copiar enlace de invitación». El compañero abre el enlace.

Ojo: según la documentación de Cloudflare, las direcciones `workers.dev` y `pages.dev` no
están garantizadas desde China continental. Con la app instalada en España todo funciona sin
red; la sincronía se recupera en cuanto haya conexión que llegue al servicio.
