import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { ShieldAlert, Send } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { LoadingState, EmptyState, ErrorState } from '../../components/StateViews';

export default function TicketsAdmin() {
  const [tickets, setTickets] = useState([]);
  const [responses, setResponses] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api.get('/feedback')
      .then((res) => setTickets(res.data.tickets || []))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load feedback tickets.')))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const updateTicket = async (id, status) => {
    try {
      await api.put(`/feedback/${id}`, { status, admin_response: responses[id] || '' });
      toast.success('Ticket updated & user notified.');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update ticket.'));
    }
  };

  return (
    <div>
      <h2><ShieldAlert size={20} style={{ verticalAlign: -3 }} /> Feedback, Complaints & Book Requests</h2>
      <p className="muted mb-24">Respond to member inquiries and update ticket status.</p>

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && tickets.length === 0 && <EmptyState title="No tickets submitted yet" />}

      <div className="flex" style={{ flexDirection: 'column', gap: 14 }}>
        {tickets.map((t) => (
          <div key={t.id} className="card" style={{ padding: 18 }}>
            <div className="flex-between" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div>
                <span className="badge badge-blue" style={{ textTransform: 'capitalize' }}>{t.category.replace('_', ' ')}</span>
                <strong style={{ marginLeft: 8 }}>{t.subject}</strong>
              </div>
              <span className={`badge ${t.status === 'resolved' ? 'badge-success' : t.status === 'open' ? 'badge-danger' : 'badge-amber'}`}>
                {t.status}
              </span>
            </div>
            <p className="text-sm mt-8" style={{ marginBottom: 8 }}>{t.message}</p>
            <div className="text-sm muted mb-16">From: {t.name} ({t.email}) · {new Date(t.created_at).toLocaleString()}</div>
            {t.admin_response && (
              <div className="text-sm mb-16" style={{ padding: 10, borderRadius: 8, background: 'var(--surface-soft)' }}>
                <strong>Staff Response:</strong> {t.admin_response}
              </div>
            )}
            <div className="flex gap-8" style={{ flexWrap: 'wrap' }}>
              <input
                className="input"
                style={{ flex: 1, minWidth: 220 }}
                placeholder="Write a response to the member…"
                value={responses[t.id] ?? t.admin_response ?? ''}
                onChange={(e) => setResponses({ ...responses, [t.id]: e.target.value })}
              />
              <button className="btn btn-outline btn-sm" onClick={() => updateTicket(t.id, 'in_review')}>Mark In Review</button>
              <button className="btn btn-primary btn-sm" onClick={() => updateTicket(t.id, 'resolved')}><Send size={13} /> Resolve</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
