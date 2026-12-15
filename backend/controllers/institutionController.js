const pool = require('../config/db');
const { logActivity } = require('../utils/auditLog');
const { createNotification } = require('../utils/notify');

// GET /api/institution — public single-institution profile, rules, departments, courses, announcements
exports.getInstitutionOverview = async (req, res) => {
  try {
    const [[settings]] = await pool.query('SELECT * FROM institution_settings WHERE id = 1');
    const [departments] = await pool.query('SELECT * FROM departments ORDER BY name');
    const [courses] = await pool.query(`
      SELECT c.*, d.name AS department_name, d.code AS department_code
      FROM courses c
      JOIN departments d ON d.id = c.department_id
      ORDER BY d.name, c.name
    `);
    const [announcements] = await pool.query(`
      SELECT a.*, u.name AS author_name
      FROM announcements a
      LEFT JOIN users u ON u.id = a.created_by
      WHERE a.expires_at IS NULL OR a.expires_at >= CURDATE()
      ORDER BY a.pinned DESC, a.created_at DESC
      LIMIT 20
    `);

    if (settings && typeof settings.rules_json === 'string') {
      try { settings.rules_json = JSON.parse(settings.rules_json); } catch {}
    }

    res.json({
      success: true,
      institution: settings || {},
      departments,
      courses,
      announcements
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error loading institution details.' });
  }
};

// PUT /api/institution — Super Admin updates institution details & library rules
exports.updateInstitution = async (req, res) => {
  try {
    const {
      institution_name, institution_code, tagline, address, contact_email, contact_phone,
      library_hours, max_borrow_days, max_renewals, renewal_days, fine_per_day,
      max_books_student, max_books_faculty, rules_json
    } = req.body;

    await pool.query(
      `UPDATE institution_settings SET
        institution_name = COALESCE(?, institution_name),
        institution_code = COALESCE(?, institution_code),
        tagline = COALESCE(?, tagline),
        address = COALESCE(?, address),
        contact_email = COALESCE(?, contact_email),
        contact_phone = COALESCE(?, contact_phone),
        library_hours = COALESCE(?, library_hours),
        max_borrow_days = COALESCE(?, max_borrow_days),
        max_renewals = COALESCE(?, max_renewals),
        renewal_days = COALESCE(?, renewal_days),
        fine_per_day = COALESCE(?, fine_per_day),
        max_books_student = COALESCE(?, max_books_student),
        max_books_faculty = COALESCE(?, max_books_faculty),
        rules_json = COALESCE(?, rules_json)
       WHERE id = 1`,
      [
        institution_name || null, institution_code || null, tagline || null,
        address || null, contact_email || null, contact_phone || null,
        library_hours || null, max_borrow_days || null, max_renewals || null,
        renewal_days || null, fine_per_day || null, max_books_student || null,
        max_books_faculty || null, rules_json ? JSON.stringify(rules_json) : null
      ]
    );

    await logActivity({
      userId: req.user.id,
      actorRole: req.user.role,
      action: 'institution_settings_updated',
      entityType: 'institution',
      entityId: 1
    });

    res.json({ success: true, message: 'Institution settings updated.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error updating institution settings.' });
  }
};

// POST /api/institution/departments
exports.createDepartment = async (req, res) => {
  try {
    const { name, code, description } = req.body;
    if (!name || !code) return res.status(400).json({ success: false, message: 'Name and code are required.' });
    const [result] = await pool.query(
      'INSERT INTO departments (name, code, description) VALUES (?, ?, ?)',
      [name.trim(), code.trim().toUpperCase(), description || null]
    );
    await logActivity({ userId: req.user.id, actorRole: req.user.role, action: 'department_created', entityType: 'department', entityId: result.insertId });
    res.status(201).json({ success: true, message: 'Department created.', id: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Department name or code already exists.' });
    console.error(err);
    res.status(500).json({ success: false, message: 'Error creating department.' });
  }
};

// DELETE /api/institution/departments/:id
exports.deleteDepartment = async (req, res) => {
  try {
    await pool.query('DELETE FROM departments WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Department deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error deleting department.' });
  }
};

// POST /api/institution/courses
exports.createCourse = async (req, res) => {
  try {
    const { department_id, name, code, total_semesters = 6 } = req.body;
    if (!department_id || !name || !code) return res.status(400).json({ success: false, message: 'Department, name, and code are required.' });
    const [result] = await pool.query(
      'INSERT INTO courses (department_id, name, code, total_semesters) VALUES (?, ?, ?, ?)',
      [department_id, name.trim(), code.trim().toUpperCase(), Number(total_semesters)]
    );
    await logActivity({ userId: req.user.id, actorRole: req.user.role, action: 'course_created', entityType: 'course', entityId: result.insertId });
    res.status(201).json({ success: true, message: 'Course created.', id: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Course code already exists.' });
    console.error(err);
    res.status(500).json({ success: false, message: 'Error creating course.' });
  }
};

// DELETE /api/institution/courses/:id
exports.deleteCourse = async (req, res) => {
  try {
    await pool.query('DELETE FROM courses WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Course deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error deleting course.' });
  }
};

// POST /api/institution/announcements
exports.createAnnouncement = async (req, res) => {
  try {
    const { title, content, category = 'general', pinned = false, expires_at = null, notifyAll = false } = req.body;
    if (!title || !content) return res.status(400).json({ success: false, message: 'Title and content are required.' });

    const [result] = await pool.query(
      'INSERT INTO announcements (title, content, category, pinned, created_by, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
      [title.trim(), content.trim(), category, Boolean(pinned), req.user.id, expires_at || null]
    );

    if (notifyAll) {
      const [users] = await pool.query("SELECT id FROM users WHERE status = 'active' AND id != ?", [req.user.id]);
      for (const u of users) {
        await createNotification(u.id, `Announcement: ${title.trim()}`, content.trim().slice(0, 180), 'announcement');
      }
    }

    await logActivity({ userId: req.user.id, actorRole: req.user.role, action: 'announcement_created', entityType: 'announcement', entityId: result.insertId });
    res.status(201).json({ success: true, message: 'Announcement published.', id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error creating announcement.' });
  }
};

// DELETE /api/institution/announcements/:id
exports.deleteAnnouncement = async (req, res) => {
  try {
    await pool.query('DELETE FROM announcements WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Announcement deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error deleting announcement.' });
  }
};
