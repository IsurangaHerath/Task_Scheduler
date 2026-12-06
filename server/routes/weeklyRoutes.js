const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const weeklyController = require('../controllers/weeklyController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

router.use(protect);

const idParam = param('id').isInt({ min: 1 }).withMessage('Invalid task id').toInt();
const nameBody = body('name')
    .isString().withMessage('Task name is required')
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 }).withMessage('Task name must be 1-100 characters');
const weekStartRule = (location) =>
    location('weekStart')
        .optional({ values: 'falsy' })
        .isISO8601({ strict: true }).withMessage('weekStart must be a date (YYYY-MM-DD)');

router.get('/tasks', weeklyController.getAllTasks);
router.get('/tasks-with-completions', [weekStartRule(query)], validate, weeklyController.getTasksWithCompletions);
router.get('/progress', [weekStartRule(query)], validate, weeklyController.getWeeklyProgress);
router.post('/tasks', [nameBody], validate, weeklyController.createTask);
router.put(
    '/tasks/:id',
    [
        idParam,
        body('name')
            .optional()
            .isString().withMessage('Task name must be text')
            .bail()
            .trim()
            .isLength({ min: 1, max: 100 }).withMessage('Task name must be 1-100 characters'),
    ],
    validate,
    weeklyController.updateTask
);
router.delete('/tasks/:id', [idParam], validate, weeklyController.deleteTask);
router.post(
    '/tasks/:id/toggle',
    [
        idParam,
        body('dayOfWeek').isInt({ min: 0, max: 6 }).withMessage('Valid day of week (0-6) is required').toInt(),
        weekStartRule(body),
    ],
    validate,
    weeklyController.toggleCompletion
);

module.exports = router;
