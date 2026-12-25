import { registerSW } from 'virtual:pwa-register'

interface EventoInstalar extends Event {
  prompt(): Promise<unknown>
}

let convite: EventoInstalar | null = null
let versaoNova = false
let avisar = () => {}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  convite = e as EventoInstalar
  avisar()
})
window.addEventListener('appinstalled', () => {
  convite = null
  avisar()
})

const UMA_HORA = 3_600_000
const atualizar = registerSW({
  onNeedRefresh() {
    versaoNova = true
    avisar()
  },
  onRegisteredSW(_url, registro) {
    if (!registro) return
    const procurar = () => {
      if (navigator.onLine) registro.update().catch(() => {})
    }
    setInterval(procurar, UMA_HORA)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) procurar()
    })
  },
})

/** Chama a função quando aparecer versão nova ou mudar a possibilidade de instalar. */
export const aoMudarApp = (f: () => void) => (avisar = f)

export const temVersaoNova = () => versaoNova
export const aplicarVersaoNova = () => atualizar(true)

const instalado = () =>
  !window.matchMedia('(display-mode: browser)').matches || (navigator as { standalone?: boolean }).standalone === true

// O iPad recente se apresenta como Mac, mas tem toque.
const ehApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/** 'convite' abre a janela do navegador; 'manual' precisa de instruções na tela. */
export function comoInstalar(): 'convite' | 'manual' | null {
  if (instalado()) return null
  return convite ? 'convite' : ehApple() ? 'manual' : null
}

export async function instalar(): Promise<void> {
  const c = convite
  convite = null
  await c?.prompt()
  avisar()
}
