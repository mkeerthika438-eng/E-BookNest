import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Library, Users, BookCopy, AlertTriangle, RefreshCw, BookOpen,
  GraduationCap, IndianRupee, Activity, Building2
} from 'lucide-react';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import api, { extractErrorMessage } from '../../services/api';
import { LoadingState, ErrorState } from '../../components/StateViews';
import ThreeDBookShowcase from '../../components/ThreeDBookShowcase';

const COLORS = ['#2563EB', '#0D9488', '#D97706', '#059669', '#DC2626', '#7C3AED', '#0284C7', '#EA580C'];

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api.get('/dashboard/admin')
      .then((res) => setData(res.data))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load admin dashboard.')))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  if (loading) return <div><SampleBookCollection /><LoadingState label="Loading Institution Admin dashboard…" /></div>;
  if (error) return <div><SampleBookCollection /><ErrorState message={error} onRetry={load} /></div>;

  const { stats, charts } = data;

  return (
    <div>
      <div className="flex-between mb-24" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2>Institution Admin Dashboard</h2>
          <p className="muted" style={{ margin: 0 }}>Centralized analytics across library inventory, circulation, staff, and competitive exams.</p>
        </div>
        <div className="flex gap-8">
          <Link to="/admin/institution" className="btn btn-outline btn-sm"><Building2 size={14} /> Institution & Rules</Link>
          <Link to="/admin/tracking" className="btn btn-primary btn-sm"><Activity size={14} /> Audit & Tracking</Link>
        </div>
      </div>

      <SampleBookCollection />

      <div className="grid-books" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(165px,1fr))', marginBottom: 28 }}>
        <StatCard icon={Library} label="Total Books" value={stats.totalBooks} color="var(--primary)" />
        <StatCard icon={Users} label="Total Members" value={stats.totalUsers} color="var(--accent)" />
        <StatCard icon={BookCopy} label="Active Borrowings" value={stats.activeBorrowings} color="var(--color-success)" />
        <StatCard icon={AlertTriangle} label="Overdue Books" value={stats.overdueBooks} color="var(--color-danger)" />
        <StatCard icon={IndianRupee} label="Unpaid Fines" value={`₹${stats.unpaidFines}`} color="var(--color-danger)" />
        <StatCard icon={RefreshCw} label="Total Renewals" value={stats.totalRenewals} color="var(--color-amber)" />
        <StatCard icon={BookOpen} label="Digital E-books" value={stats.totalEbooks} color="var(--primary)" />
        <StatCard icon={GraduationCap} label="Exam Attempts" value={stats.examAttempts} color="var(--accent)" />
      </div>

      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', marginBottom: 24 }}>
        <div className="card" style={{ flex: 1, minWidth: 310, padding: 20 }}>
          <h3 style={{ fontSize: '1rem' }}>Books by Category</h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={charts.byCategory} dataKey="count" nameKey="category" outerRadius={88} label>
                {charts.byCategory.map((entry, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="card" style={{ flex: 1, minWidth: 310, padding: 20 }}>
          <h3 style={{ fontSize: '1rem' }}>Monthly Borrowing Activity</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={charts.monthlyBorrowing}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="month" fontSize={11} />
              <YAxis fontSize={11} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="var(--primary)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
        <div className="card" style={{ flex: 1, minWidth: 290, padding: 20 }}>
          <h3 style={{ fontSize: '1rem' }}>Most Popular Books</h3>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={charts.popularBooks} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis type="number" fontSize={11} allowDecimals={false} />
              <YAxis dataKey="title" type="category" width={140} fontSize={10} />
              <Tooltip />
              <Bar dataKey="borrow_count" fill="var(--color-amber)" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card" style={{ flex: 1, minWidth: 290, padding: 20 }}>
          <h3 style={{ fontSize: '1rem' }}>Top Active Members</h3>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={charts.userActivity} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis type="number" fontSize={11} allowDecimals={false} />
              <YAxis dataKey="name" type="category" width={110} fontSize={10} />
              <Tooltip />
              <Bar dataKey="borrow_count" fill="var(--color-success)" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function SampleBookCollection() {
  return (
    <div className="mb-24">
      <ThreeDBookShowcase />
      <p className="text-sm muted" style={{ margin: '8px 0 0' }}>
        These frontend showcase books are separate from institutional inventory and borrowing statistics.
      </p>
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
