const pool = require('../config/db');
const { createNotification } = require('../utils/notify');
const { logActivity } = require('../utils/auditLog');
const { isStaffRole } = require('../middleware/auth');

function toDateStr(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function diffDays(dateAStr, dateBStr) {
  const a = new Date(`${dateAStr}T00:00:00`);
  const b = new Date(`${dateBStr}T00:00:00`);
  return Math.round((a - b) / (1000 * 60 * 60 * 24));
}

async function getRules(conn) {
  const [[settings]] = await conn.query('SELECT * FROM institution_settings WHERE id = 1');
  return {
    borrowDays: Number(settings?.max_borrow_days || process.env.BORROW_DAYS || 14),
    finePerDay: Number(settings?.fine_per_day || process.env.FINE_PER_DAY || 5),
    maxStudent: Number(settings?.max_books_student || 4),
    maxFaculty: Number(settings?.max_books_faculty || 8)
  };
}

function attachLiveFine(borrowing, finePerDay = 5) {
  if (!['active', 'overdue'].includes(borrowing.status)) return borrowing;
  const todayStr = toDateStr();
  const dueStr = String(borrowing.due_date).slice(0, 10);
  const daysLate = diffDays(todayStr, dueStr);
  if (daysLate <= 0) return { ...borrowing, live_fine: 0 };
  return { ...borrowing, live_fine: Number((daysLate * finePerDay).toFixed(2)) };
}

// POST /api/borrowings — direct borrow (or staff desk issue for target_user_id)
exports.createBorrowing = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { book_id, target_user_id, mode = 'issue', notes = null } = req.body;
    const isStaff = isStaffRole(req.user.role);
    const userId = isStaff && target_user_id ? Number(target_user_id) : req.user.id;

    if (!book_id) return res.status(400).json({ success: false, message: 'book_id is required.' });

    await conn.beginTransaction();
    const rules = await getRules(conn);

    const [[targetUser]] = await conn.query('SELECT id, role, status, name FROM users WHERE id = ?', [userId]);
    if (!targetUser) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Member not found.' });
    }
    if (targetUser.status === 'suspended') {
      await conn.rollback();
      return res.status(403).json({ success: false, message: 'Account is suspended. Borrowing is disabled.' });
    }

    const [[activeCount]] = await conn.query(
      "SELECT COUNT(*) AS cnt FROM borrowings WHERE user_id = ? AND status IN ('active', 'overdue')",
      [userId]
    );
    const maxAllowed = targetUser.role === 'faculty' ? rules.maxFaculty : rules.maxStudent;
    if (activeCount.cnt >= maxAllowed && !isStaff) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `Borrowing limit reached (${maxAllowed} active books max for ${targetUser.role}).`
      });
    }

    const [bookRows] = await conn.query('SELECT * FROM books WHERE id = ? FOR UPDATE', [book_id]);
    if (bookRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Book not found.' });
    }
    const book = bookRows[0];

    const [already] = await conn.query(
      "SELECT id FROM borrowings WHERE user_id = ? AND book_id = ? AND status IN ('active', 'overdue', 'pending', 'approved')",
      [userId, book_id]
    );
    if (already.length > 0) {
      await conn.rollback();
      return res.status(409).json({ success: false, message: 'You already have an active or pending borrowing for this book.' });
    }

    // Request workflow mode: creates pending request for Librarian approval
    if (mode === 'request') {
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + (targetUser.role === 'faculty' ? rules.borrowDays * 2 : rules.borrowDays));
      const dueDateStr = toDateStr(dueDate);
      const [result] = await conn.query(
        "INSERT INTO borrowings (user_id, book_id, due_date, status, notes) VALUES (?, ?, ?, 'pending', ?)",
        [userId, book_id, dueDateStr, notes]
      );
      await conn.commit();
      await createNotification(userId, 'Book Request Submitted', `Your request for "${book.title}" is pending librarian approval.`, 'request');
      await logActivity({ userId: req.user.id, actorRole: req.user.role, action: 'borrowing_requested', entityType: 'borrowing', entityId: result.insertId, details: { book_id } });
      return res.status(201).json({ success: true, message: 'Borrowing request submitted for librarian approval.', borrowingId: result.insertId, status: 'pending' });
    }

    if (book.available_copies < 1) {
      await conn.rollback();
      return res.status(409).json({ success: false, message: 'No copies currently available. You can reserve this book instead.' });
    }

    const borrowDays = targetUser.role === 'faculty' ? rules.borrowDays * 2 : rules.borrowDays;
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + borrowDays);
    const dueDateStr = toDateStr(dueDate);

    const [result] = await conn.query(
      `INSERT INTO borrowings (user_id, book_id, due_date, status, approved_by, approved_at, notes)
       VALUES (?, ?, ?, 'active', ?, ?, ?)`,
      [userId, book_id, dueDateStr, isStaff ? req.user.id : null, isStaff ? new Date() : null, notes]
    );
    await conn.query('UPDATE books SET available_copies = available_copies - 1 WHERE id = ?', [book_id]);

    // Fulfill any ready reservation held by this user
    await conn.query(
      "UPDATE reservations SET status = 'fulfilled' WHERE user_id = ? AND book_id = ? AND status IN ('waiting', 'ready')",
      [userId, book_id]
    );

    await conn.commit();

    await createNotification(userId, 'Book Borrowed', `You borrowed "${book.title}". Due on ${dueDateStr}.`, 'general');
    await logActivity({ userId: req.user.id, actorRole: req.user.role, action: 'book_borrowed', entityType: 'borrowing', entityId: result.insertId, details: { book_id, target_user_id: userId } });

    res.status(201).json({ success: true, message: 'Book borrowed successfully.', borrowingId: result.insertId, dueDate: dueDateStr });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ success: false, message: 'Error processing borrow request.' });
  } finally {
    conn.release();
  }
};

