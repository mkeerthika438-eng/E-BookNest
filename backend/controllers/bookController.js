const pool = require('../config/db');
const QRCode = require('qrcode');
const path = require('path');
const { saveUploadedFile } = require('../utils/storage');
const { indexPdfBuffer } = require('../utils/pdfRag');
const { logActivity } = require('../utils/auditLog');

// GET /api/books — search, filter, sort, paginate
exports.getBooks = async (req, res) => {
  try {
    const {
      search, category, department_id, resource_type, author, availability, ebook, minRating,
      sort = 'recent', page = 1, limit = 12
    } = req.query;

    const where = [];
    const params = [];

    if (search) {
      where.push('(b.title LIKE ? OR b.author LIKE ? OR b.isbn = ? OR b.barcode = ? OR b.book_id = ?)');
      params.push(`%${search}%`, `%${search}%`, search, search, search);
    }
    if (category) { where.push('b.category = ?'); params.push(category); }
    if (department_id) { where.push('b.department_id = ?'); params.push(Number(department_id)); }
    if (resource_type) { where.push('b.resource_type = ?'); params.push(resource_type); }
    if (author) { where.push('b.author LIKE ?'); params.push(`%${author}%`); }
    if (availability === 'available') where.push('b.available_copies > 0');
    if (ebook === 'true') where.push('b.ebook_file IS NOT NULL');

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

    let ratingHaving = '';
    const havingParams = [];
    if (minRating && !Number.isNaN(Number(minRating))) {
      ratingHaving = 'HAVING avg_rating >= ?';
      havingParams.push(Number(minRating));
    }

    let orderBy = 'b.created_at DESC';
    if (sort === 'az') orderBy = 'b.title ASC';
    else if (sort === 'za') orderBy = 'b.title DESC';
    else if (sort === 'rating') orderBy = 'avg_rating DESC';
    else if (sort === 'popular') orderBy = 'borrow_count DESC';

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
    const offset = (pageNum - 1) * limitNum;

    const baseQuery = `
      SELECT b.*, d.name AS department_name, c.name AS course_name,
        COALESCE(AVG(r.rating), 0) AS avg_rating,
        COUNT(DISTINCT r.id) AS rating_count,
        COUNT(DISTINCT br.id) AS borrow_count
      FROM books b
      LEFT JOIN departments d ON d.id = b.department_id
      LEFT JOIN courses c ON c.id = b.course_id
      LEFT JOIN reviews r ON r.book_id = b.id AND r.status = 'visible'
      LEFT JOIN borrowings br ON br.book_id = b.id
      ${whereClause}
 GROUP BY b.id, d.name, c.name
      ${ratingHaving}
    `;

    const [rows] = await pool.query(
      `${baseQuery} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
      [...params, ...havingParams, limitNum, offset]
    );

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM (${baseQuery}) AS counted`,
      [...params, ...havingParams]
    );

    res.json({
      success: true,
      books: rows,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: countRows[0].total,
        totalPages: Math.max(1, Math.ceil(countRows[0].total / limitNum))
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching books.' });
  }
};

// GET /api/books/search/suggestions?q=...
exports.getSearchSuggestions = async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (q.length < 2) return res.json({ success: true, suggestions: [] });

    const [rows] = await pool.query(
      `SELECT id, book_id, title, author, category, ebook_file, available_copies
       FROM books
       WHERE title LIKE ? OR author LIKE ? OR book_id LIKE ? OR isbn LIKE ? OR barcode LIKE ?
       ORDER BY title ASC
       LIMIT 8`,
      [`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`]
    );
    res.json({ success: true, suggestions: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching suggestions.' });
  }
};

// GET /api/books/:id (numeric id OR book_id code)
exports.getBookById = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT b.*, d.name AS department_name, c.name AS course_name,
        COALESCE(AVG(r.rating), 0) AS avg_rating,
        COUNT(DISTINCT r.id) AS rating_count
       FROM books b
       LEFT JOIN departments d ON d.id = b.department_id
       LEFT JOIN courses c ON c.id = b.course_id
       LEFT JOIN reviews r ON r.book_id = b.id AND r.status = 'visible'
             WHERE b.id = ? OR b.book_id = ?
       GROUP BY b.id, d.name, c.name`,
      [id, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Book not found.' });
    }
    const book = rows[0];

    // Record view for authenticated users (used by smart recommendations)
    if (req.user?.id) {
      pool.query('INSERT INTO book_views (user_id, book_id) VALUES (?, ?)', [req.user.id, book.id]).catch(() => {});
    }

    // Active reservation count
    const [[resCount]] = await pool.query(
      "SELECT COUNT(*) AS cnt FROM reservations WHERE book_id = ? AND status IN ('waiting', 'ready')",
      [book.id]
    );

    res.json({ success: true, book: { ...book, reservation_count: resCount.cnt } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching book.' });
  }
};

// POST /api/books (staff: admin or librarian)
exports.createBook = async (req, res) => {
  try {
    const {
      book_id, title, author, isbn, barcode, category, description,
      publisher, publication_year, language, total_copies,
      department_id, course_id, semester, resource_type, allow_download, shelf_location
    } = req.body;

    if (!book_id || !title || !author || !category || !total_copies) {
      return res.status(400).json({ success: false, message: 'Book ID, title, author, category, and total copies are required.' });
    }

    const [existing] = await pool.query('SELECT id FROM books WHERE book_id = ?', [book_id.trim()]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'A book with this Book ID already exists.' });
    }

    let cover_image = null;
    if (req.files?.cover?.[0]) {
      const f = req.files.cover[0];
      const fname = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(f.originalname)}`;
      cover_image = await saveUploadedFile({
        relativeUrl: `/uploads/covers/${fname}`,
        buffer: f.buffer,
        originalName: f.originalname,
        mimeType: f.mimetype
      });
    }

    let ebook_file = null;
    let ebookBuffer = null;
    if (req.files?.ebook?.[0]) {
      const f = req.files.ebook[0];
      ebookBuffer = f.buffer;
      const fname = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(f.originalname)}`;
      ebook_file = await saveUploadedFile({
        relativeUrl: `/uploads/ebooks/${fname}`,
        buffer: f.buffer,
        originalName: f.originalname,
        mimeType: f.mimetype
      });
    }

    const resolvedType = resource_type || (ebook_file ? 'both' : 'physical');
    const allowDl = allow_download === 'false' || allow_download === false ? 0 : 1;
    const copiesNum = Math.max(0, Number(total_copies));

    const [result] = await pool.query(
      `INSERT INTO books
       (book_id, title, author, isbn, barcode, category, department_id, course_id, semester, description,
        publisher, publication_year, language, resource_type, total_copies, available_copies, cover_image, ebook_file, allow_download, shelf_location)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        book_id.trim(), title.trim(), author.trim(), isbn || null, barcode || book_id.trim(), category.trim(),
        department_id || null, course_id || null, semester ? Number(semester) : null,
        description || null, publisher || null, publication_year ? Number(publication_year) : null,
        language || 'English', resolvedType, copiesNum, copiesNum, cover_image, ebook_file, allowDl, shelf_location || null
      ]
    );

    // Generate QR code buffer and store in both disk & MySQL
    const qrPayload = JSON.stringify({ type: 'ebooknest_book', book_id: book_id.trim() });
    const qrBuffer = await QRCode.toBuffer(qrPayload, { width: 400 });
    const qr_code = await saveUploadedFile({
      relativeUrl: `/uploads/qrcodes/${book_id.trim()}.png`,
      buffer: qrBuffer,
      originalName: `${book_id.trim()}.png`,
      mimeType: 'image/png'
    });
    await pool.query('UPDATE books SET qr_code = ? WHERE id = ?', [qr_code, result.insertId]);

    // Index PDF for AI RAG if uploaded
    if (ebookBuffer) {
      indexPdfBuffer({ bookId: result.insertId, sourceTitle: title.trim(), buffer: ebookBuffer }).catch((e) =>
        console.warn('PDF RAG indexing skipped:', e.message)
      );
    }

    await logActivity({
      userId: req.user.id,
      actorRole: req.user.role,
      action: 'book_created',
      entityType: 'book',
      entityId: result.insertId,
      details: { book_id: book_id.trim(), title: title.trim() }
    });

    res.status(201).json({ success: true, message: 'Book added successfully.', bookId: result.insertId, qr_code });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error creating book.' });
  }
};

