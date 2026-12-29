import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  Library, BookCopy, AlertTriangle, BookmarkCheck, CheckCircle, XCircle,
  ClipboardList, ShieldAlert, IndianRupee
} from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import ScrollReveal from '../../components/ScrollReveal';
import KineticText from '../../components/KineticText';
import { LoadingState, ErrorState } from '../../components/StateViews';

export default function LibrarianDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = () => {
    setLoading(true);
    setError('');
    api.get('/dashboard/admin')
      .then((res) => setData(res.data))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load librarian desk.')))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleApprove = async (id) => {
    setBusyId(id);
    try {
      await api.put(`/borrowings/${id}/approve`);
      toast.success('Book request approved & issued.');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not approve request.'));
    } finally { setBusyId(null); }
  };

  const handleReject = async (id) => {
    setBusyId(id);
    try {
      await api.put(`/borrowings/${id}/reject`, { reason: 'Declined at librarian desk' });
      toast.info('Request rejected.');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not reject request.'));
    } finally { setBusyId(null); }
  };

  if (loading) return <LoadingState label="Loading librarian desk…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { stats, pendingQueue = [] } = data;

  return (
    <div>
      <div className="flex-between mb-24" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <KineticText text="Librarian Operations Desk" highlight="Librarian Desk" as="h2" style={{ marginBottom: 4 }} />
          <p className="muted" style={{ margin: 0 }}>Manage circulation, pending book requests, reservations, and member support.</p>
        </div>
        <div className="flex gap-8">
          <Link to="/admin/borrowings" className="btn btn-primary btn-sm"><ClipboardList size={14} /> Issue / Return</Link>
          <Link to="/admin/books/add" className="btn btn-outline btn-sm">Add Book</Link>
        </div>
      </div>

      <ScrollReveal variant="fade-up">
        <div className="bento-grid" style={{ marginBottom: 24 }}>
          <StatCard icon={ClipboardList} label="Pending Requests" value={stats.pendingRequests} color="var(--color-amber)" tint="bento-tint-blue" />
          <StatCard icon={BookCopy} label="Active Borrowings" value={stats.activeBorrowings} color="var(--primary)" />
          <StatCard icon={AlertTriangle} label="Overdue Books" value={stats.overdueBooks} color="var(--color-danger)" />
          <StatCard icon={BookmarkCheck} label="Reservations" value={stats.activeReservations} color="var(--accent)" tint="bento-tint-teal" />
          <StatCard icon={IndianRupee} label="Unpaid Fines" value={`₹${stats.unpaidFines}`} color="var(--color-danger)" />
          <StatCard icon={ShieldAlert} label="Open Tickets" value={stats.openTickets} color="var(--primary)" />
          <StatCard icon={Library} label="Total Catalog Titles" value={stats.totalBooks} color="var(--color-success)" span={2} />
        </div>
      </ScrollReveal>

      <div className="card" style={{ padding: 20 }}>
        <div className="flex-between mb-16">
          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Pending Book Issue Requests</h3>
          <Link to="/librarian/tracking" className="text-sm" style={{ fontWeight: 600 }}>Full Workflow Tracker →</Link>
        </div>
        {pendingQueue.length === 0 ? (
          <p className="text-sm muted">No pending book requests right now.</p>
        ) : (
          <div className="table-wrap">
            <table className="ebn-table">
              <thead>
                <tr>
                  <th>Member</th><th>Book</th><th>Available</th><th>Requested</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pendingQueue.map((reqItem) => (
                  <tr key={reqItem.id}>
                    <td><strong>{reqItem.user_name}</strong><div className="text-sm muted">{reqItem.college_id}</div></td>
                    <td><strong>{reqItem.title}</strong><div className="text-sm muted">{reqItem.book_code}</div></td>
                    <td>{reqItem.available_copies}</td>
                    <td>{new Date(reqItem.borrowed_at).toLocaleDateString()}</td>
                    <td>
                      <div className="flex gap-8">
                        <button className="btn btn-primary btn-sm" disabled={busyId === reqItem.id} onClick={() => handleApprove(reqItem.id)}>
                          <CheckCircle size={13} /> Approve
                        </button>
                        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--color-danger)' }} disabled={busyId === reqItem.id} onClick={() => handleReject(reqItem.id)}>
                          <XCircle size={13} /> Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color, tint = '', span = 1 }) {
  return (
    <div className={`bento-card ${tint} ${span === 2 ? 'bento-span-2' : ''}`} style={{ padding: 18 }}>
      <Icon size={20} color={color} />
      <div style={{ marginTop: 12 }}>
        <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{value}</div>
        <div className="text-sm muted">{label}</div>
      </div>
    </div>
  );
}
