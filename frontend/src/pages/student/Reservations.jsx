import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { BookmarkCheck, XCircle } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, EmptyState, ErrorState } from '../../components/StateViews';

export default function Reservations({ staffMode = false }) {
  const { isStaff } = useAuth();
  const useStaff = staffMode || isStaff;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api.get(useStaff ? '/reservations' : '/reservations/my')
      .then((res) => setItems(res.data.reservations || []))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load reservations.')))
      .finally(() => setLoading(false));
  };

  useEffect(load, [useStaff]);

  const cancel = async (id) => {
    try {
      await api.put(`/reservations/${id}/cancel`);
      toast.success('Reservation cancelled.');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not cancel reservation.'));
    }
  };

  return (
    <div>
      <h2><BookmarkCheck size={20} style={{ verticalAlign: -3 }} /> {useStaff ? 'Library Reservations Queue' : 'My Book Reservations'}</h2>
      <p className="muted mb-24">Track book waitlist queues and pickup readiness holds.</p>

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && items.length === 0 && (
        <EmptyState title="No reservations yet" message="When a book is out of stock, reserve it from its detail page." action={<Link to="/books" className="btn btn-primary btn-sm">Browse Books</Link>} />
      )}

      {!loading && !error && items.length > 0 && (
        <div className="card table-wrap">
          <table className="ebn-table">
            <thead>
              <tr>
                <th>Book</th>
                {useStaff && <th>Member</th>}
                <th>Queue #</th>
                <th>Status</th>
                <th>Hold Expires</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link to={`/books/${r.book_code}`} style={{ fontWeight: 700 }}>{r.title}</Link>
                    <div className="text-sm muted">{r.book_code}</div>
                  </td>
                  {useStaff && <td><strong>{r.user_name}</strong><div className="text-sm muted">{r.college_id}</div></td>}
                  <td>#{r.queue_position}</td>
                  <td>
                    <span className={`badge ${r.status === 'ready' ? 'badge-success' : r.status === 'waiting' ? 'badge-amber' : 'badge-blue'}`} style={{ textTransform: 'capitalize' }}>
                      {r.status}
                    </span>
                  </td>
                  <td>{r.expires_at || '—'}</td>
                  <td>
                    {['waiting', 'ready'].includes(r.status) && (
                      <button className="btn btn-ghost btn-sm" style={{ color: 'var(--color-danger)' }} onClick={() => cancel(r.id)}>
                        <XCircle size={13} /> Cancel
                      </button>
                    )}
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
