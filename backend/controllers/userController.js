const bcrypt = require('bcrypt');
const pool = require('../config/db');
const { logActivity } = require('../utils/auditLog');
const { isAdminRole } = require('../middleware/auth');

// GET /api/users — staff: view all institutional members with filters
exports.getAllUsers = async (req, res) => {
  try {
    const { role, department_id, status, search } = req.query;
    const where = [];
    const params = [];

    if (role) {
      if (role === 'admin') {
        where.push("u.role IN ('admin', 'super_admin')");
      } else {
        where.push('u.role = ?');
        params.push(role);
      }
    }
    if (department_id) { where.push('u.department_id = ?'); params.push(department_id); }
    if (status) { where.push('u.status = ?'); params.push(status); }
    if (search) {
      where.push('(u.name LIKE ? OR u.email LIKE ? OR u.college_id LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows] = await pool.query(`
      SELECT u.id, u.name, u.email, u.phone, u.college_id, u.role, u.department_id,
             d.name AS department_name, u.course_id, c.name AS course_name, u.semester,
             u.designation, u.status, u.created_at,
             (SELECT COUNT(*) FROM borrowings WHERE user_id = u.id) AS total_borrowed,
             (SELECT COUNT(*) FROM borrowings WHERE user_id = u.id AND status IN ('active', 'overdue')) AS currently_borrowed,
             (SELECT COALESCE(SUM(fine_amount), 0) FROM borrowings WHERE user_id = u.id AND fine_paid = FALSE) AS unpaid_fines
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      LEFT JOIN courses c ON c.id = u.course_id
      ${whereClause}
      ORDER BY u.created_at DESC
    `, params);
    res.json({ success: true, users: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching users.' });
  }
};

// POST /api/users — Super Admin creates staff (librarian/super_admin) or faculty/student
exports.createUser = async (req, res) => {
  try {
    const {
      name, email, phone, college_id, password,
      role = 'student', department_id = null, course_id = null, semester = null, designation = null
    } = req.body;

    if (!name || !email || !college_id || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, ID, and password are required.' });
    }

    const allowedRoles = ['super_admin', 'admin', 'librarian', 'faculty', 'student'];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role specified.' });
    }
    // Only Super Admin can create librarian/admin accounts
    if ((role === 'librarian' || isAdminRole(role)) && !isAdminRole(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Only Institution Admin can create staff accounts.' });
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ? OR college_id = ?', [email.trim(), college_id.trim()]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'Email or Institutional ID already exists.' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      `INSERT INTO users (name, email, phone, college_id, password, role, department_id, course_id, semester, designation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name.trim(), email.trim().toLowerCase(), phone || null, college_id.trim(), hashed, role, department_id || null, course_id || null, semester || null, designation || null]
    );

    await logActivity({
      userId: req.user.id,
      actorRole: req.user.role,
      action: 'member_created',
      entityType: 'user',
      entityId: result.insertId,
      details: { role, email: email.trim().toLowerCase() }
    });

    res.status(201).json({ success: true, message: 'Member account created.', userId: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error creating member.' });
  }
};

// PUT /api/users/:id — update member status, role, department, semester
exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { role, status, department_id, course_id, semester, designation } = req.body;

    if (role !== undefined && !isAdminRole(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Only Institution Admin can change user roles.' });
    }

    const updates = [];
    const params = [];
    if (role !== undefined) { updates.push('role = ?'); params.push(role); }
    if (status !== undefined) { updates.push('status = ?'); params.push(status); }
    if (department_id !== undefined) { updates.push('department_id = ?'); params.push(department_id || null); }
    if (course_id !== undefined) { updates.push('course_id = ?'); params.push(course_id || null); }
    if (semester !== undefined) { updates.push('semester = ?'); params.push(semester ? Number(semester) : null); }
    if (designation !== undefined) { updates.push('designation = ?'); params.push(designation || null); }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields provided to update.' });
    }

    params.push(id);
    await pool.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);

    await logActivity({
      userId: req.user.id,
      actorRole: req.user.role,
      action: 'member_updated',
      entityType: 'user',
      entityId: id,
      details: req.body
    });

    res.json({ success: true, message: 'Member updated successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error updating member.' });
  }
};

// POST /api/users/run-reminders
exports.runRemindersNow = async (req, res) => {
  try {
    const { runReminderCheck } = require('../utils/reminderJob');
    await runReminderCheck();
    res.json({ success: true, message: 'Reminder check completed.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error running reminder check.' });
  }
};