// PUT /api/books/:id (staff)
exports.updateBook = async (req, res) => {
  try {
    const { id } = req.params;
    const [existingRows] = await pool.query('SELECT * FROM books WHERE id = ?', [id]);
    if (existingRows.length === 0) return res.status(404).json({ success: false, message: 'Book not found.' });
    const existing = existingRows[0];

    const fields = [
      'title', 'author', 'isbn', 'barcode', 'category', 'department_id', 'course_id', 'semester',
      'description', 'publisher', 'publication_year', 'language', 'resource_type',
      'total_copies', 'available_copies', 'shelf_location'
    ];
    const updates = [];
    const params = [];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        const val = req.body[f];
        params.push(val === '' ? null : val);
      }
    });

    if (req.body.allow_download !== undefined) {
      updates.push('allow_download = ?');
      params.push(req.body.allow_download === 'false' || req.body.allow_download === false ? 0 : 1);
    }

    if (req.files?.cover?.[0]) {
      const f = req.files.cover[0];
      const fname = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(f.originalname)}`;
      const coverUrl = await saveUploadedFile({
        relativeUrl: `/uploads/covers/${fname}`,
        buffer: f.buffer,
        originalName: f.originalname,
        mimeType: f.mimetype
      });
      updates.push('cover_image = ?');
      params.push(coverUrl);
    }

    let ebookBuffer = null;
    if (req.files?.ebook?.[0]) {
      const f = req.files.ebook[0];
      ebookBuffer = f.buffer;
      const fname = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(f.originalname)}`;
      const ebookUrl = await saveUploadedFile({
        relativeUrl: `/uploads/ebooks/${fname}`,
        buffer: f.buffer,
        originalName: f.originalname,
        mimeType: f.mimetype
      });
      updates.push('ebook_file = ?');
      params.push(ebookUrl);
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields provided to update.' });
    }

    params.push(id);
    await pool.query(`UPDATE books SET ${updates.join(', ')} WHERE id = ?`, params);

    if (ebookBuffer) {
      indexPdfBuffer({
        bookId: Number(id),
        sourceTitle: req.body.title || existing.title,
        buffer: ebookBuffer
      }).catch((e) => console.warn('PDF RAG indexing skipped:', e.message));
    }

    await logActivity({
      userId: req.user.id,
      actorRole: req.user.role,
      action: 'book_updated',
      entityType: 'book',
      entityId: id
    });

    res.json({ success: true, message: 'Book updated successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error updating book.' });
  }
};

