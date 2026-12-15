const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/institutionController');
const { authenticate, requireAdmin, requireStaff } = require('../middleware/auth');

router.get('/', ctrl.getInstitutionOverview);
router.put('/', authenticate, requireAdmin, ctrl.updateInstitution);

router.post('/departments', authenticate, requireAdmin, ctrl.createDepartment);
router.delete('/departments/:id', authenticate, requireAdmin, ctrl.deleteDepartment);

router.post('/courses', authenticate, requireAdmin, ctrl.createCourse);
router.delete('/courses/:id', authenticate, requireAdmin, ctrl.deleteCourse);

router.post('/announcements', authenticate, requireStaff, ctrl.createAnnouncement);
router.delete('/announcements/:id', authenticate, requireStaff, ctrl.deleteAnnouncement);

module.exports = router;
