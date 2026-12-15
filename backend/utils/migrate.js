require('dotenv').config();
const bcrypt = require('bcrypt');
const pool = require('../config/db');

async function columnExists(conn, tableName, columnName) {
  const [rows] = await conn.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [tableName, columnName]
  );
  return rows.length > 0;
}

async function indexExists(conn, tableName, indexName) {
  const [rows] = await conn.query(
    `SELECT 1 FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1`,
    [tableName, indexName]
  );
  return rows.length > 0;
}

async function addColumnIfMissing(conn, tableName, columnName, definition) {
  const exists = await columnExists(conn, tableName, columnName);
  if (!exists) {
    await conn.query(`ALTER TABLE \`${tableName}\` ADD COLUMN ${definition}`);
  }
}

async function addIndexIfMissing(conn, tableName, indexName, indexSql) {
  const exists = await indexExists(conn, tableName, indexName);
  if (!exists) {
    await conn.query(`ALTER TABLE \`${tableName}\` ADD ${indexSql}`);
  }
}

async function runMigrations() {
  const conn = await pool.getConnection();
  try {
    console.log('🔄 Running non-destructive E-BookNest v2 database migration...');

    // 1. Institution Settings (Single-institution configuration)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS institution_settings (
        id INT PRIMARY KEY DEFAULT 1,
        institution_name VARCHAR(200) NOT NULL DEFAULT 'E-BookNest Central Institutional Library',
        institution_code VARCHAR(50) NOT NULL DEFAULT 'INST-001',
        tagline VARCHAR(255) DEFAULT 'Smart Institutional Digital Library & Competitive Exam Hub',
        address VARCHAR(300) DEFAULT 'Central Library Block, Main Campus',
        contact_email VARCHAR(150) DEFAULT 'library@ebooknest.edu',
        contact_phone VARCHAR(40) DEFAULT '+91 98765 43210',
        library_hours VARCHAR(200) DEFAULT 'Mon - Sat: 8:00 AM - 8:00 PM | Digital Library: 24/7',
        max_borrow_days INT NOT NULL DEFAULT 14,
        max_renewals INT NOT NULL DEFAULT 2,
        renewal_days INT NOT NULL DEFAULT 7,
        fine_per_day DECIMAL(8,2) NOT NULL DEFAULT 5.00,
        max_books_student INT NOT NULL DEFAULT 4,
        max_books_faculty INT NOT NULL DEFAULT 8,
        rules_json JSON NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);

    // 2. Departments & Courses
    await conn.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(150) NOT NULL UNIQUE,
        code VARCHAR(30) NOT NULL UNIQUE,
        description VARCHAR(300),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS courses (
        id INT AUTO_INCREMENT PRIMARY KEY,
        department_id INT NOT NULL,
        name VARCHAR(150) NOT NULL,
        code VARCHAR(30) NOT NULL UNIQUE,
        total_semesters INT NOT NULL DEFAULT 6,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE,
        INDEX idx_courses_dept (department_id)
      ) ENGINE=InnoDB
    `);

    // 3. Upgrade `users` safely without losing existing rows
    await conn.query(`
      ALTER TABLE users
      MODIFY COLUMN role ENUM('super_admin', 'admin', 'librarian', 'faculty', 'student') NOT NULL DEFAULT 'student'
    `);
    await addColumnIfMissing(conn, 'users', 'department_id', 'department_id INT NULL AFTER role');
    await addColumnIfMissing(conn, 'users', 'course_id', 'course_id INT NULL AFTER department_id');
    await addColumnIfMissing(conn, 'users', 'semester', 'semester INT NULL AFTER course_id');
    await addColumnIfMissing(conn, 'users', 'designation', 'designation VARCHAR(100) NULL AFTER semester');
    await addColumnIfMissing(conn, 'users', 'interests', 'interests TEXT NULL AFTER designation');
    await addColumnIfMissing(conn, 'users', 'status', "status ENUM('active', 'suspended') NOT NULL DEFAULT 'active' AFTER interests");
    await addColumnIfMissing(conn, 'users', 'updated_at', 'updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');
    await addIndexIfMissing(conn, 'users', 'idx_users_dept', 'INDEX idx_users_dept (department_id)');

    // 4. Upgrade `books` safely
    await addColumnIfMissing(conn, 'books', 'department_id', 'department_id INT NULL AFTER category');
    await addColumnIfMissing(conn, 'books', 'course_id', 'course_id INT NULL AFTER department_id');
    await addColumnIfMissing(conn, 'books', 'semester', 'semester INT NULL AFTER course_id');
    await addColumnIfMissing(conn, 'books', 'barcode', 'barcode VARCHAR(80) NULL AFTER isbn');
    await addColumnIfMissing(conn, 'books', 'resource_type', "resource_type ENUM('physical', 'ebook', 'both') NOT NULL DEFAULT 'physical' AFTER language");
    await addColumnIfMissing(conn, 'books', 'allow_download', 'allow_download BOOLEAN NOT NULL DEFAULT TRUE AFTER ebook_file');
    await addColumnIfMissing(conn, 'books', 'total_pages', 'total_pages INT NULL AFTER allow_download');
    await addColumnIfMissing(conn, 'books', 'shelf_location', 'shelf_location VARCHAR(80) NULL AFTER qr_code');
    await addColumnIfMissing(conn, 'books', 'updated_at', 'updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');
    await addIndexIfMissing(conn, 'books', 'idx_books_dept', 'INDEX idx_books_dept (department_id)');
    await addIndexIfMissing(conn, 'books', 'idx_books_barcode', 'INDEX idx_books_barcode (barcode)');

    // Sync resource_type for existing books that already have ebook_file
    await conn.query(`
      UPDATE books
      SET resource_type = CASE
        WHEN ebook_file IS NOT NULL AND total_copies > 0 THEN 'both'
        WHEN ebook_file IS NOT NULL THEN 'ebook'
        ELSE 'physical'
      END
      WHERE resource_type = 'physical' AND ebook_file IS NOT NULL
    `);

    // 5. Upgrade `borrowings` safely (preserve existing active/returned/overdue rows)
    await conn.query(`
      ALTER TABLE borrowings
      MODIFY COLUMN status ENUM('pending', 'approved', 'rejected', 'active', 'returned', 'overdue') NOT NULL DEFAULT 'active'
    `);
    await addColumnIfMissing(conn, 'borrowings', 'approved_by', 'approved_by INT NULL AFTER status');
    await addColumnIfMissing(conn, 'borrowings', 'approved_at', 'approved_at TIMESTAMP NULL AFTER approved_by');
    await addColumnIfMissing(conn, 'borrowings', 'notes', 'notes VARCHAR(500) NULL AFTER fine_paid');
    await addIndexIfMissing(conn, 'borrowings', 'idx_borrowings_due', 'INDEX idx_borrowings_due (due_date)');

    // 6. Upgrade `notifications` type enum
    await conn.query(`
      ALTER TABLE notifications
      MODIFY COLUMN type ENUM('due_soon', 'overdue', 'renewal', 'new_book', 'wishlist_available', 'recommendation', 'reservation', 'request', 'announcement', 'exam', 'general') NOT NULL DEFAULT 'general'
    `);

    // 7. New Core Library Tables
    await conn.query(`
      CREATE TABLE IF NOT EXISTS announcements (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(200) NOT NULL,
        content TEXT NOT NULL,
        category ENUM('general', 'rules', 'exam', 'new_arrivals', 'maintenance') NOT NULL DEFAULT 'general',
        pinned BOOLEAN NOT NULL DEFAULT FALSE,
        created_by INT NULL,
        expires_at DATE NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
        INDEX idx_announcements_pinned (pinned, created_at)
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS reservations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        book_id INT NOT NULL,
        status ENUM('waiting', 'ready', 'fulfilled', 'cancelled', 'expired') NOT NULL DEFAULT 'waiting',
        queue_position INT NOT NULL DEFAULT 1,
        expires_at DATE NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
        INDEX idx_res_book_status (book_id, status),
        INDEX idx_res_user_status (user_id, status)
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS reading_bookmarks (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        book_id INT NOT NULL,
        page_number INT NOT NULL DEFAULT 1,
        label VARCHAR(150) NOT NULL DEFAULT 'Bookmark',
        note TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
        INDEX idx_bm_user_book (user_id, book_id)
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS book_views (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        book_id INT NOT NULL,
        viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
        INDEX idx_views_user_time (user_id, viewed_at),
        INDEX idx_views_book (book_id)
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS reading_room_seats (
        id INT AUTO_INCREMENT PRIMARY KEY,
        seat_code VARCHAR(30) NOT NULL UNIQUE,
        zone VARCHAR(80) NOT NULL DEFAULT 'Quiet Study Hall',
        floor VARCHAR(40) NOT NULL DEFAULT '1st Floor',
        has_power BOOLEAN NOT NULL DEFAULT TRUE,
        status ENUM('available', 'maintenance') NOT NULL DEFAULT 'available'
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS seat_reservations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        seat_id INT NOT NULL,
        user_id INT NOT NULL,
        reserved_date DATE NOT NULL,
        time_slot ENUM('morning_08_12', 'afternoon_12_16', 'evening_16_20') NOT NULL,
        status ENUM('active', 'completed', 'cancelled') NOT NULL DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (seat_id) REFERENCES reading_room_seats(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE KEY uniq_seat_slot (seat_id, reserved_date, time_slot, status),
        INDEX idx_seat_res_user (user_id, reserved_date)
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS feedback_tickets (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NULL,
        name VARCHAR(150) NOT NULL,
        email VARCHAR(150) NOT NULL,
        category ENUM('general', 'complaint', 'book_request', 'technical', 'feedback') NOT NULL DEFAULT 'general',
        subject VARCHAR(200) NOT NULL,
        message TEXT NOT NULL,
        status ENUM('open', 'in_review', 'resolved', 'closed') NOT NULL DEFAULT 'open',
        admin_response TEXT NULL,
        responded_by INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (responded_by) REFERENCES users(id) ON DELETE SET NULL,
        INDEX idx_tickets_user (user_id),
        INDEX idx_tickets_status (status)
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NULL,
        actor_role VARCHAR(30) NULL,
        action VARCHAR(120) NOT NULL,
        entity_type VARCHAR(60) NULL,
        entity_id VARCHAR(60) NULL,
        details JSON NULL,
        ip_address VARCHAR(60) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        INDEX idx_logs_user (user_id),
        INDEX idx_logs_action (action),
        INDEX idx_logs_created (created_at)
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS stored_files (
        id INT AUTO_INCREMENT PRIMARY KEY,
        file_key VARCHAR(255) NOT NULL UNIQUE,
        original_name VARCHAR(255),
        mime_type VARCHAR(120) NOT NULL,
        file_size INT NOT NULL,
        data LONGBLOB NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS pdf_chunks (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        book_id INT NULL,
        material_id INT NULL,
        source_title VARCHAR(255) NOT NULL,
        page_number INT NOT NULL DEFAULT 1,
        chunk_index INT NOT NULL DEFAULT 0,
        content MEDIUMTEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
        INDEX idx_chunks_book (book_id),
        INDEX idx_chunks_material (material_id),
        FULLTEXT INDEX ft_pdf_chunks (content)
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS chat_history (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NULL,
        session_id VARCHAR(80) NOT NULL,
        role ENUM('user', 'assistant') NOT NULL,
        message TEXT NOT NULL,
        sources JSON NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_chat_session (session_id, created_at),
        INDEX idx_chat_user (user_id)
      ) ENGINE=InnoDB
    `);

    // 8. Government Exam Preparation Tables
    await conn.query(`
      CREATE TABLE IF NOT EXISTS exam_categories (
        id INT AUTO_INCREMENT PRIMARY KEY,
        slug VARCHAR(80) NOT NULL UNIQUE,
        name VARCHAR(150) NOT NULL,
        short_name VARCHAR(60) NOT NULL,
        description TEXT,
        syllabus_summary TEXT,
        eligibility VARCHAR(255),
        exam_pattern VARCHAR(255),
        official_website VARCHAR(255),
        display_order INT NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS exam_subjects (
        id INT AUTO_INCREMENT PRIMARY KEY,
        category_id INT NOT NULL,
        name VARCHAR(150) NOT NULL,
        description TEXT,
        syllabus_topics JSON NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES exam_categories(id) ON DELETE CASCADE,
        UNIQUE KEY uniq_exam_subject (category_id, name)
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS exam_materials (
        id INT AUTO_INCREMENT PRIMARY KEY,
        category_id INT NOT NULL,
        subject_id INT NULL,
        title VARCHAR(255) NOT NULL,
        material_type ENUM('notes', 'pyq', 'syllabus', 'guide') NOT NULL DEFAULT 'notes',
        year INT NULL,
        content MEDIUMTEXT NULL,
        file_url VARCHAR(255) NULL,
        created_by INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES exam_categories(id) ON DELETE CASCADE,
        FOREIGN KEY (subject_id) REFERENCES exam_subjects(id) ON DELETE SET NULL,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
        INDEX idx_exam_mat_cat (category_id, material_type)
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS exam_current_affairs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        category_id INT NULL,
        title VARCHAR(255) NOT NULL,
        summary TEXT NOT NULL,
        details MEDIUMTEXT NULL,
        affair_date DATE NOT NULL,
        tags VARCHAR(200) NULL,
        created_by INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES exam_categories(id) ON DELETE SET NULL,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
        INDEX idx_ca_date (affair_date)
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS exam_questions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        category_id INT NOT NULL,
        subject_id INT NULL,
        question_text TEXT NOT NULL,
        option_a VARCHAR(500) NOT NULL,
        option_b VARCHAR(500) NOT NULL,
        option_c VARCHAR(500) NOT NULL,
        option_d VARCHAR(500) NOT NULL,
        correct_option ENUM('A', 'B', 'C', 'D') NOT NULL,
        explanation TEXT NOT NULL,
        difficulty ENUM('easy', 'medium', 'hard') NOT NULL DEFAULT 'medium',
        is_daily_practice BOOLEAN NOT NULL DEFAULT FALSE,
        practice_date DATE NULL,
        year INT NULL,
        created_by INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES exam_categories(id) ON DELETE CASCADE,
        FOREIGN KEY (subject_id) REFERENCES exam_subjects(id) ON DELETE SET NULL,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
        INDEX idx_q_cat_sub (category_id, subject_id),
        INDEX idx_q_daily (is_daily_practice, practice_date)
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS exam_mock_tests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        category_id INT NOT NULL,
        title VARCHAR(200) NOT NULL,
        description TEXT,
        duration_minutes INT NOT NULL DEFAULT 30,
        total_questions INT NOT NULL DEFAULT 10,
        passing_percentage DECIMAL(5,2) NOT NULL DEFAULT 40.00,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_by INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES exam_categories(id) ON DELETE CASCADE,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS exam_mock_attempts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        mock_test_id INT NULL,
        category_id INT NOT NULL,
        mode ENUM('mock', 'daily', 'practice') NOT NULL DEFAULT 'mock',
        question_ids JSON NOT NULL,
        answers JSON NULL,
        score DECIMAL(6,2) NOT NULL DEFAULT 0.00,
        total_questions INT NOT NULL,
        correct_count INT NOT NULL DEFAULT 0,
        wrong_count INT NOT NULL DEFAULT 0,
        unanswered_count INT NOT NULL DEFAULT 0,
        percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
        subject_breakdown JSON NULL,
        time_taken_seconds INT NOT NULL DEFAULT 0,
        status ENUM('in_progress', 'submitted', 'expired') NOT NULL DEFAULT 'in_progress',
        started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        submitted_at TIMESTAMP NULL,
        expires_at TIMESTAMP NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (mock_test_id) REFERENCES exam_mock_tests(id) ON DELETE SET NULL,
        FOREIGN KEY (category_id) REFERENCES exam_categories(id) ON DELETE CASCADE,
        INDEX idx_attempt_user (user_id, started_at)
      ) ENGINE=InnoDB
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS exam_saved_questions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        question_id INT NOT NULL,
        note VARCHAR(500) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (question_id) REFERENCES exam_questions(id) ON DELETE CASCADE,
        UNIQUE KEY uniq_saved_q (user_id, question_id)
      ) ENGINE=InnoDB
    `);

    // 9. Seed Initial Institutional Settings, Departments, Courses, Seats, Announcements, Staff & Exam Data (Non-destructive)
    await seedInitialData(conn);

    console.log('✅ Database migration & non-destructive seeding complete.');
  } finally {
    conn.release();
  }
}

async function seedInitialData(conn) {
  // Institution settings (id=1)
  const rulesDefault = JSON.stringify([
    'Carry your valid institutional ID card or E-BookNest digital profile when borrowing physical books.',
    'Students may borrow up to 4 books for 14 days; Faculty members up to 8 books for 30 days.',
    'Up to 2 renewals (7 days each) are permitted before the due date if no reservation waitlist exists.',
    'Late returns incur a fine of ₹5 per day per book.',
    'Maintain silence in Quiet Study Zones; reading room seat reservations hold for 15 minutes past slot start.',
    'Digital e-books and competitive exam resources are accessible 24/7 with your institutional login.'
  ]);
  await conn.query(
    `INSERT IGNORE INTO institution_settings (id, institution_name, institution_code, rules_json)
     VALUES (1, ?, 'INST-EBN-01', ?)`,
    [process.env.INSTITUTION_NAME || 'E-BookNest Central Institutional Library', rulesDefault]
  );

  // Departments & Courses
  const depts = [
    ['Computer Science & Engineering', 'CSE', 'Computing, Algorithms, AI, Software Engineering & Databases'],
    ['Information Technology', 'IT', 'Networking, Web Systems, Cloud & Cybersecurity'],
    ['Electronics & Communication', 'ECE', 'Signal Processing, Embedded Systems & VLSI'],
    ['Mathematics & Basic Sciences', 'MTH', 'Applied Mathematics, Physics, Statistics & Research'],
    ['Management & Humanities', 'MBA', 'Management, Economics, General Studies & Competitive Prep']
  ];
  for (const [name, code, desc] of depts) {
    await conn.query(
      'INSERT IGNORE INTO departments (name, code, description) VALUES (?, ?, ?)',
      [name, code, desc]
    );
  }

  const [deptRows] = await conn.query('SELECT id, code FROM departments');
  const deptMap = Object.fromEntries(deptRows.map((d) => [d.code, d.id]));

  const courses = [
    [deptMap.CSE, 'B.E. Computer Science', 'BE-CSE', 8],
    [deptMap.CSE, 'M.E. Computer Science & AI', 'ME-CSE', 4],
    [deptMap.IT, 'B.Tech Information Technology', 'BTECH-IT', 8],
    [deptMap.ECE, 'B.E. Electronics & Communication', 'BE-ECE', 8],
    [deptMap.MTH, 'B.Sc. Mathematics', 'BSC-MATH', 6],
    [deptMap.MBA, 'MBA & Competitive Studies', 'MBA-GEN', 4]
  ];
  for (const [deptId, name, code, sems] of courses) {
    if (deptId) {
      await conn.query(
        'INSERT IGNORE INTO courses (department_id, name, code, total_semesters) VALUES (?, ?, ?, ?)',
        [deptId, name, code, sems]
      );
    }
  }

  // Map existing books without department_id based on category
  if (deptMap.CSE && deptMap.IT && deptMap.MTH && deptMap.MBA) {
    await conn.query(
      `UPDATE books SET department_id = CASE
        WHEN category IN ('Computer Science', 'Programming', 'AI', 'Machine Learning', 'Database') THEN ?
        WHEN category IN ('Networking', 'Information Technology') THEN ?
        WHEN category IN ('Mathematics', 'Science') THEN ?
        ELSE ?
      END WHERE department_id IS NULL`,
      [deptMap.CSE, deptMap.IT, deptMap.MTH, deptMap.MBA]
    );
  }

  // Demo Librarian & Faculty accounts (never overwrites existing users)
  const librarianPass = await bcrypt.hash('Librarian@123', 10);
  const facultyPass = await bcrypt.hash('Faculty@123', 10);
  await conn.query(
    `INSERT IGNORE INTO users (name, email, phone, college_id, password, role, department_id, designation)
     VALUES (?, ?, ?, ?, ?, 'librarian', ?, 'Chief Librarian')`,
    ['Central Librarian', 'librarian@ebooknest.edu', '9777777777', 'LIB001', librarianPass, deptMap.CSE || null]
  );
  await conn.query(
    `INSERT IGNORE INTO users (name, email, phone, college_id, password, role, department_id, designation)
     VALUES (?, ?, ?, ?, ?, 'faculty', ?, 'Assistant Professor')`,
    ['Dr. Priya Narayanan', 'faculty@ebooknest.edu', '9666666666', 'FAC001', facultyPass, deptMap.CSE || null]
  );

  // Reading Room Seats
  const [[seatCount]] = await conn.query('SELECT COUNT(*) AS cnt FROM reading_room_seats');
  if (seatCount.cnt === 0) {
    const seats = [];
    for (let i = 1; i <= 12; i++) {
      const zone = i <= 6 ? 'Quiet Study Hall' : i <= 10 ? 'Digital Pod Zone' : 'Competitive Exam Corner';
      const floor = i <= 6 ? '1st Floor' : '2nd Floor';
      seats.push([`S-${String(i).padStart(2, '0')}`, zone, floor, i <= 10 ? 1 : 0, 'available']);
    }
    await conn.query(
      'INSERT INTO reading_room_seats (seat_code, zone, floor, has_power, status) VALUES ?',
      [seats]
    );
  }

  // Announcements
  const [[annCount]] = await conn.query('SELECT COUNT(*) AS cnt FROM announcements');
  if (annCount.cnt === 0) {
    await conn.query(
      `INSERT INTO announcements (title, content, category, pinned) VALUES
       ('Welcome to E-BookNest Institutional Library 2.0', 'Explore our upgraded 3D digital book reader, AI research assistant, and dedicated Government Exam Preparation Hub (TNPSC, UPSC, SSC, Banking & Railways).', 'general', TRUE),
       ('Government Exam Mock Test Series Live', 'Daily practice questions, previous-year papers, and timed mock tests are now open for all students and faculty.', 'exam', TRUE),
       ('Updated Library Rules & Reading Room Timings', 'Central Library operates Mon-Sat 8:00 AM - 8:00 PM. Reserve your reading room seat online before visiting.', 'rules', FALSE)`
    );
  }

  // 8 Government Exam Categories
  const examCategories = [
    ['tnpsc-group-1', 'TNPSC Group 1', 'Group 1', 'Tamil Nadu Public Service Commission Combined Civil Services Exam - I (Deputy Collector, DSP, Assistant Commissioner).', 'Prelims: General Studies (175 Qs) + Aptitude (25 Qs). Mains: 4 Descriptive Papers + Interview.', 'Any Bachelor Degree from a recognized University', 'Prelims (300 Marks) -> Mains (750 Marks) -> Interview (100 Marks)', 'https://www.tnpsc.gov.in', 1],
    ['tnpsc-group-2', 'TNPSC Group 2 / 2A', 'Group 2/2A', 'TNPSC Combined Civil Services Exam - II (Interview & Non-Interview Posts: Sub-Registrar, Municipal Commissioner, Assistant Section Officer).', 'Prelims: General Tamil/English (100 Qs) + GS & Aptitude (100 Qs). Mains: Descriptive Paper.', 'Bachelor Degree', 'Prelims (300 Marks) -> Mains -> Counselling/Interview', 'https://www.tnpsc.gov.in', 2],
    ['tnpsc-group-4', 'TNPSC Group 4', 'Group 4', 'TNPSC Group IV & VAO Examination for Junior Assistant, Bill Collector, Typist, and Village Administrative Officer.', 'Single Objective Exam: Tamil Eligibility-cum-Scoring (100 Qs) + General Studies (75 Qs) + Aptitude (25 Qs).', '10th / SSLC Pass', 'Single Stage Objective (200 Qs, 300 Marks, 3 Hours)', 'https://www.tnpsc.gov.in', 3],
    ['upsc', 'UPSC Civil Services', 'UPSC CSE', 'Union Public Service Commission Civil Services Examination (IAS, IPS, IFS, IRS).', 'Prelims: GS Paper I + CSAT Paper II. Mains: Essay, GS I-IV, Optional I-II + Personality Test.', 'Graduate in any discipline', 'Prelims -> Mains (1750 Marks) -> Interview (275 Marks)', 'https://upsc.gov.in', 4],
    ['ssc', 'SSC CGL / CHSL', 'SSC', 'Staff Selection Commission Combined Graduate Level & Combined Higher Secondary Level examinations.', 'Tier I & Tier II: Quantitative Aptitude, General Intelligence & Reasoning, English Comprehension, General Awareness.', '12th Pass (CHSL) / Graduate (CGL)', 'Tier I (CBT) -> Tier II (CBT + Skill Test)', 'https://ssc.gov.in', 5],
    ['banking', 'Banking (IBPS / SBI)', 'Banking', 'IBPS PO/Clerk, SBI PO/Clerk, and RBI Assistant competitive banking recruitment examinations.', 'Reasoning Ability, Quantitative Aptitude, English Language, General/Financial Awareness, Computer Aptitude.', 'Graduate in any discipline', 'Prelims -> Mains -> Interview (for PO)', 'https://www.ibps.in', 6],
    ['railway', 'Railway (RRB NTPC / Group D)', 'Railway', 'Railway Recruitment Board NTPC, ALP, Technician & Level-1 examinations.', 'Mathematics, General Intelligence & Reasoning, General Awareness & General Science.', '10th / 12th / Graduate (post-dependent)', 'CBT 1 -> CBT 2 -> Skill/Typing/Document Verification', 'https://www.rrbcdg.gov.in', 7],
    ['other-exams', 'Other Competitive Exams', 'Other Exams', 'GATE, UGC-NET, State TET, Defence (CDS/AFCAT) and campus placement aptitude preparation.', 'Core Technical Aptitude, Quantitative Reasoning, Verbal Ability & Research Methodology.', 'Program-specific eligibility', 'Computer Based Objective / Descriptive', 'https://www.ncs.gov.in', 8]
  ];

  for (const cat of examCategories) {
    await conn.query(
      `INSERT IGNORE INTO exam_categories
       (slug, name, short_name, description, syllabus_summary, eligibility, exam_pattern, official_website, display_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      cat
    );
  }

  // Seed Subjects, Materials, Current Affairs, Questions & Mock Tests if none exist
  const [[qCount]] = await conn.query('SELECT COUNT(*) AS cnt FROM exam_questions');
  if (qCount.cnt === 0) {
    const [cats] = await conn.query('SELECT id, slug, name FROM exam_categories');
    const catBySlug = Object.fromEntries(cats.map((c) => [c.slug, c]));

    const subjectDefs = [
      ['tnpsc-group-1', 'Indian Polity & Constitution', ['Preamble & Fundamental Rights', 'Directive Principles', 'Parliament & State Legislature', 'Local Self Government']],
      ['tnpsc-group-1', 'History & Culture of Tamil Nadu', ['Sangam Literature', 'Chola & Pallava Administration', 'Freedom Struggle in TN', 'Social Reform Movements']],
      ['tnpsc-group-2', 'General Tamil & English', ['Grammar & Comprehension', 'Thirukkural & Literature', 'Synonyms & Idioms']],
      ['tnpsc-group-4', 'Aptitude & Mental Ability', ['Percentages & Ratios', 'Time & Work', 'Simple & Compound Interest', 'Number Series']],
      ['upsc', 'Indian Economy & Governance', ['Fiscal & Monetary Policy', 'NITI Aayog & Planning', 'Inclusive Growth', 'International Institutions']],
      ['ssc', 'Quantitative Aptitude', ['Algebra & Geometry', 'Trigonometry', 'Profit & Loss', 'Data Interpretation']],
      ['banking', 'Reasoning & Financial Awareness', ['Syllogism & Seating Arrangement', 'RBI Monetary Tools', 'Banking Terms & Basel Norms']],
      ['railway', 'General Science & GK', ['Physics Laws & Units', 'Chemistry Everyday Applications', 'Indian Railways & Geography']],
      ['other-exams', 'Logical Reasoning & Verbal', ['Critical Reasoning', 'Probability & Permutations', 'Reading Comprehension']]
    ];

    const subjectMap = {};
    for (const [slug, subName, topics] of subjectDefs) {
      const cat = catBySlug[slug];
      if (!cat) continue;
      await conn.query(
        'INSERT IGNORE INTO exam_subjects (category_id, name, description, syllabus_topics) VALUES (?, ?, ?, ?)',
        [cat.id, subName, `Focused preparation module for ${subName}`, JSON.stringify(topics)]
      );
      const [[subRow]] = await conn.query('SELECT id FROM exam_subjects WHERE category_id = ? AND name = ?', [cat.id, subName]);
      subjectMap[`${slug}:${subName}`] = subRow.id;
    }

    // Study materials & PYQs
    const materials = [
      [catBySlug['tnpsc-group-1']?.id, subjectMap['tnpsc-group-1:Indian Polity & Constitution'], 'Fundamental Rights (Articles 12-35) Quick Revision Notes', 'notes', null, 'Article 14 ensures Equality before Law; Article 19 protects Six Freedoms; Article 21 guarantees Right to Life and Personal Liberty; Article 32 provides Constitutional Remedies (Heart and Soul of the Constitution according to Dr. B.R. Ambedkar).'],
      [catBySlug['tnpsc-group-1']?.id, subjectMap['tnpsc-group-1:History & Culture of Tamil Nadu'], 'TNPSC Group 1 Prelims 2024 – Solved Previous Paper Highlights', 'pyq', 2024, 'Covers 2024 Group 1 questions on Sangam polity, Justice Party reforms, Unit-8 Tamil heritage, and Fiscal Responsibility Act.'],
      [catBySlug['tnpsc-group-4']?.id, subjectMap['tnpsc-group-4:Aptitude & Mental Ability'], 'Ratio, Percentage & Simple Interest Formula Sheet', 'notes', null, 'SI = (P * R * T) / 100. Compound Interest A = P(1 + R/100)^n. Successive percentage change = a + b + (ab)/100.'],
      [catBySlug['upsc']?.id, subjectMap['upsc:Indian Economy & Governance'], 'Union Budget & Monetary Policy Committee Framework', 'notes', 2026, 'Monetary Policy Committee (MPC) is a 6-member statutory body under RBI Act 1934 tasked with keeping CPI inflation within 4% +/- 2%.'],
      [catBySlug['ssc']?.id, subjectMap['ssc:Quantitative Aptitude'], 'SSC CGL Tier-1 Geometry & Trigonometry Cheat Sheet', 'guide', null, 'Key identities: sin^2(x) + cos^2(x) = 1; sec^2(x) - tan^2(x) = 1; Angle in a semicircle is 90 degrees; Sum of interior angles = (n-2)*180.'],
      [catBySlug['banking']?.id, subjectMap['banking:Reasoning & Financial Awareness'], 'Banking Awareness: Repo, Reverse Repo, CRR & SLR Explained', 'notes', null, 'Repo rate is the rate at which RBI lends short-term funds to commercial banks against government securities. CRR is maintained in cash with RBI; SLR is kept by banks in liquid assets.'],
      [catBySlug['railway']?.id, subjectMap['railway:General Science & GK'], 'RRB NTPC Previous Year General Science Question Bank', 'pyq', 2023, 'Compilation of high-yield Physics, Chemistry, and Biology MCQs from RRB NTPC CBT-1 and CBT-2 shifts.']
    ];
    for (const [catId, subId, title, type, year, content] of materials) {
      if (catId) {
        await conn.query(
          'INSERT INTO exam_materials (category_id, subject_id, title, material_type, year, content) VALUES (?, ?, ?, ?, ?, ?)',
          [catId, subId || null, title, type, year, content]
        );
      }
    }

    // Current Affairs
    const today = new Date().toISOString().slice(0, 10);
    const affairs = [
      [catBySlug['upsc']?.id, 'Digital Public Infrastructure & Academic Knowledge Networks', 'National initiatives expand open digital libraries and AI-assisted learning portals for higher education institutions.', 'Digital Public Infrastructure (DPI) continues to bridge regional access gaps across universities and public libraries with open standards and multilingual repositories.', today, 'Governance,Education,Technology'],
      [catBySlug['tnpsc-group-1']?.id, 'Tamil Nadu Green Energy & Sustainable Campus Drive', 'State institutions accelerate rooftop solar and smart water conservation targets across colleges.', 'Under the state green campus mission, academic institutions are implementing energy audits and rainwater harvesting infrastructure.', today, 'Tamil Nadu,Environment,Economy'],
      [catBySlug['banking']?.id, 'RBI Monetary Policy Stance & UPI Global Expansion', 'Central bank maintains focus on price stability while cross-border UPI corridors expand.', 'UPI real-time payments settlement volume reached record highs while financial inclusion indices improved across semi-urban centers.', today, 'Economy,Banking,RBI']
    ];
    for (const [catId, title, summary, details, dateStr, tags] of affairs) {
      await conn.query(
        'INSERT INTO exam_current_affairs (category_id, title, summary, details, affair_date, tags) VALUES (?, ?, ?, ?, ?, ?)',
        [catId || null, title, summary, details, dateStr, tags]
      );
    }

    // Exam Questions (multiple across categories, with daily practice & explanations)
    const questions = [
      [catBySlug['tnpsc-group-1']?.id, subjectMap['tnpsc-group-1:Indian Polity & Constitution'], 'Which Article of the Indian Constitution is described by Dr. B.R. Ambedkar as the "Heart and Soul" of the Constitution?', 'Article 14', 'Article 19', 'Article 21', 'Article 32', 'D', 'Article 32 grants the Right to Constitutional Remedies, empowering citizens to move the Supreme Court directly for enforcement of Fundamental Rights.', 'easy', 1, today, 2023],
      [catBySlug['tnpsc-group-1']?.id, subjectMap['tnpsc-group-1:Indian Polity & Constitution'], 'The 73rd Constitutional Amendment Act, 1992 is primarily related to which institution?', 'Municipalities', 'Panchayati Raj Institutions', 'Election Commission', 'Finance Commission', 'B', 'The 73rd Amendment added Part IX and the 11th Schedule to the Constitution, giving constitutional status to Panchayati Raj Institutions.', 'medium', 1, today, 2022],
      [catBySlug['tnpsc-group-1']?.id, subjectMap['tnpsc-group-1:History & Culture of Tamil Nadu'], 'Which ancient Tamil work is famously referred to as "Ulaga Podhu Marai" (Universal Scripture)?', 'Silappathikaram', 'Thirukkural', 'Tolkappiyam', 'Manimekalai', 'B', 'Thirukkural, authored by Thiruvalluvar, consists of 1,330 couplets across Aram, Porul, and Inbam, celebrated universally across cultures.', 'easy', 1, today, 2024],
      [catBySlug['tnpsc-group-2']?.id, subjectMap['tnpsc-group-2:General Tamil & English'], 'In Sangam literature, which ecological landscape (Thinai) represents mountainous regions?', 'Mullai', 'Kurinji', 'Marutham', 'Neithal', 'B', 'Ainthinai classifies landscapes into Kurinji (mountains), Mullai (forests), Marutham (croplands), Neithal (coastal), and Palai (arid).', 'easy', 0, null, 2023],
      [catBySlug['tnpsc-group-4']?.id, subjectMap['tnpsc-group-4:Aptitude & Mental Ability'], 'If 12 workers can complete a library cataloging job in 15 days, how many days will 18 workers take working at the same rate?', '8 days', '10 days', '12 days', '9 days', 'B', 'Using inverse proportion M1 * D1 = M2 * D2: 12 * 15 = 18 * D2 => D2 = 180 / 18 = 10 days.', 'easy', 1, today, 2024],
      [catBySlug['tnpsc-group-4']?.id, subjectMap['tnpsc-group-4:Aptitude & Mental Ability'], 'Find the simple interest on ₹8,000 at 7.5% per annum for 2 years.', '₹1,000', '₹1,200', '₹1,500', '₹900', 'B', 'SI = (P * R * T) / 100 = (8000 * 7.5 * 2) / 100 = ₹1,200.', 'easy', 0, null, 2023],
      [catBySlug['upsc']?.id, subjectMap['upsc:Indian Economy & Governance'], 'Which body determines the policy repo rate in India under the flexible inflation targeting framework?', 'Ministry of Finance', 'SEBI Board', 'Monetary Policy Committee (MPC)', 'NITI Aayog', 'C', 'The 6-member Monetary Policy Committee (MPC), chaired by the RBI Governor, sets the policy repo rate to target CPI inflation at 4% +/- 2%.', 'medium', 1, today, 2024],
      [catBySlug['upsc']?.id, subjectMap['upsc:Indian Economy & Governance'], 'With reference to the Constitution of India, Money Bills can be introduced in which House?', 'Either Lok Sabha or Rajya Sabha', 'Lok Sabha only', 'Rajya Sabha only', 'Joint Sitting only', 'B', 'Under Article 109 and 110, a Money Bill can only be introduced in the Lok Sabha with prior recommendation of the President.', 'medium', 0, null, 2021],
      [catBySlug['ssc']?.id, subjectMap['ssc:Quantitative Aptitude'], 'A trader marks an item 25% above cost price and offers a 20% discount. What is the net profit or loss percentage?', '5% profit', '5% loss', 'No profit, no loss', '2.5% profit', 'C', 'Using successive percentage formula: +25 - 20 + (25 * -20)/100 = 5 - 5 = 0% (No profit, no loss).', 'medium', 1, today, 2023],
      [catBySlug['ssc']?.id, subjectMap['ssc:Quantitative Aptitude'], 'If x + 1/x = 4, what is the value of x^2 + 1/x^2?', '14', '16', '18', '12', 'A', 'Squaring both sides: (x + 1/x)^2 = x^2 + 1/x^2 + 2 = 16 => x^2 + 1/x^2 = 16 - 2 = 14.', 'easy', 0, null, 2022],
      [catBySlug['banking']?.id, subjectMap['banking:Reasoning & Financial Awareness'], 'What does "SLR" stand for in Indian banking regulations?', 'Standard Lending Ratio', 'Statutory Liquidity Ratio', 'Systemic Leverage Reserve', 'Savings Linked Rate', 'B', 'Statutory Liquidity Ratio (SLR) is the minimum percentage of deposits that commercial banks must maintain in liquid assets like cash, gold, or approved securities.', 'easy', 1, today, 2024],
      [catBySlug['banking']?.id, subjectMap['banking:Reasoning & Financial Awareness'], 'Which organization operates the Unified Payments Interface (UPI) in India?', 'SIDBI', 'NABARD', 'NPCI', 'IRDAI', 'C', 'National Payments Corporation of India (NPCI) developed and operates UPI.', 'easy', 0, null, 2023],
      [catBySlug['railway']?.id, subjectMap['railway:General Science & GK'], 'What is the SI unit of electric current?', 'Volt', 'Ohm', 'Ampere', 'Watt', 'C', 'Ampere (A) is the SI base unit of electric current; Volt measures potential difference, Ohm measures resistance, and Watt measures power.', 'easy', 1, today, 2023],
      [catBySlug['railway']?.id, subjectMap['railway:General Science & GK'], 'Which gas is predominantly used in the Haber process along with Hydrogen to synthesize Ammonia?', 'Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Argon', 'B', 'The Haber-Bosch process combines atmospheric Nitrogen (N2) with Hydrogen (H2) over an iron catalyst to produce Ammonia (NH3).', 'medium', 0, null, 2022],
      [catBySlug['other-exams']?.id, subjectMap['other-exams:Logical Reasoning & Verbal'], 'If all books in Shelf A are digital and some digital resources are open-access, which conclusion definitely follows?', 'All books in Shelf A are open-access', 'Some open-access resources are digital', 'No book in Shelf A is open-access', 'All digital resources are in Shelf A', 'B', '"Some digital resources are open-access" converts directly to "Some open-access resources are digital".', 'medium', 1, today, 2024]
    ];

    for (const q of questions) {
      if (q[0]) {
        await conn.query(
          `INSERT INTO exam_questions
           (category_id, subject_id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty, is_daily_practice, practice_date, year)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          q
        );
      }
    }

    // Create sample mock tests per category
    const mockDefs = [
      ['tnpsc-group-1', 'TNPSC Group 1 Prelims Mini Mock Test', 'Timed practice test covering Polity & TN History/Culture.', 15, 3, 40],
      ['tnpsc-group-4', 'TNPSC Group 4 Aptitude Speed Test', 'Quick timed test on Mental Ability & Quantitative Aptitude.', 10, 2, 40],
      ['upsc', 'UPSC Prelims GS Economy & Polity Test', 'Concept-check timed mock exam with detailed explanations.', 15, 2, 40],
      ['ssc', 'SSC Quantitative Aptitude Timed Mock', 'High-speed quantitative test for Tier-1 preparation.', 10, 2, 40],
      ['banking', 'Banking & Financial Awareness Mock Test', 'RBI policy, UPI & banking fundamentals assessment.', 10, 2, 40],
      ['railway', 'RRB NTPC General Science Timed Test', 'Physics and Chemistry fundamentals timed evaluation.', 10, 2, 40]
    ];
    for (const [slug, title, desc, dur, count, passPct] of mockDefs) {
      const cat = catBySlug[slug];
      if (cat) {
        await conn.query(
          'INSERT INTO exam_mock_tests (category_id, title, description, duration_minutes, total_questions, passing_percentage) VALUES (?, ?, ?, ?, ?, ?)',
          [cat.id, title, desc, dur, count, passPct]
        );
      }
    }
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Migration failed:', err);
      process.exit(1);
    });
}

module.exports = { runMigrations };
