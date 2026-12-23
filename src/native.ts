/* ============================================================
   Só no app Android (APK, via Capacitor). No navegador / PWA nada daqui roda:
   cada função confere isNativeApp() antes de usar os plugins.
   ============================================================ */
import { App as CapApp } from '@capacitor/app'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { LocalNotifications } from '@capacitor/local-notifications'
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

/* ---------------- avisos (notificações do celular) ---------------- */

/** canal das notificações (android 8+): com som e aparecendo em cima */
const CANAL = 'avisos'
let canalPronto = false
async function garantirCanal() {
  if (canalPronto) return
  await LocalNotifications.createChannel({ id: CANAL, name: 'avisos do meaow', description: 'tarefas, contas e lembretes', importance: 4, visibility: 1 }).catch(() => {})
  canalPronto = true
}

/** pede pra mostrar notificações (android 13+ pergunta). devolve se pode */
export async function pedirPermissaoAvisos(): Promise<boolean> {
  if (!isNativeApp()) return false
  try {
    const atual = await LocalNotifications.checkPermissions()
    if (atual.display === 'granted') return true
    const r = await LocalNotifications.requestPermissions()
    return r.display === 'granted'
  } catch {
    return false
  }
}

/** troca todos os avisos agendados por estes (o app recalcula tudo a cada mudança) */
export async function agendarAvisos(lista: { em: Date; titulo: string; texto: string; tela: string }[]) {
  if (!isNativeApp()) return
  try {
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return
    await garantirCanal()
    const pend = await LocalNotifications.getPending()
    if (pend.notifications.length) await LocalNotifications.cancel({ notifications: pend.notifications.map((n) => ({ id: n.id })) })
    if (!lista.length) return
    await LocalNotifications.schedule({
      notifications: lista.map((a, i) => ({
        id: i + 1,
        title: a.titulo,
        body: a.texto,
        largeBody: a.texto,
        channelId: CANAL,
        smallIcon: 'ic_stat_meaow',
        iconColor: '#CA217C',
        schedule: { at: a.em, allowWhileIdle: true },
        extra: { tela: a.tela },
      })),
    })
  } catch {
    // sem notificação não quebra nada: o app continua igual
  }
}

/** apaga todos os avisos agendados (desligou os avisos) */
export async function cancelarAvisos() {
  if (!isNativeApp()) return
  try {
    const pend = await LocalNotifications.getPending()
    if (pend.notifications.length) await LocalNotifications.cancel({ notifications: pend.notifications.map((n) => ({ id: n.id })) })
  } catch {
    /* nada */
  }
}

/** tocou num aviso: abre a tela dele */
export function onAvisoTocado(handler: (tela: string) => void): () => void {
  if (!isNativeApp()) return () => {}
  const sub = LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
    const tela = (e.notification.extra as { tela?: string } | undefined)?.tela
    if (tela) handler(tela)
  })
  return () => {
    void sub.then((h) => h.remove())
  }
}

/** o app voltou pra frente (o tempo passou: dá pra refazer os avisos) */
export function onAppResume(handler: () => void): () => void {
  if (!isNativeApp()) return () => {}
  const sub = CapApp.addListener('resume', handler)
  return () => {
    void sub.then((h) => h.remove())
  }
}

/** aviso de teste daqui a 5 segundos */
export async function testarAviso() {
  if (!isNativeApp()) return
  await garantirCanal()
  await LocalNotifications.schedule({
    notifications: [{ id: 999, title: 'meaow · teste', body: 'os avisos estão funcionando ♥', channelId: CANAL, smallIcon: 'ic_stat_meaow', iconColor: '#CA217C', schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true } }],
  })
}

/** o celular deixa o meaow mostrar notificações? */
export async function avisosPermitidos(): Promise<boolean> {
  if (!isNativeApp()) return false
  try {
    return (await LocalNotifications.checkPermissions()).display === 'granted'
  } catch {
    return false
  }
}

/** notificação na hora (ex.: conquista nova). ids 900+ não atrapalham os avisos agendados */
export async function avisarAgora(titulo: string, texto: string) {
  if (!isNativeApp()) return
  try {
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return
    await garantirCanal()
    await LocalNotifications.schedule({
      notifications: [{ id: 900 + Math.floor(Math.random() * 90), title: titulo, body: texto, largeBody: texto, channelId: CANAL, smallIcon: 'ic_stat_meaow', iconColor: '#CA217C', extra: { tela: 'stats' } }],
    })
  } catch {
    /* nada */
  }
}
