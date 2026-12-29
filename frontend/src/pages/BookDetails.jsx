import { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  Heart, BookOpen, ScanLine, RefreshCw, Library, Calendar, Globe, Hash,
  User as UserIcon, BookmarkCheck, Download, MapPin, Barcode, Send
} from 'lucide-react';
import api, { fileUrl, extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StarRating from '../components/StarRating';
import BookCard from '../components/BookCard';
import ScrollReveal from '../components/ScrollReveal';
import { LoadingState, ErrorState, EmptyState } from '../components/StateViews';

export default function BookDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [book, setBook] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [similar, setSimilar] = useState([]);
  const [myBorrowing, setMyBorrowing] = useState(null);
  const [myReservation, setMyReservation] = useState(null);
  const [inWishlist, setInWishlist] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [myRating, setMyRating] = useState(0);
  const [myReviewText, setMyReviewText] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const { data } = await api.get(`/books/${id}`);
      setBook(data.book);

      const [revRes, simRes] = await Promise.all([
        api.get(`/reviews/${data.book.id}`),
        api.get(`/recommendations/similar/${data.book.id}`).catch(() => ({ data: { similar: [] } }))
      ]);
      setReviews(revRes.data.reviews || []);
      setSimilar(simRes.data.similar || []);

      if (user) {
        const mine = (revRes.data.reviews || []).find((r) => r.user_id === user.id);
        if (mine) { setMyRating(mine.rating); setMyReviewText(mine.review || ''); }

        const [borrowRes, wishRes, resvRes] = await Promise.all([
          api.get('/borrowings/my'),
          api.get('/wishlist'),
          api.get('/reservations/my').catch(() => ({ data: { reservations: [] } }))
        ]);
        const activeBorrow = (borrowRes.data.borrowings || []).find(
          (b) => b.book_id === data.book.id && ['active', 'pending', 'overdue'].includes(b.status)
        );
        const activeResv = (resvRes.data.reservations || []).find(
          (r) => r.book_id === data.book.id && ['waiting', 'ready'].includes(r.status)
        );
        setMyBorrowing(activeBorrow || null);
        setMyReservation(activeResv || null);
        setInWishlist((wishRes.data.wishlist || []).some((w) => w.id === data.book.id));
      }
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Book not found.'));
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useEffect(() => { load(); }, [load]);

  const requireLogin = () => {
    toast.info('Please log in to continue.');
    navigate('/login');
  };

  const handleBorrow = async (mode = 'issue') => {
    if (!user) return requireLogin();
    setBusy(true);
    try {
      const { data } = await api.post('/borrowings', { book_id: book.id, mode });
      toast.success(data.message || 'Book action completed!');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not borrow this book.'));
    } finally { setBusy(false); }
  };

  const handleReserve = async () => {
    if (!user) return requireLogin();
    setBusy(true);
    try {
      const { data } = await api.post('/reservations', { book_id: book.id });
      toast.success(data.message);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not reserve this book.'));
    } finally { setBusy(false); }
  };

  const handleRenew = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/renewals', { borrowing_id: myBorrowing.id });
      toast.success(`Renewed! New due date: ${data.newDueDate}`);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Renewal not allowed.'));
    } finally { setBusy(false); }
  };

  const toggleWishlist = async () => {
    if (!user) return requireLogin();
    setBusy(true);
    try {
      if (inWishlist) {
        await api.delete(`/wishlist/${book.id}`);
        toast.success('Removed from wishlist.');
      } else {
        await api.post('/wishlist', { book_id: book.id });
        toast.success('Added to wishlist.');
      }
      setInWishlist(!inWishlist);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Wishlist action failed.'));
    } finally { setBusy(false); }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!user) return requireLogin();
    if (myRating < 1) return toast.error('Please select a star rating.');
    setBusy(true);
    try {
      const existing = reviews.find((r) => r.user_id === user.id);
      if (existing) {
        await api.put(`/reviews/${existing.id}`, { rating: myRating, review: myReviewText });
        toast.success('Review updated.');
      } else {
        await api.post('/reviews', { book_id: book.id, rating: myRating, review: myReviewText });
        toast.success('Review submitted.');
      }
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not submit review.'));
    } finally { setBusy(false); }
  };

  const deleteMyReview = async () => {
    const existing = reviews.find((r) => r.user_id === user.id);
    if (!existing) return;
    setBusy(true);
    try {
      await api.delete(`/reviews/${existing.id}`);
      setMyRating(0); setMyReviewText('');
      toast.success('Review deleted.');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not delete review.'));
    } finally { setBusy(false); }
  };

  if (loading) return <LoadingState label="Loading book details…" />;
  if (errorMsg || !book) return <ErrorState title="Book unavailable" message={errorMsg} onRetry={load} />;

  const avgRating = Number(book.avg_rating || 0);

  return (
    <div className="container" style={{ padding: '32px 24px 60px' }}>
      <div style={{ display: 'flex', gap: 36, flexWrap: 'wrap' }}>
        {/* Cover + actions */}
        <div style={{ width: 265, flexShrink: 0 }}>
          <div className="glass-card" style={{
            height: 340, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'linear-gradient(145deg, var(--primary-light), var(--surface))', overflow: 'hidden', borderRadius: 16
          }}>
            {book.cover_image
              ? <img src={fileUrl(book.cover_image)} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : <Library size={56} color="var(--primary)" strokeWidth={1.2} />}
          </div>

          <div className="flex" style={{ flexDirection: 'column', gap: 10, marginTop: 16 }}>
            {myBorrowing?.status === 'pending' ? (
              <button className="btn btn-outline btn-block" disabled>Request Pending Approval</button>
            ) : myBorrowing ? (
              <button className="btn btn-amber btn-block" disabled={busy} onClick={handleRenew}>
                <RefreshCw size={15} /> Renew (due {myBorrowing.due_date})
              </button>
            ) : book.available_copies > 0 ? (
              <>
                <button className="btn btn-primary btn-block" disabled={busy} onClick={() => handleBorrow('issue')}>
                  Borrow Now
                </button>
                <button className="btn btn-outline btn-block" disabled={busy} onClick={() => handleBorrow('request')}>
                  <Send size={14} /> Request Librarian Issue
                </button>
              </>
            ) : myReservation ? (
              <button className="btn btn-outline btn-block" disabled>
                <BookmarkCheck size={15} /> Reserved (#{myReservation.queue_position} · {myReservation.status})
              </button>
            ) : (
              <button className="btn btn-amber btn-block" disabled={busy} onClick={handleReserve}>
                <BookmarkCheck size={15} /> Reserve Waitlist ({book.reservation_count || 0} waiting)
              </button>
            )}

            {book.ebook_file && (
              <>
                <Link to={`/read/${book.book_id}`} className="btn btn-outline btn-block">
                  <BookOpen size={15} /> Open 3D Book Reader
                </Link>
                {Boolean(book.allow_download) && (
                  <a href={fileUrl(book.ebook_file)} download className="btn btn-ghost btn-block">
                    <Download size={15} /> Download PDF
                  </a>
                )}
              </>
            )}

            <button className="btn btn-ghost btn-block" onClick={toggleWishlist} disabled={busy}>
              <Heart size={15} fill={inWishlist ? 'var(--color-danger)' : 'none'} color={inWishlist ? 'var(--color-danger)' : 'currentColor'} />
              {inWishlist ? 'Remove from Wishlist' : 'Add to Wishlist'}
            </button>
            <Link to="/qr-scanner" className="btn btn-ghost btn-block">
              <ScanLine size={15} /> Scan QR / Barcode
            </Link>
          </div>
        </div>

        {/* Details */}
        <div style={{ flex: 1, minWidth: 280 }}>
          <div className="flex gap-8 mb-8" style={{ flexWrap: 'wrap' }}>
            <span className="badge badge-blue">{book.category}</span>
            {book.department_name && <span className="badge badge-teal">{book.department_name}</span>}
            {book.resource_type && <span className="badge badge-amber" style={{ textTransform: 'capitalize' }}>{book.resource_type}</span>}
          </div>
          <h1 style={{ fontSize: '1.95rem' }}>{book.title}</h1>
          <p className="muted" style={{ fontSize: '1.05rem', marginTop: -4 }}>by {book.author}</p>

          <div className="flex gap-16" style={{ alignItems: 'center', margin: '10px 0 20px', flexWrap: 'wrap' }}>
            <StarRating value={avgRating} showValue />
            <span className="text-sm muted">({book.rating_count} ratings)</span>
            <span className={`badge ${book.available_copies > 0 ? 'badge-success' : 'badge-danger'}`}>
              {book.available_copies > 0 ? `${book.available_copies} of ${book.total_copies} copies available` : 'Out of stock'}
            </span>
          </div>

          <p style={{ lineHeight: 1.7 }}>{book.description || 'No description available for this title.'}</p>

          <div className="bento-card mt-24" style={{ padding: 20 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
              <MetaRow icon={Hash} label="Book ID" value={book.book_id} />
              <MetaRow icon={Barcode} label="Barcode" value={book.barcode || book.book_id} />
              <MetaRow icon={Hash} label="ISBN" value={book.isbn || '—'} />
              <MetaRow icon={UserIcon} label="Publisher" value={book.publisher || '—'} />
              <MetaRow icon={Calendar} label="Published" value={book.publication_year || '—'} />
              <MetaRow icon={Globe} label="Language" value={book.language} />
              <MetaRow icon={MapPin} label="Shelf Location" value={book.shelf_location || 'Central Stack'} />
              <MetaRow icon={BookOpen} label="Digital E-Book" value={book.ebook_file ? 'Available' : 'Print only'} />
            </div>
          </div>

          {/* Reviews */}
          <div className="mt-32">
            <h3>Ratings & Reviews</h3>
            {user && (
              <form onSubmit={submitReview} className="card" style={{ padding: 18, marginBottom: 20 }}>
                <label className="text-sm" style={{ fontWeight: 600, display: 'block', marginBottom: 8 }}>Your rating</label>
                <StarRating value={myRating} size={22} interactive onChange={setMyRating} />
                <textarea
                  className="input mt-16" rows={3} placeholder="Share your thoughts about this book…"
                  value={myReviewText} onChange={(e) => setMyReviewText(e.target.value)}
                />
                <div className="flex gap-8 mt-16">
                  <button className="btn btn-primary btn-sm" disabled={busy}>Submit Review</button>
                  {reviews.some((r) => r.user_id === user.id) && (
                    <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--color-danger)' }} onClick={deleteMyReview} disabled={busy}>
                      Delete My Review
                    </button>
                  )}
                </div>
              </form>
            )}

            {reviews.length === 0 && <EmptyState title="No reviews yet" message="Be the first to share your thoughts." />}
            <div className="flex" style={{ flexDirection: 'column', gap: 14 }}>
              {reviews.map((r) => (
                <div key={r.id} className="card" style={{ padding: 16 }}>
                  <div className="flex-between">
                    <strong className="text-sm">{r.user_name}</strong>
                    <StarRating value={r.rating} size={13} />
                  </div>
                  {r.review && <p className="text-sm mt-8" style={{ margin: '8px 0 0' }}>{r.review}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Similar Books */}
      {similar.length > 0 && (
        <ScrollReveal variant="fade-up">
          <section style={{ marginTop: 52 }}>
            <h3 className="mb-16">Similar Books You May Like</h3>
            <div className="grid-books">
              {similar.map((b) => <BookCard key={b.id} book={b} />)}
            </div>
          </section>
        </ScrollReveal>
      )}
    </div>
  );
}

function MetaRow({ icon: Icon, label, value }) {
  return (
    <div className="flex gap-8" style={{ alignItems: 'center' }}>
      <Icon size={15} color="var(--primary)" />
      <div>
        <div className="text-sm muted" style={{ fontSize: '0.72rem' }}>{label}</div>
        <div className="text-sm" style={{ fontWeight: 600 }}>{value}</div>
      </div>
    </div>
  );
}
