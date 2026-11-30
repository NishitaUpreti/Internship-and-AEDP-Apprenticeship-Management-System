/**
 * WorkLedger - Reusable Form Validation Utilities
 * Frontend-only validation helpers.
 */

/**
 * Check whether a value is empty.
 */
export const isRequired = (value) => {
  if (value === null || value === undefined) return false;

  if (typeof value === "string") {
    return value.trim().length > 0;
  }

  if (Array.isArray(value)) {
    return value.length > 0;
  }

  return true;
};

/**
 * Validate email format.
 */
export const isValidEmail = (email) => {
  if (typeof email !== "string") return false;

  const value = email.trim();

  if (!value || value.length > 254) return false;

  return /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(value);
};

/**
 * Validate phone number.
 * Accepts optional +country code and 7-15 digits.
 */
export const isValidPhone = (phone) => {
  if (typeof phone !== "string") return false;

  const normalized = phone.replace(/[\s\-().]/g, "");

  return /^\+?[0-9]{7,15}$/.test(normalized);
};

/**
 * Validate CGPA from 0 to 10.
 */
export const isValidCGPA = (cgpa) => {
  if (cgpa === "" || cgpa === null || cgpa === undefined) {
    return false;
  }

  const value = Number(cgpa);

  return Number.isFinite(value) && value >= 0 && value <= 10;
};

/**
 * Validate internship/work hours.
 * Must be a positive number and cannot exceed configured maximum.
 */
export const isValidHours = (hours, maxHours = 24) => {
  if (hours === "" || hours === null || hours === undefined) {
    return false;
  }

  const value = Number(hours);

  return (
    Number.isFinite(value) &&
    value > 0 &&
    value <= maxHours
  );
};

/**
 * Validate password length.
 * Minimum 8 characters.
 */
export const isValidPassword = (password, minLength = 8) => {
  if (typeof password !== "string") return false;

  return password.length >= minLength;
};

/**
 * Validate password confirmation.
 */
export const passwordsMatch = (password, confirmPassword) => {
  if (typeof password !== "string" || typeof confirmPassword !== "string") {
    return false;
  }

  return password === confirmPassword;
};

/**
 * Validate minimum string length.
 */
export const hasMinLength = (value, minLength) => {
  if (typeof value !== "string") return false;

  return value.trim().length >= minLength;
};

/**
 * Validate maximum string length.
 */
export const hasMaxLength = (value, maxLength) => {
  if (typeof value !== "string") return false;

  return value.trim().length <= maxLength;
};

/**
 * Validate numeric range.
 */
export const isWithinRange = (value, min, max) => {
  if (value === "" || value === null || value === undefined) {
    return false;
  }

  const number = Number(value);

  return (
    Number.isFinite(number) &&
    number >= min &&
    number <= max
  );
};

/**
 * Validate a URL.
 */
export const isValidURL = (url) => {
  if (typeof url !== "string" || !url.trim()) return false;

  try {
    const parsed = new URL(url);

    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

/**
 * Validate date.
 */
export const isValidDate = (date) => {
  if (!date) return false;

  const parsed = new Date(date);

  return !Number.isNaN(parsed.getTime());
};

/**
 * Validate that end date is after start date.
 */
export const isEndDateAfterStart = (startDate, endDate) => {
  if (!isValidDate(startDate) || !isValidDate(endDate)) {
    return false;
  }

  return new Date(endDate) > new Date(startDate);
};

/**
 * Validate a form using field rules.
 *
 * Example:
 *
 * const errors = validateForm(values, {
 *   name: [
 *     { validator: isRequired, message: "Name is required" },
 *     { validator: (value) => hasMinLength(value, 3), message: "Name must contain at least 3 characters" }
 *   ],
 *   email: [
 *     { validator: isRequired, message: "Email is required" },
 *     { validator: isValidEmail, message: "Enter a valid email address" }
 *   ]
 * });
 */
export const validateForm = (values, rules) => {
  const errors = {};

  Object.entries(rules).forEach(([field, fieldRules]) => {
    const value = values[field];

    for (const rule of fieldRules) {
      if (!rule.validator(value, values)) {
        errors[field] = rule.message;
        break;
      }
    }
  });

  return errors;
};

/**
 * Check whether a form has validation errors.
 */
export const hasErrors = (errors) => {
  return Object.keys(errors).length > 0;
};
