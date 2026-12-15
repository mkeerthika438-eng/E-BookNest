const pdfParse = require('pdf-parse');
const pool = require('../config/db');

/**
 * Extracts text from a PDF buffer and indexes searchable chunks in `pdf_chunks`
 * for RAG-grounded AI Chatbot responses with page & source attribution.
 */
async function indexPdfBuffer({ bookId = null, materialId = null, sourceTitle, buffer }) {
  if (!buffer || !Buffer.isBuffer(buffer)) return { pages: 0, chunks: 0 };

  const pageTexts = [];
  const options = {
    pagerender: async (pageData) => {
      const textContent = await pageData.getTextContent();
      const pageText = textContent.items.map((item) => item.str).join(' ').replace(/\s+/g, ' ').trim();
      pageTexts.push(pageText);
      return pageText;
    }
  };

  let parsed;
  try {
    parsed = await pdfParse(buffer, options);
  } catch (err) {
    console.warn('PDF parse warning:', err.message);
    return { pages: 0, chunks: 0 };
  }

  const numPages = parsed.numpages || pageTexts.length || 1;

  // Clear previous chunks for this book/material so updates replace cleanly
  if (bookId) {
    await pool.query('DELETE FROM pdf_chunks WHERE book_id = ?', [bookId]);
    await pool.query('UPDATE books SET total_pages = ? WHERE id = ?', [numPages, bookId]);
  }
  if (materialId) {
    await pool.query('DELETE FROM pdf_chunks WHERE material_id = ?', [materialId]);
  }

  const chunkSize = 900;
  const overlap = 150;
  let chunkIndex = 0;
  const rowsToInsert = [];

  for (let p = 0; p < pageTexts.length; p++) {
    const text = pageTexts[p];
    if (!text) continue;
    const pageNumber = p + 1;
    let start = 0;
    while (start < text.length) {
      const slice = text.slice(start, start + chunkSize).trim();
      if (slice.length > 30) {
        rowsToInsert.push([bookId, materialId, sourceTitle, pageNumber, chunkIndex++, slice]);
      }
      if (start + chunkSize >= text.length) break;
      start += chunkSize - overlap;
    }
  }

  if (rowsToInsert.length > 0) {
    const batchSize = 100;
    for (let i = 0; i < rowsToInsert.length; i += batchSize) {
      const batch = rowsToInsert.slice(i, i + batchSize);
      await pool.query(
        'INSERT INTO pdf_chunks (book_id, material_id, source_title, page_number, chunk_index, content) VALUES ?',
        [batch]
      );
    }
  }

  return { pages: numPages, chunks: rowsToInsert.length };
}

/**
 * Retrieves top relevant PDF chunks using MySQL FULLTEXT + keyword fallback.
 */
async function retrieveRelevantChunks(queryText, limit = 5) {
  const cleaned = String(queryText || '')
    .replace(/[^\w\s]/g, ' ')
    .trim();
  if (!cleaned) return [];

  const tokens = cleaned
    .split(/\s+/)
    .filter((w) => w.length >= 3)
    .slice(0, 8);
  if (tokens.length === 0) return [];

  try {
    const [fulltextRows] = await pool.query(
      `SELECT pc.id, pc.book_id, pc.material_id, pc.source_title, pc.page_number, pc.content,
              b.book_id AS book_code,
              MATCH(pc.content) AGAINST(? IN NATURAL LANGUAGE MODE) AS relevance
       FROM pdf_chunks pc
       LEFT JOIN books b ON b.id = pc.book_id
       WHERE MATCH(pc.content) AGAINST(? IN NATURAL LANGUAGE MODE)
       ORDER BY relevance DESC
       LIMIT ?`,
      [tokens.join(' '), tokens.join(' '), limit]
    );
    if (fulltextRows.length > 0) return fulltextRows;
  } catch {
    // Fallback to LIKE if fulltext query fails on short words
  }

  const likeConditions = tokens.slice(0, 4).map(() => 'pc.content LIKE ?');
  const likeParams = tokens.slice(0, 4).map((t) => `%${t}%`);
  const [likeRows] = await pool.query(
    `SELECT pc.id, pc.book_id, pc.material_id, pc.source_title, pc.page_number, pc.content,
            b.book_id AS book_code
     FROM pdf_chunks pc
     LEFT JOIN books b ON b.id = pc.book_id
     WHERE ${likeConditions.join(' OR ')}
     LIMIT ?`,
    [...likeParams, limit]
  );
  return likeRows;
}

module.exports = { indexPdfBuffer, retrieveRelevantChunks };
