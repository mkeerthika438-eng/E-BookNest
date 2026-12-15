const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/userController');
const { authenticate, requireAdmin, requireStaff } = require('../middleware/auth');

router.get('/', authenticate, requireStaff, ctrl.getAllUsers);
router.post('/', authenticate, requireStaff, ctrl.createUser);
router.put('/:id', authenticate, requireStaff, ctrl.updateUser);
router.post('/run-reminders', authenticate, requireAdmin, ctrl.runRemindersNow);

module.exports = router;
