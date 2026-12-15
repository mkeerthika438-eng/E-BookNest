const pool = require('../config/db');
const { createNotification } = require('../utils/notify');
const { logActivity } = require('../utils/auditLog');
const { isStaffRole } = require('../middleware/auth');

// POST /api/reservations — reserve an unavailable book
exports.createReservation = async (req, res) => {
  try {
    const { book_id } = req.body;
    const userId = req.user.id;
    if (!book_id) return res.status(400).json({ success: false, message: 'book_id is required.' });

    const [books] = await pool.query('SELECT * FROM books WHERE id = ?', [book_id]);
    if (books.length === 0) return res.status(404).json({ success: false, message: 'Book not found.' });
    const book = books[0];

    const [existing] = await pool.query(
      "SELECT id FROM reservations WHERE user_id = ? AND book_id = ? AND status IN ('waiting', 'ready')",
      [userId, book_id]
    );
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'You already have an active reservation for this book.' });
    }

    const [[qRow]] = await pool.query(
      "SELECT COALESCE(MAX(queue_position), 0) AS max_pos FROM reservations WHERE book_id = ? AND status IN ('waiting', 'ready')",
      [book_id]
    );
    const pos = Number(qRow.max_pos) + 1;
    const status = book.available_copies > 0 ? 'ready' : 'waiting';
    const expiresAt = status === 'ready'
      ? new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      : null;

    const [result] = await pool.query(
      'INSERT INTO reservations (user_id, book_id, status, queue_position, expires_at) VALUES (?, ?, ?, ?, ?)',
      [userId, book_id, status, pos, expiresAt]
    );

    await createNotification(
      userId,
      status === 'ready' ? 'Book Ready for Pickup' : 'Book Reserved',
      status === 'ready'
        ? `"${book.title}" is available and held for you until ${expiresAt}.`
        : `You are #${pos} in the reservation queue for "${book.title}".`,
      'reservation'
    );
    await logActivity({ userId, actorRole: req.user.role, action: 'book_reserved', entityType: 'reservation', entityId: result.insertId, details: { book_id, queue_position: pos } });

    res.status(201).json({ success: true, message: `Reservation confirmed (${status}, queue #${pos}).`, reservationId: result.insertId, status, queue_position: pos });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error creating reservation.' });
  }
};

exports.getMyReservations = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT r.*, b.title, b.author, b.book_id AS book_code, b.cover_image, b.available_copies
      FROM reservations r
      JOIN books b ON b.id = r.book_id
      WHERE r.user_id = ?
      ORDER BY r.created_at DESC
    `, [req.user.id]);
    res.json({ success: true, reservations: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching reservations.' });
  }
};

exports.getAllReservations = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT r.*, u.name AS user_name, u.email, u.college_id, b.title, b.book_id AS book_code, b.available_copies
      FROM reservations r
      JOIN users u ON u.id = r.user_id
      JOIN books b ON b.id = r.book_id
      ORDER BY r.created_at DESC
      LIMIT 300
    `);
    res.json({ success: true, reservations: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching reservations.' });
  }
};

exports.cancelReservation = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query('SELECT * FROM reservations WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Reservation not found.' });
    if (rows[0].user_id !== req.user.id && !isStaffRole(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }
    await pool.query("UPDATE reservations SET status = 'cancelled' WHERE id = ?", [id]);
    res.json({ success: true, message: 'Reservation cancelled.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error cancelling reservation.' });
  }
};
