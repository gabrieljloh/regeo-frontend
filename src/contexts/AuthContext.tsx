import { createContext, useContext, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../services/supabase'
import type { UserRole } from '../types'

interface AuthContextValue {
  session: Session | null
  loading: boolean
  role: UserRole | null
}

const AuthContext = createContext<AuthContextValue>({ session: null, loading: true, role: null })

async function fetchRole(userId: string): Promise<UserRole> {
  const { data } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .single()
  return (data?.role as UserRole) ?? 'technician'
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [role, setRole] = useState<UserRole | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      if (data.session) {
        setRole(await fetchRole(data.session.user.id))
      }
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session)
      if (session) {
        setRole(await fetchRole(session.user.id))
      } else {
        setRole(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  return <AuthContext.Provider value={{ session, loading, role }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
