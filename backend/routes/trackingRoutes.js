const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/trackingController');
const { authenticate, requireStaff, requireAdmin } = require('../middleware/auth');

router.get('/student', authenticate, ctrl.studentTracking);
router.get('/librarian', authenticate, requireStaff, ctrl.librarianTracking);
router.get('/admin', authenticate, requireAdmin, ctrl.adminTracking);

module.exports = router;
