const express = require('express');
const router = express.Router();
const multer = require('multer');
const ctrl = require('../controllers/examController');
const { authenticate, optionalAuth, requireStaff } = require('../middleware/auth');

const uploadPdf = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } }).single('file');

router.get('/categories', optionalAuth, ctrl.getCategories);
router.get('/categories/:slug', optionalAuth, ctrl.getCategoryDetail);
router.get('/daily-practice', ctrl.getDailyPractice);
router.post('/practice/check', ctrl.checkPracticeAnswer);

router.post('/mock-tests/:testId/start', authenticate, ctrl.startMockTest);
router.post('/custom-quiz/start', authenticate, ctrl.startCustomQuiz);
router.post('/attempts/:attemptId/submit', authenticate, ctrl.submitAttempt);
router.get('/my-progress', authenticate, ctrl.getMyProgress);

router.post('/saved-questions', authenticate, ctrl.saveQuestion);
router.delete('/saved-questions/:questionId', authenticate, ctrl.unsaveQuestion);

// Staff CRUD
router.post('/subjects', authenticate, requireStaff, ctrl.createSubject);
router.post('/materials', authenticate, requireStaff, uploadPdf, ctrl.createMaterial);
router.delete('/materials/:id', authenticate, requireStaff, ctrl.deleteMaterial);
router.post('/current-affairs', authenticate, requireStaff, ctrl.createCurrentAffair);
router.post('/questions', authenticate, requireStaff, ctrl.createQuestion);
router.delete('/questions/:id', authenticate, requireStaff, ctrl.deleteQuestion);
router.post('/mock-tests', authenticate, requireStaff, ctrl.createMockTest);

module.exports = router;
