import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Users, UserPlus, Search } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, EmptyState, ErrorState } from '../../components/StateViews';

export default function UserList() {
  const { isAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: '', email: '', phone: '', college_id: '', password: '', role: 'student', department_id: '', semester: '1'
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api.get('/users', { params: { role: roleFilter || undefined, search: search || undefined } })
      .then((res) => setUsers(res.data.users || []))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load members.')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    api.get('/institution').then((r) => setDepartments(r.data.departments || [])).catch(() => {});
  }, []);

  useEffect(load, [roleFilter, search]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users', form);
      toast.success('Member account created!');
      setShowAdd(false);
      setForm({ name: '', email: '', phone: '', college_id: '', password: '', role: 'student', department_id: '', semester: '1' });
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not create member.'));
    }
  };

  const toggleStatus = async (u) => {
    const nextStatus = u.status === 'suspended' ? 'active' : 'suspended';
    try {
      await api.put(`/users/${u.id}`, { status: nextStatus });
      toast.success(`Account ${nextStatus}.`);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update status.'));
    }
  };

  return (
    <div>
      <div className="flex-between mb-24" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2><Users size={20} style={{ verticalAlign: -3 }} /> Institutional Members & Staff</h2>
          <p className="muted" style={{ margin: 0 }}>Manage students, faculty, librarians, and account permissions.</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setShowAdd((s) => !s)}>
          <UserPlus size={15} /> Add Member / Staff
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="card mb-24" style={{ padding: 20 }}>
          <h4 style={{ marginBottom: 12 }}>Create Member Account</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
            <div className="field"><label>Name</label><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>Email</label><input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="field"><label>College / Staff ID</label><input className="input" required value={form.college_id} onChange={(e) => setForm({ ...form, college_id: e.target.value })} /></div>
            <div className="field"><label>Phone</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div className="field">
              <label>Role</label>
              <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="student">Student</option>
                <option value="faculty">Faculty</option>
                {isAdmin && <option value="librarian">Librarian</option>}
                {isAdmin && <option value="super_admin">Super Admin</option>}
              </select>
            </div>
            <div className="field">
              <label>Department</label>
              <select className="input" value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
                <option value="">None</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="field"><label>Password</label><input className="input" type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          </div>
          <div className="flex gap-8">
            <button className="btn btn-primary btn-sm">Create Account</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAdd(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="flex gap-12 mb-24" style={{ flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 220, maxWidth: 320 }}>
          <Search size={15} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-muted)' }} />
          <input className="input" style={{ paddingLeft: 34 }} placeholder="Search name, email, ID…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input" style={{ width: 180 }} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="">All roles</option>
          <option value="student">Students</option>
          <option value="faculty">Faculty</option>
          <option value="librarian">Librarians</option>
          <option value="admin">Admins</option>
        </select>
      </div>

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && users.length === 0 && <EmptyState title="No members found" />}

      {!loading && !error && users.length > 0 && (
        <div className="card table-wrap">
          <table className="ebn-table">
            <thead>
              <tr>
                <th>Name</th><th>ID & Role</th><th>Department</th><th>Active Loans</th><th>Unpaid Fines</th><th>Status</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.name}</strong><div className="text-sm muted">{u.email}</div></td>
                  <td>
                    <div>{u.college_id}</div>
                    <span className="badge badge-blue" style={{ textTransform: 'capitalize' }}>{String(u.role).replace('_', ' ')}</span>
                  </td>
                  <td>{u.department_name || '—'}</td>
                  <td>{u.currently_borrowed} / {u.total_borrowed} total</td>
                  <td>₹{Number(u.unpaid_fines || 0).toFixed(2)}</td>
                  <td><span className={`badge ${u.status === 'suspended' ? 'badge-danger' : 'badge-success'}`}>{u.status || 'active'}</span></td>
                  <td>
                    <button className="btn btn-ghost btn-sm" onClick={() => toggleStatus(u)}>
                      {u.status === 'suspended' ? 'Activate' : 'Suspend'}
                    </button>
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
