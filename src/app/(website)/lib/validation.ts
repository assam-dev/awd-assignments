// Validation rules shared by the browser (instant feedback) and the API routes
// (the real check before anything is saved). Every function returns an object
// { field: "error message" }; an empty object means everything is valid.

export type FieldErrors = Record<string, string>;

export const NAME_MAX = 50;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 64;

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

// Removes spaces, dashes and brackets: "0300-123 4567" -> "03001234567"
export function normalizeContact(contact: string) {
  return contact.replace(/[\s\-()]/g, "");
}

function validName(name: string) {
  const text = name.trim();
  if (!text) return "Name is required.";
  if (text.length < 2) return "Name must be at least 2 characters.";
  if (text.length > NAME_MAX) return `Name must be at most ${NAME_MAX} characters.`;
  if (!/^[\p{L}][\p{L}\s.'-]*$/u.test(text)) return "Name can contain only letters, spaces and . ' -";
  return "";
}

function validContact(contact: string) {
  const text = normalizeContact(contact);
  if (!text) return "Contact number is required.";
  if (!/^(\+|00)?\d+$/.test(text)) return "Contact number can contain only digits and an optional leading +.";
  const digits = text.replace(/^(\+|00)/, "");
  if (digits.length < 10 || digits.length > 15) return "Contact number must have 10 to 15 digits, e.g. 03001234567.";
  return "";
}

function validEmail(email: string) {
  const text = email.trim();
  if (!text) return "Email is required.";
  if (text.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text)) return "Enter a valid email address, e.g. name@example.com.";
  return "";
}

function validNewPassword(password: string) {
  if (!password) return "Password is required.";
  if (password.length < PASSWORD_MIN) return `Password must be at least ${PASSWORD_MIN} characters.`;
  if (password.length > PASSWORD_MAX) return `Password must be at most ${PASSWORD_MAX} characters.`;
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Password must contain at least one letter and one number.";
  return "";
}

// Reads a field from unknown input. Anything that is not a string becomes "",
// so objects such as { "$gt": "" } can never reach the database query.
export function text(input: unknown, key: string) {
  const value = input && typeof input === "object" ? (input as Record<string, unknown>)[key] : "";
  return typeof value === "string" ? value : "";
}

function collect(entries: [string, string][]): FieldErrors {
  const errors: FieldErrors = {};
  for (const [field, message] of entries) if (message) errors[field] = message;
  return errors;
}

export function validateRegister(input: unknown, confirmPassword?: string): FieldErrors {
  const password = text(input, "password");
  const entries: [string, string][] = [
    ["name", validName(text(input, "name"))],
    ["contactNo", validContact(text(input, "contactNo"))],
    ["email", validEmail(text(input, "email"))],
    ["password", validNewPassword(password)],
  ];
  if (confirmPassword !== undefined) {
    entries.push(["confirmPassword", !confirmPassword ? "Please confirm your password." : confirmPassword !== password ? "Passwords do not match." : ""]);
  }
  return collect(entries);
}

export function validateLogin(input: unknown): FieldErrors {
  return collect([
    ["email", validEmail(text(input, "email"))],
    ["password", text(input, "password") ? "" : "Password is required."],
  ]);
}
