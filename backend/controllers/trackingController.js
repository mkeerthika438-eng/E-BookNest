const pool = require('../config/db');

// GET /api/tracking/student — Student / Faculty centralized process tracker
exports.studentTracking = async (req, res) => {
  try {
    const userId = req.user.id;

    const [borrowings] = await pool.query(`
      SELECT br.*, b.title, b.book_id AS book_code, b.author
      FROM borrowings br JOIN books b ON b.id = br.book_id
      WHERE br.user_id = ?
      ORDER BY br.borrowed_at DESC
    `, [userId]);

    const [reservations] = await pool.query(`
      SELECT r.*, b.title, b.book_id AS book_code
      FROM reservations r JOIN books b ON b.id = r.book_id
      WHERE r.user_id = ?
      ORDER BY r.created_at DESC
    `, [userId]);

    const [renewals] = await pool.query(`
      SELECT rn.*, b.title
      FROM renewals rn JOIN borrowings br ON br.id = rn.borrowing_id JOIN books b ON b.id = br.book_id
      WHERE rn.user_id = ?
      ORDER BY rn.renewed_at DESC
    `, [userId]);

    const [readingProgress] = await pool.query(`
      SELECT rh.*, b.title, b.book_id AS book_code, b.total_pages
      FROM reading_history rh JOIN books b ON b.id = rh.book_id
      WHERE rh.user_id = ?
      ORDER BY rh.last_read_at DESC
    `, [userId]);

    const [examAttempts] = await pool.query(`
      SELECT ema.id, ema.mode, ema.score, ema.total_questions, ema.percentage, ema.status, ema.submitted_at,
             ec.name AS category_name, mt.title AS mock_title
      FROM exam_mock_attempts ema
      JOIN exam_categories ec ON ec.id = ema.category_id
      LEFT JOIN exam_mock_tests mt ON mt.id = ema.mock_test_id
      WHERE ema.user_id = ?
      ORDER BY ema.started_at DESC
    `, [userId]);

    const [tickets] = await pool.query(
      'SELECT * FROM feedback_tickets WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );

    const [seatReservations] = await pool.query(`
      SELECT sr.*, s.seat_code, s.zone
      FROM seat_reservations sr JOIN reading_room_seats s ON s.id = sr.seat_id
      WHERE sr.user_id = ?
      ORDER BY sr.reserved_date DESC
    `, [userId]);

    res.json({
      success: true,
      summary: {
        pendingRequests: borrowings.filter((b) => b.status === 'pending').length,
        activeBorrowings: borrowings.filter((b) => b.status === 'active').length,
        overdueCount: borrowings.filter((b) => b.status === 'active' && String(b.due_date) < new Date().toISOString().slice(0, 10)).length,
        unpaidFines: borrowings.filter((b) => !b.fine_paid && Number(b.fine_amount) > 0).reduce((acc, b) => acc + Number(b.fine_amount), 0),
        activeReservations: reservations.filter((r) => ['waiting', 'ready'].includes(r.status)).length,
        completedReads: readingProgress.filter((r) => Number(r.progress) >= 100).length,
        examTestsCompleted: examAttempts.filter((e) => e.status === 'submitted').length,
        openTickets: tickets.filter((t) => ['open', 'in_review'].includes(t.status)).length
      },
      borrowings,
      reservations,
      renewals,
      readingProgress,
      examAttempts,
      tickets,
      seatReservations
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error loading student process tracking.' });
  }
};

// GET /api/tracking/librarian — Librarian operational workflow tracking
exports.librarianTracking = async (req, res) => {
  try {
    const [pendingRequests] = await pool.query(`
      SELECT br.*, u.name AS user_name, u.college_id, u.role AS user_role, b.title, b.book_id AS book_code, b.available_copies
      FROM borrowings br JOIN users u ON u.id = br.user_id JOIN books b ON b.id = br.book_id
      WHERE br.status = 'pending' ORDER BY br.borrowed_at ASC
    `);

    const [activeAndOverdue] = await pool.query(`
      SELECT br.*, u.name AS user_name, u.college_id, b.title, b.book_id AS book_code
      FROM borrowings br JOIN users u ON u.id = br.user_id JOIN books b ON b.id = br.book_id
      WHERE br.status IN ('active', 'overdue') ORDER BY br.due_date ASC LIMIT 100
    `);

    const [recentReturns] = await pool.query(`
      SELECT br.*, u.name AS user_name, b.title, b.book_id AS book_code
      FROM borrowings br JOIN users u ON u.id = br.user_id JOIN books b ON b.id = br.book_id
      WHERE br.status IN ('returned', 'rejected') ORDER BY br.borrowed_at DESC LIMIT 50
    `);

    const [reservations] = await pool.query(`
      SELECT r.*, u.name AS user_name, u.college_id, b.title, b.book_id AS book_code, b.available_copies
      FROM reservations r JOIN users u ON u.id = r.user_id JOIN books b ON b.id = r.book_id
      WHERE r.status IN ('waiting', 'ready') ORDER BY r.created_at ASC
    `);

    const [inventoryUpdates] = await pool.query(`
      SELECT id, book_id, title, available_copies, total_copies, updated_at
      FROM books ORDER BY updated_at DESC LIMIT 20
    `);

    const [openTickets] = await pool.query(
      "SELECT * FROM feedback_tickets WHERE status IN ('open', 'in_review') ORDER BY created_at DESC"
    );

    res.json({
      success: true,
      pendingRequests,
      activeAndOverdue,
      recentReturns,
      reservations,
      inventoryUpdates,
      openTickets
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error loading librarian tracking.' });
  }
};

// GET /api/tracking/admin — Super Admin system-wide audit logs, staff & exam analytics
exports.adminTracking = async (req, res) => {
  try {
    const [logs] = await pool.query(`
      SELECT al.*, u.name AS user_name, u.email, u.college_id
      FROM activity_logs al
      LEFT JOIN users u ON u.id = al.user_id
      ORDER BY al.created_at DESC
      LIMIT 150
    `);

    const [staffActions] = await pool.query(`
      SELECT u.name, u.role, COUNT(al.id) AS action_count, MAX(al.created_at) AS last_active
      FROM users u
      LEFT JOIN activity_logs al ON al.user_id = u.id
      WHERE u.role IN ('super_admin', 'admin', 'librarian')
      GROUP BY u.id
      ORDER BY action_count DESC
    `);

    const [examParticipation] = await pool.query(`
      SELECT ec.name AS category_name, COUNT(ema.id) AS attempts,
             COALESCE(AVG(ema.percentage), 0) AS avg_percentage
      FROM exam_categories ec
      LEFT JOIN exam_mock_attempts ema ON ema.category_id = ec.id AND ema.status = 'submitted'
      GROUP BY ec.id
      ORDER BY attempts DESC
    `);

    res.json({
      success: true,
      logs,
      staffActions,
      examParticipation
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error loading admin audit logs.' });
  }
};
