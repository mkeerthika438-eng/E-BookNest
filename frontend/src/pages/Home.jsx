import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search, ScanLine, BookOpen, Sparkles, ArrowRight, GraduationCap,
  Armchair, Megaphone, Clock
} from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import BookCard from '../components/BookCard';
import { BookSkeletonGrid, ErrorState } from '../components/StateViews';

const CATEGORIES = ['Computer Science', 'Programming', 'AI', 'Machine Learning', 'Database', 'Networking', 'Fiction', 'Science', 'Mathematics'];

export default function Home() {
  const { user } = useAuth();
  const [institution, setInstitution] = useState(null);
  const [announcements, setAnnouncements] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [popular, setPopular] = useState([]);
  const [recent, setRecent] = useState([]);
  const [personalized, setPersonalized] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  const loadData = () => {
    setLoading(true);
    setError('');
    Promise.all([
      api.get('/books?sort=rating&limit=4'),
      api.get('/books?sort=popular&limit=4'),
      api.get('/books?sort=recent&limit=8'),
      api.get('/institution').catch(() => ({ data: {} }))
    ])
      .then(([a, b, c, inst]) => {
        setFeatured(a.data.books || []);
        setPopular(b.data.books || []);
        setRecent(c.data.books || []);
        setInstitution(inst.data?.institution || null);
        setAnnouncements(inst.data?.announcements || []);
      })
      .catch((err) => {
        setError(extractErrorMessage(err, 'Could not connect to the library server.'));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    if (!user) { setPersonalized([]); return; }
    api.get('/recommendations')
      .then((res) => setPersonalized(res.data?.sections?.recommendedForYou?.slice(0, 4) || []))
      .catch(() => {});
  }, [user]);

  const submitSearch = (e) => {
    e.preventDefault();
    navigate(`/books?search=${encodeURIComponent(search)}`);
  };

  return (
    <div>
      {/* Hero */}
      <section style={{ background: 'var(--hero-gradient)', color: '#fff', padding: '64px 0 92px' }}>
        <div className="container" style={{ textAlign: 'center' }}>
          <span className="badge" style={{ background: 'rgba(255,255,255,0.16)', color: '#E0F2FE', marginBottom: 16 }}>
            {institution?.institution_name || 'Smart Institutional Digital Library'}
          </span>
          <h1 style={{ color: '#fff', fontSize: 'clamp(1.9rem, 4vw, 2.75rem)', maxWidth: 760, margin: '0 auto 14px' }}>
            Discover, borrow, and read — built for your campus
          </h1>
          <p style={{ color: '#CBD5E1', maxWidth: 620, margin: '0 auto 30px', fontSize: '1.02rem', lineHeight: 1.6 }}>
            {institution?.tagline || 'Search physical & digital books, scan QR codes, read 3D e-books, reserve reading room seats, and ace TNPSC, UPSC, SSC & Banking exams.'}
          </p>

          <form onSubmit={submitSearch} className="flex-center" style={{ gap: 10, maxWidth: 580, margin: '0 auto' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={17} style={{ position: 'absolute', left: 16, top: 15, color: '#64748B' }} />
              <input
                className="input"
                style={{ paddingLeft: 42, height: 48, borderRadius: 999, background: '#fff', color: '#0F172A' }}
                placeholder="Search by title, author, ISBN, Barcode, or Book ID…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button className="btn btn-amber" style={{ height: 48, padding: '0 24px' }}>Search</button>
          </form>

          <div className="flex-center gap-12 mt-24" style={{ flexWrap: 'wrap' }}>
            <Link to="/books?ebook=true" className="btn btn-outline" style={{ borderColor: 'rgba(255,255,255,0.6)', color: '#fff' }}>
              <BookOpen size={16} /> 3D E-Books
            </Link>
            <Link to="/exams" className="btn btn-outline" style={{ borderColor: 'rgba(255,255,255,0.6)', color: '#fff' }}>
              <GraduationCap size={16} /> Govt Exam Hub
            </Link>
            <Link to="/qr-scanner" className="btn btn-outline" style={{ borderColor: 'rgba(255,255,255,0.6)', color: '#fff' }}>
              <ScanLine size={16} /> Scan QR / Barcode
            </Link>
            <Link to="/seats" className="btn btn-outline" style={{ borderColor: 'rgba(255,255,255,0.6)', color: '#fff' }}>
              <Armchair size={16} /> Reserve Seat
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Category Strip */}
      <div className="container" style={{ marginTop: -44 }}>
        <div className="card flex-between" style={{ padding: '20px 26px', flexWrap: 'wrap', gap: 16 }}>
          {CATEGORIES.slice(0, 6).map((cat) => (
            <Link key={cat} to={`/books?category=${encodeURIComponent(cat)}`} className="text-sm" style={{ color: 'var(--text)', fontWeight: 600 }}>
              {cat}
            </Link>
          ))}
          <Link to="/books" className="text-sm" style={{ color: 'var(--primary)', fontWeight: 700 }}>
            All categories <ArrowRight size={13} style={{ verticalAlign: -2 }} />
          </Link>
        </div>
      </div>

      {/* Institutional Announcements & Hours */}
      {announcements.length > 0 && (
        <section className="container" style={{ marginTop: 32 }}>
          <div className="card" style={{ padding: '18px 22px', background: 'var(--surface-soft)' }}>
            <div className="flex-between" style={{ flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              <div className="flex gap-8" style={{ alignItems: 'center', fontWeight: 700, color: 'var(--navy)' }}>
                <Megaphone size={17} color="var(--primary)" /> Library Announcements
              </div>
              {institution?.library_hours && (
                <span className="text-sm muted flex gap-8" style={{ alignItems: 'center' }}>
                  <Clock size={14} /> {institution.library_hours}
                </span>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
              {announcements.slice(0, 3).map((a) => (
                <div key={a.id} className="card" style={{ padding: 14 }}>
                  <span className="badge badge-blue mb-8" style={{ textTransform: 'capitalize' }}>{a.category.replace('_', ' ')}</span>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: 4 }}>{a.title}</div>
                  <p className="text-sm muted" style={{ margin: 0, lineHeight: 1.5 }}>{a.content}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {error && (
        <section className="container" style={{ marginTop: 36 }}>
          <ErrorState title="Unable to load catalog" message={error} onRetry={loadData} />
        </section>
      )}

      {/* Personalized Picks when logged in */}
      {!error && user && personalized.length > 0 && (
        <section className="container" style={{ marginTop: 48 }}>
          <div className="flex-between mb-24">
            <h2><Sparkles size={20} style={{ verticalAlign: -3 }} color="var(--accent)" /> Recommended For You</h2>
            <Link to="/recommendations" className="text-sm" style={{ fontWeight: 600 }}>Explore all picks</Link>
          </div>
          <div className="grid-books">{personalized.map((b) => <BookCard key={b.id} book={b} />)}</div>
        </section>
      )}

      {/* Featured */}
      {!error && (
        <section className="container" style={{ marginTop: 48 }}>
          <div className="flex-between mb-24">
            <h2>Top Rated Books</h2>
            <Link to="/books?sort=rating" className="text-sm" style={{ fontWeight: 600 }}>View all</Link>
          </div>
          {loading ? <BookSkeletonGrid count={4} /> : (
            <div className="grid-books">{featured.map((b) => <BookCard key={b.id} book={b} />)}</div>
          )}
        </section>
      )}

      {/* Popular */}
      {!error && (
        <section className="container" style={{ marginTop: 48 }}>
          <div className="flex-between mb-24">
            <h2>Popular This Week</h2>
            <Link to="/books?sort=popular" className="text-sm" style={{ fontWeight: 600 }}>View all</Link>
          </div>
          {loading ? <BookSkeletonGrid count={4} /> : (
            <div className="grid-books">{popular.map((b) => <BookCard key={b.id} book={b} />)}</div>
          )}
        </section>
      )}

      {/* Recently added */}
      {!error && (
        <section className="container" style={{ margin: '48px auto 64px' }}>
          <div className="flex-between mb-24">
            <h2>Recently Added</h2>
            <Link to="/books?sort=recent" className="text-sm" style={{ fontWeight: 600 }}>View all</Link>
          </div>
          {loading ? <BookSkeletonGrid count={8} /> : (
            <div className="grid-books">{recent.map((b) => <BookCard key={b.id} book={b} />)}</div>
          )}
        </section>
      )}

      {/* Exam & AI CTA */}
      <section style={{ background: 'var(--primary-light)', padding: '44px 0' }}>
        <div className="container flex-between" style={{ flexWrap: 'wrap', gap: 20 }}>
          <div>
            <h3 style={{ margin: 0 }}><GraduationCap size={20} style={{ verticalAlign: -3 }} color="var(--primary)" /> Preparing for TNPSC, UPSC, SSC, Banking or Railways?</h3>
            <p className="muted" style={{ margin: '6px 0 0' }}>Access subject notes, PYQs, daily practice questions, and timed mock exams with instant explanations.</p>
          </div>
          <div className="flex gap-12">
            <Link to="/exams" className="btn btn-primary">Open Exam Prep Hub</Link>
            {!user && <Link to="/register" className="btn btn-outline">Join Library</Link>}
          </div>
        </div>
      </section>
    </div>
  );
}
