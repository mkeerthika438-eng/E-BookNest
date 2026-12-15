const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/dashboardController');
const { authenticate, requireStaff } = require('../middleware/auth');

router.get('/user', authenticate, ctrl.userDashboard);
router.get('/admin', authenticate, requireStaff, ctrl.adminDashboard);

module.exports = router;
