import { Link } from 'react-router-dom';
import { BookMarked } from 'lucide-react';

export default function Footer() {
  return (
    <footer style={{ background: '#0F172A', color: '#CBD5E1', marginTop: 60 }}>
      <div className="container" style={{ padding: '44px 24px 28px', display: 'flex', flexWrap: 'wrap', gap: 32, justifyContent: 'space-between' }}>
        <div style={{ maxWidth: 310 }}>
          <div className="flex" style={{ alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <BookMarked size={22} color="#60A5FA" />
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.15rem', color: '#fff' }}>E-BookNest</span>
          </div>
          <p className="text-sm" style={{ color: '#94A3B8', lineHeight: 1.6 }}>
            Smart Institutional Digital Library Platform — centralizing catalog discovery, 3D digital reading, AI RAG assistance, and Government Exam preparation.
          </p>
        </div>
        <div>
          <h4 style={{ color: '#fff', fontSize: '0.95rem', marginBottom: 10 }}>Library</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Link to="/books" style={{ color: '#94A3B8' }}>Browse Catalog</Link>
            <Link to="/exams" style={{ color: '#94A3B8' }}>Government Exam Prep</Link>
            <Link to="/seats" style={{ color: '#94A3B8' }}>Reading Room Seats</Link>
            <Link to="/qr-scanner" style={{ color: '#94A3B8' }}>QR / Barcode Scanner</Link>
          </div>
        </div>
        <div>
          <h4 style={{ color: '#fff', fontSize: '0.95rem', marginBottom: 10 }}>Institution</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Link to="/about" style={{ color: '#94A3B8' }}>Rules & Timings</Link>
            <Link to="/contact" style={{ color: '#94A3B8' }}>Help & Feedback</Link>
            <Link to="/login" style={{ color: '#94A3B8' }}>Log in</Link>
            <Link to="/register" style={{ color: '#94A3B8' }}>Register</Link>
          </div>
        </div>
      </div>
      <div style={{ borderTop: '1px solid #1E293B', padding: '14px 24px', textAlign: 'center', fontSize: '0.8rem', color: '#64748B' }}>
        © {new Date().getFullYear()} E-BookNest — Smart Institutional Digital Library Platform.
      </div>
    </footer>
  );
}
