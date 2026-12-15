const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/borrowingController');
const { authenticate, requireStaff } = require('../middleware/auth');

router.post('/', authenticate, ctrl.createBorrowing);
router.get('/my', authenticate, ctrl.getMyBorrowings);
router.get('/', authenticate, requireStaff, ctrl.getAllBorrowings);
router.put('/:id/approve', authenticate, requireStaff, ctrl.approveBorrowing);
router.put('/:id/reject', authenticate, requireStaff, ctrl.rejectBorrowing);
router.put('/:id/return', authenticate, ctrl.returnBorrowing);
router.put('/:id/pay-fine', authenticate, requireStaff, ctrl.payFine);

module.exports = router;
