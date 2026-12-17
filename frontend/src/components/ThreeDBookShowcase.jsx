import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen, Brain, Braces, Cpu, Database, Network, RotateCw, Sparkles
} from 'lucide-react';
import { threeDBooks } from '../data/threeDBooks';

const coverArt = {
  cpu: Cpu,
  sparkles: Sparkles,
  braces: Braces,
  database: Database,
  network: Network,
  brain: Brain
};

function PhysicalBook({ book, turned }) {
  const Art = coverArt[book.coverArt] || BookOpen;

  return (
    <div className="three-d-book-stage">
      <div
        className={`three-d-book${turned ? ' is-turned' : ''}`}
        style={{ '--book-cover': book.coverColor, '--book-accent': book.coverAccent }}
        aria-hidden="true"
      >
        <div className="three-d-book-back">
          <span className="three-d-book-brand">E-BOOKNEST · FIELD NOTES</span>
          <p>{book.backCover}</p>
          <span className="three-d-book-back-mark">A ten-page learning guide</span>
        </div>
        <div className="three-d-book-pages" />
        <div className="three-d-book-spine"><span>{book.title}</span></div>
        <div className="three-d-book-front">
          <span className="three-d-book-brand">E-BOOKNEST · FIELD NOTES</span>
          <Art className="three-d-book-art" strokeWidth={1.2} />
          <div className="three-d-book-title">{book.title}</div>
          <span className="three-d-book-subject">{book.subject}</span>
          <span className="three-d-book-author">BY {book.author.toUpperCase()}</span>
        </div>
      </div>
    </div>
  );
}

export default function ThreeDBookShowcase() {
  const [turnedBookId, setTurnedBookId] = useState('');

  return (
    <section className="three-d-showcase" aria-labelledby="three-d-showcase-title">
      <div className="three-d-showcase-heading">
        <div>
          <span className="three-d-showcase-eyebrow">THE E-BOOKNEST READING ROOM</span>
          <h2 id="three-d-showcase-title">A shelf of ideas, ready to explore</h2>
          <p>Six original learning guides. Each opens into ten illustrated, readable pages.</p>
        </div>
        <span className="three-d-showcase-count">6 books <span aria-hidden="true">·</span> 60 pages</span>
      </div>

      <div className="three-d-book-grid">
        {threeDBooks.map((book) => {
          const turned = turnedBookId === book.id;
          return (
            <article className="three-d-book-card" key={book.id}>
              <Link
                className="three-d-book-open"
                to={`/read/sample/${book.id}`}
                aria-label={`Open ${book.title}, by ${book.author}`}
              >
                <PhysicalBook book={book} turned={turned} />
                <span className="three-d-book-open-label"><BookOpen size={15} /> Open book</span>
              </Link>
              <div className="three-d-book-card-meta">
                <h3>{book.title}</h3>
                <span>{book.author} <span aria-hidden="true">·</span> 10 pages</span>
                <button
                  type="button"
                  className="three-d-book-turn"
                  onClick={() => setTurnedBookId(turned ? '' : book.id)}
                  aria-pressed={turned}
                  aria-label={`${turned ? 'Show front cover of' : 'Show back cover of'} ${book.title}`}
                >
                  <RotateCw size={13} /> {turned ? 'Show front cover' : 'Turn book over'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
