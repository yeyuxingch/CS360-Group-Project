import { NavLink } from 'react-router-dom'
import { FlaskConical, DatabaseZap, Sigma } from 'lucide-react'

const links = [
  { to: '/solve', label: 'Solve', icon: FlaskConical },
  { to: '/results', label: 'Results', icon: DatabaseZap },
  { to: '/prove', label: 'Prove Bound', icon: Sigma },
]

export default function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-gray-800 bg-gray-950/95 backdrop-blur">
      <div className="container mx-auto max-w-6xl px-4">
        <div className="flex h-14 items-center gap-8">
          {/* Logo */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600">
              <FlaskConical className="h-4 w-4 text-white" />
            </div>
            <span className="font-semibold text-white text-sm leading-tight">
              OSS <span className="text-indigo-400">noNN</span>
            </span>
          </div>

          {/* Nav */}
          <nav className="flex items-center gap-1">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-indigo-600/20 text-indigo-300'
                      : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <span className="rounded-full border border-emerald-800 bg-emerald-950 px-2 py-0.5 text-xs text-emerald-400">
              Heuristic Mode
            </span>
          </div>
        </div>
      </div>
    </header>
  )
}
