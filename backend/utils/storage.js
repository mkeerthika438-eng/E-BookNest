const path = require('path');
const fs = require('fs');
const pool = require('../config/db');

const UPLOAD_ROOT = path.join(__dirname, '..', 'uploads');

function getMimeType(filePath, fallback = 'application/octet-stream') {
  const ext = path.extname(filePath).toLowerCase();
  const map = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.pdf': 'application/pdf',
    '.txt': 'text/plain',
    '.json': 'application/json'
  };
  return map[ext] || fallback;
}

/**
 * Persist a buffer both on local disk (if writable) and in MySQL `stored_files`
 * so uploaded covers, PDFs, and QR codes survive ephemeral container restarts
 * or serverless environments.
 */
async function saveUploadedFile({ relativeUrl, buffer, originalName, mimeType }) {
  const cleanKey = relativeUrl.replace(/^\/+/, ''); // e.g. uploads/covers/123.png
  const resolvedMime = mimeType || getMimeType(cleanKey);

  // Try writing to disk (best-effort; serverless /tmp or read-only FS won't fail the upload)
  try {
    const absPath = path.join(__dirname, '..', cleanKey);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    if (!fs.existsSync(absPath)) {
      fs.writeFileSync(absPath, buffer);
    }
  } catch (err) {
    console.warn('Disk write skipped (ephemeral/read-only FS):', err.message);
  }

  // Persist in MySQL stored_files
  await pool.query(
    `INSERT INTO stored_files (file_key, original_name, mime_type, file_size, data)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE original_name = VALUES(original_name), mime_type = VALUES(mime_type), file_size = VALUES(file_size), data = VALUES(data)`,
    [cleanKey, originalName || path.basename(cleanKey), resolvedMime, buffer.length, buffer]
  );

  return `/${cleanKey}`;
}

/**
 * Express middleware fallback for `/uploads/*` when a file isn't present on local disk.
 * Supports HTTP Range requests so PDF readers and browsers stream cleanly.
 */
async function serveStoredFileFallback(req, res, next) {
  try {
    const cleanKey = `uploads${req.path}`.replace(/^\/+/, '');
    const [rows] = await pool.query(
      'SELECT mime_type, file_size, data FROM stored_files WHERE file_key = ? LIMIT 1',
      [cleanKey]
    );
    if (rows.length === 0) return next();

    const file = rows[0];
    const buffer = Buffer.isBuffer(file.data) ? file.data : Buffer.from(file.data);
    const total = buffer.length;

    res.setHeader('Content-Type', file.mime_type || getMimeType(cleanKey));
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    const range = req.headers.range;
    if (range) {
      const match = /bytes=(\d+)-(\d*)/.exec(range);
      if (match) {
        const start = parseInt(match[1], 10);
        const end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
        if (start >= total || start > end) {
          return res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        }
        const chunk = buffer.subarray(start, end + 1);
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', chunk.length);
        return res.send(chunk);
      }
    }

    res.setHeader('Content-Length', total);
    return res.send(buffer);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  UPLOAD_ROOT,
  getMimeType,
  saveUploadedFile,
  serveStoredFileFallback
};
