import { useEffect, useRef, useState } from 'react'
import { exportBackup, importBackup, PIXEL_VERSAO, processPhoto, readAutoBackup, runAutoBackup } from '../device'
import { abrirSite, avisosPermitidos, isNativeApp, pedirPermissaoAvisos, testarAviso } from '../native'
import { AVISOS_PADRAO, HORAS_PENDENTES, type ConfigAvisos } from '../avisos'
import { cloudSignIn, cloudSignOut, cloudSignUp, connectCloudProject, forgetCloudProject, readCloudConfig, resolveCloudChoice, syncNow, useCloudStatus } from '../cloud'
import type { CloudState } from '../cloud'
import { dateKey, pad, todayKey } from '../lib'
import { BlockBtn, Coracao, Coracoes, Field, HpBar, Icone, Labeled, PixelCard, ProfilePhoto, ScreenHeader, Segmented, SubTitle, Tag, TxtBtn } from '../ui'
import { useApp } from '../store'
import type { AreaDados } from '../store'
import { ComMoldura, EfeitoCard } from '../molduras'
import { quandoGanhou } from '../ganhou'
import { CATEGORIAS, categoriaDe, EFEITOS, MISSOES, MOLDURAS, NIVEIS, nomeNivel, nomePremio, origemTitulo, type CategoriaId, type Missao } from '../missoes'
import { Emblema } from '../emblemas'
import { ABAS, ABAS_PADRAO, abasDe, ARCANOS, cartaDoNivel, MAX_ABAS, TEMAS, temaDe, XP, XP_PER_LEVEL } from '../data'
import type { View } from '../types'

/* ============================================================
   ~/perfil — foto (do aparelho), nome, jornada (os níveis), tema, barra de baixo, nuvem e backup dos dados
   ============================================================ */

