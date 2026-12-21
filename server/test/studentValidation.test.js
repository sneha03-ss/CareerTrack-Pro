import assert from "node:assert/strict";
import test from "node:test";
import StudentProfile from "../src/models/StudentProfile.js";
import { validateStudentProfileUpdate } from "../src/utils/studentValidation.js";

test("student profile schema adds optional contact and resume fields", () => {
  assert.equal(StudentProfile.schema.path("phone").options.maxlength, 32);
  assert.equal(StudentProfile.schema.path("location").options.maxlength, 120);
  assert.equal(StudentProfile.schema.path("resumeUrl").options.maxlength, 2048);
  assert.ok(StudentProfile.schema.path("education.institution"));
  assert.ok(StudentProfile.schema.path("education.cgpa"));
  assert.ok(StudentProfile.schema.path("skills"));
});

test("profile update accepts valid contact, education, skills, language, tools, and resume URL", () => {
  assert.equal(
    validateStudentProfileUpdate({
      phone: "+1 (555) 010-2030",
      location: "Boston, MA",
      resumeUrl: "https://example.com/resume.pdf",
      education: {
        institution: "Example University",
        degree: "Computer Science",
        graduationYear: 2027,
        cgpa: 3.8,
      },
      skills: [{ name: "JavaScript", category: "technical", proficiency: "advanced" }],
      programmingLanguages: ["JavaScript"],
      tools: ["Git"],
    }),
    null
  );
});

test("profile update rejects owner fields, unknown values, and malformed input", () => {
  assert.match(validateStudentProfileUpdate(null), /profile object/i);
  assert.match(validateStudentProfileUpdate({}), /at least one/i);
  assert.match(
    validateStudentProfileUpdate({ user: "another-user-id" }),
    /unsupported fields/i
  );
  assert.match(
    validateStudentProfileUpdate({ email: "someone@example.com" }),
    /unsupported fields/i
  );
  assert.match(
    validateStudentProfileUpdate({ education: { owner: "other-user" } }),
    /Education/
  );
});

test("profile update enforces numeric, skill, list, and resume URL constraints", () => {
  assert.match(
    validateStudentProfileUpdate({ education: { cgpa: 10.1 } }),
    /Education/
  );
  assert.match(
    validateStudentProfileUpdate({ education: { graduationYear: 1949 } }),
    /Education/
  );
  assert.match(
    validateStudentProfileUpdate({
      skills: [{ name: "JavaScript", category: "unknown", proficiency: "advanced" }],
    }),
    /Skills/
  );
  assert.match(
    validateStudentProfileUpdate({ tools: Array(51).fill("Tool") }),
    /Tools/
  );
  assert.match(
    validateStudentProfileUpdate({ resumeUrl: "javascript:alert(1)" }),
    /HTTP or HTTPS/
  );
});
