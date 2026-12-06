// Password policy shared by Register, Settings and ResetPassword.
// Keep in sync with server/middleware/validate.js
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/;

export const PASSWORD_MESSAGE =
    'Password must be 8-128 characters and include an uppercase letter, a lowercase letter and a number';

export const isValidPassword = (password) => PASSWORD_REGEX.test(password || '');
