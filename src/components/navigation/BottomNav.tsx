import { NavLink } from 'react-router-dom'
import { Map, List, Plus, BarChart3, User, Users } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'

const itemClass = ({ isActive }: { isActive: boolean }) =>
  `flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[0.7rem] no-underline transition-colors ${
    isActive ? 'font-semibold text-primary' : 'text-muted-foreground'
  }`

export function BottomNav() {
  const { role } = useAuth()

  return (
    <nav
      className="flex shrink-0 items-center justify-around border-t border-border bg-white py-1"
      /* Afasta a barra do indicador de gestos no edge-to-edge (viewport-fit=cover). */
      style={{ paddingBottom: 'calc(0.25rem + env(safe-area-inset-bottom))' }}
    >
      <NavLink to="/" end className={itemClass}>
        <Map className="size-5" /> Mapa
      </NavLink>
      <NavLink to="/list" className={itemClass}>
        <List className="size-5" /> Lista
      </NavLink>
      {role === 'admin' ? (
        <NavLink to="/admin/users" className={itemClass}>
          <Users className="size-5" /> Usuários
        </NavLink>
      ) : (
        <NavLink
          to="/add"
          aria-label="Adicionar registro"
          className={({ isActive }) =>
            `-mt-2 flex size-13 shrink-0 items-center justify-center rounded-full text-white no-underline shadow-lg shadow-primary/40 transition-colors ${
              isActive ? 'bg-primary/90' : 'bg-primary'
            }`
          }
        >
          <Plus className="size-7" />
        </NavLink>
      )}
      <NavLink to="/reports" className={itemClass}>
        <BarChart3 className="size-5" /> Relatórios
      </NavLink>
      <NavLink to="/profile" className={itemClass}>
        <User className="size-5" /> Perfil
      </NavLink>
    </nav>
  )
}
