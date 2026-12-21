import assert from "node:assert/strict";
import test from "node:test";
import {
  validateLoginInput,
  validateRegistrationInput,
} from "../src/utils/authValidation.js";

test("registration accepts only supported student and recruiter roles", () => {
  const validInput = {
    name: "Taylor Candidate",
    email: "taylor@example.com",
    password: "a-secure-password",
  };

  assert.equal(
    validateRegistrationInput({ ...validInput, role: "student" }),
    null
  );
  assert.equal(
    validateRegistrationInput({ ...validInput, role: "recruiter" }),
    null
  );
  assert.match(
    validateRegistrationInput({ ...validInput, role: "admin" }),
    /Role must be student or recruiter/
  );
});

test("registration rejects malformed input and passwords bcrypt would truncate", () => {
  const validInput = {
    name: "Taylor Candidate",
    email: "taylor@example.com",
    password: "a-secure-password",
    role: "student",
  };

  assert.match(validateRegistrationInput(null), /request body/i);
  assert.match(
    validateRegistrationInput({ ...validInput, email: "not-an-email" }),
    /valid email/i
  );
  assert.match(
    validateRegistrationInput({ ...validInput, password: "short" }),
    /Password must/
  );
  assert.match(
    validateRegistrationInput({ ...validInput, password: "a".repeat(73) }),
    /72 UTF-8 bytes/
  );
});

test("login validates email and password before database access", () => {
  assert.equal(
    validateLoginInput({
      email: "taylor@example.com",
      password: "password",
    }),
    null
  );
  assert.match(validateLoginInput({ email: "bad", password: "password" }), /email/i);
  assert.match(validateLoginInput({ email: "taylor@example.com" }), /Password/i);
});
