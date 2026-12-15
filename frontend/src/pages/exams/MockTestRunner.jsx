import { useEffect, useState, useRef } from 'react';
import { useLocation, useParams, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Clock, CheckCircle, XCircle, Bookmark, ArrowLeft } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';

export default function MockTestRunner() {
  const { attemptId } = useParams();
  const { state } = useLocation();
  const [attempt] = useState(state?.attempt || null);
  const [questions] = useState(state?.questions || []);
  const [answers, setAnswers] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(() => (state?.attempt?.duration_minutes || 15) * 60);
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const startRef = useRef(Date.now());

  useEffect(() => {
    if (!attempt || result) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(timer);
          handleSubmit(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [attempt, result]);

  const handleSubmit = async (auto = false) => {
    if (submitting || result) return;
    setSubmitting(true);
    try {
      const elapsed = Math.round((Date.now() - startRef.current) / 1000);
      const { data } = await api.post(`/exams/attempts/${attemptId}/submit`, {
        answers,
        time_taken_seconds: elapsed
      });
      setResult(data.result);
      toast.success(auto ? 'Time up! Test auto-submitted.' : 'Mock test submitted & evaluated!');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Submission failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const saveQuestion = async (qId) => {
    try {
      await api.post('/exams/saved-questions', { question_id: qId });
      toast.success('Question saved!');
    } catch {}
  };

  if (!attempt || questions.length === 0) {
    return (
      <div className="container" style={{ padding: '48px 24px', textAlign: 'center' }}>
        <h3>Mock Test Session Not Found</h3>
        <p className="muted">Please start a mock test from the Government Exam Hub.</p>
        <Link to="/exams" className="btn btn-primary">Back to Exam Hub</Link>
      </div>
    );
  }

  if (result) {
    return (
      <div className="container" style={{ padding: '32px 24px 64px', maxWidth: 920 }}>
        <Link to="/exams" className="btn btn-ghost btn-sm mb-16"><ArrowLeft size={14} /> Back to Exam Hub</Link>
        <div className="card mb-24" style={{ padding: 26 }}>
          <h2>Exam Evaluation Report</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 14, marginTop: 16 }}>
            <div className="card" style={{ padding: 14, background: 'var(--primary-light)' }}>
              <div className="text-sm muted">Score</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{result.score} / {result.total}</div>
            </div>
            <div className="card" style={{ padding: 14, background: 'var(--color-success-light)' }}>
              <div className="text-sm muted">Accuracy</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{result.percentage}%</div>
            </div>
            <div className="card" style={{ padding: 14 }}>
              <div className="text-sm muted">Correct / Wrong / Skip</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>{result.correct} / {result.wrong} / {result.unanswered}</div>
            </div>
            <div className="card" style={{ padding: 14 }}>
              <div className="text-sm muted">Time Taken</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>{Math.floor(result.time_taken_seconds / 60)}m {result.time_taken_seconds % 60}s</div>
            </div>
          </div>
        </div>

        <h3 className="mb-16">Detailed Solutions & Explanations</h3>
        <div className="flex" style={{ flexDirection: 'column', gap: 14 }}>
          {result.review.map((item, idx) => (
            <div key={item.id} className="card" style={{ padding: 18 }}>
              <div className="flex-between mb-8">
                <div className="flex gap-8">
                  <span className="badge badge-blue">Q{idx + 1}</span>
                  <span className="badge badge-teal">{item.subject_name}</span>
                  {item.status === 'correct'
                    ? <span className="badge badge-success"><CheckCircle size={12} /> Correct</span>
                    : item.status === 'wrong'
                      ? <span className="badge badge-danger"><XCircle size={12} /> Wrong</span>
                      : <span className="badge badge-amber">Unanswered</span>}
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => saveQuestion(item.id)}><Bookmark size={14} /> Save</button>
              </div>
              <p style={{ fontWeight: 600 }}>{item.question_text}</p>
              <div className="text-sm muted mb-8">
                Your answer: <strong>{item.selected_option || 'None'}</strong> · Correct answer: <strong style={{ color: 'var(--color-success)' }}>{item.correct_option} ({item[`option_${item.correct_option.toLowerCase()}`]})</strong>
              </div>
              <div className="text-sm" style={{ padding: 10, borderRadius: 8, background: 'var(--surface-soft)' }}>
                <strong>Explanation:</strong> {item.explanation}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const q = questions[currentIdx];
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="container" style={{ padding: '28px 24px 64px', maxWidth: 960 }}>
      <div className="card flex-between mb-24" style={{ padding: '14px 20px', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <strong>{attempt.title}</strong>
          <div className="text-sm muted">Question {currentIdx + 1} of {questions.length}</div>
        </div>
        <div className="flex gap-12" style={{ alignItems: 'center' }}>
          <span className={`badge ${secondsLeft < 60 ? 'badge-danger' : 'badge-blue'}`} style={{ fontSize: '0.95rem', padding: '6px 14px' }}>
            <Clock size={15} /> {mins}:{secs}
          </span>
          <button className="btn btn-primary btn-sm" disabled={submitting} onClick={() => handleSubmit(false)}>
            {submitting ? 'Submitting…' : 'Submit Test'}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div className="card" style={{ flex: 2, minWidth: 280, padding: 24 }}>
          {q.subject_name && <span className="badge badge-teal mb-8">{q.subject_name}</span>}
          <h3 style={{ fontSize: '1.1rem', lineHeight: 1.5 }}>{currentIdx + 1}. {q.question_text}</h3>
          <div className="flex mt-16" style={{ flexDirection: 'column', gap: 10 }}>
            {['A', 'B', 'C', 'D'].map((opt) => {
              const picked = answers[q.id] === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                  className="btn"
                  style={{
                    justifyContent: 'flex-start',
                    borderRadius: 10,
                    padding: '12px 16px',
                    whiteSpace: 'normal',
                    textAlign: 'left',
                    background: picked ? 'var(--primary-light)' : 'var(--surface-soft)',
                    color: 'var(--text)',
                    border: `1.5px solid ${picked ? 'var(--primary)' : 'var(--border)'}`
                  }}
                >
                  <strong>{opt}.</strong> {q[`option_${opt.toLowerCase()}`]}
                </button>
              );
            })}
          </div>
          <div className="flex-between mt-24">
            <button className="btn btn-outline btn-sm" disabled={currentIdx === 0} onClick={() => setCurrentIdx((i) => i - 1)}>Previous</button>
            <button className="btn btn-primary btn-sm" disabled={currentIdx === questions.length - 1} onClick={() => setCurrentIdx((i) => i + 1)}>Next Question</button>
          </div>
        </div>

        <div className="card" style={{ flex: 1, minWidth: 220, padding: 18 }}>
          <h4 style={{ marginBottom: 12 }}>Question Palette</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
            {questions.map((item, i) => {
              const answered = Boolean(answers[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCurrentIdx(i)}
                  className="btn btn-sm"
                  style={{
                    padding: '8px 0',
                    borderRadius: 8,
                    background: i === currentIdx ? 'var(--primary)' : answered ? 'var(--color-success-light)' : 'var(--surface-soft)',
                    color: i === currentIdx ? '#fff' : 'var(--text)',
                    border: '1px solid var(--border)'
                  }}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
