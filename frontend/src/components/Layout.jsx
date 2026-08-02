import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { signOut } from '../services/supabase';

const NAV_LINKS = [
  { to: '/fridge', label: 'Buzdolabı' },
  { to: '/recipes', label: 'Tarifler' },
  { to: '/shopping', label: 'Alışveriş' },
  { to: '/report', label: 'Rapor' },
  { to: '/profile', label: 'Profil' },
];

export default function Layout() {
  const setUser = useAppStore((s) => s.setUser);
  const setRecipes = useAppStore((s) => s.setRecipes);
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    await signOut();
    setUser(null);
    setRecipes(null);
    navigate('/login');
  }

  return (
    <div className="min-h-svh flex flex-col">
      <header className="sticky top-0 z-10 bg-paper/90 backdrop-blur border-b border-line">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-4 sm:px-6 py-3.5">
          <NavLink to="/fridge" className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-basil text-paper-card text-sm flex items-center justify-center ring-1 ring-basil-deep">
              🍽
            </span>
            <span className="font-display text-[1.35rem] leading-none text-ink tracking-tight">
              SmartPlate <span className="text-basil">AI</span>
            </span>
          </NavLink>

          <nav className="hidden md:flex items-center gap-1 text-sm">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded-full font-medium transition-colors ${
                    isActive
                      ? 'bg-basil-light text-basil-deep'
                      : 'text-ink-soft hover:text-ink hover:bg-paper-hover'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
            <button
              onClick={handleLogout}
              className="ml-2 px-3 py-1.5 rounded-full font-medium text-ink-faint hover:text-tomato hover:bg-tomato-light transition-colors"
            >
              Çıkış
            </button>
          </nav>

          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="md:hidden w-9 h-9 flex items-center justify-center rounded-lg text-ink-soft hover:bg-paper-hover"
            aria-label="Menü"
          >
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>

        {menuOpen && (
          <nav className="md:hidden border-t border-line px-4 py-2 flex flex-col">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `px-3 py-2.5 rounded-lg font-medium text-sm transition-colors ${
                    isActive
                      ? 'bg-basil-light text-basil-deep'
                      : 'text-ink-soft hover:text-ink hover:bg-paper-hover'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
            <button
              onClick={() => {
                setMenuOpen(false);
                handleLogout();
              }}
              className="text-left px-3 py-2.5 rounded-lg font-medium text-sm text-ink-faint hover:text-tomato hover:bg-tomato-light transition-colors"
            >
              Çıkış
            </button>
          </nav>
        )}
      </header>
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
