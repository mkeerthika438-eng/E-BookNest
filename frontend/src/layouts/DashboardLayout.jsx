import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar';
import PageTurnTransition from '../components/PageTurnTransition';
import AIChatbot from '../components/AIChatbot';
import {
  LayoutDashboard, ScanLine, BookCopy, BookOpen, RefreshCw, Heart, History,
  Sparkles, Bell, UserCircle, Library, PlusSquare, QrCode, Users,
  ClipboardList, RotateCcw, MessageSquare, FileBarChart, GraduationCap,
  Activity, BookmarkCheck, Building2, ShieldAlert, ChevronLeft, ChevronRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const studentLinks = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/tracking', label: 'Process Tracking', icon: Activity },
  { to: '/exams', label: 'Govt Exam Prep', icon: GraduationCap },
  { to: '/qr-scanner', label: 'QR / Barcode Scan', icon: ScanLine },
  { to: '/books?ebook=true', label: '3D E-Books', icon: BookOpen },
  { to: '/my-books', label: 'My Books', icon: BookCopy },
  { to: '/reservations', label: 'Reservations', icon: BookmarkCheck },
  { to: '/renewals', label: 'Renewals', icon: RefreshCw },
  { to: '/wishlist', label: 'Wishlist', icon: Heart },
  { to: '/reading-history', label: 'Reading History', icon: History },
  { to: '/recommendations', label: 'Recommendations', icon: Sparkles },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/profile', label: 'Profile & Theme', icon: UserCircle }
];

const librarianLinks = [
  { to: '/librarian', label: 'Librarian Desk', icon: LayoutDashboard, end: true },
  { to: '/librarian/tracking', label: 'Workflow Tracking', icon: Activity },
  { to: '/admin/borrowings', label: 'Circulation & Requests', icon: ClipboardList },
  { to: '/librarian/reservations', label: 'Reservations Queue', icon: BookmarkCheck },
  { to: '/books?ebook=true', label: '3D E-Books', icon: BookOpen },
  { to: '/admin/books', label: 'Book Inventory', icon: Library },
  { to: '/admin/books/add', label: 'Add Book', icon: PlusSquare },
  { to: '/admin/qr', label: 'QR Management', icon: QrCode },
  { to: '/admin/users', label: 'Members Directory', icon: Users },
  { to: '/admin/renewals', label: 'Renewals', icon: RotateCcw },
  { to: '/admin/reviews', label: 'Reviews', icon: MessageSquare },
  { to: '/admin/tickets', label: 'Support Tickets', icon: ShieldAlert },
  { to: '/admin/exams', label: 'Exam Content', icon: GraduationCap },
  { to: '/profile', label: 'Profile & Theme', icon: UserCircle }
];

const adminLinks = [
  { to: '/admin', label: 'Admin Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/tracking', label: 'Audit & Tracking', icon: Activity },
  { to: '/admin/institution', label: 'Institution & Rules', icon: Building2 },
  { to: '/books?ebook=true', label: '3D E-Books', icon: BookOpen },
  { to: '/admin/users', label: 'Users & Staff', icon: Users },
  { to: '/admin/books', label: 'Book Management', icon: Library },
  { to: '/admin/books/add', label: 'Add Book', icon: PlusSquare },
  { to: '/admin/qr', label: 'QR Management', icon: QrCode },
  { to: '/admin/borrowings', label: 'Circulation & Fines', icon: ClipboardList },
  { to: '/librarian/reservations', label: 'Reservations', icon: BookmarkCheck },
  { to: '/admin/renewals', label: 'Renewals', icon: RotateCcw },
  { to: '/admin/exams', label: 'Exam Prep Admin', icon: GraduationCap },
  { to: '/admin/reviews', label: 'Review Moderation', icon: MessageSquare },
  { to: '/admin/tickets', label: 'Feedback & Tickets', icon: ShieldAlert },
  { to: '/admin/reports', label: 'Reports & Export', icon: FileBarChart },
  { to: '/profile', label: 'Profile & Theme', icon: UserCircle }
];

export default function DashboardLayout() {
  const { isAdmin, isLibrarian } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  const links = isAdmin ? adminLinks : isLibrarian ? librarianLinks : studentLinks;

  return (
    <>
      <Navbar />
      <div className="container dash-shell" style={{ display: 'flex', gap: 24, alignItems: 'flex-start', padding: '24px 24px 70px', flex: 1 }}>
        <aside
          className={`glass-card dash-sidebar ${collapsed ? 'is-collapsed' : ''}`}
          style={{ width: collapsed ? 68 : 238, flexShrink: 0, padding: 10, borderRadius: 16, position: 'sticky', top: 84, transition: 'width 0.2s ease' }}
        >
          <div className="flex-between collapse-toggle-row" style={{ padding: '2px 4px 8px', borderBottom: '1px solid var(--border)', marginBottom: 6 }}>
            {!collapsed && <span className="text-sm muted" style={{ fontSize: '0.72rem', fontWeight: 700, paddingLeft: 6 }}>MENU</span>}
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="btn btn-ghost btn-sm"
              style={{ padding: 5, marginLeft: 'auto' }}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
            </button>
          </div>
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={label}
              className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
            >
              <Icon size={17} style={{ flexShrink: 0 }} />
              {!collapsed && <span>{label}</span>}
            </NavLink>
          ))}
        </aside>
        <div style={{ flex: 1, minWidth: 0 }}>
          <PageTurnTransition>
            <Outlet />
          </PageTurnTransition>
        </div>
      </div>
      <AIChatbot />
      <style>{`
        .sidebar-link {
          display: flex; align-items: center; gap: 10px;
          padding: 9px 12px; border-radius: 10px;
          color: var(--text-muted); font-size: 0.88rem; font-weight: 500;
          margin-bottom: 2px; transition: background 0.16s ease, color 0.16s ease, transform 0.16s ease;
        }
        .sidebar-link:hover { background: var(--primary-light); color: var(--primary); text-decoration: none; transform: translateX(3px); }
        .sidebar-link.active { background: var(--primary); color: #fff; }
        .dash-sidebar.is-collapsed .sidebar-link { justify-content: center; padding: 10px; }
        @media (max-width: 860px) {
          .dash-shell { flex-direction: column; }
          .dash-sidebar { display: flex; overflow-x: auto; width: 100% !important; position: static !important; gap: 4px; }
          .collapse-toggle-row { display: none !important; }
          .sidebar-link { white-space: nowrap; }
        }
      `}</style>
    </>
  );
}
