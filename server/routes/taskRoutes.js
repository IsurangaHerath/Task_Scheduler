const express = require('express');
const router = express.Router();
const { body, param } = require('express-validator');

// Numeric task id in the URL (rejects e.g. /api/tasks/abc with 400 instead of a DB error)
const idParam = param('id').isInt({ min: 1 }).withMessage('Invalid task id').toInt();
// Tags, checklist items and repeat rules (create + update)
const extraFieldRules = [
    body('tags').optional().isArray({ max: 10 }).withMessage('tags must be an array of up to 10 labels'),
    body('tags.*').optional().isString().withMessage('Each tag must be text').bail()
        .trim().isLength({ min: 1, max: 30 }).withMessage('Tags must be 1-30 characters'),
    body('subtasks').optional().isArray({ max: 50 }).withMessage('subtasks must be an array of up to 50 items'),
    body('subtasks.*.title').optional().isString().withMessage('Subtask title must be text').bail()
        .trim().isLength({ max: 200 }).withMessage('Subtask titles cannot exceed 200 characters'),
    body('subtasks.*.done').optional().isBoolean().withMessage('Subtask done must be a boolean'),
    body('subtasks.*.id').optional().isInt({ min: 1 }).withMessage('Subtask id must be a number').toInt(),
    body('recurrence').optional({ values: 'null' }).isObject().withMessage('recurrence must be an object or null'),
];

// Arrays of task ids for bulk endpoints
const taskIdsRule = [
    body('taskIds')
        .isArray({ min: 1, max: 500 }).withMessage('taskIds must be an array of 1-500 ids'),
    body('taskIds.*').isInt({ min: 1 }).withMessage('taskIds must contain numeric ids').toInt(),
];
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const taskController = require('../controllers/taskController');

/**
 * @route   GET /api/tasks
 * @desc    Get all tasks for logged in user
 * @access  Private
 */
router.get('/', protect, taskController.getTasks);

/**
 * @route   GET /api/tasks/stats
 * @desc    Get task statistics
 * @access  Private
 */
router.get('/stats', protect, taskController.getStats);

/**
 * @route   GET /api/tasks/today
 * @desc    Get today's tasks
 * @access  Private
 */
router.get('/today', protect, taskController.getTodayTasks);

/**
 * @route   GET /api/tasks/upcoming
 * @desc    Get upcoming tasks
 * @access  Private
 */
router.get('/upcoming', protect, taskController.getUpcomingTasks);

/**
 * @route   GET /api/tasks/completed
 * @desc    Get completed tasks
 * @access  Private
 */
router.get('/completed', protect, taskController.getCompletedTasks);

/**
 * @route   GET /api/tasks/calendar
 * @desc    Get tasks for calendar view
 * @access  Private
 */
router.get('/calendar', protect, taskController.getCalendarTasks);

/**
 * @route   GET /api/tasks/range
 * @desc    Get tasks by date range
 * @access  Private
 */
router.get('/range', protect, taskController.getTasksByRange);

/**
 * @route   GET /api/tasks/tags
 * @desc    List the user's tags with counts
 * @access  Private
 */
router.get('/tags', protect, taskController.getTags);

/**
 * @route   POST /api/tasks
 * @desc    Create new task
 * @access  Private
 */
router.post(
    '/',
    protect,
    [
        body('title')
            .trim()
            .notEmpty().withMessage('Task title is required')
            .isLength({ max: 100 }).withMessage('Title cannot exceed 100 characters'),
        body('description')
            .optional()
            .trim()
            .isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters'),
        body('dueDate')
            .notEmpty().withMessage('Due date is required')
            .isISO8601().withMessage('Please enter a valid date'),
        body('time')
            .optional()
            .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Please enter a valid time in HH:MM format'),
        body('priority')
            .optional()
            .isIn(['low', 'medium', 'high']).withMessage('Priority must be low, medium, or high'),
        body('category')
            .optional()
            .trim()
            .isLength({ max: 30 }).withMessage('Category cannot exceed 30 characters'),
        body('reminderEnabled')
            .optional()
            .isBoolean().withMessage('reminderEnabled must be a boolean'),
        ...extraFieldRules
    ],
    validate,
    taskController.createTask
);

