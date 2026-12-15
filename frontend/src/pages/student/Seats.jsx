import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Armchair, Plug, CheckCircle, XCircle } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, ErrorState } from '../../components/StateViews';

const SLOTS = [
  { id: 'morning_08_12', label: 'Morning (8:00 AM – 12:00 PM)' },
  { id: 'afternoon_12_16', label: 'Afternoon (12:00 PM – 4:00 PM)' },
  { id: 'evening_16_20', label: 'Evening (4:00 PM – 8:00 PM)' }
];

export default function Seats() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [slot, setSlot] = useState('morning_08_12');
  const [seats, setSeats] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = () => {
    setLoading(true);
    setError('');
    Promise.all([
      api.get('/seats', { params: { date, time_slot: slot } }),
      user ? api.get('/seats/my') : Promise.resolve({ data: { reservations: [] } })
    ])
      .then(([sRes, mRes]) => {
        setSeats(sRes.data.seats || []);
        setMyBookings(mRes.data.reservations || []);
      })
      .catch((err) => setError(extractErrorMessage(err, 'Could not load reading room seats.')))
      .finally(() => setLoading(false));
  };

  useEffect(load, [date, slot, user]);

  const bookSeat = async (seatId) => {
    if (!user) {
      toast.info('Please log in to reserve a reading room seat.');
      return navigate('/login');
    }
    setBusyId(seatId);
    try {
      await api.post('/seats/reserve', { seat_id: seatId, reserved_date: date, time_slot: slot });
      toast.success('Reading room seat reserved!');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not reserve seat.'));
    } finally { setBusyId(null); }
  };

  const cancelBooking = async (id) => {
    try {
      await api.put(`/seats/reservations/${id}/cancel`);
      toast.success('Seat reservation cancelled.');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not cancel booking.'));
    }
  };

  return (
    <div className="container" style={{ padding: '24px 24px 60px' }}>
      <h2><Armchair size={21} style={{ verticalAlign: -3 }} /> Reading Room & Seat Reservations</h2>
      <p className="muted mb-24">Book a study desk or digital pod before visiting the central library.</p>

      <div className="card mb-24" style={{ padding: 18, display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <label className="text-sm" style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>Date</label>
          <input type="date" className="input" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div style={{ flex: 1, minWidth: 230 }}>
          <label className="text-sm" style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>Time Slot</label>
          <select className="input" value={slot} onChange={(e) => setSlot(e.target.value)}>
            {SLOTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
      </div>

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 14 }}>
          {seats.map((seat) => {
            const booked = Boolean(seat.booked_by);
            const mine = user && seat.booked_by === user.id;
            return (
              <div key={seat.id} className="card" style={{ padding: 16, borderColor: mine ? 'var(--primary)' : undefined }}>
                <div className="flex-between mb-8">
                  <strong style={{ fontSize: '1.05rem' }}>{seat.seat_code}</strong>
                  <span className={`badge ${mine ? 'badge-blue' : booked ? 'badge-danger' : 'badge-success'}`}>
                    {mine ? 'Your Seat' : booked ? 'Booked' : 'Available'}
                  </span>
                </div>
                <div className="text-sm muted">{seat.zone} · {seat.floor}</div>
                {Boolean(seat.has_power) && (
                  <div className="text-sm muted mt-8" style={{ fontSize: '0.76rem' }}>
                    <Plug size={12} style={{ verticalAlign: -2 }} /> Power Outlet
                  </div>
                )}
                <button
                  className={`btn btn-sm btn-block mt-16 ${booked ? 'btn-ghost' : 'btn-primary'}`}
                  disabled={booked || busyId === seat.id}
                  onClick={() => bookSeat(seat.id)}
                >
                  <CheckCircle size={13} /> {booked ? 'Occupied' : busyId === seat.id ? 'Booking…' : 'Reserve Seat'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {user && myBookings.length > 0 && (
        <div className="card mt-32" style={{ padding: 20 }}>
          <h3>My Seat Bookings</h3>
          <div className="table-wrap mt-16">
            <table className="ebn-table">
              <thead>
                <tr><th>Seat</th><th>Zone</th><th>Date</th><th>Slot</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {myBookings.map((b) => (
                  <tr key={b.id}>
                    <td><strong>{b.seat_code}</strong></td>
                    <td>{b.zone}</td>
                    <td>{b.reserved_date}</td>
                    <td>{SLOTS.find((s) => s.id === b.time_slot)?.label || b.time_slot}</td>
                    <td><span className={`badge ${b.status === 'active' ? 'badge-success' : 'badge-blue'}`}>{b.status}</span></td>
                    <td>
                      {b.status === 'active' && (
                        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--color-danger)' }} onClick={() => cancelBooking(b.id)}>
                          <XCircle size={13} /> Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
