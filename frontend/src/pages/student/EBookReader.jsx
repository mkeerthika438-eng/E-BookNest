import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import * as pdfjsLib from 'pdfjs-dist';
import {
  ZoomIn, ZoomOut, Maximize, Minimize, ArrowLeft, ArrowRight,
  BookOpen, Bookmark, BookmarkPlus, Trash2, Download, ChevronLeft
} from 'lucide-react';
import api, { fileUrl, extractErrorMessage } from '../../services/api';
import { LoadingState, ErrorState } from '../../components/StateViews';
import { getThreeDBookByRouteId } from '../../data/threeDBooks';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

function SampleBookPage({ book, pageNumber, zoom }) {
  const page = book.pages[pageNumber - 1];
  if (!page) return null;

  return (
    <article className="sample-reader-page" style={{ '--sample-page-zoom': zoom / 100 }}>
      <header className="sample-reader-page-header">
        <span>{book.subject} <span aria-hidden="true">/</span> {book.author}</span>
        <span>{String(pageNumber).padStart(2, '0')} / 10</span>
      </header>
      <h2>{page.title}</h2>
      <div className="sample-reader-copy">
        {page.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>
      {page.diagram && (
        <figure className="sample-reader-diagram">
          <figcaption>{page.diagram.label}</figcaption>
          <div className="sample-reader-diagram-flow">
            {page.diagram.items.map((item, index) => (
              <span className="sample-reader-diagram-step" key={item}>
                <span>{item}</span>
                {index < page.diagram.items.length - 1 && <ArrowRight size={16} aria-hidden="true" />}
              </span>
            ))}
          </div>
        </figure>
      )}
      {page.example && (
        <aside className="sample-reader-example">
          <strong>In practice</strong>
          <p>{page.example}</p>
        </aside>
      )}
      <footer className="sample-reader-page-footer">
        <span>{book.title}</span>
        <strong>{pageNumber}</strong>
      </footer>
    </article>
  );
}

function SampleBookOpeningCover({ book }) {
  return (
    <div
      className="sample-reader-opening-cover"
      style={{ '--book-cover': book.coverColor, '--book-accent': book.coverAccent }}
      aria-hidden="true"
    >
      <div className="sample-reader-cover-face">
        <span>E-BOOKNEST · FIELD NOTES</span>
        <BookOpen size={42} strokeWidth={1.2} />
        <strong>{book.title}</strong>
        <small>BY {book.author.toUpperCase()}</small>
      </div>
      <div className="sample-reader-cover-inside">
        <span>Turn the page. Follow the idea.</span>
      </div>
    </div>
  );
}

export default function EBookReader({ sampleOnly = false }) {
  const { id } = useParams();
  const sampleBook = getThreeDBookByRouteId(id);
  const [book, setBook] = useState(null);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(1);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [fullscreen, setFullscreen] = useState(false);
  const [flipAnim, setFlipAnim] = useState('');
  const [bookmarks, setBookmarks] = useState([]);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [bookmarkNote, setBookmarkNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [fallbackIframe, setFallbackIframe] = useState(false);
  const [error, setError] = useState('');
  const [openingCover, setOpeningCover] = useState(false);

  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const saveTimer = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    if (sampleBook) {
      setBook({ ...sampleBook, isSample: true });
      setPdfDoc(null);
      setFallbackIframe(false);
      setNumPages(sampleBook.pages.length);
      setPage(1);
      setBookmarks([]);
      setOpeningCover(true);
      const openingTimer = setTimeout(() => setOpeningCover(false), 900);
      setLoading(false);
      return () => {
        cancelled = true;
        clearTimeout(openingTimer);
      };
    }

    setOpeningCover(false);
    if (sampleOnly) {
      setError('The selected sample book could not be found.');
      setLoading(false);
      return () => { cancelled = true; };
    }

    (async () => {
      try {
        const { data } = await api.get(`/books/${id}`);
        if (cancelled) return;
        const b = data.book;
        if (!b.ebook_file) {
          setError('This book does not have a digital PDF available.');
          return;
        }
        setBook(b);

        // Load resume page & bookmarks
        const [histRes, bmRes] = await Promise.all([
          api.get('/reading-history').catch(() => ({ data: { history: [] } })),
          api.get(`/books/${b.id}/bookmarks`).catch(() => ({ data: { bookmarks: [] } }))
        ]);
        const existing = (histRes.data.history || []).find((h) => h.book_id === b.id);
        const initialPage = existing?.last_page || 1;
        setPage(initialPage);
        setBookmarks(bmRes.data.bookmarks || []);

        // Load PDF via pdf.js for 3D canvas page flip
        try {
          const loadingTask = pdfjsLib.getDocument(fileUrl(b.ebook_file));
          const pdf = await loadingTask.promise;
          if (cancelled) return;
          setPdfDoc(pdf);
          setNumPages(pdf.numPages || b.total_pages || 1);
          setPage(Math.min(initialPage, pdf.numPages || 1));
        } catch {
          setFallbackIframe(true);
          setNumPages(b.total_pages || 20);
        }
      } catch (err) {
        setError(extractErrorMessage(err, 'Could not load this e-book.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id, sampleBook, sampleOnly]);

  // Render active PDF page onto canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || fallbackIframe) return;
    let cancelled = false;
    setRendering(true);

    (async () => {
      try {
        const pdfPage = await pdfDoc.getPage(page);
        if (cancelled) return;
        const scale = (zoom / 100) * 1.35;
        const viewport = pdfPage.getViewport({ scale });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        await pdfPage.render({ canvasContext: ctx, viewport }).promise;
      } catch (e) {
        console.warn('Page render error:', e);
      } finally {
        if (!cancelled) setRendering(false);
      }
    })();

    return () => { cancelled = true; };
  }, [pdfDoc, page, zoom, fallbackIframe]);

  const saveProgress = useCallback((nextPage, total) => {
    if (!book || book.isSample) return;
    clearTimeout(saveTimer.current);
    const pct = total > 0 ? Math.min(100, Number(((nextPage / total) * 100).toFixed(1))) : 0;
    saveTimer.current = setTimeout(() => {
      api.post('/reading-history', { book_id: book.id, progress: pct, last_page: nextPage }).catch(() => {});
    }, 500);
  }, [book]);

  const goToPage = (targetPage, direction = '') => {
    const clamped = Math.max(1, Math.min(numPages, targetPage));
    if (clamped === page) return;
    setFlipAnim(direction || (clamped > page ? 'flip-next' : 'flip-prev'));
    setPage(clamped);
    saveProgress(clamped, numPages);
    setTimeout(() => setFlipAnim(''), 560);
  };

  const addBookmark = async () => {
    if (!book) return;
    try {
      await api.post(`/books/${book.id}/bookmarks`, {
        page_number: page,
        label: `Page ${page}`,
        note: bookmarkNote || null
      });
      setBookmarkNote('');
      const res = await api.get(`/books/${book.id}/bookmarks`);
      setBookmarks(res.data.bookmarks || []);
      toast.success(`Bookmarked page ${page}`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save bookmark.'));
    }
  };

  const removeBookmark = async (bmId) => {
    try {
      await api.delete(`/books/${book.id}/bookmarks/${bmId}`);
      setBookmarks((prev) => prev.filter((b) => b.id !== bmId));
    } catch {}
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.();
      setFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setFullscreen(false);
    }
  };

  if (loading) return <LoadingState label="Opening 3D e-book reader…" />;
  if (error) {
    return (
      <div className="container" style={{ padding: 60 }}>
        <ErrorState title="Unable to open e-book" message={error} />
        <div className="flex-center mt-16"><Link to="/books" className="btn btn-outline btn-sm">Back to Books</Link></div>
      </div>
    );
  }

  const progressPct = numPages > 0 ? Math.min(100, Math.round((page / numPages) * 100)) : 0;

  return (
    <div ref={containerRef} style={{ background: 'var(--bg)', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Reader Toolbar */}
      <div
        style={{
          padding: '12px 20px',
          background: 'var(--surface)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          position: 'sticky',
          top: 0,
          zIndex: 20
        }}
      >
        <div className="flex gap-12" style={{ alignItems: 'center' }}>
          <Link to={book.isSample ? '/books?ebook=true' : `/books/${book.book_id}`} className="btn btn-ghost btn-sm"><ChevronLeft size={16} /> Back</Link>
          <BookOpen size={18} color="var(--primary)" />
          <div>
            <strong style={{ fontSize: '0.95rem' }}>{book.title}</strong>
            <div className="text-sm muted" style={{ fontSize: '0.75rem' }}>
              Page {page} of {numPages} ({progressPct}% read)
            </div>
          </div>
        </div>

        <div className="flex gap-8" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setZoom((z) => Math.max(60, z - 15))} title="Zoom Out">
            <ZoomOut size={15} />
          </button>
          <span className="text-sm" style={{ minWidth: 42, textAlign: 'center', fontWeight: 600 }}>{zoom}%</span>
          <button className="btn btn-ghost btn-sm" onClick={() => setZoom((z) => Math.min(180, z + 15))} title="Zoom In">
            <ZoomIn size={15} />
          </button>
          {!book.isSample && (
            <button className="btn btn-outline btn-sm" onClick={() => setShowBookmarks((s) => !s)}>
              <Bookmark size={14} /> Bookmarks ({bookmarks.length})
            </button>
          )}
          {!book.isSample && Boolean(book.allow_download) && (
            <a href={fileUrl(book.ebook_file)} download className="btn btn-ghost btn-sm" title="Download PDF">
              <Download size={15} />
            </a>
          )}
          <button className="btn btn-ghost btn-sm" onClick={toggleFullscreen} title="Fullscreen">
            {fullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div style={{ height: 4, background: 'var(--surface-soft)', width: '100%' }}>
        <div style={{ height: '100%', width: `${progressPct}%`, background: 'var(--primary)', transition: 'width 0.3s ease' }} />
      </div>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', position: 'relative' }}>
        {/* Main 3D Book Stage */}
        <div style={{ flex: 1, minWidth: 0, padding: '28px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--surface-soft)' }}>
          <div className={`reader-book-stage${book.isSample ? ' sample-reader-stage' : ''}`}>
            <div
              className={`reader-page-spread ${flipAnim}`}
              style={book.isSample
                ? { background: 'transparent', padding: 0, width: '100%', maxWidth: `${Math.round(760 * zoom / 100)}px`, overflow: 'visible' }
                : { background: '#fff', padding: 8, maxWidth: '94vw', overflow: 'auto' }}
            >
              {book.isSample ? (
                  <div className={`sample-reader-book${openingCover ? ' is-opening' : ''}`}>
                  <SampleBookPage book={book} pageNumber={page} zoom={zoom} />
                  {openingCover && <SampleBookOpeningCover book={book} />}
                </div>
              ) : !fallbackIframe ? (
                <div style={{ position: 'relative' }}>
                  <canvas ref={canvasRef} style={{ display: 'block', borderRadius: 6, maxWidth: '100%', height: 'auto' }} />
                  {rendering && (
                    <div style={{ position: 'absolute', inset: 0, background: 'rgba(255,255,255,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <div className="spinner" />
                    </div>
                  )}
                </div>
              ) : (
                <iframe
                  title={book.title}
                  src={`${fileUrl(book.ebook_file)}#page=${page}`}
                  style={{ width: `${Math.min(100, zoom)}%`, minWidth: 'min(820px, 88vw)', height: '74vh', border: 'none', borderRadius: 6 }}
                />
              )}
            </div>
          </div>

          {/* Page Navigation Controls */}
          <div className="flex-center gap-16 mt-24" style={{ flexWrap: 'wrap' }}>
            <button className="btn btn-outline btn-sm" onClick={() => goToPage(page - 1, 'flip-prev')} disabled={page <= 1}>
              <ArrowLeft size={15} /> Previous Page
            </button>
            <div className="flex gap-8" style={{ alignItems: 'center' }}>
              <span className="text-sm muted">Page</span>
              <input
                type="number"
                min={1}
                max={numPages}
                value={page}
                onChange={(e) => goToPage(Number(e.target.value) || 1)}
                className="input"
                style={{ width: 68, padding: '5px 8px', textAlign: 'center' }}
              />
              <span className="text-sm muted">of {numPages}</span>
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => goToPage(page + 1, 'flip-next')} disabled={page >= numPages}>
              Next Page <ArrowRight size={15} />
            </button>
          </div>
        </div>

        {/* Bookmarks & Notes Drawer */}
        {showBookmarks && (
          <aside className="card" style={{ width: 300, borderRadius: 0, borderTop: 'none', borderBottom: 'none', padding: 18, overflowY: 'auto' }}>
            <h4 style={{ marginBottom: 10 }}>Bookmarks & Notes</h4>
            <div className="field">
              <input
                className="input"
                placeholder="Optional note for this page…"
                value={bookmarkNote}
                onChange={(e) => setBookmarkNote(e.target.value)}
              />
              <button className="btn btn-primary btn-sm btn-block mt-8" onClick={addBookmark}>
                <BookmarkPlus size={14} /> Bookmark Page {page}
              </button>
            </div>
            <div className="flex" style={{ flexDirection: 'column', gap: 8, marginTop: 14 }}>
              {bookmarks.length === 0 && <p className="text-sm muted">No bookmarks yet.</p>}
              {bookmarks.map((bm) => (
                <div key={bm.id} className="card" style={{ padding: 10, background: 'var(--surface-soft)' }}>
                  <div className="flex-between">
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ padding: 0, fontWeight: 700, color: 'var(--primary)' }}
                      onClick={() => goToPage(bm.page_number)}
                    >
                      Page {bm.page_number}
                    </button>
                    <button className="btn btn-ghost btn-sm" style={{ padding: 2, color: 'var(--color-danger)' }} onClick={() => removeBookmark(bm.id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                  {bm.note && <p className="text-sm muted" style={{ margin: '4px 0 0' }}>{bm.note}</p>}
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
