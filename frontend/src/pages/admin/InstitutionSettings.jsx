import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Building2, Plus, Trash2, Megaphone, Save } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { LoadingState, ErrorState } from '../../components/StateViews';

export default function InstitutionSettings() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({});
  const [deptForm, setDeptForm] = useState({ name: '', code: '', description: '' });
  const [courseForm, setCourseForm] = useState({ department_id: '', name: '', code: '', total_semesters: 6 });
  const [annForm, setAnnForm] = useState({ title: '', content: '', category: 'general', pinned: false, notifyAll: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api.get('/institution')
      .then((res) => {
        setData(res.data);
        setForm(res.data.institution || {});
      })
      .catch((err) => setError(extractErrorMessage(err, 'Could not load institution settings.')))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.put('/institution', form);
      toast.success('Institution settings updated.');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update settings.'));
    }
  };

  const addDepartment = async (e) => {
    e.preventDefault();
    try {
      await api.post('/institution/departments', deptForm);
      toast.success('Department added.');
      setDeptForm({ name: '', code: '', description: '' });
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not add department.'));
    }
  };

  const addCourse = async (e) => {
    e.preventDefault();
    try {
      await api.post('/institution/courses', courseForm);
      toast.success('Course added.');
      setCourseForm({ department_id: '', name: '', code: '', total_semesters: 6 });
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not add course.'));
    }
  };

  const addAnnouncement = async (e) => {
    e.preventDefault();
    try {
      await api.post('/institution/announcements', annForm);
      toast.success('Announcement published.');
      setAnnForm({ title: '', content: '', category: 'general', pinned: false, notifyAll: false });
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not publish announcement.'));
    }
  };

  const deleteAnnouncement = async (id) => {
    await api.delete(`/institution/announcements/${id}`);
    toast.success('Announcement removed.');
    load();
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <h2><Building2 size={20} style={{ verticalAlign: -3 }} /> Single-Institution Configuration</h2>
      <p className="muted mb-24">Manage institutional profile, circulation policies, departments, courses, and library announcements.</p>

      <form onSubmit={saveSettings} className="card mb-24" style={{ padding: 24 }}>
        <h3 style={{ fontSize: '1.05rem', marginBottom: 14 }}>Institution Profile & Circulation Rules</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          <div className="field"><label>Institution Name</label><input className="input" value={form.institution_name || ''} onChange={(e) => setForm({ ...form, institution_name: e.target.value })} /></div>
          <div className="field"><label>Institution Code</label><input className="input" value={form.institution_code || ''} onChange={(e) => setForm({ ...form, institution_code: e.target.value })} /></div>
          <div className="field"><label>Library Hours</label><input className="input" value={form.library_hours || ''} onChange={(e) => setForm({ ...form, library_hours: e.target.value })} /></div>
          <div className="field"><label>Contact Email</label><input className="input" value={form.contact_email || ''} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} /></div>
          <div className="field"><label>Max Borrow Days</label><input className="input" type="number" value={form.max_borrow_days || 14} onChange={(e) => setForm({ ...form, max_borrow_days: e.target.value })} /></div>
          <div className="field"><label>Max Renewals</label><input className="input" type="number" value={form.max_renewals || 2} onChange={(e) => setForm({ ...form, max_renewals: e.target.value })} /></div>
          <div className="field"><label>Fine Per Day (₹)</label><input className="input" type="number" value={form.fine_per_day || 5} onChange={(e) => setForm({ ...form, fine_per_day: e.target.value })} /></div>
          <div className="field"><label>Student Max Books</label><input className="input" type="number" value={form.max_books_student || 4} onChange={(e) => setForm({ ...form, max_books_student: e.target.value })} /></div>
          <div className="field"><label>Faculty Max Books</label><input className="input" type="number" value={form.max_books_faculty || 8} onChange={(e) => setForm({ ...form, max_books_faculty: e.target.value })} /></div>
        </div>
        <button className="btn btn-primary btn-sm"><Save size={14} /> Save Institution Settings</button>
      </form>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20, marginBottom: 24 }}>
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ fontSize: '1rem' }}>Departments</h3>
          <form onSubmit={addDepartment} className="flex gap-8 mb-16" style={{ flexWrap: 'wrap' }}>
            <input className="input" placeholder="Department Name" required value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} style={{ flex: 2 }} />
            <input className="input" placeholder="Code" required value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} style={{ flex: 1 }} />
            <button className="btn btn-primary btn-sm"><Plus size={14} /> Add</button>
          </form>
          <div className="flex" style={{ flexDirection: 'column', gap: 6 }}>
            {(data.departments || []).map((d) => (
              <div key={d.id} className="flex-between text-sm" style={{ padding: '6px 10px', background: 'var(--surface-soft)', borderRadius: 8 }}>
                <span><strong>{d.name}</strong> ({d.code})</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ fontSize: '1rem' }}>Courses</h3>
          <form onSubmit={addCourse} className="flex gap-8 mb-16" style={{ flexWrap: 'wrap' }}>
            <select className="input" required value={courseForm.department_id} onChange={(e) => setCourseForm({ ...courseForm, department_id: e.target.value })}>
              <option value="">Department…</option>
              {(data.departments || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <input className="input" placeholder="Course Name" required value={courseForm.name} onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })} style={{ flex: 2 }} />
            <input className="input" placeholder="Code" required value={courseForm.code} onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })} style={{ flex: 1 }} />
            <button className="btn btn-primary btn-sm"><Plus size={14} /> Add</button>
          </form>
          <div className="flex" style={{ flexDirection: 'column', gap: 6 }}>
            {(data.courses || []).map((c) => (
              <div key={c.id} className="flex-between text-sm" style={{ padding: '6px 10px', background: 'var(--surface-soft)', borderRadius: 8 }}>
                <span><strong>{c.name}</strong> · {c.department_code}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 22 }}>
        <h3 style={{ fontSize: '1rem' }}><Megaphone size={17} style={{ verticalAlign: -3 }} /> Library Announcements</h3>
        <form onSubmit={addAnnouncement} style={{ display: 'grid', gap: 10, marginBottom: 18 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
            <input className="input" required placeholder="Announcement title" value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} />
            <select className="input" value={annForm.category} onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })}>
              <option value="general">General</option>
              <option value="rules">Rules</option>
              <option value="exam">Exam</option>
              <option value="new_arrivals">New Arrivals</option>
              <option value="maintenance">Maintenance</option>
            </select>
          </div>
          <textarea className="input" rows={2} required placeholder="Announcement details…" value={annForm.content} onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })} />
          <div className="flex gap-16" style={{ alignItems: 'center' }}>
            <label className="text-sm"><input type="checkbox" checked={annForm.pinned} onChange={(e) => setAnnForm({ ...annForm, pinned: e.target.checked })} /> Pin to top</label>
            <label className="text-sm"><input type="checkbox" checked={annForm.notifyAll} onChange={(e) => setAnnForm({ ...annForm, notifyAll: e.target.checked })} /> Notify all active members</label>
            <button className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }}>Publish</button>
          </div>
        </form>
        <div className="flex" style={{ flexDirection: 'column', gap: 10 }}>
          {(data.announcements || []).map((a) => (
            <div key={a.id} className="flex-between card" style={{ padding: 12, background: 'var(--surface-soft)' }}>
              <div>
                <strong>{a.title}</strong> <span className="badge badge-blue">{a.category}</span>
                <p className="text-sm muted" style={{ margin: '4px 0 0' }}>{a.content}</p>
              </div>
              <button className="btn btn-ghost btn-sm" style={{ color: 'var(--color-danger)' }} onClick={() => deleteAnnouncement(a.id)}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