// PUT /api/borrowings/:id/approve — Librarian/Admin approves a pending request & issues book
exports.approveBorrowing = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { id } = req.params;
    await conn.beginTransaction();
    const rules = await getRules(conn);

    const [rows] = await conn.query('SELECT * FROM borrowings WHERE id = ? FOR UPDATE', [id]);
    if (rows.length === 0) { await conn.rollback(); return res.status(404).json({ success: false, message: 'Request not found.' }); }
    const borrowing = rows[0];
    if (borrowing.status !== 'pending') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Only pending requests can be approved.' });
    }

    const [bookRows] = await conn.query('SELECT * FROM books WHERE id = ? FOR UPDATE', [borrowing.book_id]);
    const book = bookRows[0];
    if (!book || book.available_copies < 1) {
      await conn.rollback();
      return res.status(409).json({ success: false, message: 'No copies available to approve this request.' });
    }

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + rules.borrowDays);
    const dueDateStr = toDateStr(dueDate);

    await conn.query(
      "UPDATE borrowings SET status = 'active', due_date = ?, approved_by = ?, approved_at = NOW() WHERE id = ?",
      [dueDateStr, req.user.id, id]
    );
    await conn.query('UPDATE books SET available_copies = available_copies - 1 WHERE id = ?', [borrowing.book_id]);
    await conn.commit();

    await createNotification(borrowing.user_id, 'Book Request Approved', `Your request for "${book.title}" was approved and issued. Due on ${dueDateStr}.`, 'request');
    await logActivity({ userId: req.user.id, actorRole: req.user.role, action: 'borrowing_approved', entityType: 'borrowing', entityId: id });

    res.json({ success: true, message: 'Request approved and book issued.', dueDate: dueDateStr });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ success: false, message: 'Error approving request.' });
  } finally {
    conn.release();
  }
};

// PUT /api/borrowings/:id/reject — Librarian/Admin rejects a pending request
exports.rejectBorrowing = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason = 'Request declined by librarian.' } = req.body;
    const [rows] = await pool.query('SELECT br.*, b.title FROM borrowings br JOIN books b ON b.id = br.book_id WHERE br.id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (rows[0].status !== 'pending') return res.status(400).json({ success: false, message: 'Only pending requests can be rejected.' });

    await pool.query("UPDATE borrowings SET status = 'rejected', approved_by = ?, notes = ? WHERE id = ?", [req.user.id, reason, id]);
    await createNotification(rows[0].user_id, 'Book Request Declined', `Your request for "${rows[0].title}" was declined: ${reason}`, 'request');
    await logActivity({ userId: req.user.id, actorRole: req.user.role, action: 'borrowing_rejected', entityType: 'borrowing', entityId: id });

    res.json({ success: true, message: 'Request rejected.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error rejecting request.' });
  }
};

