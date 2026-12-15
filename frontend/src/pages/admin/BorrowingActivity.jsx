import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { ClipboardList, CheckCircle, XCircle, IndianRupee, Plus } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { LoadingState, EmptyState, ErrorState } from '../../components/StateViews';

export default function BorrowingActivity() {
  const [borrowings, setBorrowings] = useState([]);
  const [books, setBooks] = useState([]);
  const [members, setMembers] = useState([]);
  const [showIssue, setShowIssue] = useState(false);
  const [issueForm, setIssueForm] = useState({ book_id: '', target_user_id: '', notes: '' });
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = () => {
    setLoading(true);
    setError('');
    api.get('/borrowings')
      .then((res) => setBorrowings(res.data.borrowings || []))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load borrowing records.')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    api.get('/books?limit=50').then((r) => setBooks(r.data.books || [])).catch(() => {});
    api.get('/users').then((r) => setMembers(r.data.users || [])).catch(() => {});
  }, []);

  const isOverdue = (b) => b.status === 'active' && new Date(b.due_date) < new Date();

  const handleDeskIssue = async (e) => {
    e.preventDefault();
    try {
      await api.post('/borrowings', issueForm);
      toast.success('Book issued successfully!');
      setShowIssue(false);
      setIssueForm({ book_id: '', target_user_id: '', notes: '' });
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not issue book.'));
    }
  };

  const approveRequest = async (id) => {
    setBusyId(id);
    try {
      await api.put(`/borrowings/${id}/approve`);
      toast.success('Request approved and book issued.');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Approval failed.'));
    } finally { setBusyId(null); }
  };

  const rejectRequest = async (id) => {
    setBusyId(id);
    try {
      await api.put(`/borrowings/${id}/reject`, { reason: 'Declined by library staff' });
      toast.info('Request rejected.');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Rejection failed.'));
    } finally { setBusyId(null); }
  };

  const markReturned = async (id) => {
    setBusyId(id);
    try {
      const { data } = await api.put(`/borrowings/${id}/return`);
      if (data.fineAmount > 0) toast.success(`Returned. Late fine of ₹${data.fineAmount} applied.`);
      else toast.success('Marked as returned.');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update record.'));
    } finally { setBusyId(null); }
  };

  const markFinePaid = async (id) => {
    setBusyId(id);
    try {
      await api.put(`/borrowings/${id}/pay-fine`);
      toast.success('Fine marked as paid.');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update fine.'));
    } finally { setBusyId(null); }
  };

  const filtered = borrowings.filter((b) => {
    if (filter === 'pending') return b.status === 'pending';
    if (filter === 'active') return b.status === 'active';
    if (filter === 'overdue') return isOverdue(b);
    if (filter === 'returned') return b.status === 'returned';
    if (filter === 'unpaid_fines') return Number(b.fine_amount) > 0 && !b.fine_paid;
    return true;
  });

  return (
    <div>
      <div className="flex-between mb-24" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2><ClipboardList size={20} style={{ verticalAlign: -3 }} /> Circulation & Requests</h2>
          <p className="muted" style={{ margin: 0 }}>Approve requests, issue books at the desk, process returns, and track fines.</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setShowIssue((s) => !s)}>
          <Plus size={15} /> Desk Issue Book
        </button>
      </div>

      {showIssue && (
        <form onSubmit={handleDeskIssue} className="card mb-24" style={{ padding: 20 }}>
          <h4 style={{ marginBottom: 12 }}>Issue Book at Circulation Desk</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <div className="field">
              <label>Member</label>
              <select className="input" required value={issueForm.target_user_id} onChange={(e) => setIssueForm({ ...issueForm, target_user_id: e.target.value })}>
                <option value="">Select member…</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.college_id} · {m.role})</option>)}
              </select>
            </div>
            <div className="field">
              <label>Book</label>
              <select className="input" required value={issueForm.book_id} onChange={(e) => setIssueForm({ ...issueForm, book_id: e.target.value })}>
                <option value="">Select book…</option>
                {books.filter((b) => b.available_copies > 0).map((b) => <option key={b.id} value={b.id}>{b.title} ({b.available_copies} avail)</option>)}
              </select>
            </div>
            <div className="field">
              <label>Notes (optional)</label>
              <input className="input" value={issueForm.notes} onChange={(e) => setIssueForm({ ...issueForm, notes: e.target.value })} placeholder="Desk note" />
            </div>
          </div>
          <div className="flex gap-8">
            <button className="btn btn-primary btn-sm">Confirm Issue</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowIssue(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="flex gap-8 mb-24" style={{ flexWrap: 'wrap' }}>
        {['all', 'pending', 'active', 'overdue', 'returned', 'unpaid_fines'].map((f) => (
          <button key={f} className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setFilter(f)}>
            {f === 'unpaid_fines' ? 'Unpaid Fines' : f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && filtered.length === 0 && <EmptyState title="No records found" />}

      {!loading && !error && filtered.length > 0 && (
        <div className="card table-wrap">
          <table className="ebn-table">
            <thead>
              <tr>
                <th>Book</th><th>Member</th><th>Borrowed</th><th>Due</th><th>Status</th><th>Fine</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id}>
                  <td><strong>{b.title}</strong><div className="text-sm muted">{b.book_code}</div></td>
                  <td>{b.user_name}<div className="text-sm muted">{b.college_id} · {b.user_role}</div></td>
                  <td>{new Date(b.borrowed_at).toLocaleDateString()}</td>
                  <td>{b.due_date}</td>
                  <td>
                    {b.status === 'returned'
                      ? <span className="badge badge-success">Returned</span>
                      : b.status === 'pending'
                        ? <span className="badge badge-blue">Pending</span>
                        : b.status === 'rejected'
                          ? <span className="badge badge-danger">Rejected</span>
                          : isOverdue(b) ? <span className="badge badge-danger">Overdue</span> : <span className="badge badge-amber">Active</span>}
                  </td>
                  <td>
                    {b.status === 'active' && b.live_fine > 0 && <span className="badge badge-danger">₹{b.live_fine} accruing</span>}
                    {b.status === 'returned' && Number(b.fine_amount) > 0 && (
                      <span className={`badge ${b.fine_paid ? 'badge-success' : 'badge-danger'}`}>
                        ₹{b.fine_amount} {b.fine_paid ? '(Paid)' : '(Unpaid)'}
                      </span>
                    )}
                    {(b.status === 'active' ? !b.live_fine : Number(b.fine_amount) === 0) && <span className="text-sm muted">—</span>}
                  </td>
                  <td>
                    <div className="flex gap-8" style={{ flexWrap: 'wrap' }}>
                      {b.status === 'pending' && (
                        <>
                          <button className="btn btn-primary btn-sm" disabled={busyId === b.id} onClick={() => approveRequest(b.id)}>
                            <CheckCircle size={13} /> Approve
                          </button>
                          <button className="btn btn-ghost btn-sm" style={{ color: 'var(--color-danger)' }} disabled={busyId === b.id} onClick={() => rejectRequest(b.id)}>
                            <XCircle size={13} /> Reject
                          </button>
                        </>
                      )}
                      {b.status === 'active' && (
                        <button className="btn btn-outline btn-sm" disabled={busyId === b.id} onClick={() => markReturned(b.id)}>
                          <CheckCircle size={13} /> Mark Returned
                        </button>
                      )}
                      {b.status === 'returned' && Number(b.fine_amount) > 0 && !b.fine_paid && (
                        <button className="btn btn-amber btn-sm" disabled={busyId === b.id} onClick={() => markFinePaid(b.id)}>
                          <IndianRupee size={13} /> Pay Fine
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
