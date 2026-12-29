import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  GraduationCap, BookOpen, CheckCircle, XCircle, Bookmark, Newspaper,
  TrendingUp, ArrowRight, Sparkles, Clock
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import ScrollReveal from '../../components/ScrollReveal';
import KineticText from '../../components/KineticText';
import { LoadingState, ErrorState } from '../../components/StateViews';

export default function ExamHub() {
  const { user } = useAuth();
  const [tab, setTab] = useState('categories');
  const [categories, setCategories] = useState([]);
  const [daily, setDaily] = useState({ questions: [], currentAffairs: [] });
  const [progress, setProgress] = useState(null);
  const [answers, setAnswers] = useState({});
  const [checked, setChecked] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    Promise.all([
      api.get('/exams/categories'),
      api.get('/exams/daily-practice'),
      user ? api.get('/exams/my-progress').catch(() => ({ data: null })) : Promise.resolve({ data: null })
    ])
      .then(([cRes, dRes, pRes]) => {
        setCategories(cRes.data.categories || []);
        setDaily(dRes.data || { questions: [], currentAffairs: [] });
        setProgress(pRes.data);
      })
      .catch((err) => setError(extractErrorMessage(err, 'Could not load Government Exam Hub.')))
      .finally(() => setLoading(false));
  };

  useEffect(load, [user]);

  const checkAnswer = async (qId, opt) => {
    setAnswers((prev) => ({ ...prev, [qId]: opt }));
    try {
      const { data } = await api.post('/exams/practice/check', { question_id: qId, selected_option: opt });
      setChecked((prev) => ({ ...prev, [qId]: data }));
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not verify answer.'));
    }
  };

  const saveQuestion = async (qId) => {
    if (!user) return toast.info('Log in to save questions.');
    try {
      await api.post('/exams/saved-questions', { question_id: qId });
      toast.success('Question saved to your study deck!');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save question.'));
    }
  };

  if (loading) return <div className="container" style={{ padding: 40 }}><LoadingState label="Loading Government Exam Hub…" /></div>;
  if (error) return <div className="container" style={{ padding: 40 }}><ErrorState message={error} onRetry={load} /></div>;

  return (
    <div className="container" style={{ padding: '32px 24px 64px' }}>
      <div className="bento-card bento-featured-gradient mb-24" style={{ padding: '30px 28px', border: 'none' }}>
        <span className="glass-pill" style={{ marginBottom: 12, width: 'fit-content' }}>
          Competitive Exam Preparation Hub
        </span>
        <KineticText text="TNPSC, UPSC, SSC, Banking & Railway Prep" highlight="TNPSC, UPSC, Banking" as="h1" style={{ color: '#fff', marginBottom: 8 }} />
        <p style={{ color: '#CBD5E1', maxWidth: 680, margin: 0 }}>
          Subject-wise notes, previous-year papers, daily practice MCQs, current affairs, timed mock tests, and personalized performance analytics.
        </p>
      </div>

      {/* Section Tabs */}
      <div className="flex gap-8 mb-24" style={{ flexWrap: 'wrap' }}>
        {[
          ['categories', 'Exam Categories (8)', GraduationCap],
          ['daily', `Daily Practice (${daily.questions?.length || 0})`, Clock],
          ['affairs', `Current Affairs (${daily.currentAffairs?.length || 0})`, Newspaper],
          ['progress', 'My Progress & Saved', TrendingUp]
        ].map(([id, label, Icon]) => (
          <button key={id} className={`btn btn-sm ${tab === id ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab(id)}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {/* Tab 1: All 8 Exam Categories */}
      {tab === 'categories' && (
        <div className="bento-grid">
          {categories.map((cat, idx) => (
            <ScrollReveal key={cat.id} variant="fade-up" delay={idx * 45} className={idx < 2 ? 'bento-span-2' : ''}>
              <Link to={`/exams/${cat.slug}`} className={`bento-card ${idx === 0 ? 'bento-tint-blue' : idx === 1 ? 'bento-tint-teal' : ''}`} style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div className="flex-between mb-8">
                    <span className="badge badge-blue">{cat.short_name}</span>
                    {cat.user_progress && (
                      <span className="badge badge-success">Best: {Number(cat.user_progress.best_score).toFixed(0)}%</span>
                    )}
                  </div>
                  <h3 style={{ fontSize: '1.08rem', marginBottom: 6 }}>{cat.name}</h3>
                  <p className="text-sm muted" style={{ lineHeight: 1.5, marginBottom: 14 }}>{cat.description}</p>
                </div>
                <div>
                  <div className="flex gap-8 text-sm muted" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
                    <span>{cat.subject_count} Subjects</span> ·
                    <span>{cat.material_count} Materials</span> ·
                    <span>{cat.question_count} Qs</span> ·
                    <span>{cat.mock_count} Mocks</span>
                  </div>
                  <div className="text-sm" style={{ color: 'var(--primary)', fontWeight: 700 }}>
                    Open Study Workspace <ArrowRight size={13} className="micro-arrow" style={{ verticalAlign: -2 }} />
                  </div>
                </div>
              </Link>
            </ScrollReveal>
          ))}
        </div>
      )}

      {/* Tab 2: Daily Practice Questions */}
      {tab === 'daily' && (
        <div className="flex" style={{ flexDirection: 'column', gap: 16 }}>
          {(daily.questions || []).map((q, idx) => {
            const res = checked[q.id];
            const selected = answers[q.id];
            return (
              <div key={q.id} className="card" style={{ padding: 20 }}>
                <div className="flex-between mb-8" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <div className="flex gap-8">
                    <span className="badge badge-blue">{q.category_name}</span>
                    {q.subject_name && <span className="badge badge-teal">{q.subject_name}</span>}
                    <span className="badge badge-amber" style={{ textTransform: 'capitalize' }}>{q.difficulty}</span>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={() => saveQuestion(q.id)}><Bookmark size={14} /> Save</button>
                </div>
                <p style={{ fontWeight: 600, fontSize: '0.98rem', margin: '8px 0 14px' }}>Q{idx + 1}. {q.question_text}</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                  {['A', 'B', 'C', 'D'].map((opt) => {
                    const text = q[`option_${opt.toLowerCase()}`];
                    const isPicked = selected === opt;
                    const isCorrect = res && res.correct_option === opt;
                    const isWrongPick = res && isPicked && !res.isCorrect;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => checkAnswer(q.id, opt)}
                        className="btn btn-sm"
                        style={{
                          justifyContent: 'flex-start',
                          borderRadius: 10,
                          padding: '10px 14px',
                          whiteSpace: 'normal',
                          textAlign: 'left',
                          background: isCorrect ? 'var(--color-success-light)' : isWrongPick ? 'var(--color-danger-light)' : isPicked ? 'var(--primary-light)' : 'var(--surface-soft)',
                          color: 'var(--text)',
                          border: `1.5px solid ${isCorrect ? 'var(--color-success)' : isWrongPick ? 'var(--color-danger)' : isPicked ? 'var(--primary)' : 'var(--border)'}`
                        }}
                      >
                        <strong>{opt}.</strong> {text}
                      </button>
                    );
                  })}
                </div>
                {res && (
                  <div className="mt-16" style={{ padding: 12, borderRadius: 10, background: res.isCorrect ? 'var(--color-success-light)' : 'var(--color-amber-light)' }}>
                    <div className="flex gap-8" style={{ alignItems: 'center', fontWeight: 700, marginBottom: 4 }}>
                      {res.isCorrect ? <CheckCircle size={16} color="var(--color-success)" /> : <XCircle size={16} color="var(--color-danger)" />}
                      {res.isCorrect ? 'Correct Answer!' : `Incorrect — Correct Option: ${res.correct_option}`}
                    </div>
                    <p className="text-sm" style={{ margin: 0 }}>{res.explanation}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Tab 3: Current Affairs */}
      {tab === 'affairs' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
          {(daily.currentAffairs || []).map((ca) => (
            <div key={ca.id} className="card" style={{ padding: 20 }}>
              <div className="flex-between mb-8">
                <span className="badge badge-blue">{ca.category_name || 'General GS'}</span>
                <span className="text-sm muted">{ca.affair_date}</span>
              </div>
              <h4 style={{ marginBottom: 6 }}>{ca.title}</h4>
              <p className="text-sm" style={{ fontWeight: 500, marginBottom: 8 }}>{ca.summary}</p>
              {ca.details && <p className="text-sm muted" style={{ lineHeight: 1.55, margin: 0 }}>{ca.details}</p>}
            </div>
          ))}
        </div>
      )}

      {/* Tab 4: My Progress & Personalized Recommendations */}
      {tab === 'progress' && (
        !user ? (
          <div className="card" style={{ padding: 32, textAlign: 'center' }}>
            <h3>Sign in to track your exam preparation</h3>
            <p className="muted">Your mock test scores, subject-wise analytics, and saved questions are saved in your account.</p>
            <Link to="/login" className="btn btn-primary">Log in</Link>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div className="card" style={{ padding: 20, background: 'var(--primary-light)', borderColor: 'var(--primary)' }}>
              <div className="flex gap-8" style={{ alignItems: 'center', fontWeight: 700, color: 'var(--navy)' }}>
                <Sparkles size={18} color="var(--primary)" /> Personalized Study Recommendation
              </div>
              <p className="text-sm" style={{ margin: '6px 0 0' }}>{progress?.studyRecommendation}</p>
            </div>

            {progress?.subjectPerformance?.length > 0 && (
              <div className="card" style={{ padding: 20 }}>
                <h3 style={{ fontSize: '1rem' }}>Subject-Wise Accuracy (%)</h3>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={progress.subjectPerformance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="subject" fontSize={11} />
                    <YAxis domain={[0, 100]} fontSize={11} />
                    <Tooltip />
                    <Bar dataKey="accuracy" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="card" style={{ padding: 20 }}>
              <h3 style={{ fontSize: '1rem' }}>Mock & Practice Attempt History</h3>
              {(!progress?.attempts || progress.attempts.length === 0) ? (
                <p className="text-sm muted">No mock tests submitted yet.</p>
              ) : (
                <div className="table-wrap mt-16">
                  <table className="ebn-table">
                    <thead><tr><th>Exam</th><th>Title</th><th>Score</th><th>Percentage</th><th>Date</th></tr></thead>
                    <tbody>
                      {progress.attempts.map((a) => (
                        <tr key={a.id}>
                          <td><span className="badge badge-blue">{a.category_name}</span></td>
                          <td>{a.mock_title || 'Practice Quiz'}</td>
                          <td>{a.correct_count}/{a.total_questions}</td>
                          <td><strong>{a.percentage}%</strong></td>
                          <td>{new Date(a.submitted_at).toLocaleDateString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {progress?.savedQuestions?.length > 0 && (
              <div className="card" style={{ padding: 20 }}>
                <h3 style={{ fontSize: '1rem' }}>Saved Questions ({progress.savedQuestions.length})</h3>
                <div className="flex" style={{ flexDirection: 'column', gap: 10, marginTop: 12 }}>
                  {progress.savedQuestions.map((sq) => (
                    <div key={sq.saved_id} className="card" style={{ padding: 14, background: 'var(--surface-soft)' }}>
                      <span className="badge badge-blue mb-8">{sq.category_name}</span>
                      <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{sq.question_text}</div>
                      <div className="text-sm mt-8" style={{ color: 'var(--color-success)' }}>
                        <strong>Answer ({sq.correct_option}):</strong> {sq.explanation}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}
