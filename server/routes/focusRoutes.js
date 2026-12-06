const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { asyncHandler } = require('../middleware/errorHandler');
const FocusSession = require('../models/FocusSession');

router.use(protect);

/**
 * @route   POST /api/focus/sessions
 * @desc    Record a finished focus (pomodoro) session
 * @access  Private
 */
router.post(
    '/sessions',
    [
        body('durationMinutes').isInt({ min: 1, max: 240 }).withMessage('durationMinutes must be 1-240').toInt(),
        body('startedAt').isISO8601({ strict: true }).withMessage('startedAt must be an ISO date-time'),
        body('taskId').optional({ values: 'null' }).isInt({ min: 1 }).withMessage('Invalid task id').toInt(),
    ],
    validate,
    asyncHandler(async (req, res) => {
        const startedAt = new Date(req.body.startedAt);
        if (startedAt.getTime() > Date.now() + 60 * 1000) {
            return res.status(400).json({ success: false, message: 'startedAt cannot be in the future' });
        }
        const session = await FocusSession.create(req.user.id, {
            taskId: req.body.taskId ?? null,
            startedAt,
            durationMinutes: req.body.durationMinutes,
        });
        if (!session) {
            return res.status(404).json({ success: false, message: 'Task not found' });
        }
        res.status(201).json({ success: true, data: { session } });
    })
);

/**
 * @route   GET /api/focus/stats
 * @desc    Focus minutes today / this week and top tasks
 * @access  Private
 */
router.get(
    '/stats',
    asyncHandler(async (req, res) => {
        const stats = await FocusSession.getStats(req.user.id, req.user.timezone);
        res.json({ success: true, data: { stats } });
    })
);

module.exports = router;
