const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/feedbackController');
const { authenticate, optionalAuth, requireStaff } = require('../middleware/auth');

router.post('/', optionalAuth, ctrl.createTicket);
router.get('/my', authenticate, ctrl.getMyTickets);
router.get('/', authenticate, requireStaff, ctrl.getAllTickets);
router.put('/:id', authenticate, requireStaff, ctrl.respondTicket);

module.exports = router;
