const pool = require('../config/db');
const { createNotification } = require('../utils/notify');
const { logActivity } = require('../utils/auditLog');

// POST /api/feedback — public or authenticated feedback / complaint / book request
exports.createTicket = async (req, res) => {
  try {
    const { name, email, category = 'general', subject, message } = req.body;
    const resolvedName = name || req.user?.name;
    const resolvedEmail = email;
    if (!resolvedName || !resolvedEmail || !message) {
      return res.status(400).json({ success: false, message: 'Name, email, and message are required.' });
    }

    const [result] = await pool.query(
      `INSERT INTO feedback_tickets (user_id, name, email, category, subject, message)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.user?.id || null, resolvedName.trim(), resolvedEmail.trim(), category, (subject || 'Library Inquiry').trim(), message.trim()]
    );

    if (req.user?.id) {
      await logActivity({ userId: req.user.id, actorRole: req.user.role, action: 'feedback_submitted', entityType: 'ticket', entityId: result.insertId });
    }
    res.status(201).json({ success: true, message: 'Your feedback/ticket has been submitted.', ticketId: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error submitting feedback.' });
  }
};

exports.getMyTickets = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM feedback_tickets WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ success: true, tickets: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching your tickets.' });
  }
};

exports.getAllTickets = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT ft.*, u.college_id, u.role AS user_role
      FROM feedback_tickets ft
      LEFT JOIN users u ON u.id = ft.user_id
      ORDER BY FIELD(ft.status, 'open', 'in_review', 'resolved', 'closed'), ft.created_at DESC
    `);
    res.json({ success: true, tickets: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching tickets.' });
  }
};

exports.respondTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { status = 'resolved', admin_response } = req.body;
    const [rows] = await pool.query('SELECT * FROM feedback_tickets WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Ticket not found.' });

    await pool.query(
      'UPDATE feedback_tickets SET status = ?, admin_response = ?, responded_by = ? WHERE id = ?',
      [status, admin_response || null, req.user.id, id]
    );

    if (rows[0].user_id) {
      await createNotification(
        rows[0].user_id,
        `Ticket Update: ${rows[0].subject}`,
        `Status changed to "${status}". ${admin_response || ''}`.trim(),
        'general'
      );
    }
    await logActivity({ userId: req.user.id, actorRole: req.user.role, action: 'ticket_responded', entityType: 'ticket', entityId: id, details: { status } });

    res.json({ success: true, message: 'Ticket updated.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error updating ticket.' });
  }
};
