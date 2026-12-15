import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

// Major route sections that feel great with a realistic physical page-turn effect
const PAGE_TURN_PREFIXES = ['/books', '/exams', '/read', '/dashboard', '/admin', '/librarian', '/about'];

function getSectionGroup(pathname) {
  if (pathname === '/') return 'home';
  const seg = '/' + (pathname.split('/')[1] || '');
  return seg;
}

export default function PageTurnTransition({ children }) {
  const location = useLocation();
  const prevGroupRef = useRef(getSectionGroup(location.pathname));
  const [flipping, setFlipping] = useState(false);

  useEffect(() => {
    const nextGroup = getSectionGroup(location.pathname);
    const shouldAnimate =
      nextGroup !== prevGroupRef.current &&
      (PAGE_TURN_PREFIXES.some((p) => location.pathname.startsWith(p)) || location.pathname === '/');

    prevGroupRef.current = nextGroup;
    if (!shouldAnimate) return;

    setFlipping(true);
    const timer = setTimeout(() => setFlipping(false), 520);
    return () => clearTimeout(timer);
  }, [location.pathname]);

  return (
    <div className="page-turn-stage">
      <div className={`page-turn-sheet ${flipping ? 'is-turning' : ''}`}>
        {children}
      </div>
      {flipping && (
        <div className="page-turn-curl-overlay" aria-hidden="true">
          <div className="page-curl-leaf" />
        </div>
      )}
    </div>
  );
}
