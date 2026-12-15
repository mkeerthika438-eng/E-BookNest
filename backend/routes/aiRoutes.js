const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/aiController');
const { optionalAuth } = require('../middleware/auth');

router.post('/chat', optionalAuth, ctrl.chat);
router.get('/history', optionalAuth, ctrl.getHistory);

module.exports = router;
