const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/reservationController');
const { authenticate, requireStaff } = require('../middleware/auth');

router.post('/', authenticate, ctrl.createReservation);
router.get('/my', authenticate, ctrl.getMyReservations);
router.get('/', authenticate, requireStaff, ctrl.getAllReservations);
router.put('/:id/cancel', authenticate, ctrl.cancelReservation);

module.exports = router;
