const pool = require('../config/db');
const { retrieveRelevantChunks } = require('../utils/pdfRag');

async function callExternalLlm({ systemPrompt, messages }) {
  const provider = (process.env.AI_PROVIDER || 'auto').toLowerCase();
  const geminiKey = process.env.GEMINI_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;

  // 1. Gemini API
  if ((provider === 'gemini' || provider === 'auto') && geminiKey) {
    const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`;
    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.message }]
    }));
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.35, maxOutputTokens: 700 }
      })
    });
    if (resp.ok) {
      const json = await resp.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return { text, provider: 'gemini' };
    }
  }

  // 2. OpenAI API
  if ((provider === 'openai' || provider === 'auto') && openaiKey) {
    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openaiKey}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.35,
        max_tokens: 700,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages.map((m) => ({ role: m.role, content: m.message }))
        ]
      })
    });
    if (resp.ok) {
      const json = await resp.json();
      const text = json?.choices?.[0]?.message?.content;
      if (text) return { text, provider: 'openai' };
    }
  }

  // 3. Groq API
  if ((provider === 'groq' || provider === 'auto') && groqKey) {
    const model = process.env.GROQ_MODEL || 'llama-3.1-8b-instant';
    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.35,
        max_tokens: 700,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages.map((m) => ({ role: m.role, content: m.message }))
        ]
      })
    });
    if (resp.ok) {
      const json = await resp.json();
      const text = json?.choices?.[0]?.message?.content;
      if (text) return { text, provider: 'groq' };
    }
  }

  return null;
}

function buildGroundedFallback({ query, books, institution, pdfChunks, examItems, userContext }) {
  const qLower = query.toLowerCase();
  const lines = [];

  if (pdfChunks.length > 0) {
    lines.push('**From uploaded PDF library documents:**');
    pdfChunks.slice(0, 3).forEach((c) => {
      lines.push(`• **${c.source_title}** (Page ${c.page_number}): "${c.content.slice(0, 260)}..."`);
    });
    lines.push('');
  }

  if (books.length > 0) {
    lines.push(`**Matching books in ${institution?.institution_name || 'E-BookNest'}:**`);
    books.slice(0, 5).forEach((b) => {
      const avail = b.available_copies > 0 ? `${b.available_copies}/${b.total_copies} available` : 'Out of stock (reservable)';
      const ebookTag = b.ebook_file ? ' • E-Book Available' : '';
      lines.push(`• **${b.title}** (${b.book_id}) by ${b.author} — *${b.category}* — ${avail}${ebookTag}`);
    });
    lines.push('');
  }

  if (/rule|timing|hour|fine|borrow|renew|limit/.test(qLower) && institution) {
    lines.push(`**Library Rules & Timings (${institution.institution_name}):**`);
    lines.push(`• Hours: ${institution.library_hours}`);
    lines.push(`• Borrow duration: ${institution.max_borrow_days} days | Max renewals: ${institution.max_renewals} (${institution.renewal_days} days each)`);
    lines.push(`• Late fine: ₹${institution.fine_per_day}/day | Limits: ${institution.max_books_student} books (Student), ${institution.max_books_faculty} books (Faculty)`);
    lines.push('');
  }

  if (userContext && /my |borrow|due|fine|status|account|exam|score/.test(qLower)) {
    lines.push('**Your Account Summary:**');
    lines.push(`• Role: ${userContext.role} | Active Borrowings: ${userContext.activeBorrowings} | Unpaid Fines: ₹${userContext.unpaidFines}`);
    if (userContext.dueBooks?.length > 0) {
      userContext.dueBooks.forEach((d) => lines.push(`  - "${d.title}" due on ${d.due_date}`));
    }
    lines.push('');
  }

  if (examItems.length > 0) {
    lines.push('**Government Exam Preparation Resources:**');
    examItems.slice(0, 4).forEach((e) => {
      lines.push(`• **${e.name}**: ${e.exam_pattern || e.description}`);
    });
    lines.push('');
  }

  if (lines.length === 0) {
    lines.push(`I searched the ${institution?.institution_name || 'E-BookNest'} catalog and knowledge base for "${query}".`);
    lines.push('Try asking me about specific book titles or topics (e.g., "Do you have Clean Code or DBMS books?"), library rules/fines, TNPSC/UPSC/SSC/Banking exam prep, or questions from uploaded e-book PDFs!');
  }

  return lines.join('\n');
}

// POST /api/ai/chat
exports.chat = async (req, res) => {
  try {
    const { message, session_id = 'default' } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: 'Message cannot be empty.' });
    }
    const query = message.trim();

    // 1. Institution rules & timings
    const [[institution]] = await pool.query('SELECT * FROM institution_settings WHERE id = 1');

    // 2. Search live MySQL book catalog using keywords
    const tokens = query
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !['the', 'and', 'for', 'are', 'you', 'have', 'book', 'books', 'about', 'what', 'which', 'how', 'can', 'find', 'tell'].includes(w.toLowerCase()))
      .slice(0, 5);

    let matchedBooks = [];
    if (tokens.length > 0) {
      const conds = tokens.map(() => '(title LIKE ? OR author LIKE ? OR category LIKE ? OR description LIKE ? OR book_id LIKE ?)');
      const params = tokens.flatMap((t) => [`%${t}%`, `%${t}%`, `%${t}%`, `%${t}%`, `%${t}%`]);
      const [rows] = await pool.query(
        `SELECT id, book_id, title, author, category, available_copies, total_copies, ebook_file, shelf_location
         FROM books WHERE ${conds.join(' OR ')} LIMIT 6`,
        params
      );
      matchedBooks = rows;
    } else {
      const [rows] = await pool.query(
        'SELECT id, book_id, title, author, category, available_copies, total_copies, ebook_file FROM books ORDER BY created_at DESC LIMIT 5'
      );
      matchedBooks = rows;
    }

    // 3. RAG search over uploaded PDFs
    const pdfChunks = await retrieveRelevantChunks(query, 4);

    // 4. Exam Prep context
    const [examCats] = await pool.query('SELECT slug, name, description, exam_pattern, eligibility FROM exam_categories ORDER BY display_order ASC');
    const examItems = /exam|tnpsc|upsc|ssc|bank|railway|mock|syllabus|quiz|affairs/i.test(query)
      ? examCats.filter((e) => query.toLowerCase().includes(e.name.toLowerCase().split(' ')[0]) || /exam|mock|syllabus|quiz/i.test(query))
      : [];

    // 5. Role & user-scoped context (never leaks other users' data)
    let userContext = null;
    if (req.user?.id) {
      const [dueBooks] = await pool.query(
        "SELECT b.title, br.due_date, br.status FROM borrowings br JOIN books b ON b.id = br.book_id WHERE br.user_id = ? AND br.status IN ('active', 'overdue')",
        [req.user.id]
      );
      const [[fineRow]] = await pool.query(
        'SELECT COALESCE(SUM(CASE WHEN fine_paid = FALSE THEN fine_amount ELSE 0 END), 0) AS unpaid FROM borrowings WHERE user_id = ?',
        [req.user.id]
      );
      userContext = {
        name: req.user.name,
        role: req.user.role,
        activeBorrowings: dueBooks.length,
        unpaidFines: Number(fineRow?.unpaid || 0).toFixed(2),
        dueBooks
      };
    }

    // Load recent conversation history for session
    const [prevMsgs] = await pool.query(
      'SELECT role, message FROM chat_history WHERE session_id = ? ORDER BY id DESC LIMIT 6',
      [session_id]
    );
    const history = prevMsgs.reverse();

    const systemPrompt = `You are NestAI, the smart assistant for "${institution?.institution_name || 'E-BookNest Institutional Library'}".
Be concise, accurate, helpful, and strictly grounded in the provided database context.
Never invent book availability or user records. Cite PDF sources by title and page number when answering from PDF excerpts.

Library Rules & Timings:
- Hours: ${institution?.library_hours}
- Borrow Limit: ${institution?.max_books_student} (Student), ${institution?.max_books_faculty} (Faculty) for ${institution?.max_borrow_days} days; Max ${institution?.max_renewals} renewals; Fine ₹${institution?.fine_per_day}/day.

Current User Context: ${userContext ? JSON.stringify(userContext) : 'Guest visitor (not signed in)'}

Matching Library Books:
${matchedBooks.map((b) => `- [${b.book_id}] "${b.title}" by ${b.author} (${b.category}) | Available: ${b.available_copies}/${b.total_copies} | E-book: ${b.ebook_file ? 'Yes' : 'No'}`).join('\n') || 'None matched directly.'}

Uploaded PDF Excerpts (RAG):
${pdfChunks.map((c) => `- Source: "${c.source_title}" (Page ${c.page_number}): ${c.content}`).join('\n') || 'No matching PDF excerpts.'}

Exam Categories Available:
${examCats.map((e) => `- ${e.name}: ${e.exam_pattern}`).join('\n')}`;

    let replyText = null;
    let usedProvider = 'database-grounded';
    try {
      const llmRes = await callExternalLlm({
        systemPrompt,
        messages: [...history, { role: 'user', message: query }]
      });
      if (llmRes?.text) {
        replyText = llmRes.text;
        usedProvider = llmRes.provider;
      }
    } catch (llmErr) {
      console.warn('External LLM call fell back to DB-grounded response:', llmErr.message);
    }

    if (!replyText) {
      replyText = buildGroundedFallback({
        query,
        books: matchedBooks,
        institution,
        pdfChunks,
        examItems,
        userContext
      });
    }

    const sources = [
      ...pdfChunks.map((c) => ({
        type: 'pdf',
        title: c.source_title,
        page: c.page_number,
        book_code: c.book_code || null
      })),
      ...matchedBooks.slice(0, 3).map((b) => ({
        type: 'book',
        title: b.title,
        book_code: b.book_id,
        available: `${b.available_copies}/${b.total_copies}`
      }))
    ];

    // Persist chat messages
    await pool.query(
      'INSERT INTO chat_history (user_id, session_id, role, message) VALUES (?, ?, ?, ?)',
      [req.user?.id || null, session_id, 'user', query]
    );
    await pool.query(
      'INSERT INTO chat_history (user_id, session_id, role, message, sources) VALUES (?, ?, ?, ?, ?)',
      [req.user?.id || null, session_id, 'assistant', replyText, JSON.stringify(sources)]
    );

    res.json({
      success: true,
      reply: replyText,
      provider: usedProvider,
      sources,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'AI Assistant could not process your request right now.' });
  }
};

exports.getHistory = async (req, res) => {
  try {
    const sessionId = req.query.session_id || 'default';
    const [rows] = await pool.query(
      'SELECT id, role, message, sources, created_at FROM chat_history WHERE session_id = ? ORDER BY id ASC LIMIT 50',
      [sessionId]
    );
    res.json({ success: true, history: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error loading chat history.' });
  }
};