export function ProfileScreen() {
  const app = useApp()
  const toqueDev = useToqueDev()
  const p = app.profile
  const photoInput = useRef<HTMLInputElement>(null)
  const backupInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState(p.name)
  const [pendingBackup, setPendingBackup] = useState<File | null>(null)
  const cloud = useCloudStatus()
  const cloudOn = cloud.state !== 'off' && cloud.state !== 'out'

  const onPhoto = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const { photo, pixel } = await processPhoto(file)
      app.setProfile((x) => ({ ...x, photo, photoPixel: pixel, pixelVersao: PIXEL_VERSAO }))
      app.log('[ ok ] foto atualizada')
    } catch (e) {
      app.log(`[ !! ] ${e instanceof Error ? e.message : 'não deu pra usar essa foto'}`)
    } finally {
      setBusy(false)
    }
  }

  const restore = async () => {
    if (!pendingBackup) return
    try {
      await importBackup(pendingBackup)
    } catch (e) {
      setPendingBackup(null)
      app.log(`[ !! ] ${e instanceof Error ? e.message : 'backup inválido'}`)
    }
  }

  return (
    <div className="space-y-4">
      <ScreenHeader path="~/perfil" onBack={app.voltar} onTitleTap={toqueDev} />
      {app.settings.dev && <DevCard />}

      <PixelCard
        title="foto"
        bodyClass="flex flex-col items-center gap-3 p-4"
        help={`a foto é recortada no centro (quadrada)${cloudOn ? ' e vai junto pra nuvem.' : ' e fica salva neste aparelho.'} o efeito 8-bit deixa ela pixelada.`}
      >
        <ComMoldura moldura={app.molduraAtual} className="my-3">
          <ProfilePhoto profile={p} className="h-40 w-40 border-2 border-linha" />
        </ComMoldura>
        <input
          ref={photoInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            onPhoto(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <BlockBtn tone="neon" className="w-full" disabled={busy} onClick={() => photoInput.current?.click()}>
          {busy ? '[ processando... ]' : p.photo ? '[ trocar foto ]' : '[ subir foto ]'}
        </BlockBtn>
        <div className="w-full moldura bg-claro p-3 text-xs leading-relaxed">
          <p className="font-bold">quer um bonequinho no lugar da foto?</p>
          <p className="mt-1">
            monte no <b>picrew</b> (um site de criar avatar), toque no botão de baixar a imagem e volte aqui em <b>{p.photo ? '[ trocar foto ]' : '[ subir foto ]'}</b>. cada
            criador do picrew diz se pode usar como ícone: confira na página do criador.
          </p>
          <BlockBtn size="sm" className="mt-2" onClick={() => abrirSite('https://picrew.me/en')}>
            [ abrir o picrew ]
          </BlockBtn>
        </div>
        {p.photo && (
          <>
            <div className="w-full">
              <Segmented
                flat
                options={[
                  { id: 'normal', label: 'foto normal' },
                  { id: 'pixel', label: 'efeito 8-bit' },
                ]}
                value={p.pixel ? 'pixel' : 'normal'}
                onChange={(v) => app.setProfile((x) => ({ ...x, pixel: v === 'pixel' }))}
              />
            </div>
            <TxtBtn
              danger
              onClick={() => {
                const { photo, photoPixel, pixel } = p
                app.setProfile((x) => ({ ...x, photo: null, photoPixel: null, pixel: false }))
                app.log('[ ok ] foto removida', () => app.setProfile((x) => ({ ...x, photo, photoPixel, pixel })))
              }}
            >
              remover foto
            </TxtBtn>
          </>
        )}
      </PixelCard>

      <PixelCard title="nome" bodyClass="flex gap-2 p-4">
        <Field value={name} onChange={(e) => setName(e.target.value)} maxLength={24} aria-label="seu nome" placeholder="seu nome ou apelido" />
        <BlockBtn
          tone="neon"
          size="sm"
          onClick={() => {
            app.setProfile((x) => ({ ...x, name: name.trim() || 'você' }))
            app.log('[ ok ] nome salvo')
          }}
        >
          [ salvar ]
        </BlockBtn>
      </PixelCard>


      <EnfeitesCard />
      <MissoesCard />

      <PixelCard title="fonte" help="terminal: letrinhas de computador antigo (o padrão). clássica: a fonte de antes, mais lisinha.">
        <Segmented
          flat
          options={[
            { id: 'terminal', label: 'terminal' },
            { id: 'classica', label: 'clássica' },
          ]}
          value={app.settings.fonte ?? 'terminal'}
          onChange={(v) => app.setSettings((x) => ({ ...x, fonte: v }))}
        />
        <p className="mt-3 text-sm">o rato roeu a roupa do rei de roma. R$ 1.234,56</p>
      </PixelCard>

      <AvisosCard />

      <PixelCard title="tela" help="tela de tubo: linhas de monitor antigo por cima do app inteiro, igual computador dos anos 90.">
        <Segmented
          flat
          options={[
            { id: 'lisa', label: 'tela lisinha' },
            { id: 'crt', label: 'tela de tubo' },
          ]}
          value={app.settings.crt ? 'crt' : 'lisa'}
          onChange={(v) => app.setSettings((x) => ({ ...x, crt: v === 'crt' }))}
        />
      </PixelCard>

      <PixelCard
        title="extras"
        help="telas que ficam escondidas até você ligar. ~/pets: cada pet, ração e areia, coisas, compras e saúde. ~/erva: estoque da erva em gramas e becks, quando acaba, quanto gasta por mês e o humor chapadão. desligar só esconde: o que você anotou fica guardado."
        bodyClass="p-4 space-y-3"
      >
        <div className="flex items-center gap-3">
          <Icone id="patinha" />
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-bold">~/pets</p>
            <p className="text-tinta-suave">pets, ração, saúde e compras deles</p>
          </div>
          <TxtBtn active={app.petsLigado} onClick={() => app.setSettings((x) => ({ ...x, pets: !app.petsLigado }))}>
            {app.petsLigado ? 'ligado' : 'ligar'}
          </TxtBtn>
        </div>
        <div className="flex items-center gap-3 border-t-2 border-dashed border-linha pt-3">
          <Icone id="folha" />
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-bold">~/erva</p>
            <p className="text-tinta-suave">estoque, becks e gastos (+ humor chapadão)</p>
          </div>
          <TxtBtn active={app.ervaLigada} onClick={() => app.setSettings((x) => ({ ...x, erva: !x.erva }))}>
            {app.ervaLigada ? 'ligada' : 'ligar'}
          </TxtBtn>
        </div>
      </PixelCard>

      <PixelCard recolhe title="tema" help="muda as cores do app todo. cada tema tem o nome da cor principal e o código dela (o # da cor, como num computador). cada tema é uma paleta que vai do bem claro ao bem escuro: o fundo, as janelinhas, a cor forte (o que está escolhido) e a de destaque (botões, o que já foi feito e as barras). nos escuros o fundo é preto e a letra é clara, mas o papel das notas continua claro. vale na hora e vai junto pra nuvem, se ela estiver ligada. os ícones e os humores trocam de cor junto.">
        {[
          { nome: 'claros', lista: TEMAS.filter((t) => !t.escuro) },
          { nome: 'escuros', lista: TEMAS.filter((t) => t.escuro) },
        ].map((grupo) => (
        <div key={grupo.nome}>
        <SubTitle>{grupo.nome}</SubTitle>
        <div className="grid grid-cols-3 gap-2">
          {grupo.lista.map((t) => {
            const on = temaDe(app.settings.tema).id === t.id
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => app.setSettings((s) => ({ ...s, tema: t.id }))}
                className={`flex flex-col items-stretch gap-1 p-1 text-xs font-bold ${on ? 'cantos bg-forte text-white' : 'active:bg-claro'}`}
              >
                {/* prévia: uma janelinha com as cores do próprio tema (o data-tema troca as cores só aqui dentro) */}
                <span data-tema={t.id} className="block bg-fundo p-1.5">
                  <span className="block moldura bg-janela shadow-[2px_2px_0_0_var(--color-sombra)]">
                    <span className="flex items-center border-b-2 border-linha bg-faixa px-1 py-1">
                      <Coracoes tamanho="h-[6px] w-[7px]" />
                    </span>
                    <span className="flex items-center gap-1 px-1 py-1.5">
                      <span className="h-2 flex-1 border border-linha bg-campo">
                        <span className="block h-full w-3/5 bg-barra" />
                      </span>
                      <span className="flex h-4 w-5 items-center justify-center moldura bg-destaque">
                        <Coracao className="h-[6px] w-[7px]" />
                      </span>
                    </span>
                  </span>
                </span>
                <span className="leading-tight">
                  {on ? `[${t.label}]` : t.label}
                  <span className={`block text-[10px] font-normal ${on ? '' : 'text-tinta-suave'}`}>{t.cor}</span>
                </span>
              </button>
            )
          })}
        </div>
        </div>
        ))}
      </PixelCard>

      <BarraCard />

      <CloudCard />

      <PixelCard
        title="backup"
        bodyClass="space-y-2 p-3"
        help={
          cloudOn
            ? 'com a nuvem ligada, seus dados também ficam no supabase. o backup .json é uma cópia extra, bom de ter antes de mudanças grandes.'
            : 'atualizar o app (instalar o APK novo por cima) não apaga nada. só desinstalar apaga. no celular, o app guarda sozinho uma cópia em Documentos/meaow: se precisar reinstalar ou trocar de celular, toque em [ importar ] e escolha esse arquivo.'
        }
      >
        <AutoBackupLine />
        <div className="flex gap-2">
          <BlockBtn
            className="flex-1"
            onClick={() => {
              exportBackup().catch((e) => {
                const msg = e instanceof Error ? e.message : ''
                // fechou a janela de compartilhar sem escolher nada: não é erro
                if (/cancel/i.test(msg)) return
                app.log(`[ !! ] ${msg || 'não deu pra exportar'}`)
              })
            }}
          >
            [ exportar ]
          </BlockBtn>
          <BlockBtn className="flex-1" onClick={() => backupInput.current?.click()}>
            [ importar ]
          </BlockBtn>
        </div>
        <input
          ref={backupInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            setPendingBackup(e.target.files?.[0] ?? null)
            e.target.value = ''
          }}
        />
        {pendingBackup && (
          <div className="moldura bg-salmao p-2 text-xs">
            <p className="font-bold">substituir TODOS os dados atuais por &quot;{pendingBackup.name}&quot;?</p>
            {cloudOn && <p className="mt-1">a nuvem também recebe esses dados.</p>}
            <div className="mt-2 flex gap-2">
              <BlockBtn size="sm" onClick={restore}>
                [ sim, restaurar ]
              </BlockBtn>
              <BlockBtn size="sm" onClick={() => setPendingBackup(null)}>
                [ cancelar ]
              </BlockBtn>
            </div>
          </div>
        )}
      </PixelCard>

      <ApagarCard />
    </div>
  )
}

