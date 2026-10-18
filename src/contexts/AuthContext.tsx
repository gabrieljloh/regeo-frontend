import { createContext, useContext, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, readStoredSession } from '../services/supabase'
import type { UserRole } from '../types'

interface AuthContextValue {
  session: Session | null
  loading: boolean
  role: UserRole | null
}

const AuthContext = createContext<AuthContextValue>({ session: null, loading: true, role: null })

const ROLE_CACHE_KEY = 'regeo:role'

function cachedRole(): UserRole | null {
  const r = localStorage.getItem(ROLE_CACHE_KEY)
  return r === 'admin' || r === 'technician' ? r : null
}

// Resolve o papel tolerando offline: sem internet (ou se a chamada falhar) usa o
// cache; quando consegue buscar, atualiza o cache. Evita que um admin vire
// "technician" (perdendo acessos) só por abrir o app sem rede.
async function resolveRole(userId: string): Promise<UserRole> {
  if (!navigator.onLine) return cachedRole() ?? 'technician'
  try {
    const { data } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single()
    const role = (data?.role as UserRole) ?? cachedRole() ?? 'technician'
    localStorage.setItem(ROLE_CACHE_KEY, role)
    return role
  } catch {
    return cachedRole() ?? 'technician'
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [role, setRole] = useState<UserRole | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      // Rede de segurança offline: se o SDK não devolver a sessão, recupera a
      // persistida no localStorage para o usuário seguir logado em campo.
      const current = data.session ?? readStoredSession()
      setSession(current)
      if (current) setRole(await resolveRole(current.user.id))
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, next) => {
      if (event === 'SIGNED_OUT') {
        // Logout "fantasma" offline: a renovação do token falha sem internet e o
        // SDK pode emitir SIGNED_OUT; em campo isso NÃO deve derrubar a sessão.
        // Logout de verdade (botão Sair) ocorre online e é respeitado.
        if (!navigator.onLine) return
        setSession(null)
        setRole(null)
        localStorage.removeItem(ROLE_CACHE_KEY)
        return
      }
      const current = next ?? readStoredSession()
      setSession(current)
      if (current) setRole(await resolveRole(current.user.id))
    })

    return () => subscription.unsubscribe()
  }, [])

  return <AuthContext.Provider value={{ session, loading, role }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