/**
 * @route   PUT /api/tasks/reorder
 * @desc    Reorder tasks (drag and drop)
 * @access  Private
 */
router.put(
    '/reorder',
    protect,
    [
        body('taskOrders')
            .isArray({ min: 1, max: 500 }).withMessage('taskOrders must be an array of 1-500 items'),
        body('taskOrders.*.id')
            .isInt({ min: 1 }).withMessage('Task ID must be a number'),
        body('taskOrders.*.order')
            .isInt({ min: 0 }).withMessage('Order must be a non-negative integer'),
        body('taskOrders.*.priority')
            .optional()
            .isIn(['low', 'medium', 'high']).withMessage('Priority must be low, medium, or high')
    ],
    validate,
    taskController.reorderTasks
);

/**
 * @route   PUT /api/tasks/bulk
 * @desc    Bulk update tasks
 * @access  Private
 */
router.put(
    '/bulk',
    protect,
    [
        ...taskIdsRule,
        body('updates')
            .isObject().withMessage('updates must be an object'),
        body('updates.status')
            .optional()
            .isIn(['pending', 'completed']).withMessage('Status must be pending or completed'),
        body('updates.priority')
            .optional()
            .isIn(['low', 'medium', 'high']).withMessage('Priority must be low, medium, or high'),
        body('updates.category')
            .optional()
            .isString().withMessage('Category must be text')
            .bail()
            .trim()
            .isLength({ max: 30 }).withMessage('Category cannot exceed 30 characters'),
        body('updates.dueDate')
            .optional()
            .isISO8601().withMessage('Please enter a valid date')
    ],
    validate,
    taskController.bulkUpdate
);

/**
 * @route   DELETE /api/tasks/bulk
 * @desc    Bulk delete tasks
 * @access  Private
 */
router.delete(
    '/bulk',
    protect,
    [
        ...taskIdsRule
    ],
    validate,
    taskController.bulkDelete
);

/**
 * @route   GET /api/tasks/:id
 * @desc    Get single task by ID
 * @access  Private
 */
router.get('/:id', protect, [idParam], validate, taskController.getTask);

/**
 * @route   PUT /api/tasks/:id
 * @desc    Update task
 * @access  Private
 */
router.put(
    '/:id',
    protect,
    [
        idParam,
        body('title')
            .optional()
            .trim()
            .isLength({ max: 100 }).withMessage('Title cannot exceed 100 characters'),
        body('description')
            .optional()
            .trim()
            .isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters'),
        body('dueDate')
            .optional()
            .isISO8601().withMessage('Please enter a valid date'),
        body('time')
            .optional()
            .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Please enter a valid time in HH:MM format'),
        body('priority')
            .optional()
            .isIn(['low', 'medium', 'high']).withMessage('Priority must be low, medium, or high'),
        body('status')
            .optional()
            .isIn(['pending', 'completed']).withMessage('Status must be pending or completed'),
        body('category')
            .optional()
            .trim()
            .isLength({ max: 30 }).withMessage('Category cannot exceed 30 characters'),
        body('reminderEnabled')
            .optional()
            .isBoolean().withMessage('reminderEnabled must be a boolean'),
        ...extraFieldRules
    ],
    validate,
    taskController.updateTask
);

/**
 * @route   PATCH /api/tasks/:id/complete
 * @desc    Toggle task completion status
 * @access  Private
 */
router.patch('/:id/complete', protect, [idParam], validate, taskController.toggleComplete);

/**
 * @route   PATCH /api/tasks/:id/subtasks/:subtaskId
 * @desc    Tick or untick a checklist item
 * @access  Private
 */
router.patch(
    '/:id/subtasks/:subtaskId',
    protect,
    [
        idParam,
        param('subtaskId').isInt({ min: 1 }).withMessage('Invalid subtask id').toInt(),
        body('done').isBoolean().withMessage('done must be a boolean').toBoolean(),
    ],
    validate,
    taskController.toggleSubtask
);

/**
 * @route   DELETE /api/tasks/:id
 * @desc    Delete task
 * @access  Private
 */
router.delete('/:id', protect, [idParam], validate, taskController.deleteTask);

module.exports = router;
