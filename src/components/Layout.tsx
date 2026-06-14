import { Outlet, NavLink } from 'react-router-dom'

const navItems = [
  { to: '/', label: 'ダッシュボード', icon: '🏠' },
  { to: '/review', label: '復習', icon: '📖' },
  { to: '/browse', label: 'カード管理', icon: '🗂️' },
  { to: '/settings', label: '設定', icon: '⚙️' }
]

export default function Layout() {
  return (
    <div className="flex h-screen bg-nm">
      <aside className="w-56 flex flex-col py-6 px-3 shrink-0 nm-card-sm rounded-none" style={{ borderRadius: 0 }}>
        <div className="mb-8 px-3">
          <h1 className="text-xl font-bold tracking-tight" style={{ color: 'var(--nm-accent)' }}>SpacedRep</h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--nm-muted)' }}>忘却曲線で記憶定着</p>
        </div>
        <nav className="flex flex-col gap-2">
          {navItems.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive ? 'nm-inset-sm' : 'nm-btn'
                }`
              }
              style={({ isActive }) => ({
                color: isActive ? 'var(--nm-accent)' : 'var(--nm-muted)',
              })}
            >
              <span>{icon}</span>
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="flex-1 overflow-auto bg-nm">
        <Outlet />
      </main>
    </div>
  )
}
