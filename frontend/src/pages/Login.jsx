import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { BookMarked } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', form);
      login(data.user, data.token);
      toast.success(`Welcome back, ${data.user.name}!`);
      const role = data.user.role;
      if (role === 'admin' || role === 'super_admin') navigate('/admin');
      else if (role === 'librarian') navigate('/librarian');
      else navigate('/dashboard');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Login failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-center" style={{ minHeight: '80vh', padding: '40px 16px' }}>
      <div className="card" style={{ width: '100%', maxWidth: 420, padding: 32 }}>
        <div className="flex-center gap-8" style={{ marginBottom: 22 }}>
          <BookMarked size={26} color="var(--primary)" />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.3rem', color: 'var(--navy)' }}>E-BookNest</span>
        </div>
        <h2 style={{ textAlign: 'center', marginBottom: 4 }}>Institutional Sign In</h2>
        <p className="muted text-sm" style={{ textAlign: 'center', marginBottom: 24 }}>
          Student, Faculty, Librarian & Admin portal
        </p>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Institutional Email</label>
            <input className="input" type="email" required value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@ebooknest.edu" />
          </div>
          <div className="field">
            <label>Password</label>
            <input className="input" type="password" required value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
          </div>
          <button className="btn btn-primary btn-block" disabled={loading}>
            {loading ? 'Signing in…' : 'Log in'}
          </button>
        </form>

        <p className="text-sm muted" style={{ textAlign: 'center', marginTop: 18 }}>
          New student or faculty member? <Link to="/register">Register here</Link>
        </p>
      </div>
    </div>
  );
}
