import { useState, useEffect, useRef } from 'react';
import { MessageSquare, X, Minus, Send, Sparkles, BookOpen, FileText, Trash2 } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';

const QUICK_PROMPTS = [
  'What are the library rules and fines?',
  'Do you have Machine Learning or DBMS books?',
  'Help me prepare for TNPSC Group 1 / UPSC',
  'What is my current borrowing status?'
];

function getSessionId() {
  let id = localStorage.getItem('ebooknest_chat_session');
  if (!id) {
    id = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem('ebooknest_chat_session', id);
  }
  return id;
}

export default function AIChatbot() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [sessionId, setSessionId] = useState(getSessionId);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      message: 'Hello! I am **NestAI**, your E-BookNest Institutional Library Assistant. Ask me about book availability, library rules, uploaded e-book PDFs, or Government Exam preparation.',
      timestamp: new Date().toISOString(),
      sources: []
    }
  ]);

  const listRef = useRef(null);

  useEffect(() => {
    if (open && !minimized && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open, minimized, loading]);

  const sendMessage = async (textOverride = null) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      message: text,
      timestamp: new Date().toISOString()
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setErrorMsg('');
    setLoading(true);

    try {
      const { data } = await api.post('/ai/chat', { message: text, session_id: sessionId });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          message: data.reply,
          timestamp: data.timestamp || new Date().toISOString(),
          sources: data.sources || [],
          provider: data.provider
        }
      ]);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to get AI response.'));
    } finally {
      setLoading(false);
    }
  };

  const resetChat = () => {
    const nextSess = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem('ebooknest_chat_session', nextSess);
    setSessionId(nextSess);
    setMessages([
      {
        id: 'welcome-new',
        role: 'assistant',
        message: 'Conversation cleared! How can I help you with library books, PDFs, or exam prep today?',
        timestamp: new Date().toISOString(),
        sources: []
      }
    ]);
    setErrorMsg('');
  };

  const formatTime = (iso) => {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 120 }}>
      {/* Floating Circular Button */}
      {(!open || minimized) && (
        <button
          type="button"
          className="chatbot-fab"
          onClick={() => { setOpen(true); setMinimized(false); }}
          aria-label="Open NestAI Library Assistant"
          style={{
            width: 58,
            height: 58,
            borderRadius: '50%',
            border: 'none',
            background: 'var(--primary)',
            color: '#fff',
            boxShadow: '0 12px 30px rgba(37, 99, 235, 0.38)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'transform 0.2s ease'
          }}
        >
          {minimized ? <Sparkles size={24} /> : <MessageSquare size={24} />}
        </button>
      )}

      {/* Expanded Chat Window */}
      {open && !minimized && (
        <div
          className="glass-card chatbot-window"
          style={{
            width: 'min(390px, calc(100vw - 24px))',
            height: 'min(540px, calc(100vh - 96px))',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: 'var(--shadow-lg)',
            borderRadius: 18
          }}
        >
          {/* Header */}
          <div
            style={{
              background: 'var(--hero-gradient)',
              color: '#fff',
              padding: '13px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <div className="flex gap-8" style={{ alignItems: 'center' }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(255,255,255,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={17} color="#fff" />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', lineHeight: 1.1 }}>NestAI Assistant</div>
                <div style={{ fontSize: '0.72rem', opacity: 0.85 }}>
                  {user ? `Signed in (${String(user.role).replace('_', ' ')})` : 'Library & Exam Guide'}
                </div>
              </div>
            </div>
            <div className="flex gap-8">
              <button type="button" onClick={resetChat} title="New chat" style={headerBtnStyle}><Trash2 size={15} /></button>
              <button type="button" onClick={() => setMinimized(true)} title="Minimize" style={headerBtnStyle}><Minus size={16} /></button>
              <button type="button" onClick={() => setOpen(false)} title="Close" style={headerBtnStyle}><X size={16} /></button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={listRef}
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: 14,
              background: 'var(--surface-soft)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10
            }}
          >
            {messages.map((m) => (
              <div key={m.id} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '88%' }}>
                <div
                  style={{
                    padding: '10px 13px',
                    borderRadius: m.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                    background: m.role === 'user' ? 'var(--primary)' : 'var(--surface)',
                    color: m.role === 'user' ? '#fff' : 'var(--text)',
                    border: m.role === 'user' ? 'none' : '1px solid var(--border)',
                    fontSize: '0.86rem',
                    lineHeight: 1.5,
                    whiteSpace: 'pre-wrap'
                  }}
                >
                  {m.message}
                  {m.sources && m.sources.length > 0 && (
                    <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)', display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {m.sources.map((src, idx) => (
                        <span
                          key={idx}
                          className="badge badge-blue"
                          style={{ fontSize: '0.68rem', padding: '2px 7px' }}
                        >
                          {src.type === 'pdf' ? <FileText size={10} /> : <BookOpen size={10} />}
                          {src.title}{src.page ? ` p.${src.page}` : src.available ? ` (${src.available})` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="muted" style={{ fontSize: '0.68rem', marginTop: 3, textAlign: m.role === 'user' ? 'right' : 'left' }}>
                  {formatTime(m.timestamp)}
                </div>
              </div>
            ))}

            {loading && (
              <div style={{ alignSelf: 'flex-start', background: 'var(--surface)', border: '1px solid var(--border)', padding: '9px 14px', borderRadius: 14, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                <span className="typing-dots">NestAI is thinking…</span>
              </div>
            )}

            {errorMsg && (
              <div className="badge badge-danger" style={{ alignSelf: 'stretch', justifyContent: 'space-between', padding: '8px 12px', borderRadius: 10 }}>
                <span>{errorMsg}</span>
              </div>
            )}

            {messages.length <= 1 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                {QUICK_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => sendMessage(p)}
                    className="btn btn-outline btn-sm"
                    style={{ fontSize: '0.74rem', padding: '5px 10px', borderRadius: 12, whiteSpace: 'normal', textAlign: 'left' }}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
            style={{
              padding: 10,
              background: 'var(--surface)',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              gap: 8
            }}
          >
            <input
              className="input"
              style={{ borderRadius: 999, padding: '8px 14px', fontSize: '0.86rem' }}
              placeholder="Ask about books, rules, PDFs, or exams…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              style={{ borderRadius: '50%', width: 38, height: 38, padding: 0, flexShrink: 0 }}
              disabled={loading || !input.trim()}
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

const headerBtnStyle = {
  background: 'rgba(255,255,255,0.16)',
  border: 'none',
  color: '#fff',
  width: 28,
  height: 28,
  borderRadius: '50%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center'
};
