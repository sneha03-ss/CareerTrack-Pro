const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const allowedRoles = new Set(["student", "recruiter"]);

export function validateRegistrationInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return "A request body is required.";
  }

  const { name, email, password, role } = input;

  if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
    return "Name is required and must be 100 characters or fewer.";
  }

  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !emailPattern.test(email.trim())
  ) {
    return "A valid email address is required.";
  }

  if (
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return "Password must be at least 8 characters and no more than 72 UTF-8 bytes.";
  }

  if (typeof role !== "string" || !allowedRoles.has(role)) {
    return "Role must be student or recruiter.";
  }

  return null;
}

export function validateLoginInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return "A request body is required.";
  }

  const { email, password } = input;

  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !emailPattern.test(email.trim())
  ) {
    return "A valid email address is required.";
  }

  if (
    typeof password !== "string" ||
    password.length < 1 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return "Password is required and must be no more than 72 UTF-8 bytes.";
  }

  return null;
}
