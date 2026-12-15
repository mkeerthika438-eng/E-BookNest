const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/seatController');
const { authenticate } = require('../middleware/auth');

router.get('/', ctrl.getSeats);
router.post('/reserve', authenticate, ctrl.reserveSeat);
router.get('/my', authenticate, ctrl.getMySeatReservations);
router.put('/reservations/:id/cancel', authenticate, ctrl.cancelSeatReservation);

module.exports = router;
