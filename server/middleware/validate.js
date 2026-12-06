const { validationResult, body } = require('express-validator');

// Single password policy used by register, change-password and reset-password.
// Keep in sync with client/src/utils/password.js
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/;
const PASSWORD_MESSAGE =
    'Password must be 8-128 characters and include an uppercase letter, a lowercase letter and a number';

const passwordRule = (field) =>
    body(field)
        .notEmpty().withMessage('Password is required')
        .bail()
        .matches(PASSWORD_REGEX).withMessage(PASSWORD_MESSAGE);

/**
 * Validation middleware
 * Checks for validation errors from express-validator.
 * Responds 400 with the first error as `message` (shown to users) and all errors in `errors`.
 */
const validate = (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        const errorMessages = errors.array().map(error => ({
            field: error.path,
            message: error.msg
        }));

        return res.status(400).json({
            success: false,
            message: errorMessages[0]?.message || 'Validation failed',
            errors: errorMessages
        });
    }

    next();
};

module.exports = { validate, passwordRule, PASSWORD_REGEX, PASSWORD_MESSAGE };
