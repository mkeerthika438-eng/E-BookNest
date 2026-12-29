import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, BookOpen, GraduationCap, ScanLine, Sparkles, Layers, ShieldCheck } from 'lucide-react';
import KineticText from './KineticText';

export default function Hero3D({ institution, search, setSearch, onSubmit }) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMouseMove = (e) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: Number((-y * 8).toFixed(2)), ry: Number((x * 10).toFixed(2)) });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0 });

  return (
    <section
      className="hero-3d-section"
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
    >
      <div className="hero-3d-ambient" aria-hidden="true">
        <span className="hero-orb hero-orb-1" />
        <span className="hero-orb hero-orb-2" />
        <span className="hero-grid-plane" />
      </div>

      <div className="container hero-3d-grid">
        {/* Left: Kinetic Typography + Glass Search + Action Pills */}
        <div className="hero-3d-copy">
          <span className="glass-pill hero-eyebrow">
            <Sparkles size={14} />
            {institution?.institution_name || 'E-BookNest Smart Institutional Library'}
          </span>

          <KineticText
            text="Discover, borrow, and read — built for your campus"
            highlight="borrow read campus"
            as="h1"
            className="hero-kinetic-title"
          />

          <p className="hero-3d-subtitle">
            {institution?.tagline ||
              'Explore physical & 3D digital books, scan QR codes in seconds, ask NestAI over uploaded PDFs, and prepare for TNPSC, UPSC, SSC & Banking exams.'}
          </p>

          <form onSubmit={onSubmit} className="hero-glass-search">
            <div className="hero-search-input-wrap">
              <Search size={18} className="hero-search-icon" />
              <input
                className="hero-search-input"
                placeholder="Search by title, author, ISBN, Barcode, or Book ID…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-amber hero-search-btn">Search</button>
          </form>

          <div className="hero-action-pills">
            <Link to="/books?ebook=true" className="glass-pill hero-action-link">
              <BookOpen size={15} /> 3D E-Books
            </Link>
            <Link to="/exams" className="glass-pill hero-action-link">
              <GraduationCap size={15} /> Govt Exam Hub
            </Link>
            <Link to="/qr-scanner" className="glass-pill hero-action-link">
              <ScanLine size={15} /> Scan QR / Barcode
            </Link>
          </div>
        </div>

        {/* Right: Layered 3D Floating Digital Library Visual */}
        <div className="hero-3d-stage" aria-hidden="true">
          <div
            className="hero-3d-scene"
            style={{
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
            }}
          >
            {/* Floating Glass Card Back */}
            <div className="hero-3d-card-back glass-panel-dark">
              <div className="hero-mini-bars">
                <span style={{ width: '72%' }} />
                <span style={{ width: '54%' }} />
                <span style={{ width: '84%' }} />
              </div>
              <small>Smart Catalog Sync</small>
            </div>

            {/* Center 3D Book Stack */}
            <div className="hero-3d-book-stack">
              <div className="hero-stack-tome hero-tome-bottom">
                <span>ALGORITHMS & DATA</span>
              </div>
              <div className="hero-stack-tome hero-tome-mid">
                <span>COMPETITIVE EXAMS</span>
              </div>
              <div className="hero-stack-tome hero-tome-top">
                <div className="hero-tome-cover">
                  <span className="hero-tome-tag">3D EDITION</span>
                  <BookOpen size={30} strokeWidth={1.5} />
                  <strong>E-BookNest</strong>
                  <small>Interactive Digital Reader</small>
                </div>
                <div className="hero-tome-pages" />
              </div>
            </div>

            {/* Floating Glass Badges */}
            <div className="hero-float-badge hero-float-1 glass-panel-dark">
              <Layers size={15} color="#60A5FA" />
              <div>
                <strong>6 Interactive 3D Guides</strong>
                <span>Real page-turn physics</span>
              </div>
            </div>

            <div className="hero-float-badge hero-float-2 glass-panel-dark">
              <ShieldCheck size={15} color="#2DD4BF" />
              <div>
                <strong>NestAI + 8 Exam Tracks</strong>
                <span>PDF RAG & Timed Mocks</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
