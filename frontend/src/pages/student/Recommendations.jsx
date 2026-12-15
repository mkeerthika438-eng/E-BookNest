import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, BookOpen, TrendingUp, Building2, Clock } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import BookCard from '../../components/BookCard';
import { EmptyState, ErrorState, BookSkeletonGrid } from '../../components/StateViews';

export default function Recommendations() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api.get('/recommendations')
      .then((res) => setData(res.data))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load recommendations.')))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const sections = data?.sections || {};

  return (
    <div>
      <h2><Sparkles size={20} style={{ verticalAlign: -3 }} color="var(--accent)" /> Smart Personalized Recommendations</h2>
      <p className="muted mb-24">
        {data?.basis === 'personalized'
          ? 'Generated from your department, course/semester, reading interests, viewed books, ratings, and history.'
          : 'Based on institutional popularity and recent additions — update your interests in Profile for tailored picks.'}
      </p>

      {loading && <BookSkeletonGrid count={8} />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 38 }}>
          {/* Continue Reading */}
          {sections.continueReading?.length > 0 && (
            <section>
              <h3 className="mb-16"><BookOpen size={18} style={{ verticalAlign: -3 }} color="var(--primary)" /> Continue Reading</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
                {sections.continueReading.map((b) => (
                  <div key={b.id} className="card" style={{ padding: 16 }}>
                    <div style={{ fontWeight: 700 }}>{b.title}</div>
                    <div className="text-sm muted mb-8">{b.author} · Page {b.last_page}</div>
                    <div style={{ height: 7, background: 'var(--surface-soft)', borderRadius: 999, overflow: 'hidden', marginBottom: 10 }}>
                      <div style={{ width: `${Math.min(100, Number(b.progress))}%`, height: '100%', background: 'var(--primary)' }} />
                    </div>
                    <div className="flex-between">
                      <span className="text-sm muted">{Number(b.progress).toFixed(0)}% complete</span>
                      <Link to={`/read/${b.book_id}`} className="btn btn-primary btn-sm">Resume</Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Recommended For You */}
          <section>
            <h3 className="mb-16"><Sparkles size={18} style={{ verticalAlign: -3 }} color="var(--accent)" /> Recommended For You</h3>
            {(sections.recommendedForYou || []).length === 0
              ? <EmptyState title="No recommendations yet" message="Explore or rate a few books to unlock personalized recommendations." />
              : <div className="grid-books">{sections.recommendedForYou.map((b) => <BookCard key={b.id} book={b} />)}</div>}
          </section>

          {/* Based on Department */}
          {sections.basedOnDepartment?.length > 0 && (
            <section>
              <h3 className="mb-16"><Building2 size={18} style={{ verticalAlign: -3 }} color="var(--primary)" /> Based on Your Department</h3>
              <div className="grid-books">{sections.basedOnDepartment.map((b) => <BookCard key={b.id} book={b} />)}</div>
            </section>
          )}

          {/* Popular This Week */}
          {sections.popularThisWeek?.length > 0 && (
            <section>
              <h3 className="mb-16"><TrendingUp size={18} style={{ verticalAlign: -3 }} color="var(--color-amber)" /> Popular This Week</h3>
              <div className="grid-books">{sections.popularThisWeek.map((b) => <BookCard key={b.id} book={b} />)}</div>
            </section>
          )}

          {/* Recently Added */}
          {sections.recentlyAdded?.length > 0 && (
            <section>
              <h3 className="mb-16"><Clock size={18} style={{ verticalAlign: -3 }} color="var(--primary)" /> Recently Added</h3>
              <div className="grid-books">{sections.recentlyAdded.map((b) => <BookCard key={b.id} book={b} />)}</div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
