import { useEffect, useState, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  BookMarked, Search, Bell, Menu, X, LayoutDashboard, ScanLine,
  LogOut, User, GraduationCap, Armchair, BookOpen
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import ThemeSelector from './ThemeSelector';

export default function Navbar() {
  const { user, logout, isAdmin, isLibrarian } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggest, setShowSuggest] = useState(false);
  const [unread, setUnread] = useState(0);
  const menuRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
    setMobileNavOpen(false);
    setShowSuggest(false);
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setShowSuggest(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api.get('/notifications').then((res) => {
      if (active) setUnread(res.data.unreadCount || 0);
    }).catch(() => {});
    return () => { active = false; };
  }, [user, location.pathname]);

  useEffect(() => {
    if (search.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      api.get('/books/search/suggestions', { params: { q: search.trim() } })
        .then((res) => {
          setSuggestions(res.data.suggestions || []);
          setShowSuggest(true);
        })
        .catch(() => {});
    }, 220);
    return () => clearTimeout(timer);
  }, [search]);

  const submitSearch = (e) => {
    e.preventDefault();
    setShowSuggest(false);
    navigate(`/books?search=${encodeURIComponent(search)}`);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const dashboardPath = isAdmin ? '/admin' : isLibrarian ? '/librarian' : '/dashboard';

  return (
    <header style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, zIndex: 50 }}>
      <div className="container flex-between" style={{ height: 68, gap: 12 }}>
        <Link to="/" className="flex" style={{ alignItems: 'center', gap: 9, flexShrink: 0 }}>
          <div style={{ width: 34, height: 34, borderRadius: 10, background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <BookMarked size={20} color="#fff" />
          </div>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.28rem', color: 'var(--navy)' }}>
            E-BookNest
          </span>
        </Link>

        {/* Live Search with Suggestions */}
        <div ref={searchRef} className="navbar-search" style={{ position: 'relative', flex: 1, maxWidth: 380 }}>
          <form onSubmit={submitSearch}>
            <Search size={16} style={{ position: 'absolute', left: 14, top: 12, color: 'var(--text-muted)' }} />
            <input
              className="input"
              style={{ paddingLeft: 38, borderRadius: 999, background: 'var(--surface-soft)' }}
              placeholder="Search books, authors, ISBN, Book ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onFocus={() => suggestions.length > 0 && setShowSuggest(true)}
            />
          </form>
          {showSuggest && suggestions.length > 0 && (
            <div className="card" style={{ position: 'absolute', top: 46, left: 0, right: 0, zIndex: 80, padding: 6, boxShadow: 'var(--shadow-lg)' }}>
              {suggestions.map((s) => (
                <Link
                  key={s.id}
                  to={`/books/${s.book_id || s.id}`}
                  onClick={() => setShowSuggest(false)}
                  style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8, color: 'var(--text)' }}
                  className="suggest-row"
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{s.title}</div>
                    <div className="muted" style={{ fontSize: '0.75rem' }}>{s.author} · {s.category}</div>
                  </div>
                  <span className={`badge ${s.available_copies > 0 ? 'badge-success' : 'badge-amber'}`}>
                    {s.available_copies > 0 ? 'Available' : 'Waitlist'}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <nav className="flex" style={{ alignItems: 'center', gap: 6 }}>
          <div className="desktop-nav-links flex" style={{ alignItems: 'center', gap: 4 }}>
            <Link to="/books" className="btn btn-ghost btn-sm"><BookOpen size={15} /> Catalog</Link>
            <Link to="/exams" className="btn btn-ghost btn-sm"><GraduationCap size={15} /> Exam Prep</Link>
            <Link to="/seats" className="btn btn-ghost btn-sm"><Armchair size={15} /> Seats</Link>
          </div>

          <ThemeSelector compact />

          {!user && (
            <div className="desktop-nav-links flex" style={{ alignItems: 'center', gap: 6 }}>
              <Link to="/login" className="btn btn-outline btn-sm">Log in</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Sign up</Link>
            </div>
          )}

          {user && (
            <>
              <Link to="/qr-scanner" className="btn btn-ghost btn-sm" title="Scan QR / Barcode">
                <ScanLine size={17} />
              </Link>
              <Link to="/notifications" className="btn btn-ghost btn-sm" style={{ position: 'relative' }} title="Notifications">
                <Bell size={17} />
                {unread > 0 && (
                  <span style={{
                    position: 'absolute', top: 2, right: 2, background: 'var(--color-danger)',
                    color: '#fff', fontSize: 10, fontWeight: 700, borderRadius: 999,
                    minWidth: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}>{unread > 9 ? '9+' : unread}</span>
                )}
              </Link>
              <Link to={dashboardPath} className="btn btn-primary btn-sm" title="Dashboard">
                <LayoutDashboard size={15} /> <span className="hide-xs">Dashboard</span>
              </Link>
              <div ref={menuRef} style={{ position: 'relative' }}>
                <button className="btn btn-ghost btn-sm" onClick={() => setMenuOpen((o) => !o)}>
                  <User size={16} /> <span className="hide-xs">{user.name?.split(' ')[0]}</span>
                </button>
                {menuOpen && (
                  <div className="card" style={{ position: 'absolute', right: 0, top: 42, minWidth: 190, padding: 8, zIndex: 80, boxShadow: 'var(--shadow-lg)' }}>
                    <div style={{ padding: '6px 10px 8px', borderBottom: '1px solid var(--border)', marginBottom: 6 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{user.name}</div>
                      <span className="badge badge-blue" style={{ marginTop: 4, textTransform: 'capitalize' }}>
                        {String(user.role || '').replace('_', ' ')}
                      </span>
                    </div>
                    <Link to="/profile" className="btn btn-ghost btn-sm btn-block" style={{ justifyContent: 'flex-start' }}>Profile & Theme</Link>
                    <Link to="/tracking" className="btn btn-ghost btn-sm btn-block" style={{ justifyContent: 'flex-start' }}>Process Tracking</Link>
                    <button className="btn btn-ghost btn-sm btn-block" style={{ justifyContent: 'flex-start', color: 'var(--color-danger)' }} onClick={handleLogout}>
                      <LogOut size={15} /> Log out
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          <button
            className="btn btn-ghost btn-sm mobile-menu-btn"
            onClick={() => setMobileNavOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            {mobileNavOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </nav>
      </div>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div style={{ borderTop: '1px solid var(--border)', background: 'var(--surface)', padding: '14px 20px 18px' }}>
          <form onSubmit={submitSearch} className="mb-16">
            <input
              className="input"
              placeholder="Search books, authors, ISBN…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </form>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Link to="/books" className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start' }}>Browse Catalog</Link>
            <Link to="/exams" className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start' }}>Government Exam Prep</Link>
            <Link to="/seats" className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start' }}>Reading Room Seats</Link>
            <Link to="/about" className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start' }}>Rules & Institution Info</Link>
            <Link to="/contact" className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start' }}>Contact & Support</Link>
            {!user && (
              <div className="flex gap-8 mt-8">
                <Link to="/login" className="btn btn-outline btn-sm" style={{ flex: 1 }}>Log in</Link>
                <Link to="/register" className="btn btn-primary btn-sm" style={{ flex: 1 }}>Sign up</Link>
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        .suggest-row:hover { background: var(--surface-soft); text-decoration: none; }
        .mobile-menu-btn { display: none; }
        @media (max-width: 900px) {
          .desktop-nav-links { display: none !important; }
          .mobile-menu-btn { display: inline-flex !important; }
        }
        @media (max-width: 520px) {
          .hide-xs { display: none; }
        }
      `}</style>
    </header>
  );
}
