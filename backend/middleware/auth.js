const jwt = require('jsonwebtoken');

function normalizeRole(role) {
  if (role === 'admin') return 'super_admin';
  return role;
}

function isAdminRole(role) {
  return role === 'admin' || role === 'super_admin';
}

function isStaffRole(role) {
  return isAdminRole(role) || role === 'librarian';
}

// Verifies the JWT and attaches { id, role, normalizedRole, name } to req.user
function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Unauthorized. Please log in.' });
  }
  const token = header.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      ...decoded,
      normalizedRole: normalizeRole(decoded.role)
    };
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Session expired. Please log in again.' });
  }
}

// Optional auth for public routes that personalize results when signed in
function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.split(' ')[1];
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = {
        ...decoded,
        normalizedRole: normalizeRole(decoded.role)
      };
    } catch {
      req.user = null;
    }
  } else {
    req.user = null;
  }
  next();
}

// Restricts route to Super Admin / Institution Admin
function requireAdmin(req, res, next) {
  if (!req.user || !isAdminRole(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Institution Admin access required.' });
  }
  next();
}

// Restricts route to Library Staff (Super Admin / Admin / Librarian)
function requireStaff(req, res, next) {
  if (!req.user || !isStaffRole(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Librarian or Admin access required.' });
  }
  next();
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized. Please log in.' });
    }
    const expanded = new Set(roles);
    if (expanded.has('super_admin')) expanded.add('admin');
    if (expanded.has('admin')) expanded.add('super_admin');
    if (!expanded.has(req.user.role)) {
      return res.status(403).json({ success: false, message: 'You do not have permission to perform this action.' });
    }
    next();
  };
}

module.exports = {
  authenticate,
  optionalAuth,
  requireAdmin,
  requireStaff,
  requireRoles,
  normalizeRole,
  isAdminRole,
  isStaffRole
};
