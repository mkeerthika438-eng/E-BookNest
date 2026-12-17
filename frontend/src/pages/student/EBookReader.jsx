import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import HTMLFlipBook from 'react-pageflip';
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

const FlipPage = forwardRef(function FlipPage({ children, className = '' }, ref) {
  return <div ref={ref} className={`reader-flip-page ${className}`}>{children}</div>;
});

function SampleBookPage({ book, pageNumber, zoom }) {
  const page = book.pages[pageNumber - 1];
  if (!page) return null;

  return (
    <article className="sample-reader-page" style={{ '--sample-page-zoom': zoom / 100 }}>
      <header className="sample-reader-page-header">
        <span>{book.subject} <span aria-hidden="true">/</span> {book.author}</span>
        <span>{String(pageNumber).padStart(2, '0')} / {book.pages.length}</span>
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

function BookCover({ book, back = false }) {
  const coverImage = !back && book.cover_image ? fileUrl(book.cover_image) : null;
  const coverColor = book.coverColor || '#163b60';
  const coverAccent = book.coverAccent || '#f4c96b';

  return (
    <div
      className={`reader-cover${back ? ' reader-cover-back' : ''}`}
      style={{
        '--reader-cover-color': coverColor,
        '--reader-cover-accent': coverAccent,
        backgroundImage: coverImage ? `linear-gradient(150deg, rgba(7, 18, 35, .18), rgba(7, 18, 35, .82)), url("${coverImage}")` : undefined
      }}
    >
      {back ? (
        <span className="reader-cover-imprint">E-BookNest · Digital Library</span>
      ) : (
        <>
          <span className="reader-cover-imprint">{book.subject || book.category || 'E-BookNest · Reading Edition'}</span>
          <span className="reader-cover-mark"><BookOpen size={34} strokeWidth={1.3} /></span>
          <strong>{book.title}</strong>
          <span className="reader-cover-author">{book.author ? `By ${book.author}` : 'E-BookNest Library'}</span>
          <span className="reader-cover-rule" />
          <span className="reader-cover-brand">E-BOOKNEST · FIELD EDITION</span>
        </>
      )}
    </div>
  );
}

const PdfBookPage = forwardRef(function PdfBookPage({
  pdfDoc,
  pageNumber,
  shouldRender,
  zoom,
  fallbackIframe,
  pdfUrl,
  title
}, ref) {
  const canvasRef = useRef(null);
  const [renderError, setRenderError] = useState('');

  useEffect(() => {
    if (!pdfDoc || !shouldRender || fallbackIframe || !canvasRef.current) return undefined;
    let cancelled = false;
    let renderTask;
    setRenderError('');

    (async () => {
      try {
        const pdfPage = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const scale = 1.35 * (zoom / 100);
        const viewport = pdfPage.getViewport({ scale });
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        const outputScale = window.devicePixelRatio || 1;
        canvas.width = Math.ceil(viewport.width * outputScale);
        canvas.height = Math.ceil(viewport.height * outputScale);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        context.setTransform(outputScale, 0, 0, outputScale, 0, 0);
        renderTask = pdfPage.render({ canvasContext: context, viewport });
        await renderTask.promise;
      } catch (error) {
        if (!cancelled) {
          console.warn(`Could not render PDF page ${pageNumber}:`, error);
          setRenderError('This page could not be rendered.');
        }
      }
    })();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfDoc, pageNumber, shouldRender, zoom, fallbackIframe]);

  return (
    <FlipPage ref={ref} className="reader-pdf-page">
      {fallbackIframe ? (
        shouldRender ? (
          <iframe
            title={`${title} — page ${pageNumber}`}
            src={`${pdfUrl}#page=${pageNumber}&toolbar=0&navpanes=0`}
            className="reader-pdf-iframe"
          />
        ) : <div className="reader-page-placeholder" aria-hidden="true" />
      ) : shouldRender ? (
        <div className="reader-pdf-canvas-frame">
          <canvas ref={canvasRef} className="reader-pdf-canvas" />
          {renderError && <p className="reader-pdf-error" role="status">{renderError}</p>}
        </div>
      ) : <div className="reader-page-placeholder" aria-hidden="true" />}
    </FlipPage>
  );
});

export default function EBookReader({ sampleOnly = false }) {
  const { id } = useParams();
  const sampleBook = getThreeDBookByRouteId(id);
  const [book, setBook] = useState(null);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(1);
  const [page, setPage] = useState(1);
  const [showingCover, setShowingCover] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [orientation, setOrientation] = useState('portrait');
  const [fullscreen, setFullscreen] = useState(false);
  const [bookmarks, setBookmarks] = useState([]);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [bookmarkNote, setBookmarkNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [fallbackIframe, setFallbackIframe] = useState(false);
  const [error, setError] = useState('');

  const containerRef = useRef(null);
  const flipBookRef = useRef(null);
  const saveTimer = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setShowingCover(false);

    if (sampleBook) {
      setBook({ ...sampleBook, isSample: true });
      setPdfDoc(null);
      setFallbackIframe(false);
      setNumPages(sampleBook.pages.length);
      setPage(1);
      setBookmarks([]);
      setLoading(false);
      return () => { cancelled = true; };
    }

    if (sampleOnly) {
      setError('The selected sample book could not be found.');
      setLoading(false);
      return () => { cancelled = true; };
    }

    (async () => {
      try {
        const { data } = await api.get(`/books/${id}`);
        if (cancelled) return;
        const loadedBook = data.book;
        if (!loadedBook.ebook_file) {
          setError('This book does not have a digital PDF available.');
          return;
        }
        setBook(loadedBook);

        const [historyResult, bookmarkResult] = await Promise.all([
          api.get('/reading-history').catch(() => ({ data: { history: [] } })),
          api.get(`/books/${loadedBook.id}/bookmarks`).catch(() => ({ data: { bookmarks: [] } }))
        ]);
        if (cancelled) return;
        const existing = (historyResult.data.history || []).find((item) => item.book_id === loadedBook.id);
        const initialPage = existing?.last_page || 1;
        setPage(initialPage);
        setShowingCover(false);
        setBookmarks(bookmarkResult.data.bookmarks || []);

        try {
          const loadingTask = pdfjsLib.getDocument({ url: fileUrl(loadedBook.ebook_file) });
          const pdf = await loadingTask.promise;
          if (cancelled) {
            pdf.destroy();
            return;
          }
          setPdfDoc(pdf);
          setNumPages(pdf.numPages || loadedBook.total_pages || 1);
          setPage(Math.min(initialPage, pdf.numPages || 1));
        } catch (pdfError) {
          if (!cancelled) {
            console.warn('PDF.js could not load this file; using the browser PDF viewer instead.', pdfError);
            setFallbackIframe(true);
            setNumPages(loadedBook.total_pages || 20);
            setPage(Math.min(initialPage, loadedBook.total_pages || 20));
            setShowingCover(false);
          }
        }
      } catch (requestError) {
        if (!cancelled) setError(extractErrorMessage(requestError, 'Could not load this e-book.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id, sampleBook, sampleOnly]);

  useEffect(() => {
    const updateFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => document.removeEventListener('fullscreenchange', updateFullscreen);
  }, []);

  const saveProgress = useCallback((nextPage, total) => {
    if (!book || book.isSample) return;
    clearTimeout(saveTimer.current);
    const progress = total > 0 ? Math.min(100, Number(((nextPage / total) * 100).toFixed(1))) : 0;
    saveTimer.current = setTimeout(() => {
      api.post('/reading-history', { book_id: book.id, progress, last_page: nextPage }).catch(() => {});
    }, 500);
  }, [book]);

  const handleFlip = useCallback((event) => {
    const flippedIndex = Number(event.data) || 0;
    if (flippedIndex === 0) {
      setShowingCover(true);
      setPage(1);
      return;
    }
    const nextPage = Math.max(1, Math.min(numPages, flippedIndex));
    setShowingCover(false);
    setPage(nextPage);
    saveProgress(nextPage, numPages);
  }, [numPages, saveProgress]);

  const handleOrientationChange = useCallback((event) => {
    setOrientation(event.data);
  }, []);

  const goToPage = (targetPage) => {
    const pageFlip = flipBookRef.current?.pageFlip();
    if (showingCover) {
      pageFlip?.flipNext('bottom');
      return;
    }
    if (page <= 1 && Number(targetPage) < page) {
      pageFlip?.flipPrev('bottom');
      return;
    }

    const nextPage = Math.max(1, Math.min(numPages, Number(targetPage) || 1));
    if (nextPage === page) return;

    if (pageFlip && Math.abs(nextPage - page) === 1) {
      if (nextPage > page) pageFlip.flipNext('bottom');
      else pageFlip.flipPrev('bottom');
      return;
    }

    pageFlip?.turnToPage(nextPage);
    setPage(nextPage);
    saveProgress(nextPage, numPages);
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
      const response = await api.get(`/books/${book.id}/bookmarks`);
      setBookmarks(response.data.bookmarks || []);
      toast.success(`Bookmarked page ${page}`);
    } catch (requestError) {
      toast.error(extractErrorMessage(requestError, 'Could not save bookmark.'));
    }
  };

  const removeBookmark = async (bookmarkId) => {
    try {
      await api.delete(`/books/${book.id}/bookmarks/${bookmarkId}`);
      setBookmarks((previous) => previous.filter((bookmark) => bookmark.id !== bookmarkId));
    } catch (requestError) {
      toast.error(extractErrorMessage(requestError, 'Could not remove bookmark.'));
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await containerRef.current?.requestFullscreen?.();
      else await document.exitFullscreen?.();
    } catch (fullscreenError) {
      toast.error(extractErrorMessage(fullscreenError, 'Could not enter fullscreen mode.'));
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

  const progressPct = !showingCover && numPages > 0 ? Math.min(100, Math.round((page / numPages) * 100)) : 0;
  const lastVisiblePage = Math.min(numPages, page + (orientation === 'landscape' ? 1 : 0));
  const canGoNext = showingCover || lastVisiblePage < numPages;
  const pdfUrl = !book.isSample ? fileUrl(book.ebook_file) : null;
  const firstRenderPage = Math.max(1, page - 2);
  const lastRenderPage = Math.min(numPages, page + 3);

  return (
    <div ref={containerRef} className="reader-shell">
      <div className="reader-toolbar">
        <div className="reader-toolbar-book">
          <Link to={book.isSample ? '/books?ebook=true' : `/books/${book.book_id}`} className="btn btn-ghost btn-sm"><ChevronLeft size={16} /> Back</Link>
          <BookOpen size={19} color="var(--primary)" />
          <div className="reader-book-heading">
            <strong>{book.title}</strong>
            <span>{showingCover ? `Book cover · ${numPages} pages` : `Page ${page} of ${numPages} · ${progressPct}% read`}</span>
          </div>
        </div>

        <div className="reader-toolbar-actions">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              if (showingCover) goToPage(page);
              else {
                flipBookRef.current?.pageFlip()?.turnToPage(0);
                setShowingCover(true);
              }
            }}
            title={showingCover ? 'Return to book' : 'Show book cover'}
            aria-label={showingCover ? 'Return to book' : 'Show book cover'}
          >
            <BookOpen size={15} />
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setZoom((current) => Math.max(70, current - 10))} title="Zoom out" aria-label="Zoom out" disabled={zoom <= 70}>
            <ZoomOut size={15} />
          </button>
          <span className="reader-zoom-value" aria-live="polite">{zoom}%</span>
          <button className="btn btn-ghost btn-sm" onClick={() => setZoom((current) => Math.min(140, current + 10))} title="Zoom in" aria-label="Zoom in" disabled={zoom >= 140}>
            <ZoomIn size={15} />
          </button>
          {!book.isSample && (
            <button className="btn btn-outline btn-sm" onClick={() => setShowBookmarks((visible) => !visible)}>
              <Bookmark size={14} /> Bookmarks ({bookmarks.length})
            </button>
          )}
          {!book.isSample && Boolean(book.allow_download) && (
            <a href={pdfUrl} download className="btn btn-ghost btn-sm" title="Download PDF" aria-label="Download PDF">
              <Download size={15} />
            </a>
          )}
          <button className="btn btn-ghost btn-sm" onClick={toggleFullscreen} title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'} aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
            {fullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
          </button>
        </div>
      </div>

      <div className="reader-progress-track" aria-label={`Reading progress ${progressPct}%`}>
        <div className="reader-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      <div className="reader-layout">
        <main className="reader-stage">
          <div className="reader-stage-heading">
            <span className="reader-live-indicator" />
            <span>Immersive reading</span>
            <span className="reader-stage-divider">·</span>
            <span>{showingCover ? 'Turn the cover to begin reading' : 'Drag a corner or tap the page to turn'}</span>
          </div>

          <div className="reader-book-viewport">
            <div className="reader-book-zoom" style={{ '--reader-zoom': zoom / 100 }}>
              <HTMLFlipBook
                key={`${book.id || id}-${numPages}`}
                ref={flipBookRef}
                className="reader-flipbook"
                width={440}
                height={620}
                size="stretch"
                minWidth={220}
                maxWidth={500}
                minHeight={310}
                maxHeight={710}
                drawShadow
                flippingTime={850}
                usePortrait
                autoSize
                maxShadowOpacity={0.42}
                showCover
                startPage={page}
                mobileScrollSupport
                onFlip={handleFlip}
                onInit={(event) => setOrientation(event.data.mode)}
                onChangeOrientation={handleOrientationChange}
              >
                <FlipPage key="front-cover" className="reader-hard-cover">
                  <BookCover book={book} />
                </FlipPage>
                {Array.from({ length: numPages }, (_, index) => {
                  const pageNumber = index + 1;
                  if (book.isSample) {
                    return (
                      <FlipPage key={`sample-${pageNumber}`}>
                        <SampleBookPage book={book} pageNumber={pageNumber} zoom={zoom} />
                      </FlipPage>
                    );
                  }
                  return (
                    <PdfBookPage
                      key={`pdf-${pageNumber}`}
                      pdfDoc={pdfDoc}
                      pageNumber={pageNumber}
                      shouldRender={pageNumber >= firstRenderPage && pageNumber <= lastRenderPage}
                      zoom={zoom}
                      fallbackIframe={fallbackIframe}
                      pdfUrl={pdfUrl}
                      title={book.title}
                    />
                  );
                })}
                <FlipPage key="back-cover" className="reader-hard-cover">
                  <BookCover book={book} back />
                </FlipPage>
              </HTMLFlipBook>
            </div>
          </div>

          <div className="reader-navigation">
            <button className="btn btn-outline btn-sm" onClick={() => goToPage(page - 1)} disabled={showingCover}>
              <ArrowLeft size={15} /> Previous
            </button>
            <label className="reader-page-picker">
              <span>Page</span>
              <input
                type="number"
                min={1}
                max={numPages}
                value={page}
                onChange={(event) => goToPage(event.target.value)}
                disabled={showingCover}
                aria-label="Current page"
              />
              <span>of {numPages}</span>
            </label>
            <button className="btn btn-primary btn-sm" onClick={() => goToPage(page + 1)} disabled={!canGoNext}>
              {showingCover ? 'Open book' : 'Next'} <ArrowRight size={15} />
            </button>
          </div>
        </main>

        {showBookmarks && (
          <aside className="reader-bookmark-drawer">
            <div className="reader-bookmark-heading">
              <div>
                <span className="reader-bookmark-eyebrow">YOUR READING NOTES</span>
                <h3>Bookmarks</h3>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowBookmarks(false)} aria-label="Close bookmarks">×</button>
            </div>
            <div className="field">
              <input
                className="input"
                placeholder="Add a note for this page…"
                value={bookmarkNote}
                onChange={(event) => setBookmarkNote(event.target.value)}
              />
              <button className="btn btn-primary btn-sm btn-block mt-8" onClick={addBookmark}>
                <BookmarkPlus size={14} /> Bookmark page {page}
              </button>
            </div>
            <div className="reader-bookmark-list">
              {bookmarks.length === 0 && <p className="text-sm muted">No bookmarks yet.</p>}
              {bookmarks.map((bookmark) => (
                <div key={bookmark.id} className="reader-bookmark-item">
                  <div className="flex-between">
                    <button className="btn btn-ghost btn-sm" onClick={() => goToPage(bookmark.page_number)}>
                      Page {bookmark.page_number}
                    </button>
                    <button className="btn btn-ghost btn-sm reader-bookmark-delete" onClick={() => removeBookmark(bookmark.id)} aria-label={`Remove bookmark for page ${bookmark.page_number}`}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                  {bookmark.note && <p>{bookmark.note}</p>}
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
