const CHAVE = 'senha.recorde.classico'

/** Menor número de tentativas já usado para desarmar, ou null. */
export function lerRecorde(): number | null {
  try {
    const n = Number(localStorage.getItem(CHAVE))
    return Number.isInteger(n) && n > 0 ? n : null
  } catch {
    return null
  }
}

/** Guarda o resultado se for o melhor; devolve true quando é recorde novo. */
export function registrar(tentativas: number): boolean {
  const atual = lerRecorde()
  if (atual !== null && atual <= tentativas) return false
  try {
    localStorage.setItem(CHAVE, String(tentativas))
  } catch {
    // Sem armazenamento o recorde não fica salvo.
  }
  return true
}
