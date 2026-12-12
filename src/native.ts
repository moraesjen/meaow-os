/* ============================================================
   Só no app Android (APK, via Capacitor). No navegador / PWA nada daqui roda:
   cada função confere isNativeApp() antes de usar os plugins.
   ============================================================ */
import { App as CapApp } from '@capacitor/app'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { StatusBar as BarraDoSistema, Style as EstiloDaBarra } from '@capacitor/status-bar'

/** está rodando dentro do APK? (o Capacitor deixa esse objeto na janela) */
export function isNativeApp() {
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
  return Boolean(cap?.isNativePlatform?.())
}

/** pinta a barra de cima do Android (relógio, bateria) com a cor de fundo do tema: ícones escuros nos temas claros, claros nos escuros */
export function setStatusBarColor(color: string, escuro = false) {
  if (!isNativeApp()) return
  void BarraDoSistema.setBackgroundColor({ color }).catch(() => {})
  void BarraDoSistema.setStyle({ style: escuro ? EstiloDaBarra.Dark : EstiloDaBarra.Light }).catch(() => {})
}

/** botão "voltar" do Android: chama `handler` em vez de fechar o app. devolve a função que desliga */
export function onBackButton(handler: () => void): () => void {
  if (!isNativeApp()) return () => {}
  const sub = CapApp.addListener('backButton', handler)
  return () => {
    void sub.then((h) => h.remove())
  }
}

export function exitApp() {
  if (isNativeApp()) void CapApp.exitApp()
}

/** salva uma imagem (png em base64) e abre o "compartilhar" do Android (galeria, WhatsApp, Drive...) */
export async function shareImageFile(fileName: string, base64: string) {
  // sem encoding, o Filesystem entende o texto como base64 e grava o arquivo binário
  const { uri } = await Filesystem.writeFile({ path: fileName, data: base64, directory: Directory.Cache })
  await Share.share({ title: fileName, files: [uri], dialogTitle: 'salvar imagem' })
}

/** salva um arquivo de texto e abre o "compartilhar" do Android (Drive, WhatsApp, e-mail, arquivos...) */
export async function shareTextFile(fileName: string, text: string) {
  const { uri } = await Filesystem.writeFile({ path: fileName, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 })
  await Share.share({ title: fileName, files: [uri], dialogTitle: 'salvar backup' })
}

/** grava um texto em Documentos/<path> (pasta pública: continua lá mesmo se o app for desinstalado) */
export async function writeDocument(path: string, text: string) {
  await Filesystem.writeFile({ path, data: text, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true })
}

/** o app foi pro fundo (trocou de app, bloqueou a tela, abriu o instalador do APK novo...) */
export function onAppPause(handler: () => void): () => void {
  if (!isNativeApp()) return () => {}
  const sub = CapApp.addListener('pause', handler)
  return () => {
    void sub.then((h) => h.remove())
  }
}

/** abre um site fora do app (no navegador do celular). no app, o Capacitor manda links de outro site pro navegador */
export function abrirSite(url: string) {
  if (isNativeApp()) window.location.href = url
  else window.open(url, '_blank', 'noopener,noreferrer')
}
