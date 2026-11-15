import { useRef, useState } from 'react'
import { exportBackup, importBackup, processPhoto } from '../device'
import { BlockBtn, Field, PixelCard, ProfilePhoto, ScreenHeader, Segmented, TxtBtn } from '../ui'
import { useApp } from '../store'

/* ============================================================
   ~/perfil — foto (do aparelho), nome e backup dos dados
   ============================================================ */

export function ProfileScreen() {
  const app = useApp()
  const p = app.profile
  const photoInput = useRef<HTMLInputElement>(null)
  const backupInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState(p.name)
  const [pendingBackup, setPendingBackup] = useState<File | null>(null)

  const onPhoto = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const { photo, pixel } = await processPhoto(file)
      app.setProfile((x) => ({ ...x, photo, photoPixel: pixel }))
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
      <ScreenHeader path="~/perfil" onBack={() => app.setView('dashboard')} />

      <PixelCard title="foto" bodyClass="flex flex-col items-center gap-3 p-4">
        <ProfilePhoto profile={p} className="h-48 w-48 border-[3px] border-black" />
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
            <TxtBtn danger onClick={() => app.setProfile((x) => ({ ...x, photo: null, photoPixel: null, pixel: false }))}>
              remover foto
            </TxtBtn>
          </>
        )}
        <p className="text-center text-[11px] text-gray-500">a foto é recortada no centro (quadrada) e fica salva só neste aparelho.</p>
      </PixelCard>

      <PixelCard title="nome" bodyClass="flex gap-2 p-4">
        <Field value={name} onChange={(e) => setName(e.target.value)} maxLength={24} aria-label="seu nome" />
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

      <PixelCard title="backup" bodyClass="space-y-2 p-3">
        <p className="text-[11px] text-gray-600">seus dados ficam só neste aparelho. exporte um backup antes de trocar de celular ou reinstalar o app.</p>
        <div className="flex gap-2">
          <BlockBtn className="flex-1" onClick={exportBackup}>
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
          <div className="border-2 border-black bg-salmao p-2 text-xs">
            <p className="font-bold">substituir TODOS os dados atuais por &quot;{pendingBackup.name}&quot;?</p>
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
    </div>
  )
}
