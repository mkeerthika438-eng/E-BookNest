import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import BookCard from '../components/BookCard';
import ThreeDBookShowcase from '../components/ThreeDBookShowcase';
import ScrollReveal from '../components/ScrollReveal';
import KineticText from '../components/KineticText';
import { BookSkeletonGrid, EmptyState, ErrorState } from '../components/StateViews';

export default function Books() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || '';
  const department_id = searchParams.get('department_id') || '';
  const resource_type = searchParams.get('resource_type') || '';
  const availability = searchParams.get('availability') || '';
  const ebook = searchParams.get('ebook') || '';
  const sort = searchParams.get('sort') || 'recent';
  const page = searchParams.get('page') || '1';
  const showThreeDBooks = ebook === 'true';

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  };

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    api.get('/books', {
      params: { search, category, department_id, resource_type, availability, ebook, sort, page, limit: 12 }
    })
      .then((res) => {
        setBooks(res.data.books || []);
        setPagination(res.data.pagination || { page: 1, totalPages: 1 });
      })
      .catch((err) => setError(extractErrorMessage(err, 'Could not load books.')))
      .finally(() => setLoading(false));
  }, [search, category, department_id, resource_type, availability, ebook, sort, page]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    api.get('/books/categories/list').then((res) => setCategories(res.data.categories || [])).catch(() => {});
    api.get('/institution').then((res) => setDepartments(res.data.departments || [])).catch(() => {});
  }, []);

  const clearFilters = () => setSearchParams({});
  const hasFilters = category || department_id || resource_type || availability || ebook || search;

  return (
    <div className="container" style={{ padding: '32px 24px 60px' }}>
      <div className="flex-between mb-24" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <KineticText text={showThreeDBooks ? '3D Digital E-Books' : 'Browse Institutional Catalog'} highlight="3D Institutional" as="h2" style={{ margin: 0 }} />
          {search && <p className="muted text-sm" style={{ margin: '4px 0 0' }}>Results for "{search}"</p>}
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => setShowFilters((s) => !s)}>
          <SlidersHorizontal size={15} /> {showFilters ? 'Hide Filters' : 'Filters & Sort'}
        </button>
      </div>

      {showThreeDBooks && (
        <ScrollReveal variant="fade-up">
          <ThreeDBookShowcase />
        </ScrollReveal>
      )}

      {showFilters && (
        <div className="glass-card mb-24" style={{ padding: 18, borderRadius: 16, display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div>
            <label className="text-sm" style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>Category</label>
            <select className="input" value={category} onChange={(e) => updateParam('category', e.target.value)} style={{ minWidth: 165 }}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm" style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>Department</label>
            <select className="input" value={department_id} onChange={(e) => updateParam('department_id', e.target.value)} style={{ minWidth: 165 }}>
              <option value="">All departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm" style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>Format</label>
            <select className="input" value={resource_type} onChange={(e) => updateParam('resource_type', e.target.value)} style={{ minWidth: 145 }}>
              <option value="">All formats</option>
              <option value="physical">Physical Only</option>
              <option value="ebook">Digital Only</option>
              <option value="both">Physical + E-Book</option>
            </select>
          </div>
          <div>
            <label className="text-sm" style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>Availability</label>
            <select className="input" value={availability} onChange={(e) => updateParam('availability', e.target.value)} style={{ minWidth: 145 }}>
              <option value="">All</option>
              <option value="available">Available now</option>
            </select>
          </div>
          <div>
            <label className="text-sm" style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>Sort by</label>
            <select className="input" value={sort} onChange={(e) => updateParam('sort', e.target.value)} style={{ minWidth: 160 }}>
              <option value="recent">Recently added</option>
              <option value="az">A–Z</option>
              <option value="za">Z–A</option>
              <option value="popular">Most popular</option>
              <option value="rating">Highest rated</option>
            </select>
          </div>
          {hasFilters && (
            <button className="btn btn-ghost btn-sm" onClick={clearFilters}><X size={14} /> Clear all</button>
          )}
        </div>
      )}

      {loading && <BookSkeletonGrid count={12} />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && books.length === 0 && (
        <EmptyState
          title={showThreeDBooks ? 'No institutional e-books found' : 'No books found'}
          message={showThreeDBooks
            ? 'The six featured 3D sample books above are ready to read. Institutional e-books appear here when added to the catalog.'
            : 'Try a different search term or clear your filters.'}
        />
      )}
      {!loading && !error && books.length > 0 && (
        <ScrollReveal variant="fade-up">
          <div className="grid-books">{books.map((b) => <BookCard key={b.id} book={b} />)}</div>
          {pagination.totalPages > 1 && (
            <div className="flex-center gap-8 mt-32">
              <button className="btn btn-ghost btn-sm" disabled={pagination.page <= 1}
                onClick={() => updateParam('page', String(pagination.page - 1))}>Previous</button>
              <span className="text-sm muted">Page {pagination.page} of {pagination.totalPages}</span>
              <button className="btn btn-ghost btn-sm" disabled={pagination.page >= pagination.totalPages}
                onClick={() => updateParam('page', String(pagination.page + 1))}>Next</button>
            </div>
          )}
        </ScrollReveal>
      )}
    </div>
  );
}