// DELETE /api/books/:id (staff)
exports.deleteBook = async (req, res) => {
  try {
    const { id } = req.params;
    const [[activeBorrow]] = await pool.query(
      "SELECT COUNT(*) AS cnt FROM borrowings WHERE book_id = ? AND status IN ('active', 'overdue', 'pending', 'approved')",
      [id]
    );
    if (activeBorrow.cnt > 0) {
      return res.status(409).json({ success: false, message: 'Cannot delete a book with active or pending borrowings.' });
    }

    const [result] = await pool.query('DELETE FROM books WHERE id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Book not found.' });

    await logActivity({
      userId: req.user.id,
      actorRole: req.user.role,
      action: 'book_deleted',
      entityType: 'book',
      entityId: id
    });

    res.json({ success: true, message: 'Book deleted successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error deleting book.' });
  }
};

// POST /api/books/generate-qrs — ensure all books (including legacy seeded ones) have QR codes
exports.generateMissingQrs = async (req, res) => {
  try {
    const [books] = await pool.query('SELECT id, book_id, qr_code FROM books');
    let generated = 0;
    for (const b of books) {
      if (!b.qr_code) {
        const qrBuffer = await QRCode.toBuffer(JSON.stringify({ type: 'ebooknest_book', book_id: b.book_id }), { width: 400 });
        const qrUrl = await saveUploadedFile({
          relativeUrl: `/uploads/qrcodes/${b.book_id}.png`,
          buffer: qrBuffer,
          originalName: `${b.book_id}.png`,
          mimeType: 'image/png'
        });
        await pool.query('UPDATE books SET qr_code = ?, barcode = COALESCE(barcode, ?) WHERE id = ?', [qrUrl, b.book_id, b.id]);
        generated++;
      }
    }
    res.json({ success: true, message: `Generated QR codes for ${generated} book(s).`, generated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error generating QR codes.' });
  }
};

// GET /api/books/qr/:bookId — resolve QR code, Book ID, Barcode, or ISBN
exports.getByQr = async (req, res) => {
  try {
    const { bookId } = req.params;
    const [rows] = await pool.query(
      'SELECT * FROM books WHERE book_id = ? OR barcode = ? OR isbn = ? LIMIT 1',
      [bookId, bookId, bookId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'No book found for this QR code / Barcode / Book ID.' });
    }
    res.json({ success: true, book: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error resolving QR code.' });
  }
};

// GET /api/books/categories/list
exports.getCategories = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT DISTINCT category FROM books ORDER BY category');
    res.json({ success: true, categories: rows.map((r) => r.category) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching categories.' });
  }
};

// Bookmarks & Notes inside E-Book Reader
exports.getBookmarks = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      'SELECT * FROM reading_bookmarks WHERE user_id = ? AND book_id = ? ORDER BY page_number ASC, created_at DESC',
      [req.user.id, id]
    );
    res.json({ success: true, bookmarks: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching bookmarks.' });
  }
};

exports.addBookmark = async (req, res) => {
  try {
    const { id } = req.params;
    const { page_number = 1, label = 'Bookmark', note = null } = req.body;
    const [result] = await pool.query(
      'INSERT INTO reading_bookmarks (user_id, book_id, page_number, label, note) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, id, Number(page_number), label.trim() || `Page ${page_number}`, note]
    );
    res.status(201).json({ success: true, message: 'Bookmark saved.', id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error saving bookmark.' });
  }
};

exports.deleteBookmark = async (req, res) => {
  try {
    await pool.query('DELETE FROM reading_bookmarks WHERE id = ? AND user_id = ?', [req.params.bmId, req.user.id]);
    res.json({ success: true, message: 'Bookmark removed.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error deleting bookmark.' });
  }
};
