import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { BookMarked } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';

const initialForm = {
  name: '', email: '', phone: '', college_id: '', role: 'student',
  department_id: '', course_id: '', semester: '1', interests: '',
  password: '', confirm_password: ''
};

export default function Register() {
  const [form, setForm] = useState(initialForm);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/institution')
      .then((res) => {
        setDepartments(res.data.departments || []);
        setCourses(res.data.courses || []);
      })
      .catch(() => {});
  }, []);

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const filteredCourses = form.department_id
    ? courses.filter((c) => String(c.department_id) === String(form.department_id))
    : courses;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm_password) {
      toast.error('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register', form);
      login(data.user, data.token);
      toast.success('Account created! Welcome to E-BookNest.');
      navigate('/dashboard');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Registration failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-center" style={{ minHeight: '85vh', padding: '40px 16px' }}>
      <div className="card" style={{ width: '100%', maxWidth: 500, padding: 32 }}>
        <div className="flex-center gap-8" style={{ marginBottom: 20 }}>
          <BookMarked size={26} color="var(--primary)" />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.3rem', color: 'var(--navy)' }}>E-BookNest</span>
        </div>
        <h2 style={{ textAlign: 'center', marginBottom: 4 }}>Create Institutional Account</h2>
        <p className="muted text-sm" style={{ textAlign: 'center', marginBottom: 22 }}>Join your campus library & exam prep portal</p>

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Full Name</label>
              <input className="input" required value={form.name} onChange={update('name')} placeholder="Keerthika M" />
            </div>
            <div className="field">
              <label>Member Type</label>
              <select className="input" value={form.role} onChange={update('role')}>
                <option value="student">Student</option>
                <option value="faculty">Faculty</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Institutional Email</label>
              <input className="input" type="email" required value={form.email} onChange={update('email')} placeholder="you@ebooknest.edu" />
            </div>
            <div className="field">
              <label>College / Staff ID</label>
              <input className="input" required value={form.college_id} onChange={update('college_id')} placeholder="STU2026045" />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Phone</label>
              <input className="input" required value={form.phone} onChange={update('phone')} placeholder="9876543210" />
            </div>
            <div className="field">
              <label>Department</label>
              <select className="input" value={form.department_id} onChange={update('department_id')}>
                <option value="">Select department</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          </div>

          {form.role === 'student' && (
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
              <div className="field">
                <label>Course / Program</label>
                <select className="input" value={form.course_id} onChange={update('course_id')}>
                  <option value="">Select course</option>
                  {filteredCourses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Semester</label>
                <select className="input" value={form.semester} onChange={update('semester')}>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Sem {s}</option>)}
                </select>
              </div>
            </div>
          )}

          <div className="field">
            <label>Reading Interests (comma-separated, optional)</label>
            <input className="input" value={form.interests} onChange={update('interests')} placeholder="AI, Algorithms, TNPSC, Literature" />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Password</label>
              <input className="input" type="password" required minLength={6} value={form.password} onChange={update('password')} placeholder="Min 6 chars" />
            </div>
            <div className="field">
              <label>Confirm Password</label>
              <input className="input" type="password" required value={form.confirm_password} onChange={update('confirm_password')} placeholder="Re-enter" />
            </div>
          </div>

          <button className="btn btn-primary btn-block" disabled={loading}>
            {loading ? 'Creating account…' : 'Sign up'}
          </button>
        </form>

        <p className="text-sm muted" style={{ textAlign: 'center', marginTop: 18 }}>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  );
}
