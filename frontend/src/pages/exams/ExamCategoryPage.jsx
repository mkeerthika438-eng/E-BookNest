import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { ChevronLeft, Play, FileText, BookOpen, ExternalLink, Clock, Sparkles } from 'lucide-react';
import api, { fileUrl, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, ErrorState } from '../../components/StateViews';

export default function ExamCategoryPage() {
  const { slug } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);

  const load = () => {
    setLoading(true);
    setError('');
    api.get(`/exams/categories/${slug}`)
      .then((res) => setData(res.data))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load exam category.')))
      .finally(() => setLoading(false));
  };
  useEffect(load, [slug]);

  const startMock = async (testId) => {
    if (!user) {
      toast.info('Please log in to start a timed mock exam.');
      return navigate('/login');
    }
    setStarting(true);
    try {
      const res = await api.post(`/exams/mock-tests/${testId}/start`);
      navigate(`/exams/attempt/${res.data.attempt.id}`, { state: res.data });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not start mock test.'));
    } finally { setStarting(false); }
  };

  const startSubjectQuiz = async (subjectId = null) => {
    if (!user) {
      toast.info('Please log in to start a practice quiz.');
      return navigate('/login');
    }
    setStarting(true);
    try {
      const res = await api.post('/exams/custom-quiz/start', {
        category_id: data.category.id,
        subject_id: subjectId,
        limit: 10
      });
      navigate(`/exams/attempt/${res.data.attempt.id}`, { state: res.data });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'No questions available for this topic yet.'));
    } finally { setStarting(false); }
  };

  if (loading) return <div className="container" style={{ padding: 40 }}><LoadingState /></div>;
  if (error) return <div className="container" style={{ padding: 40 }}><ErrorState message={error} onRetry={load} /></div>;

  const { category, subjects, materials, mockTests } = data;

  return (
    <div className="container" style={{ padding: '32px 24px 64px' }}>
      <Link to="/exams" className="btn btn-ghost btn-sm mb-16"><ChevronLeft size={15} /> Back to Exam Hub</Link>

      <div className="card mb-24" style={{ padding: 24 }}>
        <div className="flex-between" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <span className="badge badge-blue mb-8">{category.short_name}</span>
            <h1 style={{ marginBottom: 6 }}>{category.name}</h1>
            <p className="muted" style={{ maxWidth: 720, margin: 0 }}>{category.description}</p>
          </div>
          <button className="btn btn-primary" disabled={starting} onClick={() => startSubjectQuiz(null)}>
            <Sparkles size={15} /> Quick Practice Quiz
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, marginTop: 20, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
          <div><div className="text-sm muted">Eligibility</div><strong>{category.eligibility}</strong></div>
          <div><div className="text-sm muted">Exam Pattern</div><strong>{category.exam_pattern}</strong></div>
          <div>
            <div className="text-sm muted">Official Portal</div>
            {category.official_website ? (
              <a href={category.official_website} target="_blank" rel="noreferrer" style={{ fontWeight: 600 }}>
                Visit Website <ExternalLink size={12} style={{ verticalAlign: -1 }} />
              </a>
            ) : '—'}
          </div>
        </div>
        {category.syllabus_summary && (
          <div className="mt-16 text-sm" style={{ padding: 12, borderRadius: 10, background: 'var(--surface-soft)' }}>
            <strong>Syllabus Summary:</strong> {category.syllabus_summary}
          </div>
        )}
      </div>

      {/* Timed Mock Tests */}
      <h3 className="mb-16"><Clock size={18} style={{ verticalAlign: -3 }} color="var(--primary)" /> Timed Mock Examinations</h3>
      {mockTests.length === 0 ? (
        <p className="text-sm muted mb-24">No timed mock tests configured yet — use Quick Practice Quiz above!</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14, marginBottom: 32 }}>
          {mockTests.map((mt) => (
            <div key={mt.id} className="card" style={{ padding: 18 }}>
              <h4 style={{ marginBottom: 6 }}>{mt.title}</h4>
              <p className="text-sm muted">{mt.description}</p>
              <div className="text-sm muted mb-16">{mt.total_questions} Questions · {mt.duration_minutes} mins</div>
              <button className="btn btn-primary btn-sm btn-block" disabled={starting} onClick={() => startMock(mt.id)}>
                <Play size={13} /> Start Timed Mock
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Subjects */}
      <h3 className="mb-16"><BookOpen size={18} style={{ verticalAlign: -3 }} color="var(--primary)" /> Subjects & Syllabus Topics</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14, marginBottom: 32 }}>
        {subjects.map((sub) => (
          <div key={sub.id} className="card" style={{ padding: 18 }}>
            <h4 style={{ marginBottom: 6 }}>{sub.name}</h4>
            <p className="text-sm muted" style={{ marginBottom: 10 }}>{sub.description}</p>
            {sub.syllabus_topics?.length > 0 && (
              <ul className="text-sm muted" style={{ paddingLeft: 18, margin: '0 0 12px' }}>
                {sub.syllabus_topics.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            )}
            <button className="btn btn-outline btn-sm" disabled={starting} onClick={() => startSubjectQuiz(sub.id)}>
              Practice {sub.name}
            </button>
          </div>
        ))}
      </div>

      {/* Study Materials & PYQs */}
      <h3 className="mb-16"><FileText size={18} style={{ verticalAlign: -3 }} color="var(--primary)" /> Study Materials, Notes & PYQs</h3>
      <div className="flex" style={{ flexDirection: 'column', gap: 12 }}>
        {materials.length === 0 && <p className="text-sm muted">No materials uploaded yet for this category.</p>}
        {materials.map((m) => (
          <div key={m.id} className="card" style={{ padding: 18 }}>
            <div className="flex-between" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div>
                <span className="badge badge-blue" style={{ textTransform: 'uppercase' }}>{m.material_type}</span>
                {m.year && <span className="badge badge-amber" style={{ marginLeft: 6 }}>{m.year}</span>}
                {m.subject_name && <span className="badge badge-teal" style={{ marginLeft: 6 }}>{m.subject_name}</span>}
                <h4 style={{ margin: '8px 0 4px' }}>{m.title}</h4>
              </div>
              {m.file_url && (
                <a href={fileUrl(m.file_url)} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                  Open PDF
                </a>
              )}
            </div>
            {m.content && <p className="text-sm muted" style={{ margin: '6px 0 0', lineHeight: 1.6 }}>{m.content}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
