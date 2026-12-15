import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, BookCopy, BookmarkCheck, BookOpen, GraduationCap, MessageSquare, ShieldCheck } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, ErrorState } from '../../components/StateViews';

export default function ProcessTracking({ mode }) {
  const { isAdmin, isLibrarian } = useAuth();
  const activeMode = mode || (isAdmin ? 'admin' : isLibrarian ? 'librarian' : 'student');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api.get(`/tracking/${activeMode}`)
      .then((res) => setData(res.data))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load process tracking.')))
      .finally(() => setLoading(false));
  };

  useEffect(load, [activeMode]);

  if (loading) return <LoadingState label="Loading live process tracker…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  if (activeMode === 'admin') return <AdminTrackingView data={data} />;
  if (activeMode === 'librarian') return <LibrarianTrackingView data={data} />;
  return <StudentTrackingView data={data} />;
}

function StudentTrackingView({ data }) {
  const { summary, borrowings, reservations, readingProgress, examAttempts, tickets } = data;

  return (
    <div>
      <h2><Activity size={20} style={{ verticalAlign: -3 }} /> My Library & Exam Process Tracker</h2>
      <p className="muted mb-24">Live status across requests, reservations, issued books, fines, digital reading, exams, and support tickets.</p>

      <div className="grid-books" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', marginBottom: 24 }}>
        <PillCard label="Pending Requests" value={summary.pendingRequests} tone="blue" />
        <PillCard label="Active Borrowed" value={summary.activeBorrowings} tone="amber" />
        <PillCard label="Overdue Books" value={summary.overdueCount} tone={summary.overdueCount > 0 ? 'danger' : 'success'} />
        <PillCard label="Unpaid Fines" value={`₹${summary.unpaidFines.toFixed(2)}`} tone={summary.unpaidFines > 0 ? 'danger' : 'success'} />
        <PillCard label="Reservations" value={summary.activeReservations} tone="blue" />
        <PillCard label="Completed E-Books" value={summary.completedReads} tone="success" />
        <PillCard label="Mock Tests Done" value={summary.examTestsCompleted} tone="blue" />
        <PillCard label="Open Tickets" value={summary.openTickets} tone="amber" />
      </div>

      {/* Borrowing & Request Lifecycle */}
      <div className="card mb-24" style={{ padding: 20 }}>
        <h3 style={{ fontSize: '1.05rem' }}><BookCopy size={17} style={{ verticalAlign: -3 }} /> Book Requests, Loans & Fines Timeline</h3>
        {borrowings.length === 0 ? (
          <p className="text-sm muted">No book requests or borrowings yet.</p>
        ) : (
          <div className="table-wrap mt-16">
            <table className="ebn-table">
              <thead><tr><th>Book</th><th>Status</th><th>Due Date</th><th>Fine Status</th></tr></thead>
              <tbody>
                {borrowings.map((b) => (
                  <tr key={b.id}>
                    <td><Link to={`/books/${b.book_code}`} style={{ fontWeight: 700 }}>{b.title}</Link></td>
                    <td>
                      <span className={`badge ${b.status === 'returned' ? 'badge-success' : b.status === 'pending' ? 'badge-blue' : b.status === 'rejected' ? 'badge-danger' : 'badge-amber'}`} style={{ textTransform: 'capitalize' }}>
                        {b.status}
                      </span>
                    </td>
                    <td>{b.due_date}</td>
                    <td>
                      {Number(b.fine_amount) > 0
                        ? <span className={`badge ${b.fine_paid ? 'badge-success' : 'badge-danger'}`}>₹{b.fine_amount} {b.fine_paid ? 'Paid' : 'Unpaid'}</span>
                        : <span className="text-sm muted">No fine</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Digital Reading Progress */}
      <div className="card mb-24" style={{ padding: 20 }}>
        <h3 style={{ fontSize: '1.05rem' }}><BookOpen size={17} style={{ verticalAlign: -3 }} /> Digital Reading Completion</h3>
        {readingProgress.length === 0 ? (
          <p className="text-sm muted">No digital reading recorded yet.</p>
        ) : (
          <div className="flex mt-16" style={{ flexDirection: 'column', gap: 12 }}>
            {readingProgress.map((r) => (
              <div key={r.id}>
                <div className="flex-between text-sm mb-8">
                  <Link to={`/read/${r.book_code}`} style={{ fontWeight: 600 }}>{r.title}</Link>
                  <span>Page {r.last_page}{r.total_pages ? ` / ${r.total_pages}` : ''} · <strong>{Number(r.progress).toFixed(0)}%</strong></span>
                </div>
                <div style={{ height: 8, background: 'var(--surface-soft)', borderRadius: 999, overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, Number(r.progress))}%`, height: '100%', background: Number(r.progress) >= 100 ? 'var(--color-success)' : 'var(--primary)' }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reservations, Exams & Feedback */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ fontSize: '1rem' }}><BookmarkCheck size={16} style={{ verticalAlign: -3 }} /> Reservations</h3>
          {reservations.length === 0 && <p className="text-sm muted">No reservations.</p>}
          {reservations.map((r) => (
            <div key={r.id} className="flex-between text-sm" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <span>{r.title} (#{r.queue_position})</span>
              <span className={`badge ${r.status === 'ready' ? 'badge-success' : 'badge-amber'}`}>{r.status}</span>
            </div>
          ))}
        </div>

        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ fontSize: '1rem' }}><GraduationCap size={16} style={{ verticalAlign: -3 }} /> Exam Mock History</h3>
          {examAttempts.length === 0 && <p className="text-sm muted">No mock tests attempted yet.</p>}
          {examAttempts.map((e) => (
            <div key={e.id} className="flex-between text-sm" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <span>{e.mock_title || e.category_name}</span>
              <span className="badge badge-blue">{e.percentage}%</span>
            </div>
          ))}
        </div>

        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ fontSize: '1rem' }}><MessageSquare size={16} style={{ verticalAlign: -3 }} /> Support & Feedback Tickets</h3>
          {tickets.length === 0 && <p className="text-sm muted">No tickets submitted.</p>}
          {tickets.map((t) => (
            <div key={t.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <div className="flex-between text-sm">
                <strong>{t.subject}</strong>
                <span className={`badge ${t.status === 'resolved' ? 'badge-success' : 'badge-amber'}`}>{t.status}</span>
              </div>
              {t.admin_response && <div className="text-sm muted mt-8">Reply: {t.admin_response}</div>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function LibrarianTrackingView({ data }) {
  return (
    <div>
      <h2><Activity size={20} style={{ verticalAlign: -3 }} /> Librarian Workflow Tracking</h2>
      <p className="muted mb-24">Live queues for book requests, issued/overdue items, reservations, and inventory updates.</p>

      <div className="grid-books" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', marginBottom: 24 }}>
        <PillCard label="Pending Requests" value={data.pendingRequests.length} tone="blue" />
        <PillCard label="Active / Overdue" value={data.activeAndOverdue.length} tone="amber" />
        <PillCard label="Recent Returns" value={data.recentReturns.length} tone="success" />
        <PillCard label="Active Reservations" value={data.reservations.length} tone="blue" />
        <PillCard label="Open Tickets" value={data.openTickets.length} tone="danger" />
      </div>

      <div className="card mb-24" style={{ padding: 20 }}>
        <div className="flex-between mb-16">
          <h3 style={{ margin: 0, fontSize: '1rem' }}>Active & Overdue Circulation Queue</h3>
          <Link to="/admin/borrowings" className="text-sm" style={{ fontWeight: 600 }}>Manage Circulation →</Link>
        </div>
        <div className="table-wrap">
          <table className="ebn-table">
            <thead><tr><th>Member</th><th>Book</th><th>Due Date</th><th>Status</th></tr></thead>
            <tbody>
              {data.activeAndOverdue.slice(0, 15).map((b) => {
                const overdue = String(b.due_date) < new Date().toISOString().slice(0, 10);
                return (
                  <tr key={b.id}>
                    <td><strong>{b.user_name}</strong> ({b.college_id})</td>
                    <td>{b.title}</td>
                    <td>{b.due_date}</td>
                    <td><span className={`badge ${overdue ? 'badge-danger' : 'badge-amber'}`}>{overdue ? 'Overdue' : 'Issued'}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{ padding: 20 }}>
        <h3 style={{ fontSize: '1rem' }}>Recent Inventory Updates</h3>
        <div className="table-wrap mt-16">
          <table className="ebn-table">
            <thead><tr><th>Book ID</th><th>Title</th><th>Stock</th><th>Last Updated</th></tr></thead>
            <tbody>
              {data.inventoryUpdates.map((inv) => (
                <tr key={inv.id}>
                  <td>{inv.book_id}</td>
                  <td><strong>{inv.title}</strong></td>
                  <td>{inv.available_copies} / {inv.total_copies}</td>
                  <td>{new Date(inv.updated_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function AdminTrackingView({ data }) {
  return (
    <div>
      <h2><ShieldCheck size={20} style={{ verticalAlign: -3 }} /> System Audit Logs & Activity Tracking</h2>
      <p className="muted mb-24">Complete institutional audit trail across staff actions, member transactions, and exam participation.</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20, marginBottom: 24 }}>
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ fontSize: '1rem' }}>Staff Activity Summary</h3>
          <div className="table-wrap mt-16">
            <table className="ebn-table">
              <thead><tr><th>Staff Member</th><th>Role</th><th>Actions</th></tr></thead>
              <tbody>
                {data.staffActions.map((s, idx) => (
                  <tr key={idx}>
                    <td><strong>{s.name}</strong></td>
                    <td><span className="badge badge-blue">{String(s.role).replace('_', ' ')}</span></td>
                    <td>{s.action_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ fontSize: '1rem' }}>Exam Participation & Avg Score</h3>
          <div className="table-wrap mt-16">
            <table className="ebn-table">
              <thead><tr><th>Category</th><th>Attempts</th><th>Avg Score</th></tr></thead>
              <tbody>
                {data.examParticipation.map((ep, idx) => (
                  <tr key={idx}>
                    <td><strong>{ep.category_name}</strong></td>
                    <td>{ep.attempts}</td>
                    <td>{Number(ep.avg_percentage).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 20 }}>
        <h3 style={{ fontSize: '1rem' }}>Recent System Activity Logs</h3>
        <div className="table-wrap mt-16">
          <table className="ebn-table">
            <thead><tr><th>Time</th><th>Actor</th><th>Role</th><th>Action</th><th>Entity</th></tr></thead>
            <tbody>
              {data.logs.map((l) => (
                <tr key={l.id}>
                  <td className="text-sm muted">{new Date(l.created_at).toLocaleString()}</td>
                  <td><strong>{l.user_name || 'System'}</strong></td>
                  <td><span className="badge badge-blue">{l.actor_role || 'system'}</span></td>
                  <td><code>{l.action}</code></td>
                  <td>{l.entity_type ? `${l.entity_type} #${l.entity_id || ''}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function PillCard({ label, value, tone = 'blue' }) {
  return (
    <div className="card" style={{ padding: 16 }}>
      <div className="text-sm muted">{label}</div>
      <div style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 6 }} className={`text-${tone}`}>{value}</div>
    </div>
  );
}
