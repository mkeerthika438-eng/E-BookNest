const pool = require('../config/db');

/**
 * Records an immutable audit trail entry for admin/librarian/student/faculty process tracking.
 */
async function logActivity({ userId = null, actorRole = null, action, entityType = null, entityId = null, details = null, ipAddress = null }) {
  try {
    await pool.query(
      `INSERT INTO activity_logs (user_id, actor_role, action, entity_type, entity_id, details, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        actorRole,
        action,
        entityType,
        entityId ? String(entityId) : null,
        details ? JSON.stringify(details) : null,
        ipAddress
      ]
    );
  } catch (err) {
    console.error('Activity log error:', err.message);
  }
}

module.exports = { logActivity };
