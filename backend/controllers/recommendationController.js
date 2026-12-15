const pool = require('../config/db');

// GET /api/recommendations — rich personalized sections from actual MySQL user & book signals
exports.getRecommendations = async (req, res) => {
  try {
    const userId = req.user.id;
    const [[user]] = await pool.query(
      'SELECT id, department_id, course_id, semester, interests FROM users WHERE id = ?',
      [userId]
    );

    // 1. Continue Reading
    const [continueReading] = await pool.query(`
      SELECT b.*, rh.progress, rh.last_page, rh.last_read_at,
        COALESCE(AVG(r.rating), 0) AS avg_rating, COUNT(DISTINCT r.id) AS rating_count
      FROM reading_history rh
      JOIN books b ON b.id = rh.book_id
      LEFT JOIN reviews r ON r.book_id = b.id AND r.status = 'visible'
      WHERE rh.user_id = ? AND rh.progress < 100
      GROUP BY b.id, rh.id
      ORDER BY rh.last_read_at DESC
      LIMIT 6
    `, [userId]);

    // 2. Popular This Week (borrows + views in last 30 days fallback to overall)
    const [popularThisWeek] = await pool.query(`
      SELECT b.*,
        COALESCE(AVG(r.rating), 0) AS avg_rating,
        COUNT(DISTINCT r.id) AS rating_count,
        (COUNT(DISTINCT br.id) * 3 + COUNT(DISTINCT bv.id)) AS popularity_score
      FROM books b
      LEFT JOIN reviews r ON r.book_id = b.id AND r.status = 'visible'
      LEFT JOIN borrowings br ON br.book_id = b.id AND br.borrowed_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
      LEFT JOIN book_views bv ON bv.book_id = b.id AND bv.viewed_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
      GROUP BY b.id
      ORDER BY popularity_score DESC, b.created_at DESC
      LIMIT 8
    `);

    // 3. Recently Added
    const [recentlyAdded] = await pool.query(`
      SELECT b.*,
        COALESCE(AVG(r.rating), 0) AS avg_rating,
        COUNT(DISTINCT r.id) AS rating_count
      FROM books b
      LEFT JOIN reviews r ON r.book_id = b.id AND r.status = 'visible'
      GROUP BY b.id
      ORDER BY b.created_at DESC
      LIMIT 8
    `);

    // 4. Based on Your Department / Course
    let basedOnDepartment = [];
    if (user?.department_id) {
      const [deptRows] = await pool.query(`
        SELECT b.*,
          COALESCE(AVG(r.rating), 0) AS avg_rating,
          COUNT(DISTINCT r.id) AS rating_count
        FROM books b
        LEFT JOIN reviews r ON r.book_id = b.id AND r.status = 'visible'
        WHERE b.department_id = ?
        GROUP BY b.id
        ORDER BY (CASE WHEN b.course_id = ? THEN 2 ELSE 0 END) DESC, b.created_at DESC
        LIMIT 8
      `, [user.department_id, user.course_id || 0]);
      basedOnDepartment = deptRows;
    }

    // 5. Personalized "Recommended For You" combining category, author, views, wishlist, department & interests
    const [catPrefs] = await pool.query(`
      SELECT b.category, COUNT(*) AS weight
      FROM (
        SELECT book_id FROM borrowings WHERE user_id = ?
        UNION ALL
        SELECT book_id FROM wishlist WHERE user_id = ?
        UNION ALL
        SELECT book_id FROM reading_history WHERE user_id = ?
        UNION ALL
        SELECT book_id FROM book_views WHERE user_id = ?
        UNION ALL
        SELECT book_id FROM reviews WHERE user_id = ? AND rating >= 4
      ) act
      JOIN books b ON b.id = act.book_id
      GROUP BY b.category
      ORDER BY weight DESC
      LIMIT 5
    `, [userId, userId, userId, userId, userId]);

    const [authorPrefs] = await pool.query(`
      SELECT b.author, COUNT(*) AS weight
      FROM (
        SELECT book_id FROM borrowings WHERE user_id = ?
        UNION ALL
        SELECT book_id FROM reviews WHERE user_id = ? AND rating >= 4
      ) act
      JOIN books b ON b.id = act.book_id
      GROUP BY b.author
      ORDER BY weight DESC
      LIMIT 5
    `, [userId, userId]);

    const [alreadyBorrowed] = await pool.query(
      "SELECT DISTINCT book_id FROM borrowings WHERE user_id = ? AND status IN ('active', 'overdue')",
      [userId]
    );
    const excludeIds = alreadyBorrowed.map((r) => r.book_id);
    const excludeClause = excludeIds.length ? `AND b.id NOT IN (${excludeIds.map(() => '?').join(',')})` : '';

    const categories = catPrefs.map((c) => c.category);
    const authors = authorPrefs.map((a) => a.author);
    const interestTokens = (user?.interests || '')
      .split(/[,;\n]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2)
      .slice(0, 5);

    const scoreParts = [];
    const scoreParams = [];
    if (categories.length) {
      scoreParts.push(`(CASE WHEN b.category IN (${categories.map(() => '?').join(',')}) THEN 4 ELSE 0 END)`);
      scoreParams.push(...categories);
    }
    if (authors.length) {
      scoreParts.push(`(CASE WHEN b.author IN (${authors.map(() => '?').join(',')}) THEN 3 ELSE 0 END)`);
      scoreParams.push(...authors);
    }
    if (user?.department_id) {
      scoreParts.push('(CASE WHEN b.department_id = ? THEN 3 ELSE 0 END)');
      scoreParams.push(user.department_id);
    }
    if (user?.course_id) {
      scoreParts.push('(CASE WHEN b.course_id = ? THEN 2 ELSE 0 END)');
      scoreParams.push(user.course_id);
    }
    if (user?.semester) {
      scoreParts.push('(CASE WHEN b.semester = ? THEN 2 ELSE 0 END)');
      scoreParams.push(user.semester);
    }
    for (const kw of interestTokens) {
      scoreParts.push('(CASE WHEN (b.title LIKE ? OR b.category LIKE ? OR b.description LIKE ?) THEN 2 ELSE 0 END)');
      scoreParams.push(`%${kw}%`, `%${kw}%`, `%${kw}%`);
    }

    let recommendedForYou = [];
    let basis = 'popular';
    if (scoreParts.length > 0) {
      const scoreExpr = scoreParts.join(' + ');
      const [recRows] = await pool.query(
        `SELECT b.*, (${scoreExpr}) AS score,
           COALESCE(AVG(r.rating), 0) AS avg_rating,
           COUNT(DISTINCT r.id) AS rating_count
         FROM books b
         LEFT JOIN reviews r ON r.book_id = b.id AND r.status = 'visible'
         WHERE 1=1 ${excludeClause}
         GROUP BY b.id
         HAVING score > 0
         ORDER BY score DESC, avg_rating DESC, b.created_at DESC
         LIMIT 10`,
        [...scoreParams, ...excludeIds]
      );
      recommendedForYou = recRows;
      if (recRows.length > 0) basis = 'personalized';
    }

    if (recommendedForYou.length === 0) {
      recommendedForYou = popularThisWeek;
    }

    res.json({
      success: true,
      basis,
      topCategories: categories,
      recommendations: recommendedForYou,
      sections: {
        recommendedForYou,
        continueReading,
        popularThisWeek,
        basedOnDepartment,
        recentlyAdded
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error generating recommendations.' });
  }
};

// GET /api/recommendations/similar/:bookId — Similar books for Book Details page
exports.getSimilarBooks = async (req, res) => {
  try {
    const { bookId } = req.params;
    const [rows] = await pool.query('SELECT * FROM books WHERE id = ? OR book_id = ? LIMIT 1', [bookId, bookId]);
    if (rows.length === 0) return res.json({ success: true, similar: [] });
    const target = rows[0];

    const [similar] = await pool.query(
      `SELECT b.*,
        ((CASE WHEN b.category = ? THEN 4 ELSE 0 END) +
         (CASE WHEN b.author = ? THEN 3 ELSE 0 END) +
         (CASE WHEN b.department_id = ? THEN 2 ELSE 0 END)) AS sim_score,
        COALESCE(AVG(r.rating), 0) AS avg_rating,
        COUNT(DISTINCT r.id) AS rating_count
       FROM books b
       LEFT JOIN reviews r ON r.book_id = b.id AND r.status = 'visible'
       WHERE b.id != ?
       GROUP BY b.id
       HAVING sim_score > 0
       ORDER BY sim_score DESC, avg_rating DESC
       LIMIT 4`,
      [target.category, target.author, target.department_id || 0, target.id]
    );

    res.json({ success: true, similar });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error loading similar books.' });
  }
};
