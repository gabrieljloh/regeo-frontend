import { createClient } from '@supabase/supabase-js'
import type { Session } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Mantém a sessão no localStorage e renova o token sozinho quando há rede.
    persistSession: true,
    autoRefreshToken: true,
  },
})

// Lê a sessão persistida direto do localStorage, como rede de segurança offline:
// se getSession() devolver null (ex.: a renovação do token falhou sem internet),
// ainda recuperamos o usuário salvo para o app NÃO deslogar em campo. A chave é a
// padrão do supabase-js: sb-<ref>-auth-token (ref = subdomínio do projeto).
export function readStoredSession(): Session | null {
  try {
    const ref = new URL(supabaseUrl).hostname.split('.')[0]
    const raw = localStorage.getItem(`sb-${ref}-auth-token`)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    const session = parsed?.currentSession ?? parsed
    return session?.user ? (session as Session) : null
  } catch {
    return null
  }
}
