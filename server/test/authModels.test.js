import assert from "node:assert/strict";
import test from "node:test";
import Application from "../src/models/Application.js";
import CompanyProfile from "../src/models/CompanyProfile.js";
import Opportunity from "../src/models/Opportunity.js";
import PreparationTask from "../src/models/PreparationTask.js";
import SavedOpportunity from "../src/models/SavedOpportunity.js";
import StudentProfile from "../src/models/StudentProfile.js";
import SwipeDecision from "../src/models/SwipeDecision.js";
import User from "../src/models/User.js";
import {
  APPLY_CONFIRMATION,
  getMigrationMode,
  runUsernameIndexMigration,
  validateIndexDefinitions,
} from "../src/scripts/migrateUsernameIndex.js";

test("User restricts roles and never selects the password hash by default", () => {
  assert.deepEqual(User.schema.path("role").enumValues, ["student", "recruiter"]);
  assert.equal(User.schema.path("passwordHash").options.select, false);
  assert.equal(User.schema.path("email").options.unique, true);
});

test("User username is optional and has a unique partial string index", () => {
  const usernamePath = User.schema.path("username");
  assert.notEqual(usernamePath.isRequired, true);
  assert.equal(usernamePath.options.trim, true);

  const usernameIndex = User.schema.indexes().find(
    ([keys, options]) =>
      keys.username === 1 && options.name === "username_string_unique"
  );
  assert.ok(usernameIndex);
  assert.equal(usernameIndex[1].unique, true);
  assert.deepEqual(usernameIndex[1].partialFilterExpression, {
    username: { $type: "string" },
  });
});

test("username migration defaults to dry-run and requires explicit apply confirmation", () => {
  assert.equal(getMigrationMode([], {}), "dry-run");
  assert.throws(() => getMigrationMode(["--unsafe"], {}), /Unsupported migration argument/);
  assert.throws(
    () => getMigrationMode(["--apply"], {}),
    /explicit migration confirmation/
  );
  assert.equal(
    getMigrationMode(["--apply"], {
      CONFIRM_USERNAME_INDEX_MIGRATION: APPLY_CONFIRMATION,
    }),
    "apply"
  );
});

test("migration verifies legacy, replacement, and email indexes before proceeding", () => {
  const emailIndex = {
    name: "email_1",
    key: { email: 1 },
    unique: true,
  };
  const legacyIndex = {
    name: "username_1",
    key: { username: 1 },
    unique: true,
    sparse: false,
  };
  const replacementIndex = {
    name: "username_string_unique",
    key: { username: 1 },
    unique: true,
    partialFilterExpression: { username: { $type: "string" } },
  };

  assert.equal(
    validateIndexDefinitions([emailIndex, legacyIndex]).legacyIndex,
    legacyIndex
  );
  assert.equal(
    validateIndexDefinitions([emailIndex, replacementIndex]).partialIndex,
    replacementIndex
  );
  assert.throws(
    () => validateIndexDefinitions([legacyIndex]),
    /email index is missing/
  );
  assert.throws(
    () =>
      validateIndexDefinitions([
        emailIndex,
        legacyIndex,
        { ...replacementIndex, unique: false },
      ]),
    /replacement username index exists with an unexpected definition/
  );
});

test("username migration is read-only by default", async () => {
  const indexes = [
    { name: "email_1", key: { email: 1 }, unique: true },
    {
      name: "username_1",
      key: { username: 1 },
      unique: true,
      sparse: false,
    },
  ];
  const calls = [];
  const users = {
    listIndexes: () => ({ toArray: async () => indexes }),
    aggregate: () => ({ toArray: async () => [] }),
    createIndex: async () => calls.push("create"),
    dropIndex: async () => calls.push("drop"),
  };

  await runUsernameIndexMigration({ mode: "dry-run", users });
  assert.deepEqual(calls, []);
});

test("username migration creates and verifies the partial index before dropping only the legacy index", async () => {
  const emailIndex = { name: "email_1", key: { email: 1 }, unique: true };
  const legacyIndex = {
    name: "username_1",
    key: { username: 1 },
    unique: true,
    sparse: false,
  };
  const replacementIndex = {
    name: "username_string_unique",
    key: { username: 1 },
    unique: true,
    partialFilterExpression: { username: { $type: "string" } },
  };
  let indexes = [emailIndex, legacyIndex];
  const calls = [];
  const users = {
    listIndexes: () => ({ toArray: async () => [...indexes] }),
    aggregate: () => ({ toArray: async () => [] }),
    createIndex: async (keys, options) => {
      calls.push("create");
      assert.deepEqual(keys, { username: 1 });
      assert.equal(options.name, "username_string_unique");
      indexes = [...indexes, replacementIndex];
    },
    dropIndex: async (name) => {
      calls.push(`drop:${name}`);
      indexes = indexes.filter((index) => index.name !== name);
    },
  };

  await runUsernameIndexMigration({ mode: "apply", users });
  assert.deepEqual(calls, ["create", "drop:username_1"]);
  assert.deepEqual(indexes, [emailIndex, replacementIndex]);
});

test("username migration aborts before index changes when data validation finds duplicates", async () => {
  const indexes = [
    { name: "email_1", key: { email: 1 }, unique: true },
    {
      name: "username_1",
      key: { username: 1 },
      unique: true,
      sparse: false,
    },
  ];
  let aggregateCall = 0;
  const calls = [];
  const users = {
    listIndexes: () => ({ toArray: async () => indexes }),
    aggregate: () => {
      const currentCall = aggregateCall++;
      return {
        toArray: async () => (currentCall === 2 ? [{ groups: 1, documents: 2 }] : []),
      };
    },
    createIndex: async () => calls.push("create"),
    dropIndex: async () => calls.push("drop"),
  };

  await assert.rejects(
    runUsernameIndexMigration({ mode: "apply", users }),
    /data validation found invalid or duplicate values/
  );
  assert.deepEqual(calls, []);
});

test("student and company profiles have a unique user relationship", () => {
  assert.equal(StudentProfile.schema.path("user").options.unique, true);
  assert.equal(CompanyProfile.schema.path("user").options.unique, true);
});

test("applications and student decisions have unique student-opportunity pairs", () => {
  for (const Model of [Application, SavedOpportunity, SwipeDecision]) {
    const pairIndex = Model.schema.indexes().find(([keys, options]) =>
      keys.student === 1 && keys.opportunity === 1 && options.unique
    );
    assert.ok(pairIndex, `${Model.modelName} must prevent duplicate pairs`);
  }
});

test("opportunity, application, and preparation statuses are constrained", () => {
  assert.deepEqual(Opportunity.schema.path("status").enumValues, [
    "draft",
    "active",
    "closed",
  ]);
  assert.deepEqual(Application.schema.path("status").enumValues, [
    "Applied",
    "Under Review",
    "Shortlisted",
    "Interview",
    "Selected",
    "Rejected",
  ]);
  assert.deepEqual(PreparationTask.schema.path("status").enumValues, [
    "todo",
    "in-progress",
    "completed",
  ]);
});
