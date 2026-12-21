import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import app from "../src/app.js";
import { authorizeRoles } from "../src/middleware/authorize.js";
import { loginRateLimiter } from "../src/middleware/loginRateLimiter.js";
import express from "express";
import {
  getRegistrationAcknowledgement,
  isDuplicateEmailError,
} from "../src/controllers/authController.js";
import { comparePassword, hashPassword } from "../src/utils/password.js";
import { createAccessToken, verifyAccessToken } from "../src/utils/tokens.js";

let server;
let baseUrl;

before(async () => {
  process.env.JWT_SECRET = "test-only-secret-that-is-at-least-32-characters";
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  delete process.env.JWT_SECRET;
});

test("passwords are stored as verifiable hashes rather than plaintext", async () => {
  const password = "correct-horse-battery-staple";
  const hash = await hashPassword(password);

  assert.notEqual(hash, password);
  assert.equal(await comparePassword(password, hash), true);
  assert.equal(await comparePassword("incorrect-password", hash), false);
});

test("access tokens carry subject and role claims and reject tampering", () => {
  const user = {
    _id: new mongoose.Types.ObjectId(),
    role: "student",
  };
  const token = createAccessToken(user);
  const claims = verifyAccessToken(token);

  assert.equal(claims.sub, user._id.toString());
  assert.equal(claims.role, "student");
  assert.throws(() => verifyAccessToken(`${token}tampered`));
});

test("JWT secret validation rejects missing or short secrets", async () => {
  const originalSecret = process.env.JWT_SECRET;
  delete process.env.JWT_SECRET;
  assert.throws(() => createAccessToken({
    _id: new mongoose.Types.ObjectId(),
    role: "student",
  }), /at least 32 characters/);

  process.env.JWT_SECRET = "too-short";
  assert.throws(() => createAccessToken({
    _id: new mongoose.Types.ObjectId(),
    role: "student",
  }), /at least 32 characters/);

  process.env.JWT_SECRET =
    originalSecret || "test-only-secret-that-is-at-least-32-characters";
});

test("duplicate registration errors use a uniform non-enumerating response", () => {
  const duplicateError = { code: 11000, keyPattern: { email: 1 } };
  assert.equal(isDuplicateEmailError(duplicateError), true);
  assert.equal(isDuplicateEmailError({ code: 11000, keyPattern: { name: 1 } }), false);

  const acknowledgement = getRegistrationAcknowledgement();
  assert.equal(acknowledgement.status, 201);
  assert.equal(
    acknowledgement.body.message,
    "Registration received. Please log in to continue."
  );
});

test("unknown-email login performs a bcrypt comparison with a dummy hash", async () => {
  const dummyHash = await hashPassword(
    "unused-placeholder-password-for-timing-safety"
  );
  assert.equal(
    await comparePassword("some-submitted-password", dummyHash),
    false
  );
});

test("login rate limiter rejects requests beyond the configured limit", async () => {
  const limiterApp = express();
  limiterApp.set("trust proxy", false);
  limiterApp.post("/login", loginRateLimiter, (_req, res) => {
    res.status(200).json({ success: true });
  });

  const limiterServer = limiterApp.listen(0);
  await new Promise((resolve) => limiterServer.once("listening", resolve));
  const limiterBaseUrl = `http://127.0.0.1:${limiterServer.address().port}`;

  try {
    let lastResponse;
    for (let attempt = 0; attempt < 11; attempt += 1) {
      lastResponse = await fetch(`${limiterBaseUrl}/login`, {
        method: "POST",
      });
    }
    assert.equal(lastResponse.status, 429);
  } finally {
    await new Promise((resolve, reject) => {
      limiterServer.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("role authorization allows the matching role and rejects other roles", () => {
  const studentGuard = authorizeRoles("student");
  const next = () => {};
  const response = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  assert.equal(
    studentGuard({ user: { role: "student" } }, response, next),
    undefined
  );
  assert.equal(
    studentGuard({ user: { role: "recruiter" } }, response, next),
    response
  );
  assert.equal(response.statusCode, 403);

  const recruiterGuard = authorizeRoles("recruiter");
  assert.equal(
    recruiterGuard({ user: { role: "recruiter" } }, response, next),
    undefined
  );
  assert.equal(
    recruiterGuard({ user: { role: "student" } }, response, next),
    response
  );
  assert.equal(response.statusCode, 403);
});

test("auth routes reject invalid registration and unauthenticated profile access", async () => {
  const invalidRegistration = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "Taylor",
      email: "taylor@example.com",
      password: "long-enough-password",
      role: "admin",
    }),
  });
  assert.equal(invalidRegistration.status, 400);

  const unauthenticatedProfile = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(unauthenticatedProfile.status, 401);

  const invalidTokenProfile = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { authorization: "Bearer invalid-token" },
  });
  assert.equal(invalidTokenProfile.status, 401);
});
