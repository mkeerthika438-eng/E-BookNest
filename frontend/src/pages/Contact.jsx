import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Mail, MapPin, Phone } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Contact() {
  const { user } = useAuth();
  const [institution, setInstitution] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    category: 'general',
    subject: '',
    message: ''
  });

  useEffect(() => {
    api.get('/institution').then((res) => setInstitution(res.data.institution)).catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/feedback', form);
      toast.success('Feedback / inquiry submitted! You can track responses in Process Tracking.');
      setForm({ name: user?.name || '', email: user?.email || '', category: 'general', subject: '', message: '' });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not submit your message.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ padding: '48px 24px 70px' }}>
      <h1>Contact & Feedback Desk</h1>
      <p className="muted" style={{ maxWidth: 560 }}>
        Submit book acquisition requests, report issues, or reach the library team directly.
      </p>

      <div style={{ display: 'flex', gap: 40, flexWrap: 'wrap', marginTop: 32 }}>
        <form onSubmit={handleSubmit} className="card" style={{ padding: 26, flex: 1, minWidth: 280, maxWidth: 500 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Name</label>
              <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="field">
              <label>Email</label>
              <input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Category</label>
              <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="general">General Inquiry</option>
                <option value="book_request">New Book Request</option>
                <option value="complaint">Complaint</option>
                <option value="technical">Technical Issue</option>
                <option value="feedback">Feedback</option>
              </select>
            </div>
            <div className="field">
              <label>Subject</label>
              <input className="input" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Brief subject" />
            </div>
          </div>
          <div className="field">
            <label>Message</label>
            <textarea className="input" rows={4} required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          </div>
          <button className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit Ticket'}
          </button>
        </form>

        <div style={{ flex: 1, minWidth: 240 }}>
          <ContactRow icon={Mail} label="Email" value={institution?.contact_email || 'library@ebooknest.edu'} />
          <ContactRow icon={Phone} label="Phone" value={institution?.contact_phone || '+91 98765 43210'} />
          <ContactRow icon={MapPin} label="Location" value={institution?.address || 'Central Library Block, Main Campus'} />
        </div>
      </div>
    </div>
  );
}

function ContactRow({ icon: Icon, label, value }) {
  return (
    <div className="flex gap-12 mb-24" style={{ alignItems: 'flex-start' }}>
      <div style={{ background: 'var(--primary-light)', padding: 10, borderRadius: 10 }}>
        <Icon size={18} color="var(--primary)" />
      </div>
      <div>
        <div className="text-sm muted">{label}</div>
        <div style={{ fontWeight: 600 }}>{value}</div>
      </div>
    </div>
  );
}
