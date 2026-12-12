import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './', // caminhos relativos -> funciona dentro do Capacitor
  // número da versão (o workflow do APK manda 0.1.<nº da execução>; rodando local, 'dev')
  define: { __APP_VERSION__: JSON.stringify(process.env.APP_VERSION || 'dev') },
})