// GET /api/borrowings/my
exports.getMyBorrowings = async (req, res) => {
  try {
    const { status } = req.query;
    const [[settings]] = await pool.query('SELECT fine_per_day FROM institution_settings WHERE id = 1');
    const finePerDay = Number(settings?.fine_per_day || process.env.FINE_PER_DAY || 5);

    let query = `
      SELECT br.*, b.title, b.author, b.cover_image, b.book_id AS book_code
      FROM borrowings br JOIN books b ON b.id = br.book_id
      WHERE br.user_id = ?`;
    const params = [req.user.id];
    if (status) { query += ' AND br.status = ?'; params.push(status); }
    query += ' ORDER BY br.borrowed_at DESC';

    const [rows] = await pool.query(query, params);
    res.json({ success: true, borrowings: rows.map((r) => attachLiveFine(r, finePerDay)) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching your borrowed books.' });
  }
};

// PUT /api/borrowings/:id/return
exports.returnBorrowing = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { id } = req.params;
    await conn.beginTransaction();
    const rules = await getRules(conn);

    const [rows] = await conn.query('SELECT * FROM borrowings WHERE id = ? FOR UPDATE', [id]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Borrowing record not found.' });
    }
    const borrowing = rows[0];

    if (!isStaffRole(req.user.role) && borrowing.user_id !== req.user.id) {
      await conn.rollback();
      return res.status(403).json({ success: false, message: 'You cannot modify this record.' });
    }
    if (!['active', 'overdue'].includes(borrowing.status)) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Only active borrowings can be returned.' });
    }

    const todayStr = toDateStr();
    const dueStr = String(borrowing.due_date).slice(0, 10);
    const daysLate = diffDays(todayStr, dueStr);
    const fineAmount = daysLate > 0 ? Number((daysLate * rules.finePerDay).toFixed(2)) : 0;

    await conn.query(
      `UPDATE borrowings SET status = 'returned', returned_at = NOW(), fine_amount = ? WHERE id = ?`,
      [fineAmount, id]
    );
    await conn.query('UPDATE books SET available_copies = available_copies + 1 WHERE id = ?', [borrowing.book_id]);

    // Promote first waiting reservation if present
    const [nextRes] = await conn.query(
      "SELECT r.*, b.title FROM reservations r JOIN books b ON b.id = r.book_id WHERE r.book_id = ? AND r.status = 'waiting' ORDER BY r.queue_position ASC, r.created_at ASC LIMIT 1",
      [borrowing.book_id]
    );
    if (nextRes.length > 0) {
      const holdUntil = new Date();
      holdUntil.setDate(holdUntil.getDate() + 2);
      const holdStr = toDateStr(holdUntil);
      await conn.query("UPDATE reservations SET status = 'ready', expires_at = ? WHERE id = ?", [holdStr, nextRes[0].id]);
      await createNotification(
        nextRes[0].user_id,
        'Reserved Book Available',
        `"${nextRes[0].title}" is now ready for pickup. Hold expires on ${holdStr}.`,
        'reservation'
      );
    }

    await conn.commit();

    if (fineAmount > 0) {
      await createNotification(
        borrowing.user_id,
        'Late Return Fine',
        `This book was returned ${daysLate} day(s) late. A fine of ₹${fineAmount.toFixed(2)} has been applied.`,
        'overdue'
      );
    }
    await logActivity({ userId: req.user.id, actorRole: req.user.role, action: 'book_returned', entityType: 'borrowing', entityId: id, details: { fineAmount } });

    res.json({ success: true, message: 'Book marked as returned.', fineAmount });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ success: false, message: 'Error returning book.' });
  } finally {
    conn.release();
  }
};

// PUT /api/borrowings/:id/pay-fine
exports.payFine = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query('SELECT * FROM borrowings WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Borrowing record not found.' });
    if (Number(rows[0].fine_amount) <= 0) {
      return res.status(400).json({ success: false, message: 'There is no fine on this record.' });
    }
    await pool.query('UPDATE borrowings SET fine_paid = TRUE WHERE id = ?', [id]);
    await logActivity({ userId: req.user.id, actorRole: req.user.role, action: 'fine_paid', entityType: 'borrowing', entityId: id });
    res.json({ success: true, message: 'Fine marked as paid.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error updating fine.' });
  }
};

// GET /api/borrowings — staff: view all borrowing activity
exports.getAllBorrowings = async (req, res) => {
  try {
    const [[settings]] = await pool.query('SELECT fine_per_day FROM institution_settings WHERE id = 1');
    const finePerDay = Number(settings?.fine_per_day || process.env.FINE_PER_DAY || 5);

    const [rows] = await pool.query(`
      SELECT br.*, u.name AS user_name, u.email, u.role AS user_role, u.college_id,
             b.title, b.book_id AS book_code
      FROM borrowings br
      JOIN users u ON u.id = br.user_id
      JOIN books b ON b.id = br.book_id
      ORDER BY br.borrowed_at DESC
      LIMIT 500
    `);
    res.json({ success: true, borrowings: rows.map((r) => attachLiveFine(r, finePerDay)) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching borrowing activity.' });
  }
};