/** backup automático (só no APK) + versão do app */
/** notificações do celular: tarefas, resumo da manhã (contas, ração, cuidados) e, se quiser, a rotina */
function AvisosCard() {
  const app = useApp()
  const cfg: ConfigAvisos = { ...AVISOS_PADRAO, ...app.settings.avisos }
  const muda = (patch: Partial<ConfigAvisos>) => app.setSettings((x) => ({ ...x, avisos: { ...AVISOS_PADRAO, ...x.avisos, ...patch } }))
  const nativo = isNativeApp()
  /** o android está deixando mostrar? (null = ainda vendo) */
  const [permitido, setPermitido] = useState<boolean | null>(null)
  useEffect(() => {
    if (nativo) void avisosPermitidos().then(setPermitido)
  }, [nativo, cfg.ligado])
  const liga = async () => {
    if (cfg.ligado) {
      muda({ ligado: false })
      return app.log('[ ok ] avisos desligados')
    }
    if (nativo && !(await pedirPermissaoAvisos())) return app.log('[ !! ] o celular não deixou: libere as notificações do meaow nas configurações do android')
    muda({ ligado: true })
    app.log('[ ok ] avisos ligados')
  }
  return (
    <PixelCard
      title="avisos"
      help={
        <>
          notificações no celular, mesmo com o app fechado:
          <br />• <b>tarefa com horário</b>: uns minutos antes (você escolhe quantos).
          <br />• <b>resumo da manhã</b>: o que tem pra fazer no dia e os lembretes (contas vencendo, salário chegando, dinheiro acabando antes do salário, ração, areia ou erva acabando, cuidados dos pets, despensa).
          <br />• <b>o que falta</b>: às {HORAS_PENDENTES.map((h) => h.slice(0, 2) + 'h').join(' e às ')}, o que ainda não foi marcado hoje.
          <br />• <b>rotina</b>: avisa cada item fixo do cronograma na hora dele.
          <br />o app refaz os avisos sempre que você muda alguma coisa. tocar num aviso abre a tela dele.
        </>
      }
      bodyClass="p-4 space-y-3"
    >
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 text-xs">{cfg.ligado ? 'avisos ligados' : 'avisos desligados'}</p>
        <TxtBtn active={cfg.ligado} onClick={() => void liga()}>
          {cfg.ligado ? 'ligado' : 'ligar'}
        </TxtBtn>
      </div>
      {!nativo && <p className="text-[11px] text-tinta-suave">// os avisos só chegam no app do celular (apk)</p>}
      {nativo && cfg.ligado && permitido === false && (
        <div className="moldura bg-salmao/40 p-2 text-[11px]">
          <p>
            <b>o celular está bloqueando as notificações do meaow.</b> toque em [ liberar ]. se não abrir nada, vá em configurações do android → apps → meaow →
            notificações e ligue.
          </p>
          <TxtBtn className="mt-1" onClick={() => void pedirPermissaoAvisos().then(setPermitido)}>
            liberar
          </TxtBtn>
        </div>
      )}
      {cfg.ligado && (
        <>
          <Labeled label="resumo da manhã às">
            <Field type="time" value={cfg.manha} onChange={(e) => e.target.value && muda({ manha: e.target.value })} />
          </Labeled>
          <div>
            <p className="mb-1 text-xs font-bold">tarefa com horário: avisar</p>
            <Segmented
              flat
              options={[
                { id: '0', label: 'na hora' },
                { id: '15', label: '15 min' },
                { id: '30', label: '30 min' },
                { id: '60', label: '1 hora' },
              ]}
              value={String(cfg.antes) as '0' | '15' | '30' | '60'}
              onChange={(v) => muda({ antes: Number(v) })}
            />
          </div>
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 text-xs">
              <b>o que falta fazer</b>
              <span className="block text-tinta-suave">às {HORAS_PENDENTES.map((h) => h.slice(0, 2) + 'h').join(' e às ')}, lembra o que ainda não foi marcado hoje</span>
            </p>
            <TxtBtn active={cfg.pendentes} onClick={() => muda({ pendentes: !cfg.pendentes })}>
              {cfg.pendentes ? 'ligado' : 'ligar'}
            </TxtBtn>
          </div>
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 text-xs">
              <b>rotina</b>
              <span className="block text-tinta-suave">avisa cada item fixo do cronograma na hora dele</span>
            </p>
            <TxtBtn active={cfg.rotina} onClick={() => muda({ rotina: !cfg.rotina })}>
              {cfg.rotina ? 'ligado' : 'ligar'}
            </TxtBtn>
          </div>
          {nativo && (
            <TxtBtn
              onClick={() => {
                void testarAviso()
                app.log('[ ok ] um aviso de teste chega em 5 segundos')
              }}
            >
              testar
            </TxtBtn>
          )}
        </>
      )}
    </PixelCard>
  )
}

function AutoBackupLine() {
  const app = useApp()
  const [info, setInfo] = useState(readAutoBackup)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const on = () => setInfo(readAutoBackup())
    window.addEventListener('jos-autobackup', on)
    return () => window.removeEventListener('jos-autobackup', on)
  }, [])
  const quando = (ms: number) => {
    const d = new Date(ms)
    const dia = dateKey(d) === todayKey() ? 'hoje' : `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
    return `${dia} às ${pad(d.getHours())}:${pad(d.getMinutes())}`
  }
  return (
    <div className="text-xs leading-relaxed">
      {isNativeApp() && (
        <>
          {!info ? (
            <p>cópia automática: ainda não feita</p>
          ) : 'error' in info ? (
            <p>
              <span className="bg-salmao px-1 font-bold">[ !! ]</span> a cópia automática não funcionou neste celular ({info.error}). use [ exportar ] de vez em
              quando.
            </p>
          ) : (
            <p>
              cópia automática: <b>{quando(info.at)}</b>
              <span className="block break-all text-tinta-suave">em Documentos/{info.file}</span>
            </p>
          )}
          <TxtBtn
            className="-ml-1.5"
            disabled={busy}
            onClick={() => {
              setBusy(true)
              runAutoBackup(true)
                .then(() => {
                  const i = readAutoBackup()
                  app.log(i && !('error' in i) ? '[ ok ] cópia salva em Documentos' : '[ !! ] não deu pra salvar a cópia')
                })
                .finally(() => setBusy(false))
            }}
          >
            {busy ? 'salvando...' : 'fazer cópia agora'}
          </TxtBtn>
        </>
      )}
      <p className="text-tinta-suave">versão do app: {__APP_VERSION__}</p>
    </div>
  )
}

/* ---------------- jornada: cada nível é uma carta do tarô ---------------- */

/** "pro mago", "pra papisa", "pros amantes"... (do nv 22 em diante a carta não muda: diz o número do próximo nível) */
function praProxima(nivel: number) {
  if (nivel >= ARCANOS.length) return `pro nv ${pad(nivel + 1)}`
  const nome = cartaDoNivel(nivel + 1).nome
  if (nome.startsWith('os ')) return `pros ${nome.slice(3)}`
  if (nome.startsWith('as ')) return `pras ${nome.slice(3)}`
  if (nome.startsWith('o ')) return `pro ${nome.slice(2)}`
  if (nome.startsWith('a ')) return `pra ${nome.slice(2)}`
  return `pra ${nome}`
}

/** o nível de agora com a carta dos arcanos maiores, quanto falta pra próxima e as 22 cartas */
/** escondida por enquanto (os níveis saíram da tela até ter algo melhor) */
export function JornadaCard() {
  const app = useApp()
  const nivel = app.level
  const carta = cartaDoNivel(nivel)
  const atual = Math.min(nivel, ARCANOS.length) // do nv 22 em diante fica o mundo
  return (
    <PixelCard
      title="jornada"
      help={`cada tarefa feita vale ${XP.tarefa} xp e cada hábito ${XP.habito} (os extras valem o dobro quando todos os hábitos do período já estão batidos). a cada ${XP_PER_LEVEL} xp você sobe um nível e ganha a próxima carta dos arcanos maiores do tarô, na ordem da jornada do louco: do 0, o louco, ao XXI, o mundo. os níveis não acabam: do nv 22 em diante o mundo fica com você pra sempre. no topo, o nome da carta fica na cor forte quando tudo de hoje está feito, e salmão depois das 20h se mais da metade ainda estiver pendente.`}
      bodyClass="p-4"
    >
      <p className="text-xs font-bold text-tinta-suave">
        nv {pad(nivel)} · carta {carta.numeral}
      </p>
      <p className="font-pixel text-2xl leading-tight">{carta.cheio ?? carta.nome}</p>
      <p className="mt-0.5 text-xs text-tinta-suave">{carta.sobre}</p>
      <div className="mt-3 flex items-center gap-2">
        <HpBar value={app.xpInLevel} max={XP_PER_LEVEL} />
        <span className="text-xs font-bold">
          {app.xpInLevel}/{XP_PER_LEVEL} xp
        </span>
      </div>
      <p className="mt-1 text-xs text-tinta-suave">
        faltam {XP_PER_LEVEL - app.xpInLevel} xp {praProxima(nivel)}
      </p>
      <ol className="mt-3 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px]" aria-label="as cartas da jornada">
        {ARCANOS.map((c, i) => {
          const n = i + 1
          const agora = n === atual
          const feita = n < atual
          return (
            <li
              key={c.nome}
              aria-current={agora ? 'step' : undefined}
              className={`whitespace-nowrap px-1 py-0.5 ${agora ? 'cantos bg-forte font-bold text-white' : feita ? '' : 'text-tinta-clara'}`}
            >
              {feita ? '[x]' : agora ? '[>]' : '[ ]'} {n === ARCANOS.length ? `${n}+` : pad(n)} {c.nome}
            </li>
          )
        })}
      </ol>
    </PixelCard>
  )
}

/* ---------------- barra de baixo ---------------- */

/** escolhe os atalhos da barra de baixo (até MAX_ABAS, além do ~/). a grade tem a mesma ordem do meu computador */
function BarraCard() {
  const app = useApp()
  const [cheiaAviso, setCheiaAviso] = useState(false)
  const escolhidas = abasDe(app.settings.abas, app.telaLigada).map((a) => a.v)
  const cheia = escolhidas.length >= MAX_ABAS
  const salvar = (lista: View[]) => {
    setCheiaAviso(false)
    app.setSettings((s) => ({ ...s, abas: lista }))
  }
  const alternar = (v: View) => {
    if (escolhidas.includes(v)) salvar(escolhidas.filter((x) => x !== v))
    else if (cheia) setCheiaAviso(true)
    else salvar(ABAS.map((a) => a.v).filter((x) => x === v || escolhidas.includes(x)))
  }
  const ehPadrao = escolhidas.join() === abasDe(ABAS_PADRAO, app.telaLigada).map((a) => a.v).join()
  const telas = ABAS.filter((a) => app.telaLigada(a.v))
  return (
    <PixelCard
      title="barra de baixo"
      help={`a barra de baixo tem o ~/ (a tela inicial: lá o meu computador abre qualquer tela) e até ${MAX_ABAS} atalhos. toque numa tela pra pôr ou tirar da barra. ela segue a mesma ordem do meu computador e vai junto pra nuvem, se ela estiver ligada.`}
      bodyClass="p-4"
    >
      <div className="grid grid-cols-3 gap-2">
        {telas.map((a) => {
          const on = escolhidas.includes(a.v)
          return (
            <button
              key={a.v}
              type="button"
              aria-pressed={on}
              onClick={() => alternar(a.v)}
              className={`flex min-h-[44px] items-center justify-center whitespace-nowrap px-1 text-xs font-bold ${
                on ? 'cantos bg-forte text-white' : `moldura bg-campo active:bg-claro ${cheia ? 'text-tinta-clara' : ''}`
              }`}
            >
              {a.label}
            </button>
          )
        })}
      </div>
      <div className="mt-3 flex min-h-9 items-center justify-between gap-2 text-xs font-bold">
        <span className={cheiaAviso ? 'bg-salmao px-1' : 'text-tinta-suave'} aria-live="polite">
          {cheiaAviso ? `já tem ${MAX_ABAS}: tire um antes` : `na barra: ${escolhidas.length} de ${MAX_ABAS}`}
        </span>
        {!ehPadrao && <TxtBtn onClick={() => salvar(ABAS_PADRAO)}>padrão</TxtBtn>}
      </div>
    </PixelCard>
  )
}

/* ---------------- nuvem ---------------- */

function syncLabel(ms: number | null) {
  if (!ms) return 'ainda não sincronizou'
  const d = new Date(ms)
  const day = dateKey(d) === todayKey() ? 'hoje' : `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
  return `${day} às ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const CLOUD_TAG: Record<CloudState, { label: string; tone: 'gray' | 'salmao' | 'neon' }> = {
  off: { label: 'desligada', tone: 'gray' },
  out: { label: 'sem conta', tone: 'gray' },
  syncing: { label: 'ligada', tone: 'neon' },
  ok: { label: 'ligada', tone: 'neon' },
  offline: { label: 'offline', tone: 'gray' },
  error: { label: 'atenção', tone: 'salmao' },
  choose: { label: 'atenção', tone: 'salmao' },
}

/** nuvem (Supabase): conectar o projeto → entrar / criar conta → sincroniza sozinho */
function CloudCard() {
  const app = useApp()
  const st = useCloudStatus()
  const saved = readCloudConfig()
  const [url, setUrl] = useState(saved?.url ?? '')
  const [key, setKey] = useState(saved?.key ?? '')
  const [mode, setMode] = useState<'entrar' | 'criar'>('entrar')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  /** nuvem desligada: o formulário só abre ao tocar em [ ligar nuvem ] */
  const [setup, setSetup] = useState(false)

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setErr(null)
    try {
      await fn()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'algo deu errado')
    } finally {
      setBusy(false)
    }
  }

  const connect = () =>
    run(async () => {
      const { confirmEmail } = await connectCloudProject(url, key)
      setMode('criar')
      setNote(
        confirmEmail
          ? 'projeto conectado. crie sua conta: o supabase vai mandar um link de confirmação pro seu e-mail.'
          : 'projeto conectado. agora crie sua conta (ou entre, se já tiver).',
      )
      app.log('[ ok ] projeto conectado')
    })

  const enter = () =>
    run(async () => {
      if (!email.trim() || !pass) throw new Error('preencha e-mail e senha')
      if (mode === 'entrar') {
        await cloudSignIn(email, pass)
        setPass('')
        setNote(null)
        app.log('[ ok ] nuvem ligada')
        return
      }
      const r = await cloudSignUp(email, pass)
      setPass('')
      if (r === 'confirm') {
        setMode('entrar')
        setNote('quase lá: abra o link que chegou no seu e-mail e depois toque em [ entrar ]. (se esse e-mail já tinha conta, é só entrar.)')
      } else {
        setNote(null)
        app.log('[ ok ] nuvem ligada')
      }
    })

  const tag = CLOUD_TAG[st.state]
  const signedIn = st.state !== 'off' && st.state !== 'out'
  const line =
    st.state === 'syncing'
      ? 'sincronizando...'
      : st.state === 'ok'
        ? `em dia · última sincronização ${syncLabel(st.lastSync)}`
        : st.state === 'offline'
          ? 'sem internet: as mudanças ficam guardadas aqui e sobem quando a conexão voltar.'
          : st.state === 'error'
            ? `[ !! ] ${st.message}`
            : ''

  return (
    <PixelCard
      title="nuvem"
      action={<Tag tone={tag.tone}>{tag.label}</Tag>}
      bodyClass="space-y-3 p-4"
      help={
        <>
          guarda uma cópia dos seus dados no supabase (grátis) pra usar o app no celular e no pc com os mesmos dados. sem internet, tudo continua
          funcionando aqui.
          <br />o 1º aparelho que entrar manda os dados pra nuvem; nos outros, é só entrar com a mesma conta. depois, cada mudança sobe sozinha em
          poucos segundos. sair não apaga nada deste aparelho.
          <br />
          <b>como ligar</b>:
          <ol className="mt-1 list-decimal space-y-1 pl-4">
            <li>
              crie uma conta em <b>supabase.com</b> e um projeto novo. a senha do banco é sua: guarde.
            </li>
            <li>
              no projeto, abra o <b>SQL Editor</b>, cole o arquivo <b>supabase/schema.sql</b> e toque em <b>Run</b>.
            </li>
            <li>
              toque em <b>Connect</b> (no topo do projeto) ou vá em <b>Project Settings → API Keys</b> e copie o <b>Project URL</b> e a chave{' '}
              <b>publishable</b> (ou a <b>anon public</b>).
            </li>
            <li>
              aqui, toque em <b>[ ligar nuvem ]</b>, cole os dois e toque em <b>[ conectar projeto ]</b>.
            </li>
          </ol>
        </>
      }
    >
      {st.state === 'off' && !setup && (
        <BlockBtn tone="neon" className="w-full" onClick={() => setSetup(true)}>
          [ ligar nuvem ]
        </BlockBtn>
      )}
      {st.state === 'off' && setup && (
        <>
          <Labeled label="project url">
            <Field
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://xxxx.supabase.co"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </Labeled>
          <Labeled label="chave publishable / anon public" help="é a chave pública: pode ficar no app. nunca cole a secret / service_role (o app recusa).">
            <Field
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="sb_publishable_... ou eyJ..."
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </Labeled>
          <div className="flex items-center gap-2">
            <BlockBtn tone="neon" className="flex-1" disabled={busy || !url.trim() || !key.trim()} onClick={connect}>
              {busy ? '[ testando... ]' : '[ conectar projeto ]'}
            </BlockBtn>
            <TxtBtn onClick={() => setSetup(false)}>cancelar</TxtBtn>
          </div>
        </>
      )}

      {st.state === 'out' && (
        <>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="min-w-0 truncate">
              projeto: <b>{st.project}</b>
            </span>
            <TxtBtn
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await forgetCloudProject()
                  setNote(null)
                })
              }
            >
              trocar
            </TxtBtn>
          </div>
          <Segmented
            flat
            options={[
              { id: 'entrar', label: 'entrar' },
              { id: 'criar', label: 'criar conta' },
            ]}
            value={mode}
            onChange={(v) => {
              setMode(v)
              setErr(null)
            }}
          />
          <Labeled label="e-mail">
            <Field type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" autoCapitalize="off" spellCheck={false} />
          </Labeled>
          <Labeled label="senha" help={mode === 'criar' ? 'mínimo 6 caracteres. é a senha da sua conta no app (não a do banco).' : undefined}>
            <Field
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !busy) enter()
              }}
            />
          </Labeled>
          <BlockBtn tone="neon" className="w-full" disabled={busy} onClick={enter}>
            {busy ? '[ conectando... ]' : mode === 'entrar' ? '[ entrar ]' : '[ criar conta ]'}
          </BlockBtn>
        </>
      )}

      {signedIn && (
        <>
          <p className="text-xs">
            conta: <b className="break-all">{st.email}</b>
          </p>
          {st.state === 'choose' ? (
            <div className="moldura bg-salmao p-2 text-xs">
              <p className="font-bold">a nuvem já tem dados de outro aparelho, e este aparelho também. qual versão fica?</p>
              <p className="mt-1">a escolhida substitui a outra. se tiver dúvida, exporte um backup antes.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <BlockBtn size="sm" disabled={busy} onClick={() => run(() => resolveCloudChoice('cloud'))}>
                  [ usar os da nuvem ]
                </BlockBtn>
                <BlockBtn size="sm" disabled={busy} onClick={() => run(() => resolveCloudChoice('device'))}>
                  [ manter os daqui ]
                </BlockBtn>
              </div>
            </div>
          ) : (
            <p className={`text-xs leading-snug ${st.state === 'error' ? 'font-bold text-perigo' : 'text-tinta'}`} role="status">
              {line}
            </p>
          )}
          <div className="flex gap-2">
            <BlockBtn className="flex-1" disabled={busy || st.state === 'syncing' || st.state === 'choose'} onClick={() => run(syncNow)}>
              [ sincronizar ]
            </BlockBtn>
            <BlockBtn
              className="flex-1"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await cloudSignOut()
                  setNote(null)
                })
              }
            >
              [ sair ]
            </BlockBtn>
          </div>
        </>
      )}

      {note && <p className="border-2 border-dashed border-linha bg-claro p-2 text-xs leading-relaxed">{note}</p>}
      {err && (
        <p className="moldura bg-salmao p-2 text-xs font-bold" role="alert">
          [ !! ] {err}
        </p>
      )}
    </PixelCard>
  )
}

/* ---------------- missões, títulos e molduras ---------------- */

/** escolher o título (embaixo do nome) e a moldura da foto, entre os ganhos nas missões */
function EnfeitesCard() {
  const app = useApp()
  const p = app.profile
  const { titulos, molduras, efeitos } = app.missoes
  const { tituloAtual, molduraAtual, efeitoAtual } = app
  // os trancados: os títulos das missões que valem pra você (telas ligadas) que ainda não ganhou
  const trancados = app.missoes.lista.flatMap((m) => m.premios.filter((x) => x.tipo === 'titulo' && !titulos.includes(x.id)).map((x) => x.id))
  const [verTrancados, setVerTrancados] = useState(false)
  /** tocar num trancado espia ele: mostra como fica e qual missão libera (sem equipar) */
  const [espia, setEspia] = useState<Espia | null>(null)
  const alternarEspia = (e: Espia) => setEspia((cur) => (cur && cur.tipo === e.tipo && cur.id === e.id ? null : e))
  const painel = (tipo: Espia['tipo']) => espia?.tipo === tipo && <EspiaPainel espia={espia} onClose={() => setEspia(null)} />
  return (
    <PixelCard
      recolhe
      title="enfeites"
      help="o título aparece embaixo do seu nome na home, a moldura enfeita a sua foto e o efeito enfeita o card da home. cada missão completa dá um título (e as marcantes, moldura ou efeito). embaixo dos títulos aparece o que o seu título significa. os trancados aparecem apagadinhos: toque num deles pra espiar e ver qual missão libera."
    >
      <SubTitle>título</SubTitle>
      <div className="flex flex-wrap gap-1.5">
        {titulos.map((t) => {
          const on = t === tituloAtual
          return (
            <button
              key={t}
              type="button"
              aria-pressed={on}
              onClick={() => app.setProfile((x) => ({ ...x, titulo: t }))}
              className={`px-2 py-1 text-xs font-bold ${on ? 'cantos bg-forte text-white' : 'moldura bg-campo active:bg-claro'}`}
            >
              ★ {t}
            </button>
          )
        })}
      </div>
      <SignificadoTitulo t={tituloAtual} />
      {trancados.length > 0 && (
        <>
          <TxtBtn className="mt-1" onClick={() => setVerTrancados((v) => !v)}>
            {verTrancados ? 'esconder os trancados' : `ver os ${trancados.length} títulos trancados`}
          </TxtBtn>
          {verTrancados && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {trancados.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => alternarEspia({ tipo: 'titulo', id: t })}
                  className="moldura bg-claro px-2 py-1 text-xs font-bold text-tinta-clara"
                >
                  ★ ???
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {painel('titulo')}
      <SubTitle>moldura</SubTitle>
      <div className="grid grid-cols-3 gap-x-2 gap-y-3 pt-3">
        {MOLDURAS.map((m) => {
          const tem = molduras.includes(m.id)
          const on = m.id === molduraAtual
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={on}
              onClick={() => (tem ? app.setProfile((x) => ({ ...x, moldura: m.id })) : alternarEspia({ tipo: 'moldura', id: m.id }))}
              className={`flex flex-col items-center gap-2 px-1 pb-1.5 pt-3 text-[11px] font-bold ${on ? 'cantos bg-forte text-white' : 'active:bg-claro'} ${tem ? '' : 'opacity-45'}`}
            >
              <ComMoldura moldura={m.id}>
                <ProfilePhoto profile={p} className="h-12 w-12 border-2 border-linha" />
              </ComMoldura>
              <span className="leading-tight">
                {m.nome}
                {!tem && <span className="block text-[10px] font-normal">(trancada)</span>}
              </span>
            </button>
          )
        })}
      </div>
      {painel('moldura')}
      <OrigemEnfeite tipo="moldura" id={molduraAtual} />
      <SubTitle>efeito do card</SubTitle>
      <div className="grid grid-cols-2 gap-2">
        {EFEITOS.map((x) => {
          const tem = efeitos.includes(x.id)
          const on = x.id === efeitoAtual
          return (
            <button
              key={x.id}
              type="button"
              aria-pressed={on}
              onClick={() => (tem ? app.setProfile((p) => ({ ...p, efeito: x.id })) : alternarEspia({ tipo: 'efeito', id: x.id }))}
              className={`relative isolate min-h-[52px] overflow-hidden moldura px-2 text-xs font-bold ${on ? 'bg-forte text-white' : tem ? 'bg-campo active:bg-claro' : 'bg-claro text-tinta-clara'}`}
            >
              {tem && <EfeitoCard efeito={x.id} />}
              <span className="relative z-40 leading-tight">
                {x.nome}
                {!tem && <span className="block text-[10px] font-normal">(trancado)</span>}
              </span>
            </button>
          )
        })}
      </div>
      {painel('efeito')}
      <OrigemEnfeite tipo="efeito" id={efeitoAtual} />
    </PixelCard>
  )
}

/** o que o título quer dizer: de qual missão ele veio (categoria, nível e o que foi feito) */
function SignificadoTitulo({ t }: { t: string }) {
  const app = useApp()
  const m = origemTitulo(t)
  const quando = m ? quandoGanhou(app.profile.missoesQuando?.[m.id], app.today) : null
  return (
    <div className="mt-2 flex items-start gap-2.5 moldura afundado bg-claro p-2 text-xs">
      {m && <Emblema m={m} />}
      <p className="min-w-0 flex-1 leading-snug">
        <b>★ {t}</b>
        <br />
        {m ? (
          <>
            <span className="font-bold">
              {categoriaDe(m.categoria).nome} · {nomeNivel(m)}
            </span>
            <span className="text-tinta-suave">
              {' '}
              · veio da missão <b>{m.nome}</b>: {m.desc}.{quando ? ` ganhou ${quando}.` : ''}
            </span>
          </>
        ) : (
          <span className="text-tinta-suave">o título de quem acabou de chegar no meaow. complete missões pra ganhar outros.</span>
        )}
      </p>
    </div>
  )
}

/** de onde veio a moldura / o efeito em uso: a missão, o que foi feito e quando ganhou */
function OrigemEnfeite({ tipo, id }: { tipo: 'moldura' | 'efeito'; id: string }) {
  const app = useApp()
  const m = MISSOES.find((x) => x.premios.some((p) => p.tipo === tipo && p.id === id))
  if (!m) return null
  const quando = quandoGanhou(app.profile.missoesQuando?.[m.id], app.today)
  return (
    <div className="mt-2 flex items-start gap-2.5 moldura afundado bg-claro p-2 text-xs">
      <Emblema m={m} />
      <p className="min-w-0 flex-1 leading-snug text-tinta-suave">
        {tipo === 'moldura' ? 'essa moldura' : 'esse efeito'} veio da missão <b className="text-tinta">{m.nome}</b>: {m.desc}.{quando ? ` ganhou ${quando}.` : ''}
      </p>
    </div>
  )
}

type Espia = { tipo: 'titulo' | 'moldura' | 'efeito'; id: string }

/** a prévia de um enfeite trancado: ele grandão + a missão que libera e quanto falta */
function EspiaPainel({ espia, onClose }: { espia: Espia; onClose: () => void }) {
  const app = useApp()
  const acha = (x: Missao) => x.premios.some((p) => p.tipo === espia.tipo && p.id === espia.id)
  const m = app.missoes.lista.find(acha) ?? MISSOES.find(acha)
  const v = m ? Math.min(m.conta(app.missoes.contagem), m.meta) : 0
  return (
    <div className="mt-3 moldura afundado bg-claro p-3">
      <div className="flex justify-center py-2">
        {espia.tipo === 'moldura' && (
          <ComMoldura moldura={espia.id}>
            <ProfilePhoto profile={app.profile} className="h-24 w-24 border-2 border-linha" />
          </ComMoldura>
        )}
        {espia.tipo === 'efeito' && (
          <div className="relative h-24 w-full overflow-hidden moldura bg-janela">
            <EfeitoCard efeito={espia.id} />
          </div>
        )}
        {espia.tipo === 'titulo' && <span className="bg-forte px-2 py-1 text-sm font-bold text-white">★ {espia.id}</span>}
      </div>
      {m && (
        <div className="mt-2 text-xs">
          <p>
            libera com a missão <b>{m.nome}</b>: {m.desc}
          </p>
          <div className="mt-1 flex items-center gap-2">
            <HpBar value={v} max={m.meta} />
            <b className="tabular-nums">
              {v}/{m.meta}
            </b>
          </div>
        </div>
      )}
      <div className="mt-2 flex justify-end">
        <TxtBtn onClick={onClose}>fechar</TxtBtn>
      </div>
    </div>
  )
}

/** o que é um emblema: a missão (categoria e nível), quanto falta, o que dá e (se já ganhou) pôr ou tirar da home */
function EmblemaInfo({ id, onClose }: { id: string; onClose: () => void }) {
  const app = useApp()
  const m = app.missoes.lista.find((x) => x.id === id) ?? MISSOES.find((x) => x.id === id)
  if (!m) return null
  const tem = app.emblemasLiberados.includes(m.id)
  const naHome = app.emblemasHome.includes(m.id)
  const v = Math.min(m.conta(app.missoes.contagem), m.meta)
  const cheio = !naHome && app.emblemasHome.length >= 6
  const alternar = () =>
    app.setProfile((p) => {
      const atual = p.emblemas ?? app.emblemasHome
      return { ...p, emblemas: naHome ? atual.filter((x) => x !== m.id) : [...atual, m.id] }
    })
  return (
    <div className="moldura afundado bg-claro p-3 text-xs">
      <div className="flex items-center gap-3">
        <Emblema m={m} tem={tem} tam="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">{m.nome}</p>
          <p className="text-[11px] font-bold" style={{ color: `color-mix(in oklab, ${NIVEIS[m.nivel].cor} 55%, var(--color-tinta))` }}>
            {categoriaDe(m.categoria).nome} · {nomeNivel(m)}
          </p>
          <p className="text-tinta-suave">{m.desc}</p>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <HpBar value={v} max={m.meta} />
        <b className="tabular-nums">
          {v}/{m.meta}
        </b>
        {app.missoes.completas.has(m.id) && <Tag tone="neon">completa</Tag>}
      </div>
      {app.missoes.completas.has(m.id) && quandoGanhou(app.profile.missoesQuando?.[m.id], app.today) && (
        <p className="mt-1 text-[11px] text-tinta-suave">ganhou {quandoGanhou(app.profile.missoesQuando?.[m.id], app.today)}</p>
      )}
      <p className="mt-1.5 text-[11px]">
        dá:{' '}
        {m.premios.map((x, i) => (
          <span key={x.id}>
            {i > 0 && ' + '}
            <span className="bg-destaque px-1 font-bold">{nomePremio(x)}</span>
          </span>
        ))}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-end gap-1">
        {tem ? (
          <TxtBtn active={naHome} disabled={cheio} onClick={alternar}>
            {naHome ? '★ na home' : cheio ? 'home cheia (6)' : 'mostrar na home'}
          </TxtBtn>
        ) : (
          <span className="mr-auto text-tinta-suave">// complete a missão pra ganhar</span>
        )}
        <TxtBtn onClick={onClose}>fechar</TxtBtn>
      </div>
    </div>
  )
}

/** uma missão na lista: emblema, nome, nível, quanto falta e o prêmio. tocar abre o emblema */
function LinhaMissao({ m, onAbrir }: { m: Missao; onAbrir: () => void }) {
  const app = useApp()
  const feito = app.missoes.completas.has(m.id)
  const v = Math.min(m.conta(app.missoes.contagem), m.meta)
  return (
    <button type="button" onClick={onAbrir} className={`flex w-full items-start gap-2.5 py-1.5 text-left active:bg-claro ${feito ? 'opacity-70' : ''}`}>
      <Emblema m={m} tem={feito} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <b className="truncate text-sm">{m.nome}</b>
          <span className="shrink-0 text-xs font-bold tabular-nums">
            {v}/{m.meta}
          </span>
        </span>
        <span className="block text-xs text-tinta-suave">
          <b style={{ color: `color-mix(in oklab, ${NIVEIS[m.nivel].cor} 55%, var(--color-tinta))` }}>{nomeNivel(m)}</b> · {m.desc}
          {feito && quandoGanhou(app.profile.missoesQuando?.[m.id], app.today) && <> · ganhou {quandoGanhou(app.profile.missoesQuando?.[m.id], app.today)}</>}
        </span>
        <span className="mt-1 block">
          <HpBar value={v} max={m.meta} />
        </span>
        <span className="mt-0.5 block text-[11px]">
          dá:{' '}
          {m.premios.map((x, i) => (
            <span key={x.id}>
              {i > 0 && ' + '}
              <span className="bg-destaque px-1 font-bold">{nomePremio(x)}</span>
            </span>
          ))}
        </span>
      </span>
    </button>
  )
}

/** as missões por categoria: os emblemas da categoria (do bronze ao diamante) e a próxima missão de cada trilha */
function MissoesCard() {
  const app = useApp()
  const { completas, lista: todas } = app.missoes
  const [aberta, setAberta] = useState<CategoriaId | null>(null)
  const [emblema, setEmblema] = useState<string | null>(null)
  const lenda = todas.find((m) => m.nivel === 0)
  const cats = CATEGORIAS.filter((c) => todas.some((m) => m.categoria === c.id && m.nivel !== 0))
  return (
    <PixelCard
      recolhe
      title="missões"
      action={
        <b className="text-sm">
          {completas.size}/{todas.length}
        </b>
      }
      help="você ganha coisas usando o meaow. cada tela tem as suas missões, em trilhas que vão ficando mais difíceis: bronze, prata, ouro e diamante. cada missão completa dá um emblema (o ícone da tela com a cor do nível; o enfeitinho no canto diz a trilha) e um título, e as marcantes dão moldura ou efeito. contam tudo o que você já fez, desde o começo. pets e erva só entram se estiverem ligados nos extras."
    >
      <p className="mb-2 text-[11px] text-tinta-suave">toque num emblema pra ver o que ele é e pra pôr ele na home (até 6).</p>
      <div className="space-y-1">
        {cats.map((c) => {
          const ms = todas.filter((m) => m.categoria === c.id && m.nivel !== 0)
          const feitas = ms.filter((m) => completas.has(m.id)).length
          const on = aberta === c.id
          // a próxima de cada trilha (a primeira não completa)
          const proximas = [...new Set(ms.map((m) => m.trilha))]
            .map((tr) => ms.find((m) => m.trilha === tr && !completas.has(m.id)))
            .filter((m): m is Missao => !!m)
          return (
            <div key={c.id} className="border-b border-dashed border-linha/50 pb-2 last:border-b-0">
              <button type="button" aria-expanded={on} onClick={() => setAberta(on ? null : c.id)} className="flex min-h-[44px] w-full items-center gap-2 text-left">
                <Icone id={c.icone} className="h-7 w-7" />
                <b className="flex-1 text-sm">{c.nome}</b>
                <span className="text-xs font-bold tabular-nums">
                  {feitas}/{ms.length}
                </span>
                <span className="w-6 text-center text-xs font-bold">{on ? '[-]' : '[+]'}</span>
              </button>
              <div className="flex flex-wrap gap-1.5">
                {ms.map((m) => {
                  const tem = app.emblemasLiberados.includes(m.id)
                  const naHome = app.emblemasHome.includes(m.id)
                  const sel = emblema === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={sel}
                      aria-label={`emblema: ${m.nome} (${nomeNivel(m)})`}
                      onClick={() => setEmblema(sel ? null : m.id)}
                      className={`relative ${sel ? 'outline outline-2 outline-offset-2 outline-[var(--color-barra)]' : ''}`}
                    >
                      <Emblema m={m} tem={tem} />
                      {naHome && <span className="absolute -left-1 -top-1.5 bg-forte px-0.5 text-[9px] font-bold leading-tight text-white">★</span>}
                    </button>
                  )
                })}
              </div>
              {emblema && ms.some((m) => m.id === emblema) && (
                <div className="mt-2">
                  <EmblemaInfo id={emblema} onClose={() => setEmblema(null)} />
                </div>
              )}
              {on && (
                <div className="mt-2 space-y-1">
                  {proximas.length > 0 && <p className="text-[11px] font-bold">próximas:</p>}
                  {proximas.map((m) => (
                    <LinhaMissao key={m.id} m={m} onAbrir={() => setEmblema(m.id)} />
                  ))}
                  {proximas.length === 0 && <p className="text-xs text-tinta-suave">// categoria completa ★</p>}
                </div>
              )}
            </div>
          )
        })}
      </div>
      {lenda && (
        <div className="mt-3 moldura bg-claro p-2">
          <LinhaMissao m={lenda} onAbrir={() => setEmblema(emblema === lenda.id ? null : lenda.id)} />
          {emblema === lenda.id && <EmblemaInfo id={lenda.id} onClose={() => setEmblema(null)} />}
        </div>
      )}
    </PixelCard>
  )
}

/** apagar dados: recomeçar uma parte do app (ou tudo) do zero. pede pra digitar "apagar" e dá pra desfazer logo depois */
function ApagarCard() {
  const app = useApp()
  const [aberto, setAberto] = useState(false)
  const [areas, setAreas] = useState<AreaDados[]>([])
  const [conf, setConf] = useState('')
  const opcoes: { id: AreaDados; nome: string; desc: string }[] = [
    { id: 'financas', nome: 'finanças', desc: 'lançamentos, saldo, cofre, a receber e sobras (volta pra tela de começar)' },
    { id: 'cron', nome: 'cronograma', desc: 'tarefas, rotina e o que já foi concluído' },
    { id: 'habitos', nome: 'hábitos', desc: 'os hábitos e todas as marcações' },
    { id: 'diario', nome: 'diário', desc: 'todos os logs e humores' },
    { id: 'notas', nome: 'notas', desc: 'todas as notas e a nota rápida' },
    { id: 'despensa', nome: 'casa', desc: 'despensa, lista do mercado e tarefas da casa' },
    ...(app.petsLigado ? [{ id: 'pets' as const, nome: 'pets', desc: 'pets, ração, coisas, saúde e compras' }] : []),
    ...(app.ervaLigada ? [{ id: 'erva' as const, nome: 'erva', desc: 'compras, becks e pesagens' }] : []),
    { id: 'tudo', nome: 'tudo', desc: 'o app inteiro do zero, com nome, foto e jornada (tema e fonte ficam)' },
  ]
  const tudo = areas.includes('tudo')
  const alternar = (id: AreaDados) => setAreas((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]))
  const fechar = () => {
    setAberto(false)
    setAreas([])
    setConf('')
  }
  const apagar = () => {
    if (areas.length === 0) return app.log('[ !! ] escolha o que apagar')
    if (conf.trim().toLowerCase() !== 'apagar') return app.log('[ !! ] digite apagar pra confirmar')
    // salva uma cópia antes (no celular, em Documentos) e só então apaga
    const a = areas
    void runAutoBackup(true).finally(() => app.apagarDados(a))
    fechar()
  }
  return (
    <PixelCard
      title="apagar dados"
      help="pra recomeçar do zero uma parte do app (ex: as finanças) ou ele todo. o histórico antigo some de vez (e da nuvem também, se ela estiver ligada). logo depois aparece [ desfazer ] por uns segundos. no celular, antes de apagar o app salva uma cópia em Documentos (até a próxima cópia automática): se quiser guardar pra sempre, use [ exportar ] no backup."
    >
      {!aberto ? (
        <TxtBtn danger onClick={() => setAberto(true)}>
          recomeçar do zero...
        </TxtBtn>
      ) : (
        <div className="space-y-2">
          <p className="text-xs font-bold">o que você quer apagar?</p>
          <div className="space-y-1">
            {opcoes.map((o) => {
              const on = tudo || areas.includes(o.id)
              return (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={on}
                  disabled={tudo && o.id !== 'tudo'}
                  onClick={() => alternar(o.id)}
                  className="flex min-h-[40px] w-full items-start gap-2 py-1 text-left text-xs disabled:opacity-60"
                >
                  <span className={`shrink-0 font-bold ${on ? 'bg-salmao' : ''}`}>{on ? '[X]' : '[ ]'}</span>
                  <span className="min-w-0 leading-snug">
                    <b>{o.nome}</b> <span className="text-tinta-suave">· {o.desc}</span>
                  </span>
                </button>
              )
            })}
          </div>
          {areas.length > 0 && (
            <Labeled label='pra confirmar, digite "apagar"'>
              <Field value={conf} onChange={(e) => setConf(e.target.value)} placeholder="apagar" autoCapitalize="none" />
            </Labeled>
          )}
          <div className="flex items-center gap-2">
            <BlockBtn tone="salmao" size="sm" onClick={apagar}>
              [ apagar ]
            </BlockBtn>
            <TxtBtn onClick={fechar}>cancelar</TxtBtn>
          </div>
        </div>
      )}
    </PixelCard>
  )
}

/** modo dev: liga/desliga tocando 10x no ~/perfil lá em cima (como o "número da versão" do Android) */
function useToqueDev() {
  const app = useApp()
  const toques = useRef<{ n: number; t: number }>({ n: 0, t: 0 })
  return () => {
    const agora = Date.now()
    const r = toques.current
    r.n = agora - r.t > 1500 ? 1 : r.n + 1
    r.t = agora
    const ligado = !!app.settings.dev
    if (r.n >= 10) {
      r.n = 0
      app.setSettings((s) => ({ ...s, dev: !ligado }))
      app.log(ligado ? '[ dev ] modo dev desligado' : '[ dev ] modo dev ligado ★')
    } else if (r.n >= 6) app.log(`[ dev ] faltam ${10 - r.n} toques`)
  }
}

/** as opções do modo dev (só aparece com ele ligado) */
function DevCard() {
  const app = useApp()
  const s = app.settings
  const linha = (nome: string, desc: string, on: boolean, alternar: () => void) => (
    <div className="flex items-center gap-3 border-b-2 border-dashed border-linha py-2 last:border-b-0">
      <div className="min-w-0 flex-1 text-xs">
        <p className="font-bold">{nome}</p>
        <p className="text-tinta-suave">{desc}</p>
      </div>
      <TxtBtn active={on} onClick={alternar}>
        {on ? 'ligado' : 'ligar'}
      </TxtBtn>
    </div>
  )
  return (
    <PixelCard
      title="modo dev"
      headerClass="bg-destaque"
      bodyClass="px-4 py-1"
      help="opções escondidas pra testar o app. pra sair, toque no [ desligar modo dev ] ou 10x no ~/perfil lá em cima."
    >
      {linha('várias marcações por dia', 'hábitos sem a trava de 1 quadradinho por dia', !!s.testMode, () => app.setSettings((x) => ({ ...x, testMode: !x.testMode })))}
      {linha('todos os enfeites', 'títulos, molduras e efeitos liberados (as missões continuam contando de verdade)', !!s.devEnfeites, () =>
        app.setSettings((x) => ({ ...x, devEnfeites: !x.devEnfeites })),
      )}
      <div className="py-2">
        <TxtBtn danger onClick={() => app.setSettings((x) => ({ ...x, dev: false }))}>
          desligar modo dev
        </TxtBtn>
      </div>
    </PixelCard>
  )
}
