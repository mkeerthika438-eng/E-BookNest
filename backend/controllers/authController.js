const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { logActivity } = require('../utils/auditLog');

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      name: user.name,
      department_id: user.department_id || null
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function sanitizeUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    college_id: u.college_id,
    role: u.role,
    department_id: u.department_id || null,
    department_name: u.department_name || null,
    course_id: u.course_id || null,
    course_name: u.course_name || null,
    semester: u.semester || null,
    designation: u.designation || null,
    interests: u.interests || null,
    status: u.status || 'active',
    created_at: u.created_at
  };
}

exports.register = async (req, res) => {
  try {
    const {
      name, email, phone, college_id, password, confirm_password,
      role = 'student', department_id = null, course_id = null, semester = null,
      designation = null, interests = null
    } = req.body;

    if (!name || !email || !phone || !college_id || !password || !confirm_password) {
      return res.status(400).json({ success: false, message: 'All fields are required.' });
    }
    if (password !== confirm_password) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    // Only student or faculty can self-register; staff accounts are created by Admin
    const allowedSelfRole = role === 'faculty' ? 'faculty' : 'student';

    const [existing] = await pool.query(
      'SELECT id FROM users WHERE email = ? OR college_id = ?',
      [email.trim(), college_id.trim()]
    );
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'Email or Institutional ID is already registered.' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      `INSERT INTO users (name, email, phone, college_id, password, role, department_id, course_id, semester, designation, interests)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name.trim(),
        email.trim().toLowerCase(),
        phone.trim(),
        college_id.trim(),
        hashed,
        allowedSelfRole,
        department_id || null,
        course_id || null,
        semester ? Number(semester) : null,
        designation || null,
        interests || null
      ]
    );

    const [rows] = await pool.query(
      `SELECT u.*, d.name AS department_name, c.name AS course_name
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN courses c ON c.id = u.course_id
       WHERE u.id = ?`,
      [result.insertId]
    );
    const createdUser = rows[0];
    const token = signToken(createdUser);

    await logActivity({
      userId: createdUser.id,
      actorRole: createdUser.role,
      action: 'user_registered',
      entityType: 'user',
      entityId: createdUser.id,
      details: { role: allowedSelfRole, college_id: createdUser.college_id },
      ipAddress: req.ip
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token,
      user: sanitizeUser(createdUser)
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error during registration.' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const [rows] = await pool.query(
      `SELECT u.*, d.name AS department_name, c.name AS course_name
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN courses c ON c.id = u.course_id
       WHERE u.email = ?`,
      [email.trim().toLowerCase()]
    );
    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const user = rows[0];
    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your library membership is currently suspended. Please contact the Librarian.'
      });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = signToken(user);

    await logActivity({
      userId: user.id,
      actorRole: user.role,
      action: 'user_login',
      entityType: 'user',
      entityId: user.id,
      ipAddress: req.ip
    });

    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: sanitizeUser(user)
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error during login.' });
  }
};

exports.me = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.name, u.email, u.phone, u.college_id, u.role, u.department_id,
              d.name AS department_name, u.course_id, c.name AS course_name,
              u.semester, u.designation, u.interests, u.status, u.created_at
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN courses c ON c.id = u.course_id
       WHERE u.id = ?`,
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'User not found.' });
    res.json({ success: true, user: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { name, phone, department_id, course_id, semester, designation, interests } = req.body;
    const updates = [];
    const params = [];

    if (name !== undefined) { updates.push('name = ?'); params.push(name.trim()); }
    if (phone !== undefined) { updates.push('phone = ?'); params.push(phone.trim()); }
    if (department_id !== undefined) { updates.push('department_id = ?'); params.push(department_id || null); }
    if (course_id !== undefined) { updates.push('course_id = ?'); params.push(course_id || null); }
    if (semester !== undefined) { updates.push('semester = ?'); params.push(semester ? Number(semester) : null); }
    if (designation !== undefined) { updates.push('designation = ?'); params.push(designation || null); }
    if (interests !== undefined) { updates.push('interests = ?'); params.push(interests || null); }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No profile fields provided.' });
    }

    params.push(req.user.id);
    await pool.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);

    const [rows] = await pool.query(
      `SELECT u.id, u.name, u.email, u.phone, u.college_id, u.role, u.department_id,
              d.name AS department_name, u.course_id, c.name AS course_name,
              u.semester, u.designation, u.interests, u.status, u.created_at
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN courses c ON c.id = u.course_id
       WHERE u.id = ?`,
      [req.user.id]
    );

    res.json({ success: true, message: 'Profile updated successfully.', user: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error updating profile.' });
  }
};
