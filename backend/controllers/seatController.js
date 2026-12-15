const pool = require('../config/db');
const { logActivity } = require('../utils/auditLog');
const { isStaffRole } = require('../middleware/auth');

// GET /api/seats?date=YYYY-MM-DD&time_slot=...
exports.getSeats = async (req, res) => {
  try {
    const date = req.query.date || new Date().toISOString().slice(0, 10);
    const slot = req.query.time_slot || 'morning_08_12';

    const [seats] = await pool.query(`
      SELECT s.*,
        (SELECT sr.user_id FROM seat_reservations sr
         WHERE sr.seat_id = s.id AND sr.reserved_date = ? AND sr.time_slot = ? AND sr.status = 'active' LIMIT 1) AS booked_by
      FROM reading_room_seats s
      ORDER BY s.seat_code ASC
    `, [date, slot]);

    res.json({ success: true, date, time_slot: slot, seats });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error loading reading room seats.' });
  }
};

exports.reserveSeat = async (req, res) => {
  try {
    const { seat_id, reserved_date, time_slot } = req.body;
    if (!seat_id || !reserved_date || !time_slot) {
      return res.status(400).json({ success: false, message: 'Seat, date, and time slot are required.' });
    }

    const [existingUserSlot] = await pool.query(
      "SELECT id FROM seat_reservations WHERE user_id = ? AND reserved_date = ? AND time_slot = ? AND status = 'active'",
      [req.user.id, reserved_date, time_slot]
    );
    if (existingUserSlot.length > 0) {
      return res.status(409).json({ success: false, message: 'You already have a seat reserved for this date and slot.' });
    }

    const [seatTaken] = await pool.query(
      "SELECT id FROM seat_reservations WHERE seat_id = ? AND reserved_date = ? AND time_slot = ? AND status = 'active'",
      [seat_id, reserved_date, time_slot]
    );
    if (seatTaken.length > 0) {
      return res.status(409).json({ success: false, message: 'This seat is already booked for that slot.' });
    }

    const [result] = await pool.query(
      "INSERT INTO seat_reservations (seat_id, user_id, reserved_date, time_slot, status) VALUES (?, ?, ?, ?, 'active')",
      [seat_id, req.user.id, reserved_date, time_slot]
    );

    await logActivity({ userId: req.user.id, actorRole: req.user.role, action: 'seat_reserved', entityType: 'seat_reservation', entityId: result.insertId });
    res.status(201).json({ success: true, message: 'Reading room seat reserved!', id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error reserving seat.' });
  }
};

exports.getMySeatReservations = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT sr.*, s.seat_code, s.zone, s.floor
      FROM seat_reservations sr
      JOIN reading_room_seats s ON s.id = sr.seat_id
      WHERE sr.user_id = ?
      ORDER BY sr.reserved_date DESC, sr.created_at DESC
    `, [req.user.id]);
    res.json({ success: true, reservations: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching seat reservations.' });
  }
};

exports.cancelSeatReservation = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query('SELECT * FROM seat_reservations WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Seat reservation not found.' });
    if (rows[0].user_id !== req.user.id && !isStaffRole(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }
    await pool.query("UPDATE seat_reservations SET status = 'cancelled' WHERE id = ?", [id]);
    res.json({ success: true, message: 'Seat reservation cancelled.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error cancelling seat reservation.' });
  }
};
