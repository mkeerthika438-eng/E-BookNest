import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookCopy, RefreshCw, Heart, BookOpen, Clock, TrendingUp,
  GraduationCap, BookmarkCheck, IndianRupee, Activity, ArrowRight
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import ScrollReveal from '../../components/ScrollReveal';
import KineticText from '../../components/KineticText';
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
          <KineticText text={`Welcome back, ${user?.name?.split(' ')[0] || 'Reader'}`} highlight={user?.name?.split(' ')[0] || ''} as="h2" style={{ marginBottom: 4 }} />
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

      {/* Bento Grid: Stats + Chart + Activity */}
      <ScrollReveal variant="fade-up">
        <div className="bento-grid" style={{ marginBottom: 24 }}>
          <div className="bento-card bento-span-2 bento-featured-gradient">
            <div className="flex-between">
              <span className="glass-pill"><BookCopy size={14} /> Active Library Snapshot</span>
              <Link to="/my-books" className="text-sm arrow-nudge flex gap-8" style={{ color: '#DBEAFE', alignItems: 'center' }}>
                My Books <ArrowRight size={13} />
              </Link>
            </div>
            <div style={{ display: 'flex', gap: 28, marginTop: 22, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: '2rem', fontWeight: 800 }}>{stats.currentlyBorrowed}</div>
                <div className="text-sm muted">Active Borrowings</div>
              </div>
              <div>
                <div style={{ fontSize: '2rem', fontWeight: 800 }}>{stats.avgReadingProgress}%</div>
                <div className="text-sm muted">Avg. Reading</div>
              </div>
              <div>
                <div style={{ fontSize: '2rem', fontWeight: 800 }}>{stats.avgExamScore}%</div>
                <div className="text-sm muted">Avg. Exam Score</div>
              </div>
            </div>
          </div>

          <StatBentoCard icon={Clock} label="Due Soon" value={stats.dueSoon} color="var(--color-danger)" tint="bento-tint-blue" />
          <StatBentoCard icon={BookmarkCheck} label="Reservations" value={stats.activeReservations} color="var(--accent)" tint="bento-tint-teal" />
          <StatBentoCard icon={RefreshCw} label="Renewals" value={stats.renewedBooks} color="var(--color-amber)" />
          <StatBentoCard icon={BookOpen} label="E-books Read" value={stats.ebooksRead} color="var(--primary)" />
          <StatBentoCard icon={GraduationCap} label="Exam Attempts" value={stats.examAttempts} color="var(--primary)" />
          <StatBentoCard icon={IndianRupee} label="Unpaid Fines" value={`₹${stats.unpaidFines}`} color={Number(stats.unpaidFines) > 0 ? 'var(--color-danger)' : 'var(--color-success)'} />

          <div className="bento-card bento-span-2" style={{ minHeight: 280 }}>
            <h3 style={{ fontSize: '1rem', marginBottom: 12 }}>Activity Overview</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" fill="var(--primary)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bento-card bento-span-2">
            <h3 style={{ fontSize: '1rem', marginBottom: 12 }}>Recent Activity</h3>
            {recentActivity.length === 0 && <p className="text-sm muted">No activity yet — explore books or take a practice quiz!</p>}
            <div className="flex" style={{ flexDirection: 'column', gap: 10 }}>
              {recentActivity.map((a, i) => (
                <div key={i} className="text-sm" style={{ borderLeft: '3px solid var(--primary)', paddingLeft: 10 }}>
                  <strong style={{ textTransform: 'capitalize' }}>{a.action}</strong> — {a.title}
                  <div className="muted" style={{ fontSize: '0.75rem' }}>{new Date(a.at).toLocaleDateString()}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </ScrollReveal>

      <div className="flex gap-12 mt-16" style={{ flexWrap: 'wrap' }}>
        <Link to="/recommendations" className="btn btn-outline arrow-nudge">Smart Recommendations <ArrowRight size={14} /></Link>
        <Link to="/wishlist" className="btn btn-ghost"><Heart size={14} /> Wishlist ({stats.wishlistCount})</Link>
      </div>
    </div>
  );
}

function StatBentoCard({ icon: Icon, label, value, color, tint = '' }) {
  return (
    <div className={`bento-card ${tint}`} style={{ padding: 18 }}>
      <Icon size={20} color={color} />
      <div style={{ marginTop: 14 }}>
        <div style={{ fontSize: '1.55rem', fontWeight: 800, lineHeight: 1.1 }}>{value}</div>
        <div className="text-sm muted" style={{ marginTop: 4 }}>{label}</div>
      </div>
    </div>
  );
}
