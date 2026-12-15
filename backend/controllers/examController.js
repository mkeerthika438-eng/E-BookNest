const path = require('path');
const pool = require('../config/db');
const { saveUploadedFile } = require('../utils/storage');
const { indexPdfBuffer } = require('../utils/pdfRag');
const { logActivity } = require('../utils/auditLog');

function parseJsonSafe(val, fallback = null) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  try { return JSON.parse(val); } catch { return fallback; }
}

// GET /api/exams/categories
exports.getCategories = async (req, res) => {
  try {
    const [categories] = await pool.query(`
      SELECT ec.*,
        (SELECT COUNT(*) FROM exam_subjects s WHERE s.category_id = ec.id) AS subject_count,
        (SELECT COUNT(*) FROM exam_materials m WHERE m.category_id = ec.id) AS material_count,
        (SELECT COUNT(*) FROM exam_questions q WHERE q.category_id = ec.id) AS question_count,
        (SELECT COUNT(*) FROM exam_mock_tests mt WHERE mt.category_id = ec.id AND mt.is_active = TRUE) AS mock_count
      FROM exam_categories ec
      ORDER BY ec.display_order ASC, ec.id ASC
    `);

    let userStats = {};
    if (req.user?.id) {
      const [attempts] = await pool.query(
        `SELECT category_id, COUNT(*) AS attempts, MAX(percentage) AS best_score, AVG(percentage) AS avg_score
         FROM exam_mock_attempts
         WHERE user_id = ? AND status = 'submitted'
         GROUP BY category_id`,
        [req.user.id]
      );
      userStats = Object.fromEntries(attempts.map((a) => [a.category_id, a]));
    }

    res.json({
      success: true,
      categories: categories.map((c) => ({ ...c, user_progress: userStats[c.id] || null }))
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error loading exam categories.' });
  }
};

// GET /api/exams/categories/:slug
exports.getCategoryDetail = async (req, res) => {
  try {
    const { slug } = req.params;
    const [catRows] = await pool.query('SELECT * FROM exam_categories WHERE slug = ? OR id = ? LIMIT 1', [slug, slug]);
    if (catRows.length === 0) return res.status(404).json({ success: false, message: 'Exam category not found.' });
    const category = catRows[0];

    const [subjects] = await pool.query('SELECT * FROM exam_subjects WHERE category_id = ? ORDER BY name', [category.id]);
    const [materials] = await pool.query(
      `SELECT m.*, s.name AS subject_name
       FROM exam_materials m
       LEFT JOIN exam_subjects s ON s.id = m.subject_id
       WHERE m.category_id = ?
       ORDER BY m.created_at DESC`,
      [category.id]
    );
    const [currentAffairs] = await pool.query(
      `SELECT * FROM exam_current_affairs
       WHERE category_id = ? OR category_id IS NULL
       ORDER BY affair_date DESC, created_at DESC LIMIT 20`,
      [category.id]
    );
    const [mockTests] = await pool.query(
      'SELECT * FROM exam_mock_tests WHERE category_id = ? AND is_active = TRUE ORDER BY created_at DESC',
      [category.id]
    );
    const [practiceQuestions] = await pool.query(
      `SELECT q.id, q.category_id, q.subject_id, s.name AS subject_name, q.question_text,
              q.option_a, q.option_b, q.option_c, q.option_d, q.difficulty, q.is_daily_practice, q.year
       FROM exam_questions q
       LEFT JOIN exam_subjects s ON s.id = q.subject_id
       WHERE q.category_id = ?
       ORDER BY q.is_daily_practice DESC, q.created_at DESC
       LIMIT 30`,
      [category.id]
    );

    res.json({
      success: true,
      category,
      subjects: subjects.map((s) => ({ ...s, syllabus_topics: parseJsonSafe(s.syllabus_topics, []) })),
      materials,
      currentAffairs,
      mockTests,
      practiceQuestions
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error loading exam details.' });
  }
};

// GET /api/exams/daily-practice
exports.getDailyPractice = async (req, res) => {
  try {
    const [questions] = await pool.query(`
      SELECT q.id, q.category_id, ec.name AS category_name, ec.slug AS category_slug,
             q.subject_id, s.name AS subject_name, q.question_text,
             q.option_a, q.option_b, q.option_c, q.option_d, q.difficulty, q.practice_date
      FROM exam_questions q
      JOIN exam_categories ec ON ec.id = q.category_id
      LEFT JOIN exam_subjects s ON s.id = q.subject_id
      WHERE q.is_daily_practice = TRUE
      ORDER BY q.practice_date DESC, q.id DESC
      LIMIT 15
    `);

    const [currentAffairs] = await pool.query(`
      SELECT ca.*, ec.name AS category_name
      FROM exam_current_affairs ca
      LEFT JOIN exam_categories ec ON ec.id = ca.category_id
      ORDER BY ca.affair_date DESC, ca.created_at DESC
      LIMIT 12
    `);

    res.json({ success: true, questions, currentAffairs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error loading daily practice.' });
  }
};

// POST /api/exams/practice/check — server-side single MCQ check
exports.checkPracticeAnswer = async (req, res) => {
  try {
    const { question_id, selected_option } = req.body;
    if (!question_id || !selected_option) {
      return res.status(400).json({ success: false, message: 'question_id and selected_option are required.' });
    }
    const [rows] = await pool.query('SELECT * FROM exam_questions WHERE id = ?', [question_id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Question not found.' });
    const q = rows[0];
    const isCorrect = String(selected_option).toUpperCase() === q.correct_option;
    res.json({
      success: true,
      isCorrect,
      correct_option: q.correct_option,
      explanation: q.explanation
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error verifying answer.' });
  }
};

// POST /api/exams/mock-tests/:testId/start — start a timed mock exam (server stores start & expiry)
exports.startMockTest = async (req, res) => {
  try {
    const { testId } = req.params;
    const [tests] = await pool.query('SELECT * FROM exam_mock_tests WHERE id = ? AND is_active = TRUE', [testId]);
    if (tests.length === 0) return res.status(404).json({ success: false, message: 'Mock test not found.' });
    const test = tests[0];

    const [questions] = await pool.query(
      `SELECT q.id, q.category_id, q.subject_id, s.name AS subject_name,
              q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.difficulty
       FROM exam_questions q
       LEFT JOIN exam_subjects s ON s.id = q.subject_id
       WHERE q.category_id = ?
       ORDER BY RAND()
       LIMIT ?`,
      [test.category_id, test.total_questions]
    );

    if (questions.length === 0) {
      return res.status(400).json({ success: false, message: 'No questions available for this exam category yet.' });
    }

    const questionIds = questions.map((q) => q.id);
    const expiresAt = new Date(Date.now() + test.duration_minutes * 60 * 1000);

    const [result] = await pool.query(
      `INSERT INTO exam_mock_attempts
       (user_id, mock_test_id, category_id, mode, question_ids, total_questions, status, expires_at)
       VALUES (?, ?, ?, 'mock', ?, ?, 'in_progress', ?)`,
      [req.user.id, test.id, test.category_id, JSON.stringify(questionIds), questions.length, expiresAt]
    );

    await logActivity({
      userId: req.user.id,
      actorRole: req.user.role,
      action: 'mock_test_started',
      entityType: 'exam_attempt',
      entityId: result.insertId,
      details: { mock_test_id: test.id }
    });

    res.status(201).json({
      success: true,
      attempt: {
        id: result.insertId,
        title: test.title,
        duration_minutes: test.duration_minutes,
        total_questions: questions.length,
        expires_at: expiresAt.toISOString()
      },
      questions
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error starting mock test.' });
  }
};

// POST /api/exams/custom-quiz/start — start a custom practice quiz by category/subject
exports.startCustomQuiz = async (req, res) => {
  try {
    const { category_id, subject_id = null, limit = 10 } = req.body;
    if (!category_id) return res.status(400).json({ success: false, message: 'category_id is required.' });

    const where = ['q.category_id = ?'];
    const params = [Number(category_id)];
    if (subject_id) { where.push('q.subject_id = ?'); params.push(Number(subject_id)); }

    const [questions] = await pool.query(
      `SELECT q.id, q.category_id, q.subject_id, s.name AS subject_name,
              q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.difficulty
       FROM exam_questions q
       LEFT JOIN exam_subjects s ON s.id = q.subject_id
       WHERE ${where.join(' AND ')}
       ORDER BY RAND()
       LIMIT ?`,
      [...params, Math.min(30, Math.max(1, Number(limit)))]
    );

    if (questions.length === 0) {
      return res.status(404).json({ success: false, message: 'No questions found for the selected topic.' });
    }

    const durationMins = Math.max(5, questions.length * 1.5);
    const expiresAt = new Date(Date.now() + durationMins * 60 * 1000);
    const [result] = await pool.query(
      `INSERT INTO exam_mock_attempts
       (user_id, mock_test_id, category_id, mode, question_ids, total_questions, status, expires_at)
       VALUES (?, NULL, ?, 'practice', ?, ?, 'in_progress', ?)`,
      [req.user.id, Number(category_id), JSON.stringify(questions.map((q) => q.id)), questions.length, expiresAt]
    );

    res.status(201).json({
      success: true,
      attempt: {
        id: result.insertId,
        title: 'Custom Practice Quiz',
        duration_minutes: durationMins,
        total_questions: questions.length,
        expires_at: expiresAt.toISOString()
      },
      questions
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error starting custom quiz.' });
  }
};

// POST /api/exams/attempts/:attemptId/submit — server-side score calculation & validation
exports.submitAttempt = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const { answers = {}, time_taken_seconds = 0 } = req.body;

    const [rows] = await pool.query('SELECT * FROM exam_mock_attempts WHERE id = ? AND user_id = ?', [attemptId, req.user.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Exam attempt not found.' });

    const attempt = rows[0];
    if (attempt.status === 'submitted') {
      return res.status(400).json({ success: false, message: 'This exam attempt has already been submitted.' });
    }

    const questionIds = parseJsonSafe(attempt.question_ids, []);
    if (questionIds.length === 0) {
      return res.status(400).json({ success: false, message: 'No questions recorded for this attempt.' });
    }

    const [questions] = await pool.query(
      `SELECT q.*, COALESCE(s.name, 'General') AS subject_name
       FROM exam_questions q
       LEFT JOIN exam_subjects s ON s.id = q.subject_id
       WHERE q.id IN (${questionIds.map(() => '?').join(',')})`,
      questionIds
    );

    const qMap = Object.fromEntries(questions.map((q) => [q.id, q]));
    let correct = 0;
    let wrong = 0;
    let unanswered = 0;
    const subjectStats = {};
    const review = [];

    for (const qId of questionIds) {
      const q = qMap[qId];
      if (!q) continue;
      const given = answers[qId] || answers[String(qId)] || null;
      const normalizedGiven = given ? String(given).toUpperCase() : null;
      const subName = q.subject_name || 'General';
      if (!subjectStats[subName]) subjectStats[subName] = { total: 0, correct: 0, wrong: 0 };
      subjectStats[subName].total++;

      let status = 'unanswered';
      if (!normalizedGiven) {
        unanswered++;
      } else if (normalizedGiven === q.correct_option) {
        correct++;
        subjectStats[subName].correct++;
        status = 'correct';
      } else {
        wrong++;
        subjectStats[subName].wrong++;
        status = 'wrong';
      }

      review.push({
        id: q.id,
        subject_name: subName,
        question_text: q.question_text,
        option_a: q.option_a,
        option_b: q.option_b,
        option_c: q.option_c,
        option_d: q.option_d,
        selected_option: normalizedGiven,
        correct_option: q.correct_option,
        explanation: q.explanation,
        status
      });
    }

    const total = questionIds.length;
    const score = correct;
    const percentage = total > 0 ? Number(((correct / total) * 100).toFixed(2)) : 0;

    // Server-validated elapsed time
    const startedMs = new Date(attempt.started_at).getTime();
    const elapsedServer = Math.max(1, Math.round((Date.now() - startedMs) / 1000));
    const finalTime = Math.min(elapsedServer, Number(time_taken_seconds || elapsedServer));

    await pool.query(
      `UPDATE exam_mock_attempts
       SET answers = ?, score = ?, correct_count = ?, wrong_count = ?, unanswered_count = ?,
           percentage = ?, subject_breakdown = ?, time_taken_seconds = ?, status = 'submitted', submitted_at = NOW()
       WHERE id = ?`,
      [
        JSON.stringify(answers),
        score,
        correct,
        wrong,
        unanswered,
        percentage,
        JSON.stringify(subjectStats),
        finalTime,
        attemptId
      ]
    );

    await logActivity({
      userId: req.user.id,
      actorRole: req.user.role,
      action: 'mock_test_submitted',
      entityType: 'exam_attempt',
      entityId: attemptId,
      details: { score, total, percentage }
    });

    res.json({
      success: true,
      result: {
        attemptId: Number(attemptId),
        score,
        total,
        correct,
        wrong,
        unanswered,
        percentage,
        subject_breakdown: subjectStats,
        time_taken_seconds: finalTime,
        review
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error submitting exam attempt.' });
  }
};

// GET /api/exams/my-progress
exports.getMyProgress = async (req, res) => {
  try {
    const [attempts] = await pool.query(
      `SELECT ema.*, ec.name AS category_name, ec.slug AS category_slug, mt.title AS mock_title
       FROM exam_mock_attempts ema
       JOIN exam_categories ec ON ec.id = ema.category_id
       LEFT JOIN exam_mock_tests mt ON mt.id = ema.mock_test_id
       WHERE ema.user_id = ? AND ema.status = 'submitted'
       ORDER BY ema.submitted_at DESC`,
      [req.user.id]
    );

    const [savedQuestions] = await pool.query(
      `SELECT sq.id AS saved_id, sq.note, sq.created_at AS saved_at,
              q.*, ec.name AS category_name, s.name AS subject_name
       FROM exam_saved_questions sq
       JOIN exam_questions q ON q.id = sq.question_id
       JOIN exam_categories ec ON ec.id = q.category_id
       LEFT JOIN exam_subjects s ON s.id = q.subject_id
       WHERE sq.user_id = ?
       ORDER BY sq.created_at DESC`,
      [req.user.id]
    );

    // Aggregate subject-wise accuracy across all submitted attempts
    const subjectAgg = {};
    for (const a of attempts) {
      const breakdown = parseJsonSafe(a.subject_breakdown, {});
      for (const [sub, st] of Object.entries(breakdown || {})) {
        if (!subjectAgg[sub]) subjectAgg[sub] = { subject: sub, total: 0, correct: 0 };
        subjectAgg[sub].total += st.total || 0;
        subjectAgg[sub].correct += st.correct || 0;
      }
    }
    const subjectPerformance = Object.values(subjectAgg).map((s) => ({
      ...s,
      accuracy: s.total > 0 ? Number(((s.correct / s.total) * 100).toFixed(1)) : 0
    }));

    const weakSubjects = subjectPerformance.filter((s) => s.accuracy < 60).map((s) => s.subject);
    const recommendations = weakSubjects.length > 0
      ? `Focus on revising ${weakSubjects.join(', ')} using subject notes and daily practice MCQs.`
      : attempts.length === 0
        ? 'Start with today\'s Daily Practice Questions or attempt a timed Mock Test to generate your personalized study plan.'
        : 'Great consistency! Challenge yourself with full-length Mock Tests and Previous Year Question Papers.';

    res.json({
      success: true,
      attempts,
      savedQuestions,
      subjectPerformance,
      studyRecommendation: recommendations
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error loading exam progress.' });
  }
};

// Saved questions toggle
exports.saveQuestion = async (req, res) => {
  try {
    const { question_id, note = null } = req.body;
    await pool.query(
      'INSERT INTO exam_saved_questions (user_id, question_id, note) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE note = VALUES(note)',
      [req.user.id, question_id, note]
    );
    res.status(201).json({ success: true, message: 'Question saved to your study deck.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error saving question.' });
  }
};

exports.unsaveQuestion = async (req, res) => {
  try {
    await pool.query('DELETE FROM exam_saved_questions WHERE user_id = ? AND question_id = ?', [req.user.id, req.params.questionId]);
    res.json({ success: true, message: 'Removed from saved questions.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error removing saved question.' });
  }
};

// --- Staff / Admin Management Endpoints ---
exports.createSubject = async (req, res) => {
  try {
    const { category_id, name, description, syllabus_topics = [] } = req.body;
    if (!category_id || !name) return res.status(400).json({ success: false, message: 'Category and subject name are required.' });
    const [result] = await pool.query(
      'INSERT INTO exam_subjects (category_id, name, description, syllabus_topics) VALUES (?, ?, ?, ?)',
      [category_id, name.trim(), description || null, JSON.stringify(Array.isArray(syllabus_topics) ? syllabus_topics : [])]
    );
    res.status(201).json({ success: true, message: 'Subject created.', id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error creating subject.' });
  }
};

exports.createMaterial = async (req, res) => {
  try {
    const { category_id, subject_id = null, title, material_type = 'notes', year = null, content = null } = req.body;
    if (!category_id || !title) return res.status(400).json({ success: false, message: 'Category and title are required.' });

    let file_url = null;
    let pdfBuffer = null;
    if (req.file) {
      pdfBuffer = req.file.buffer;
      const fname = `exam-${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(req.file.originalname)}`;
      file_url = await saveUploadedFile({
        relativeUrl: `/uploads/ebooks/${fname}`,
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype
      });
    }

    const [result] = await pool.query(
      'INSERT INTO exam_materials (category_id, subject_id, title, material_type, year, content, file_url, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [category_id, subject_id || null, title.trim(), material_type, year ? Number(year) : null, content, file_url, req.user.id]
    );

    if (pdfBuffer) {
      indexPdfBuffer({ materialId: result.insertId, sourceTitle: title.trim(), buffer: pdfBuffer }).catch(() => {});
    }

    res.status(201).json({ success: true, message: 'Study material added.', id: result.insertId, file_url });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error creating study material.' });
  }
};

exports.deleteMaterial = async (req, res) => {
  try {
    await pool.query('DELETE FROM exam_materials WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Study material deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error deleting material.' });
  }
};

exports.createCurrentAffair = async (req, res) => {
  try {
    const { category_id = null, title, summary, details = null, affair_date, tags = null } = req.body;
    if (!title || !summary) return res.status(400).json({ success: false, message: 'Title and summary are required.' });
    const [result] = await pool.query(
      'INSERT INTO exam_current_affairs (category_id, title, summary, details, affair_date, tags, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [category_id || null, title.trim(), summary.trim(), details, affair_date || new Date().toISOString().slice(0, 10), tags, req.user.id]
    );
    res.status(201).json({ success: true, message: 'Current affair published.', id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error creating current affair.' });
  }
};

exports.createQuestion = async (req, res) => {
  try {
    const {
      category_id, subject_id = null, question_text, option_a, option_b, option_c, option_d,
      correct_option, explanation, difficulty = 'medium', is_daily_practice = false, year = null
    } = req.body;
    if (!category_id || !question_text || !option_a || !option_b || !option_c || !option_d || !correct_option || !explanation) {
      return res.status(400).json({ success: false, message: 'All question fields and explanation are required.' });
    }
    const [result] = await pool.query(
      `INSERT INTO exam_questions
       (category_id, subject_id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty, is_daily_practice, practice_date, year, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        category_id, subject_id || null, question_text.trim(),
        option_a.trim(), option_b.trim(), option_c.trim(), option_d.trim(),
        String(correct_option).toUpperCase(), explanation.trim(), difficulty,
        Boolean(is_daily_practice), is_daily_practice ? new Date().toISOString().slice(0, 10) : null,
        year ? Number(year) : null, req.user.id
      ]
    );
    res.status(201).json({ success: true, message: 'Question added to bank.', id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error creating question.' });
  }
};

exports.deleteQuestion = async (req, res) => {
  try {
    await pool.query('DELETE FROM exam_questions WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Question deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error deleting question.' });
  }
};

exports.createMockTest = async (req, res) => {
  try {
    const { category_id, title, description = null, duration_minutes = 30, total_questions = 10, passing_percentage = 40 } = req.body;
    if (!category_id || !title) return res.status(400).json({ success: false, message: 'Category and title are required.' });
    const [result] = await pool.query(
      'INSERT INTO exam_mock_tests (category_id, title, description, duration_minutes, total_questions, passing_percentage, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [category_id, title.trim(), description, Number(duration_minutes), Number(total_questions), Number(passing_percentage), req.user.id]
    );
    res.status(201).json({ success: true, message: 'Mock test created.', id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error creating mock test.' });
  }
};
