import { randomBytes } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
const secret = () => randomBytes(32).toString('hex')
try {
  await writeFile('.env', 'BIELA_DB_PASSWORD='+secret()+'\nBIELA_WP_PASSWORD='+secret()+'\n', {flag:'wx',mode:0o600})
  console.log('Credenciales locales creadas.')
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  console.log('Se usará el archivo .env existente.')
}
