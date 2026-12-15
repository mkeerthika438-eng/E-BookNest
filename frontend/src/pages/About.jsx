import { useEffect, useState } from 'react';
import { BookMarked, Clock, ShieldCheck, Building2, GraduationCap } from 'lucide-react';
import api from '../services/api';

export default function About() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/institution').then((res) => setData(res.data)).catch(() => {});
  }, []);

  const inst = data?.institution;
  const rules = Array.isArray(inst?.rules_json) ? inst.rules_json : [];

  return (
    <div className="container" style={{ padding: '48px 24px 70px', maxWidth: 920 }}>
      <span className="badge badge-blue mb-16">Single-Institution Library Hub</span>
      <h1>{inst?.institution_name || 'E-BookNest Institutional Library'}</h1>
      <p className="muted" style={{ fontSize: '1.05rem', lineHeight: 1.7 }}>
        {inst?.tagline || 'Centralized physical and digital library services, 3D book reading, AI assistance, and competitive exam preparation for our campus community.'}
      </p>

      <div className="grid-books mt-24" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        <div className="card" style={{ padding: 20 }}>
          <Clock size={22} color="var(--primary)" />
          <h4 style={{ margin: '10px 0 6px' }}>Library Timings</h4>
          <p className="text-sm muted" style={{ margin: 0 }}>{inst?.library_hours || 'Mon - Sat: 8:00 AM - 8:00 PM'}</p>
        </div>
        <div className="card" style={{ padding: 20 }}>
          <BookMarked size={22} color="var(--primary)" />
          <h4 style={{ margin: '10px 0 6px' }}>Borrowing Policy</h4>
          <p className="text-sm muted" style={{ margin: 0 }}>
            Students: {inst?.max_books_student || 4} books · Faculty: {inst?.max_books_faculty || 8} books · {inst?.max_borrow_days || 14} days · ₹{inst?.fine_per_day || 5}/day late fine.
          </p>
        </div>
        <div className="card" style={{ padding: 20 }}>
          <Building2 size={22} color="var(--primary)" />
          <h4 style={{ margin: '10px 0 6px' }}>Campus Location</h4>
          <p className="text-sm muted" style={{ margin: 0 }}>{inst?.address || 'Central Library Block, Main Campus'}</p>
        </div>
      </div>

      {rules.length > 0 && (
        <div className="card mt-32" style={{ padding: 24 }}>
          <h3><ShieldCheck size={19} style={{ verticalAlign: -3 }} color="var(--primary)" /> Institutional Library Rules</h3>
          <ul style={{ margin: '12px 0 0', paddingLeft: 20, lineHeight: 1.8 }}>
            {rules.map((r, i) => <li key={i} className="text-sm">{r}</li>)}
          </ul>
        </div>
      )}

      {data?.departments?.length > 0 && (
        <div className="card mt-24" style={{ padding: 24 }}>
          <h3><GraduationCap size={19} style={{ verticalAlign: -3 }} color="var(--primary)" /> Academic Departments Served</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, marginTop: 14 }}>
            {data.departments.map((d) => (
              <div key={d.id} style={{ padding: 12, borderRadius: 10, background: 'var(--surface-soft)' }}>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{d.name} <span className="badge badge-blue">{d.code}</span></div>
                {d.description && <p className="text-sm muted" style={{ margin: '6px 0 0' }}>{d.description}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
