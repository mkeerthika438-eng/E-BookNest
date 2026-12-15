import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookCopy, RefreshCw, Heart, BookOpen, Clock, TrendingUp,
  GraduationCap, BookmarkCheck, IndianRupee, Activity
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, ErrorState } from '../../components/StateViews';

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api.get('/dashboard/user')
      .then((res) => setData(res.data))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load dashboard.')))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  if (loading) return <LoadingState label="Loading your dashboard…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { stats, recentActivity } = data;
  const chartData = [
    { name: 'Borrowed', value: stats.totalBorrowed },
    { name: 'Active', value: stats.currentlyBorrowed },
    { name: 'Renewed', value: stats.renewedBooks },
    { name: 'E-books', value: stats.ebooksRead },
    { name: 'Exams', value: stats.examAttempts }
  ];

  return (
    <div>
      <div className="flex-between mb-24" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2>Welcome back, {user?.name?.split(' ')[0]}</h2>
          <p className="muted" style={{ margin: 0 }}>
            {user?.department_name ? `${user.department_name} · ` : ''}
            <span style={{ textTransform: 'capitalize' }}>{user?.role}</span> Library Dashboard
          </p>
        </div>
        <div className="flex gap-8">
          <Link to="/tracking" className="btn btn-outline btn-sm"><Activity size={14} /> Process Tracking</Link>
          <Link to="/exams" className="btn btn-primary btn-sm"><GraduationCap size={14} /> Exam Prep</Link>
        </div>
      </div>

      <div className="grid-books" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(165px,1fr))', marginBottom: 24 }}>
        <StatCard icon={BookCopy} label="Active Borrowings" value={stats.currentlyBorrowed} color="var(--primary)" />
        <StatCard icon={Clock} label="Due Soon" value={stats.dueSoon} color="var(--color-danger)" />
        <StatCard icon={BookmarkCheck} label="Reservations" value={stats.activeReservations} color="var(--accent)" />
        <StatCard icon={RefreshCw} label="Renewals" value={stats.renewedBooks} color="var(--color-amber)" />
        <StatCard icon={BookOpen} label="E-books Read" value={stats.ebooksRead} color="var(--primary)" />
        <StatCard icon={TrendingUp} label="Avg. Reading" value={`${stats.avgReadingProgress}%`} color="var(--color-success)" />
        <StatCard icon={GraduationCap} label="Avg. Exam Score" value={`${stats.avgExamScore}%`} color="var(--primary)" />
        <StatCard icon={IndianRupee} label="Unpaid Fines" value={`₹${stats.unpaidFines}`} color={Number(stats.unpaidFines) > 0 ? 'var(--color-danger)' : 'var(--color-success)'} />
      </div>

      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
        <div className="card" style={{ flex: 2, minWidth: 290, padding: 20 }}>
          <h3 style={{ fontSize: '1rem' }}>Activity Overview</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="name" fontSize={12} />
              <YAxis fontSize={12} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" fill="var(--primary)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card" style={{ flex: 1, minWidth: 260, padding: 20 }}>
          <h3 style={{ fontSize: '1rem' }}>Recent Activity</h3>
          {recentActivity.length === 0 && <p className="text-sm muted">No activity yet — explore books or take a practice quiz!</p>}
          <div className="flex" style={{ flexDirection: 'column', gap: 12, marginTop: 12 }}>
            {recentActivity.map((a, i) => (
              <div key={i} className="text-sm" style={{ borderLeft: '3px solid var(--primary-light)', paddingLeft: 10 }}>
                <strong style={{ textTransform: 'capitalize' }}>{a.action}</strong> — {a.title}
                <div className="muted" style={{ fontSize: '0.75rem' }}>{new Date(a.at).toLocaleDateString()}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex gap-12 mt-24" style={{ flexWrap: 'wrap' }}>
        <Link to="/recommendations" className="btn btn-outline">Smart Recommendations →</Link>
        <Link to="/seats" className="btn btn-ghost">Reserve Reading Seat →</Link>
        <Link to="/wishlist" className="btn btn-ghost"><Heart size={14} /> Wishlist ({stats.wishlistCount})</Link>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="card" style={{ padding: 18 }}>
      <Icon size={20} color={color} />
      <div style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 8 }}>{value}</div>
      <div className="text-sm muted">{label}</div>
    </div>
  );
}
