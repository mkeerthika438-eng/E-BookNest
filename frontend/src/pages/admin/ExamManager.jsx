import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { GraduationCap, Plus } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { LoadingState, ErrorState } from '../../components/StateViews';

export default function ExamManager() {
  const [categories, setCategories] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('tnpsc-group-1');
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [subForm, setSubForm] = useState({ name: '', description: '' });
  const [matForm, setMatForm] = useState({ subject_id: '', title: '', material_type: 'notes', year: '', content: '' });
  const [matFile, setMatFile] = useState(null);
  const [caForm, setCaForm] = useState({ title: '', summary: '', details: '', affair_date: new Date().toISOString().slice(0, 10) });
  const [qForm, setQForm] = useState({
    subject_id: '', question_text: '', option_a: '', option_b: '', option_c: '', option_d: '',
    correct_option: 'A', explanation: '', difficulty: 'medium', is_daily_practice: false
  });
  const [mockForm, setMockForm] = useState({ title: '', description: '', duration_minutes: 20, total_questions: 5 });

  const loadAll = () => {
    setLoading(true);
    setError('');
    Promise.all([
      api.get('/exams/categories'),
      api.get(`/exams/categories/${selectedSlug}`)
    ])
      .then(([cRes, dRes]) => {
        setCategories(cRes.data.categories || []);
        setDetail(dRes.data);
      })
      .catch((err) => setError(extractErrorMessage(err, 'Could not load exam manager.')))
      .finally(() => setLoading(false));
  };

  useEffect(loadAll, [selectedSlug]);

  const catId = detail?.category?.id;

  const createSubject = async (e) => {
    e.preventDefault();
    try {
      await api.post('/exams/subjects', { ...subForm, category_id: catId });
      toast.success('Subject added!');
      setSubForm({ name: '', description: '' });
      loadAll();
    } catch (err) { toast.error(extractErrorMessage(err)); }
  };

  const createMaterial = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('category_id', catId);
      Object.entries(matForm).forEach(([k, v]) => v && fd.append(k, v));
      if (matFile) fd.append('file', matFile);
      await api.post('/exams/materials', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Study material / PYQ added!');
      setMatForm({ subject_id: '', title: '', material_type: 'notes', year: '', content: '' });
      setMatFile(null);
      loadAll();
    } catch (err) { toast.error(extractErrorMessage(err)); }
  };

  const createCurrentAffair = async (e) => {
    e.preventDefault();
    try {
      await api.post('/exams/current-affairs', { ...caForm, category_id: catId });
      toast.success('Current affair published!');
      setCaForm({ title: '', summary: '', details: '', affair_date: new Date().toISOString().slice(0, 10) });
      loadAll();
    } catch (err) { toast.error(extractErrorMessage(err)); }
  };

  const createQuestion = async (e) => {
    e.preventDefault();
    try {
      await api.post('/exams/questions', { ...qForm, category_id: catId });
      toast.success('Question added to bank!');
      setQForm({
        subject_id: '', question_text: '', option_a: '', option_b: '', option_c: '', option_d: '',
        correct_option: 'A', explanation: '', difficulty: 'medium', is_daily_practice: false
      });
      loadAll();
    } catch (err) { toast.error(extractErrorMessage(err)); }
  };

  const createMock = async (e) => {
    e.preventDefault();
    try {
      await api.post('/exams/mock-tests', { ...mockForm, category_id: catId });
      toast.success('Mock test created!');
      setMockForm({ title: '', description: '', duration_minutes: 20, total_questions: 5 });
      loadAll();
    } catch (err) { toast.error(extractErrorMessage(err)); }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadAll} />;

  return (
    <div>
      <div className="flex-between mb-24" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2><GraduationCap size={20} style={{ verticalAlign: -3 }} /> Government Exam Content Manager</h2>
          <p className="muted" style={{ margin: 0 }}>Manage subjects, study materials, PYQs, current affairs, questions, and mock tests.</p>
        </div>
        <select className="input" style={{ width: 240 }} value={selectedSlug} onChange={(e) => setSelectedSlug(e.target.value)}>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
        {/* Add Subject */}
        <form onSubmit={createSubject} className="card" style={{ padding: 20 }}>
          <h4>Add Subject</h4>
          <div className="field"><label>Subject Name</label><input className="input" required value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} /></div>
          <div className="field"><label>Description</label><input className="input" value={subForm.description} onChange={(e) => setSubForm({ ...subForm, description: e.target.value })} /></div>
          <button className="btn btn-primary btn-sm"><Plus size={14} /> Add Subject</button>
        </form>

        {/* Add Mock Test */}
        <form onSubmit={createMock} className="card" style={{ padding: 20 }}>
          <h4>Create Timed Mock Test</h4>
          <div className="field"><label>Test Title</label><input className="input" required value={mockForm.title} onChange={(e) => setMockForm({ ...mockForm, title: e.target.value })} /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field"><label>Duration (mins)</label><input className="input" type="number" min={5} value={mockForm.duration_minutes} onChange={(e) => setMockForm({ ...mockForm, duration_minutes: e.target.value })} /></div>
            <div className="field"><label>Questions</label><input className="input" type="number" min={1} value={mockForm.total_questions} onChange={(e) => setMockForm({ ...mockForm, total_questions: e.target.value })} /></div>
          </div>
          <button className="btn btn-primary btn-sm"><Plus size={14} /> Create Mock Test</button>
        </form>

        {/* Add Material / PYQ */}
        <form onSubmit={createMaterial} className="card" style={{ padding: 20 }}>
          <h4>Add Study Material / PYQ</h4>
          <div className="field"><label>Title</label><input className="input" required value={matForm.title} onChange={(e) => setMatForm({ ...matForm, title: e.target.value })} /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field">
              <label>Type</label>
              <select className="input" value={matForm.material_type} onChange={(e) => setMatForm({ ...matForm, material_type: e.target.value })}>
                <option value="notes">Notes</option>
                <option value="pyq">Previous Paper (PYQ)</option>
                <option value="syllabus">Syllabus</option>
                <option value="guide">Guide</option>
              </select>
            </div>
            <div className="field"><label>Year (optional)</label><input className="input" type="number" value={matForm.year} onChange={(e) => setMatForm({ ...matForm, year: e.target.value })} /></div>
          </div>
          <div className="field"><label>Notes Content</label><textarea className="input" rows={2} value={matForm.content} onChange={(e) => setMatForm({ ...matForm, content: e.target.value })} /></div>
          <div className="field"><label>PDF Attachment (optional, AI RAG indexed)</label><input className="input" type="file" accept="application/pdf" onChange={(e) => setMatFile(e.target.files[0])} /></div>
          <button className="btn btn-primary btn-sm"><Plus size={14} /> Upload Material</button>
        </form>

        {/* Add Current Affairs */}
        <form onSubmit={createCurrentAffair} className="card" style={{ padding: 20 }}>
          <h4>Publish Current Affairs</h4>
          <div className="field"><label>Headline</label><input className="input" required value={caForm.title} onChange={(e) => setCaForm({ ...caForm, title: e.target.value })} /></div>
          <div className="field"><label>Date</label><input className="input" type="date" value={caForm.affair_date} onChange={(e) => setCaForm({ ...caForm, affair_date: e.target.value })} /></div>
          <div className="field"><label>Summary</label><textarea className="input" rows={2} required value={caForm.summary} onChange={(e) => setCaForm({ ...caForm, summary: e.target.value })} /></div>
          <button className="btn btn-primary btn-sm"><Plus size={14} /> Publish</button>
        </form>
      </div>

      {/* Add MCQ Question */}
      <form onSubmit={createQuestion} className="card mt-24" style={{ padding: 22 }}>
        <h4>Add Practice / Mock Question</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <div className="field">
            <label>Subject</label>
            <select className="input" value={qForm.subject_id} onChange={(e) => setQForm({ ...qForm, subject_id: e.target.value })}>
              <option value="">General</option>
              {(detail?.subjects || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Correct Option</label>
            <select className="input" value={qForm.correct_option} onChange={(e) => setQForm({ ...qForm, correct_option: e.target.value })}>
              {['A', 'B', 'C', 'D'].map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Difficulty</label>
            <select className="input" value={qForm.difficulty} onChange={(e) => setQForm({ ...qForm, difficulty: e.target.value })}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
        </div>
        <div className="field"><label>Question Text</label><textarea className="input" rows={2} required value={qForm.question_text} onChange={(e) => setQForm({ ...qForm, question_text: e.target.value })} /></div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div className="field"><label>Option A</label><input className="input" required value={qForm.option_a} onChange={(e) => setQForm({ ...qForm, option_a: e.target.value })} /></div>
          <div className="field"><label>Option B</label><input className="input" required value={qForm.option_b} onChange={(e) => setQForm({ ...qForm, option_b: e.target.value })} /></div>
          <div className="field"><label>Option C</label><input className="input" required value={qForm.option_c} onChange={(e) => setQForm({ ...qForm, option_c: e.target.value })} /></div>
          <div className="field"><label>Option D</label><input className="input" required value={qForm.option_d} onChange={(e) => setQForm({ ...qForm, option_d: e.target.value })} /></div>
        </div>
        <div className="field"><label>Explanation</label><textarea className="input" rows={2} required value={qForm.explanation} onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })} /></div>
        <div className="flex-between">
          <label className="text-sm"><input type="checkbox" checked={qForm.is_daily_practice} onChange={(e) => setQForm({ ...qForm, is_daily_practice: e.target.checked })} /> Include in Daily Practice</label>
          <button className="btn btn-primary btn-sm"><Plus size={14} /> Add Question</button>
        </div>
      </form>
    </div>
  );
}
