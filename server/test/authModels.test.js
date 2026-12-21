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

test("User restricts roles and never selects the password hash by default", () => {
  assert.deepEqual(User.schema.path("role").enumValues, ["student", "recruiter"]);
  assert.equal(User.schema.path("passwordHash").options.select, false);
  assert.equal(User.schema.path("email").options.unique, true);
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
