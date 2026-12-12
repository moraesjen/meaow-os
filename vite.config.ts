import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'

/** só no `npm run dev`: a página de escolhas (opcoes.html) lê e grava ferramentas/opcoes/escolhas.json. não entra no apk */
function escolhas(): Plugin {
  const arq = path.resolve(__dirname, 'ferramentas/opcoes/escolhas.json')
  return {
    name: 'meaow-escolhas',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__escolhas', (req, res) => {
        if (req.method === 'POST') {
          let corpo = ''
          req.on('data', (c) => (corpo += c))
          req.on('end', () => {
            fs.writeFileSync(arq, corpo)
            res.end('ok')
          })
          return
        }
        res.setHeader('Content-Type', 'application/json')
        res.end(fs.existsSync(arq) ? fs.readFileSync(arq) : '{}')
      })
      // public/novos fica fora da vigia do vite (senão cada png gravado recarrega a página no meio do recorte),
      // então os arquivos dela são servidos daqui, direto do disco
      server.middlewares.use('/novos', (req, res, next) => {
        const arq = path.join(__dirname, 'public/novos', decodeURIComponent((req.url ?? '').split('?')[0]))
        if (!arq.startsWith(path.join(__dirname, 'public/novos')) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) return next()
        res.setHeader('Content-Type', arq.endsWith('.json') ? 'application/json' : 'image/png')
        res.setHeader('Cache-Control', 'no-store')
        res.end(fs.readFileSync(arq))
      })
      // a ferramenta de recorte (ferramentas/opcoes/processar) grava os pngs prontos dentro de public/
      server.middlewares.use('/__png', (req, res) => {
        const destino = new URL(req.url ?? '', 'http://x').searchParams.get('arq') ?? ''
        const cheio = path.resolve(__dirname, destino)
        if (req.method !== 'POST' || !cheio.startsWith(path.resolve(__dirname, 'public') + path.sep)) {
          res.statusCode = 400
          res.end('não')
          return
        }
        const partes: Buffer[] = []
        req.on('data', (c: Buffer) => partes.push(c))
        req.on('end', () => {
          fs.mkdirSync(path.dirname(cheio), { recursive: true })
          fs.writeFileSync(cheio, Buffer.concat(partes))
          res.end('ok')
        })
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), escolhas()],
  // as imagens baixadas pra página de escolhas e o arquivo de escolhas não precisam recarregar o app
  server: { watch: { ignored: ['**/opcoes-icones/**', '**/ferramentas/opcoes/escolhas.json', '**/public/novos/**'] } },
  base: './', // caminhos relativos -> funciona dentro do Capacitor
  // número da versão (o workflow do APK manda 0.1.<nº da execução>; rodando local, 'dev')
  define: { __APP_VERSION__: JSON.stringify(process.env.APP_VERSION || 'dev') },
})
