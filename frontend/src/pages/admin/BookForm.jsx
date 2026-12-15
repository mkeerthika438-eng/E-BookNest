import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import api, { extractErrorMessage } from '../../services/api';
import { LoadingState } from '../../components/StateViews';

const empty = {
  book_id: '', title: '', author: '', isbn: '', barcode: '', category: '', description: '',
  publisher: '', publication_year: '', language: 'English', total_copies: 1,
  department_id: '', course_id: '', semester: '', resource_type: 'physical',
  allow_download: 'true', shelf_location: ''
};

export default function BookForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(empty);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [cover, setCover] = useState(null);
  const [ebook, setEbook] = useState(null);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/institution').then((res) => {
      setDepartments(res.data.departments || []);
      setCourses(res.data.courses || []);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/books/${id}`).then((res) => {
      const b = res.data.book;
      setForm({
        book_id: b.book_id,
        title: b.title,
        author: b.author,
        isbn: b.isbn || '',
        barcode: b.barcode || '',
        category: b.category,
        description: b.description || '',
        publisher: b.publisher || '',
        publication_year: b.publication_year || '',
        language: b.language || 'English',
        total_copies: b.total_copies,
        department_id: b.department_id || '',
        course_id: b.course_id || '',
        semester: b.semester || '',
        resource_type: b.resource_type || 'physical',
        allow_download: b.allow_download === 0 || b.allow_download === false ? 'false' : 'true',
        shelf_location: b.shelf_location || ''
      });
    }).catch(() => toast.error('Could not load book.')).finally(() => setLoading(false));
  }, [id, isEdit]);

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isEdit && (!form.book_id || !form.title || !form.author || !form.category || !form.total_copies)) {
      return toast.error('Book ID, title, author, category, and total copies are required.');
    }
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (cover) fd.append('cover', cover);
      if (ebook) fd.append('ebook', ebook);

      if (isEdit) {
        await api.put(`/books/${id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        toast.success('Book updated.');
      } else {
        await api.post('/books', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        toast.success('Book added & QR code generated! Uploaded PDFs are automatically indexed for AI search.');
      }
      navigate('/admin/books');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save book.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState />;

  return (
    <div>
      <h2>{isEdit ? 'Edit Book' : 'Add Book'}</h2>
      <p className="muted mb-24">{isEdit ? 'Update catalog metadata, files, and department mapping.' : 'Add a physical or digital book. QR code & AI PDF indexing run automatically.'}</p>

      <form onSubmit={handleSubmit} className="card" style={{ padding: 26, maxWidth: 720 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
          <div className="field">
            <label>Book ID {isEdit && '(locked)'}</label>
            <input className="input" required disabled={isEdit} value={form.book_id} onChange={update('book_id')} placeholder="BK023" />
          </div>
          <div className="field">
            <label>Barcode</label>
            <input className="input" value={form.barcode} onChange={update('barcode')} placeholder="Optional barcode" />
          </div>
          <div className="field">
            <label>Total Copies</label>
            <input className="input" type="number" min={0} required value={form.total_copies} onChange={update('total_copies')} />
          </div>
        </div>

        <div className="field">
          <label>Title</label>
          <input className="input" required value={form.title} onChange={update('title')} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div className="field">
            <label>Author</label>
            <input className="input" required value={form.author} onChange={update('author')} />
          </div>
          <div className="field">
            <label>ISBN</label>
            <input className="input" value={form.isbn} onChange={update('isbn')} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
          <div className="field">
            <label>Category</label>
            <input className="input" required value={form.category} onChange={update('category')} placeholder="Computer Science" />
          </div>
          <div className="field">
            <label>Department</label>
            <select className="input" value={form.department_id} onChange={update('department_id')}>
              <option value="">General / All</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Course</label>
            <select className="input" value={form.course_id} onChange={update('course_id')}>
              <option value="">All Courses</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
          <div className="field">
            <label>Resource Type</label>
            <select className="input" value={form.resource_type} onChange={update('resource_type')}>
              <option value="physical">Physical Book</option>
              <option value="ebook">Digital E-Book</option>
              <option value="both">Physical + E-Book</option>
            </select>
          </div>
          <div className="field">
            <label>Shelf Location</label>
            <input className="input" value={form.shelf_location} onChange={update('shelf_location')} placeholder="Rack A-04" />
          </div>
          <div className="field">
            <label>Allow PDF Download</label>
            <select className="input" value={form.allow_download} onChange={update('allow_download')}>
              <option value="true">Yes</option>
              <option value="false">View Only (No Download)</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
          <div className="field">
            <label>Publisher</label>
            <input className="input" value={form.publisher} onChange={update('publisher')} />
          </div>
          <div className="field">
            <label>Publication Year</label>
            <input className="input" type="number" value={form.publication_year} onChange={update('publication_year')} />
          </div>
          <div className="field">
            <label>Language</label>
            <input className="input" value={form.language} onChange={update('language')} />
          </div>
        </div>

        <div className="field">
          <label>Description</label>
          <textarea className="input" rows={3} value={form.description} onChange={update('description')} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div className="field">
            <label>Cover Image (JPG/PNG/WEBP)</label>
            <input className="input" type="file" accept="image/*" onChange={(e) => setCover(e.target.files[0])} />
          </div>
          <div className="field">
            <label>E-book File (PDF — indexed for AI RAG)</label>
            <input className="input" type="file" accept="application/pdf" onChange={(e) => setEbook(e.target.files[0])} />
          </div>
        </div>

        <button className="btn btn-primary btn-block" disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Book'}
        </button>
      </form>
    </div>
  );
}
