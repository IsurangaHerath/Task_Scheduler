/**
 * Error Handling Middleware
 * 
 * Provides centralized error handling for the Express application.
 * Includes custom error class, async handler wrapper, and error responses.
 */

/**
 * Custom API Error Class
 * 
 * Extends the built-in Error class to include HTTP status code
 * and error type classification.
 * 
 * @extends Error
 * @property {number} statusCode - HTTP status code
 * @property {string} status - Error status type ('fail' or 'error')
 * @property {boolean} isOperational - Whether this is an operational error
 */
class ApiError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
        // 'fail' for 4xx errors, 'error' for 5xx errors
        this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
        // Operational errors are expected errors we can handle gracefully
        this.isOperational = true;

        // Capture stack trace for debugging
        Error.captureStackTrace(this, this.constructor);
    }
}

/**
 * Not Found Handler
 * 
 * Middleware to handle requests for undefined routes.
 * Creates an ApiError with 404 status and passes to error handler.
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
const notFound = (req, res, next) => {
    const error = new ApiError(`Not Found - ${req.originalUrl}`, 404);
    next(error);
};

/**
 * Global Error Handler
 * 
 * Centralized error handling middleware that catches all errors,
 * logs them appropriately, and sends standardized error responses.
 * 
 * @param {Error} err - Error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
const errorHandler = (err, req, res, next) => {
    // Log error details for debugging
    console.error('Error:', {
        message: err.message,
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
        path: req.path,
        method: req.method
    });

    // Malformed JSON request body
    if (err.type === 'entity.parse.failed') {
        err = new ApiError('Malformed JSON in request body', 400);
    }

    // PostgreSQL errors (https://www.postgresql.org/docs/current/errcodes-appendix.html)
    if (typeof err.code === 'string') {
        switch (err.code) {
            case '23505': { // unique_violation, e.g. Key (email)=(x) already exists
                const field = /Key \(([^)]+)\)/.exec(err.detail || '')?.[1] || 'Value';
                err = new ApiError(`${field.charAt(0).toUpperCase() + field.slice(1)} already exists`, 409);
                break;
            }
            case '22P02': // invalid_text_representation, e.g. "abc" for an integer id
                err = new ApiError('Invalid identifier or value format', 400);
                break;
            case '22007': // invalid_datetime_format
            case '22008': // datetime_field_overflow
                err = new ApiError('Invalid date or time value', 400);
                break;
            case '22001': // string_data_right_truncation
                err = new ApiError('Value is too long', 400);
                break;
            case '23502': // not_null_violation
            case '23514': // check_violation
                err = new ApiError('Invalid or missing field value', 400);
                break;
            case '23503': // foreign_key_violation
                err = new ApiError('Referenced resource does not exist', 400);
                break;
            default:
                break;
        }
    }

    // Handle JWT authentication errors
    if (err.name === 'JsonWebTokenError') {
        err = new ApiError('Invalid token', 401);
    }

    // Handle expired JWT tokens
    if (err.name === 'TokenExpiredError') {
        err = new ApiError('Token expired', 401);
    }

    // Send standardized error response; never leak internal error text in production
    const statusCode = err.statusCode || 500;
    const hideMessage = statusCode >= 500 && process.env.NODE_ENV === 'production';
    res.status(statusCode).json({
        success: false,
        message: hideMessage ? 'Internal Server Error' : (err.message || 'Internal Server Error'),
        // Include stack trace only in development mode
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
};

/**
 * Async Handler Wrapper
 * 
 * Utility function to wrap async route handlers.
 * Automatically catches any errors and passes them to Express error handling.
 * This eliminates the need for try-catch blocks in async controllers.
 * 
 * @param {Function} fn - Async route handler function
 * @returns {Function} Express middleware function
 * 
 * @example
 * // Instead of:
 * router.get('/users', async (req, res) => {
 *     try {
 *         const users = await User.find();
 *         res.json(users);
 *     } catch (err) {
 *         next(err);
 *     }
 * });
 * 
 * // Use:
 * router.get('/users', asyncHandler(async (req, res) => {
 *     const users = await User.find();
 *     res.json(users);
 * }));
 */
const asyncHandler = (fn) => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

// Export all error handling utilities
module.exports = {
    ApiError,
    notFound,
    errorHandler,
    asyncHandler
};
