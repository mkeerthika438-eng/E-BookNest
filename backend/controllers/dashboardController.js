const pool = require('../config/db');

// GET /api/dashboard/user (Student & Faculty)
exports.userDashboard = async (req, res) => {
  try {
    const userId = req.user.id;

    const [[borrowedStats]] = await pool.query(`
      SELECT
        COUNT(*) AS total_borrowed,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS currently_borrowed,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_requests,
        SUM(CASE WHEN status = 'active' AND due_date <= DATE_ADD(CURDATE(), INTERVAL 3 DAY) THEN 1 ELSE 0 END) AS due_soon,
        COALESCE(SUM(CASE WHEN fine_paid = FALSE THEN fine_amount ELSE 0 END), 0) AS unpaid_fines
      FROM borrowings WHERE user_id = ?
    `, [userId]);

    const [[renewalStats]] = await pool.query('SELECT COUNT(*) AS renewed_count FROM renewals WHERE user_id = ?', [userId]);
    const [[wishlistStats]] = await pool.query('SELECT COUNT(*) AS wishlist_count FROM wishlist WHERE user_id = ?', [userId]);
    const [[resStats]] = await pool.query("SELECT COUNT(*) AS active_reservations FROM reservations WHERE user_id = ? AND status IN ('waiting', 'ready')", [userId]);
    const [[ebookStats]] = await pool.query('SELECT COUNT(*) AS ebooks_read, COALESCE(AVG(progress),0) AS avg_progress FROM reading_history WHERE user_id = ?', [userId]);
    const [[examStats]] = await pool.query("SELECT COUNT(*) AS attempts, COALESCE(AVG(percentage), 0) AS avg_score FROM exam_mock_attempts WHERE user_id = ? AND status = 'submitted'", [userId]);

    const [recentActivity] = await pool.query(`
      SELECT 'borrow' AS action, b.title, br.borrowed_at AS at FROM borrowings br JOIN books b ON b.id = br.book_id WHERE br.user_id = ?
      UNION ALL
      SELECT 'renewal' AS action, b.title, rn.renewed_at AS at FROM renewals rn JOIN borrowings br ON br.id = rn.borrowing_id JOIN books b ON b.id = br.book_id WHERE rn.user_id = ?
      UNION ALL
      SELECT 'exam' AS action, ec.name AS title, ema.submitted_at AS at FROM exam_mock_attempts ema JOIN exam_categories ec ON ec.id = ema.category_id WHERE ema.user_id = ? AND ema.status = 'submitted'
      ORDER BY at DESC LIMIT 10
    `, [userId, userId, userId]);

    res.json({
      success: true,
      stats: {
        totalBorrowed: borrowedStats.total_borrowed || 0,
        currentlyBorrowed: borrowedStats.currently_borrowed || 0,
        pendingRequests: borrowedStats.pending_requests || 0,
        dueSoon: borrowedStats.due_soon || 0,
        unpaidFines: Number(borrowedStats.unpaid_fines || 0).toFixed(2),
        renewedBooks: renewalStats.renewed_count || 0,
        wishlistCount: wishlistStats.wishlist_count || 0,
        activeReservations: resStats.active_reservations || 0,
        ebooksRead: ebookStats.ebooks_read || 0,
        avgReadingProgress: Number(ebookStats.avg_progress).toFixed(1),
        examAttempts: examStats.attempts || 0,
        avgExamScore: Number(examStats.avg_score).toFixed(1)
      },
      recentActivity
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error loading dashboard.' });
  }
};

// GET /api/dashboard/admin (Super Admin & Librarian)
exports.adminDashboard = async (req, res) => {
  try {
    const [[bookStats]] = await pool.query('SELECT COUNT(*) AS total_books, SUM(available_copies) AS available, SUM(total_copies) AS total_copies, COUNT(ebook_file) AS ebook_count FROM books');
    const [[userStats]] = await pool.query(`
      SELECT
        COUNT(*) AS total_users,
        SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) AS students,
        SUM(CASE WHEN role = 'faculty' THEN 1 ELSE 0 END) AS faculty,
        SUM(CASE WHEN role = 'librarian' THEN 1 ELSE 0 END) AS librarians
      FROM users
    `);
    const [[borrowStats]] = await pool.query(`
      SELECT
        SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) AS pending_requests,
        SUM(CASE WHEN status='active' THEN 1 ELSE 0 END) AS active_borrowings,
        SUM(CASE WHEN status='active' AND due_date < CURDATE() THEN 1 ELSE 0 END) AS overdue,
        COALESCE(SUM(CASE WHEN fine_paid = FALSE THEN fine_amount ELSE 0 END), 0) AS unpaid_fines
      FROM borrowings
    `);
    const [[renewalStats]] = await pool.query('SELECT COUNT(*) AS total_renewals FROM renewals');
    const [[resStats]] = await pool.query("SELECT COUNT(*) AS active_reservations FROM reservations WHERE status IN ('waiting', 'ready')");
    const [[ticketStats]] = await pool.query("SELECT COUNT(*) AS open_tickets FROM feedback_tickets WHERE status IN ('open', 'in_review')");
    const [[examStats]] = await pool.query("SELECT COUNT(*) AS total_attempts, COALESCE(AVG(percentage), 0) AS avg_score FROM exam_mock_attempts WHERE status = 'submitted'");

    const [byCategory] = await pool.query('SELECT category, COUNT(*) AS count FROM books GROUP BY category ORDER BY count DESC');

    const [monthlyBorrowing] = await pool.query(`
      SELECT DATE_FORMAT(borrowed_at, '%Y-%m') AS month, COUNT(*) AS count
      FROM borrowings
      WHERE borrowed_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
      GROUP BY month ORDER BY month
    `);

    const [popularBooks] = await pool.query(`
      SELECT b.title, COUNT(br.id) AS borrow_count
      FROM books b LEFT JOIN borrowings br ON br.book_id = b.id
      GROUP BY b.id ORDER BY borrow_count DESC LIMIT 5
    `);

    const [userActivity] = await pool.query(`
      SELECT u.name, u.role, COUNT(br.id) AS borrow_count
      FROM users u LEFT JOIN borrowings br ON br.user_id = u.id
      WHERE u.role IN ('student', 'faculty')
      GROUP BY u.id ORDER BY borrow_count DESC LIMIT 5
    `);

    const [pendingQueue] = await pool.query(`
      SELECT br.id, br.borrowed_at, u.name AS user_name, u.college_id, b.title, b.book_id AS book_code, b.available_copies
      FROM borrowings br
      JOIN users u ON u.id = br.user_id
      JOIN books b ON b.id = br.book_id
      WHERE br.status = 'pending'
      ORDER BY br.borrowed_at ASC
      LIMIT 10
    `);

    res.json({
      success: true,
      stats: {
        totalBooks: bookStats.total_books || 0,
        availableCopies: bookStats.available || 0,
        totalCopies: bookStats.total_copies || 0,
        totalUsers: userStats.total_users || 0,
        studentsCount: userStats.students || 0,
        facultyCount: userStats.faculty || 0,
        librariansCount: userStats.librarians || 0,
        pendingRequests: borrowStats.pending_requests || 0,
        activeBorrowings: borrowStats.active_borrowings || 0,
        overdueBooks: borrowStats.overdue || 0,
        unpaidFines: Number(borrowStats.unpaid_fines || 0).toFixed(2),
        totalRenewals: renewalStats.total_renewals || 0,
        totalEbooks: bookStats.ebook_count || 0,
        activeReservations: resStats.active_reservations || 0,
        openTickets: ticketStats.open_tickets || 0,
        examAttempts: examStats.total_attempts || 0,
        avgExamScore: Number(examStats.avg_score || 0).toFixed(1)
      },
      pendingQueue,
      charts: { byCategory, monthlyBorrowing, popularBooks, userActivity }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error loading admin dashboard.' });
  }
};
