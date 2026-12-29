import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen, Sparkles, ArrowRight, GraduationCap,
  Megaphone, Clock, ScanLine, Bot, Compass
} from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import BookCard from '../components/BookCard';
import Hero3D from '../components/Hero3D';
import ScrollReveal from '../components/ScrollReveal';
import KineticText from '../components/KineticText';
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
      {/* 3D Hero + Kinetic Typography + Glass Search */}
      <Hero3D
        institution={institution}
        search={search}
        setSearch={setSearch}
        onSubmit={submitSearch}
      />

      {/* Floating Glass Category Dock */}
      <div className="container" style={{ marginTop: -38, position: 'relative', zIndex: 5 }}>
        <div className="glass-card flex-between" style={{ padding: '18px 24px', borderRadius: 18, flexWrap: 'wrap', gap: 14 }}>
          {CATEGORIES.slice(0, 6).map((cat) => (
            <Link key={cat} to={`/books?category=${encodeURIComponent(cat)}`} className="text-sm" style={{ color: 'var(--text)', fontWeight: 600 }}>
              {cat}
            </Link>
          ))}
          <Link to="/books" className="text-sm arrow-nudge flex gap-8" style={{ color: 'var(--primary)', fontWeight: 700, alignItems: 'center' }}>
            All categories <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* Bento Grid: Platform Experience Highlights */}
      <section className="container" style={{ marginTop: 42 }}>
        <ScrollReveal variant="fade-up">
          <div className="flex-between mb-16" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <span className="badge badge-blue mb-8">SMART LIBRARY ECOSYSTEM</span>
              <KineticText text="Everything your campus needs in one unified space" highlight="campus unified" as="h2" style={{ margin: 0, fontSize: 'clamp(1.35rem, 2.5vw, 1.85rem)' }} />
            </div>
          </div>

          <div className="bento-grid">
            <Link to="/books?ebook=true" className="bento-card bento-span-2 bento-featured-gradient" style={{ minHeight: 205 }}>
              <div className="flex-between">
                <span className="glass-pill"><BookOpen size={14} /> 3D Reading Room</span>
                <ArrowRight size={18} className="micro-arrow" color="#93C5FD" />
              </div>
              <div className="mt-24">
                <h3 style={{ fontSize: '1.35rem', marginBottom: 6 }}>Realistic 3D Page-Turn Digital Reader</h3>
                <p className="text-sm muted" style={{ margin: 0, maxWidth: 460 }}>
                  Explore six illustrated field guides and institutional PDFs with natural page curls, bookmarks, zoom controls, and resume reading.
                </p>
              </div>
            </Link>

            <Link to="/exams" className="bento-card bento-tint-blue">
              <div className="flex-between">
                <span className="badge badge-blue"><GraduationCap size={13} /> 8 Exam Tracks</span>
                <ArrowRight size={16} className="micro-arrow" color="var(--primary)" />
              </div>
              <div className="mt-16">
                <h4 style={{ fontSize: '1.08rem', marginBottom: 4 }}>Govt Exam Prep Hub</h4>
                <p className="text-sm muted" style={{ margin: 0 }}>TNPSC, UPSC, SSC, Banking & Railway mocks with instant analytics.</p>
              </div>
            </Link>

            <Link to="/qr-scanner" className="bento-card bento-tint-teal">
              <div className="flex-between">
                <span className="badge badge-teal"><ScanLine size={13} /> Instant Lookup</span>
                <ArrowRight size={16} className="micro-arrow" color="var(--accent)" />
              </div>
              <div className="mt-16">
                <h4 style={{ fontSize: '1.08rem', marginBottom: 4 }}>QR & Barcode Scanner</h4>
                <p className="text-sm muted" style={{ margin: 0 }}>Scan shelf codes to check availability, borrow, or reserve on the spot.</p>
              </div>
            </Link>

            <Link to={user ? '/recommendations' : '/books'} className="bento-card bento-span-2">
              <div className="flex-between">
                <span className="badge badge-amber"><Compass size={13} /> Personalized Discovery</span>
                <ArrowRight size={16} className="micro-arrow" color="var(--text-muted)" />
              </div>
              <div className="mt-16">
                <h4 style={{ fontSize: '1.12rem', marginBottom: 4 }}>Department-Aware Smart Recommendations</h4>
                <p className="text-sm muted" style={{ margin: 0 }}>Tailored picks driven by your department, course, reading history, and top-rated campus books.</p>
              </div>
            </Link>

            <div className="bento-card bento-span-2 glass-card">
              <div className="flex-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                <span className="badge badge-blue"><Bot size={13} /> NestAI Assistant</span>
                {institution?.library_hours && (
                  <span className="text-sm muted flex gap-8" style={{ alignItems: 'center' }}>
                    <Clock size={13} /> {institution.library_hours}
                  </span>
                )}
              </div>
              <div className="mt-16">
                <h4 style={{ fontSize: '1.12rem', marginBottom: 4 }}>Ask NestAI About Catalog, Rules & PDFs</h4>
                <p className="text-sm muted" style={{ margin: 0 }}>
                  Click the glowing assistant button at the bottom-right anytime for RAG-grounded answers with page citations.
                </p>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* Institutional Announcements Bento Strip */}
      {announcements.length > 0 && (
        <section className="container" style={{ marginTop: 34 }}>
          <ScrollReveal variant="fade-up" delay={60}>
            <div className="bento-card" style={{ padding: '20px 22px', background: 'var(--surface-soft)' }}>
              <div className="flex-between" style={{ flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                <div className="flex gap-8" style={{ alignItems: 'center', fontWeight: 700, color: 'var(--navy)' }}>
                  <Megaphone size={17} color="var(--primary)" /> Library Announcements
                </div>
                <Link to="/about" className="text-sm arrow-nudge flex gap-8" style={{ fontWeight: 600, alignItems: 'center' }}>
                  Rules & Timings <ArrowRight size={13} />
                </Link>
              </div>
              <div className="bento-grid-3">
                {announcements.slice(0, 3).map((a) => (
                  <div key={a.id} className="card" style={{ padding: 15 }}>
                    <span className="badge badge-blue mb-8" style={{ textTransform: 'capitalize' }}>{a.category.replace('_', ' ')}</span>
                    <div style={{ fontWeight: 700, fontSize: '0.94rem', marginBottom: 4 }}>{a.title}</div>
                    <p className="text-sm muted" style={{ margin: 0, lineHeight: 1.5 }}>{a.content}</p>
                  </div>
                ))}
              </div>
            </div>
          </ScrollReveal>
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
          <ScrollReveal variant="fade-up">
            <div className="flex-between mb-24">
              <h2><Sparkles size={20} style={{ verticalAlign: -3 }} color="var(--accent)" /> Recommended For You</h2>
              <Link to="/recommendations" className="text-sm arrow-nudge flex gap-8" style={{ fontWeight: 600, alignItems: 'center' }}>
                Explore all picks <ArrowRight size={13} />
              </Link>
            </div>
            <div className="grid-books">{personalized.map((b) => <BookCard key={b.id} book={b} />)}</div>
          </ScrollReveal>
        </section>
      )}

      {/* Featured */}
      {!error && (
        <section className="container" style={{ marginTop: 48 }}>
          <ScrollReveal variant="fade-up">
            <div className="flex-between mb-24">
              <h2>Top Rated Books</h2>
              <Link to="/books?sort=rating" className="text-sm arrow-nudge flex gap-8" style={{ fontWeight: 600, alignItems: 'center' }}>
                View all <ArrowRight size={13} />
              </Link>
            </div>
            {loading ? <BookSkeletonGrid count={4} /> : (
              <div className="grid-books">{featured.map((b) => <BookCard key={b.id} book={b} />)}</div>
            )}
          </ScrollReveal>
        </section>
      )}

      {/* Popular */}
      {!error && (
        <section className="container" style={{ marginTop: 48 }}>
          <ScrollReveal variant="fade-up" delay={50}>
            <div className="flex-between mb-24">
              <h2>Popular This Week</h2>
              <Link to="/books?sort=popular" className="text-sm arrow-nudge flex gap-8" style={{ fontWeight: 600, alignItems: 'center' }}>
                View all <ArrowRight size={13} />
              </Link>
            </div>
            {loading ? <BookSkeletonGrid count={4} /> : (
              <div className="grid-books">{popular.map((b) => <BookCard key={b.id} book={b} />)}</div>
            )}
          </ScrollReveal>
        </section>
      )}

      {/* Recently added */}
      {!error && (
        <section className="container" style={{ margin: '48px auto 64px' }}>
          <ScrollReveal variant="fade-up" delay={70}>
            <div className="flex-between mb-24">
              <h2>Recently Added</h2>
              <Link to="/books?sort=recent" className="text-sm arrow-nudge flex gap-8" style={{ fontWeight: 600, alignItems: 'center' }}>
                View all <ArrowRight size={13} />
              </Link>
            </div>
            {loading ? <BookSkeletonGrid count={8} /> : (
              <div className="grid-books">{recent.map((b) => <BookCard key={b.id} book={b} />)}</div>
            )}
          </ScrollReveal>
        </section>
      )}

      {/* Exam & AI CTA */}
      <ScrollReveal variant="scale-in">
        <section className="container" style={{ marginBottom: 20 }}>
          <div className="bento-card bento-featured-gradient flex-between" style={{ flexWrap: 'wrap', gap: 20, padding: '34px 30px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.3rem' }}>
                <GraduationCap size={21} style={{ verticalAlign: -3 }} color="#60A5FA" /> Preparing for TNPSC, UPSC, SSC, Banking or Railways?
              </h3>
              <p className="muted" style={{ margin: '8px 0 0', maxWidth: 620 }}>
                Access subject notes, PYQs, daily practice questions, and timed mock exams with instant explanations.
              </p>
            </div>
            <div className="flex gap-12" style={{ flexWrap: 'wrap' }}>
              <Link to="/exams" className="btn btn-amber">Open Exam Prep Hub</Link>
              {!user && <Link to="/register" className="glass-pill">Join Library</Link>}
            </div>
          </div>
        </section>
      </ScrollReveal>
    </div>
  );
}
