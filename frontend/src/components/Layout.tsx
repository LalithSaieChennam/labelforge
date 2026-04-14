import { Link, Outlet, useLocation } from 'react-router-dom'
import { Database } from 'lucide-react'

export default function Layout() {
  const location = useLocation()

  const navLinks = [
    { to: '/', label: 'Projects' },
    { to: '/annotators', label: 'Annotators' },
  ]

  return (
    <div className="min-h-screen bg-[#E4E4DE]">
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-sm border-b border-[#C4C5BA]">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-[#1B1B1B] font-semibold text-lg hover:opacity-80 transition-opacity">
            <Database className="w-5 h-5 text-[#595F39]" />
            LabelForge
          </Link>
          <nav className="flex items-center gap-6">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`text-sm transition-colors ${
                  location.pathname === link.to || (link.to === '/annotators' && location.pathname.startsWith('/annotators'))
                    ? 'text-[#595F39] font-medium'
                    : 'text-[#1B1B1B99] hover:text-[#1B1B1B]'
                }`}
              >
                {link.label}
              </Link>
            ))}
            <Link
              to="/new"
              className="text-sm bg-[#595F39] hover:bg-[#4A4F2F] text-white px-4 py-1.5 rounded-lg transition-all duration-200 hover:scale-[1.02] font-medium"
            >
              New Project
            </Link>
          </nav>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-6 py-10">
        <Outlet />
      </main>
    </div>
  )
}
