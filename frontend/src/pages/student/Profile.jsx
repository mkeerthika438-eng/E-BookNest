import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { UserCircle, Mail, Phone, Contact as IdCard, Calendar, Palette, Save } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import ThemeSelector from '../../components/ThemeSelector';
import ScrollReveal from '../../components/ScrollReveal';
import KineticText from '../../components/KineticText';
import { LoadingState, ErrorState } from '../../components/StateViews';

export default function Profile() {
  const { updateUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState({ name: '', phone: '', department_id: '', course_id: '', semester: '', interests: '', designation: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    Promise.all([api.get('/auth/me'), api.get('/institution')])
      .then(([meRes, instRes]) => {
        const u = meRes.data.user;
        setProfile(u);
        setForm({
          name: u.name || '',
          phone: u.phone || '',
          department_id: u.department_id || '',
          course_id: u.course_id || '',
          semester: u.semester || '',
          interests: u.interests || '',
          designation: u.designation || ''
        });
        setDepartments(instRes.data.departments || []);
        setCourses(instRes.data.courses || []);
      })
      .catch((err) => setError(extractErrorMessage(err, 'Could not load profile.')))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/auth/profile', form);
      setProfile(data.user);
      updateUser(data.user);
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update profile.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const filteredCourses = form.department_id
    ? courses.filter((c) => String(c.department_id) === String(form.department_id))
    : courses;

  return (
    <div>
      <KineticText text="Profile & Appearance Settings" highlight="Appearance" as="h2" style={{ marginBottom: 4 }} />
      <p className="muted mb-24">Manage your institutional profile, reading interests, and website color theme.</p>

      <ScrollReveal variant="fade-up">
        <div className="bento-grid" style={{ alignItems: 'start' }}>
          <form onSubmit={handleSave} className="bento-card bento-span-2" style={{ padding: 26 }}>
          <div className="flex gap-16" style={{ alignItems: 'center', marginBottom: 20 }}>
            <div style={{ width: 60, height: 60, borderRadius: '50%', background: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <UserCircle size={34} color="var(--primary)" />
            </div>
            <div>
              <h3 style={{ margin: 0 }}>{profile.name}</h3>
              <span className="badge badge-blue" style={{ textTransform: 'capitalize' }}>
                {String(profile.role).replace('_', ' ')}
              </span>
            </div>
          </div>

          <div className="field">
            <label>Full Name</label>
            <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Phone</label>
              <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="field">
              <label>Department</label>
              <select className="input" value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
                <option value="">None</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          </div>

          {profile.role === 'student' && (
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
              <div className="field">
                <label>Course</label>
                <select className="input" value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })}>
                  <option value="">Select course</option>
                  {filteredCourses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Semester</label>
                <select className="input" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })}>
                  <option value="">—</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Sem {s}</option>)}
                </select>
              </div>
            </div>
          )}

          <div className="field">
            <label>Reading Interests (comma-separated, powers recommendations)</label>
            <input className="input" value={form.interests} onChange={(e) => setForm({ ...form, interests: e.target.value })} placeholder="AI, Databases, TNPSC, Fiction" />
          </div>

          <button className="btn btn-primary btn-block" disabled={saving}>
            <Save size={15} /> {saving ? 'Saving…' : 'Save Profile'}
          </button>
        </form>

        <div className="bento-span-2" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="bento-card bento-tint-blue" style={{ padding: 24 }}>
            <h3 style={{ fontSize: '1.05rem', marginBottom: 14 }}>Institutional Credentials</h3>
            <ProfileRow icon={Mail} label="Email" value={profile.email} />
            <ProfileRow icon={Phone} label="Phone" value={profile.phone || '—'} />
            <ProfileRow icon={IdCard} label="Institutional ID" value={profile.college_id} />
            <ProfileRow icon={Calendar} label="Member Since" value={new Date(profile.created_at).toLocaleDateString()} />
          </div>

          <div className="bento-card glass-card" style={{ padding: 24 }}>
            <h3 style={{ fontSize: '1.05rem', marginBottom: 6 }}>
              <Palette size={17} style={{ verticalAlign: -3 }} color="var(--primary)" /> Website Theme
            </h3>
            <p className="text-sm muted mb-16">Applies instantly across dashboards, digital reader, and AI chatbot.</p>
            <ThemeSelector />
          </div>
        </div>
        </div>
      </ScrollReveal>
    </div>
  );
}

function ProfileRow({ icon: Icon, label, value }) {
  return (
    <div className="flex gap-12 mb-16" style={{ alignItems: 'center' }}>
      <Icon size={16} color="var(--primary)" />
      <div>
        <div className="text-sm muted" style={{ fontSize: '0.72rem' }}>{label}</div>
        <div style={{ fontWeight: 600 }}>{value}</div>
      </div>
    </div>
  );
}
