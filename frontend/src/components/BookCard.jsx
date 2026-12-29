import { Link } from 'react-router-dom';
import { BookOpen, Library, ArrowUpRight } from 'lucide-react';
import { fileUrl } from '../services/api';
import StarRating from './StarRating';

export default function BookCard({ book }) {
  return (
    <Link to={`/books/${book.book_id || book.id}`} className="card book-card" style={{ display: 'block', overflow: 'hidden' }}>
      <div
        className="book-card-media"
        style={{
          height: 192,
          background: 'linear-gradient(145deg, var(--primary-light), var(--surface-soft))',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden'
        }}
      >
        {book.cover_image ? (
          <img src={fileUrl(book.cover_image)} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <Library size={44} color="var(--primary)" strokeWidth={1.3} />
        )}
        {book.ebook_file && (
          <span
            className="badge badge-blue"
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              boxShadow: '0 4px 12px rgba(15,23,42,0.12)'
            }}
          >
            <BookOpen size={11} /> E-book
          </span>
        )}
        {Number(book.available_copies) === 0 && (
          <span
            className="badge badge-danger"
            style={{
              position: 'absolute',
              top: 10,
              left: 10,
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)'
            }}
          >
            Unavailable
          </span>
        )}
      </div>
      <div style={{ padding: '14px 15px 16px' }}>
        <div className="flex-between" style={{ alignItems: 'flex-start', gap: 6 }}>
          <h4 style={{ fontSize: '0.98rem', margin: '0 0 3px', color: 'var(--text)', fontFamily: 'var(--font-body)', fontWeight: 700 }}>
            {book.title}
          </h4>
          <ArrowUpRight size={15} className="micro-arrow" color="var(--text-muted)" style={{ flexShrink: 0, marginTop: 2 }} />
        </div>
        <p className="text-sm muted" style={{ margin: '0 0 10px' }}>{book.author}</p>
        <div className="flex-between">
          <StarRating value={book.avg_rating || 0} size={13} showValue />
          <span className="badge badge-teal" style={{ fontSize: '0.7rem' }}>{book.category}</span>
        </div>
      </div>
    </Link>
  );
}
