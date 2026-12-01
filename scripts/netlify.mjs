import { writeFile } from 'node:fs/promises'
const value = process.env.BIELA_WORDPRESS_ORIGIN
if (!value) throw new Error('Configurá BIELA_WORDPRESS_ORIGIN con el origen HTTPS de WordPress.')
const url = new URL(value)
if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
  throw new Error('El origen de WordPress debe usar HTTPS, sin ruta ni credenciales.')
}
await writeFile('web/out/_redirects', '/api/* ' + url.origin + '/index.php?rest_route=/biela/v1/:splat 200!\n')
