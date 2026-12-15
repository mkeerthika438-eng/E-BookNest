const express = require('express');
const router = express.Router();
const multer = require('multer');
const ctrl = require('../controllers/bookController');
const { authenticate, optionalAuth, requireStaff } = require('../middleware/auth');

const uploadFields = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 }
}).fields([
  { name: 'cover', maxCount: 1 },
  { name: 'ebook', maxCount: 1 }
]);

router.get('/', ctrl.getBooks);
router.get('/categories/list', ctrl.getCategories);
router.get('/search/suggestions', ctrl.getSearchSuggestions);
router.get('/qr/:bookId', ctrl.getByQr);
router.post('/generate-qrs', authenticate, requireStaff, ctrl.generateMissingQrs);

router.get('/:id/bookmarks', authenticate, ctrl.getBookmarks);
router.post('/:id/bookmarks', authenticate, ctrl.addBookmark);
router.delete('/:id/bookmarks/:bmId', authenticate, ctrl.deleteBookmark);

router.get('/:id', optionalAuth, ctrl.getBookById);
router.post('/', authenticate, requireStaff, uploadFields, ctrl.createBook);
router.put('/:id', authenticate, requireStaff, uploadFields, ctrl.updateBook);
router.delete('/:id', authenticate, requireStaff, ctrl.deleteBook);

module.exports = router;
