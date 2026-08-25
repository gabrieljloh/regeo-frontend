import { NavLink } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import styles from './BottomNav.module.css'

export function BottomNav() {
  const { role } = useAuth()

  return (
    <nav className={styles.nav}>
      <NavLink to="/" end className={({ isActive }) => isActive ? styles.active : styles.link}>
        Mapa
      </NavLink>
      <NavLink to="/list" className={({ isActive }) => isActive ? styles.active : styles.link}>
        Lista
      </NavLink>
      {role === 'admin' ? (
        <NavLink to="/admin/users" className={({ isActive }) => isActive ? styles.active : styles.link}>
          Usuários
        </NavLink>
      ) : (
        <NavLink
          to="/add"
          className={({ isActive }) => `${styles.addBtn} ${isActive ? styles.addBtnActive : ''}`}
        >
          +
        </NavLink>
      )}
      <NavLink to="/reports" className={({ isActive }) => isActive ? styles.active : styles.link}>
        Relatórios
      </NavLink>
      <NavLink to="/profile" className={({ isActive }) => isActive ? styles.active : styles.link}>
        Perfil
      </NavLink>
    </nav>
  )
}
