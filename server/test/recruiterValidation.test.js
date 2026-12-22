import assert from "node:assert/strict";
import test from "node:test";
import {
  getRecruiterValidationLimits,
  validateApplicationStatus,
  validateCompanyProfile,
  validateOpportunity,
} from "../src/utils/recruiterValidation.js";

test("company profile accepts valid fields and rejects owner or unknown fields", () => {
  assert.equal(
    validateCompanyProfile({
      companyName: "Northstar Labs",
      description: "A software company",
      website: "https://northstar.example",
      industry: "Software",
      location: "Boston",
      logoUrl: "https://northstar.example/logo.png",
    }),
    null
  );
  assert.match(validateCompanyProfile({ user: "someone-else" }), /unsupported fields/);
  assert.match(validateCompanyProfile({ companyName: " " }), /Company name/);
  assert.match(validateCompanyProfile({ website: "javascript:alert(1)" }), /HTTP or HTTPS/);
});

test("opportunity requires core fields and accepts existing model enums", () => {
  const opportunity = {
    title: "Software Engineering Intern",
    description: "Work with the product engineering team.",
    type: "internship",
    location: "Remote",
    workMode: "remote",
    requiredSkills: [
      { name: "JavaScript", category: "technical" },
      { name: "Communication", category: "soft" },
    ],
    eligibility: {
      minimumCgpa: 7.5,
      graduationYears: [2026, 2027],
      minimumExperienceYears: 0,
    },
    applicationDeadline: "2099-12-31",
    status: "active",
  };
  assert.equal(validateOpportunity(opportunity), null);
  assert.match(validateOpportunity({ title: "Intern" }), /description is required/i);
  assert.match(validateOpportunity({ ...opportunity, type: "contract" }), /Type must/);
  assert.match(validateOpportunity({ ...opportunity, status: "published" }), /Status must/);
  assert.match(
    validateOpportunity({ ...opportunity, requiredSkills: [{ name: "SQL", category: "unknown" }] }),
    /Required skills/
  );
});

test("opportunity validates compensation, eligibility, and strict dates", () => {
  const base = {
    title: "Engineer",
    description: "Role details.",
    type: "full-time",
  };
  assert.match(
    validateOpportunity({
      ...base,
      compensation: { minimum: 100, maximum: 50, currency: "USD", period: "yearly" },
    }),
    /Compensation/
  );
  assert.match(
    validateOpportunity({
      ...base,
      eligibility: { minimumCgpa: 11 },
    }),
    /Eligibility/
  );
  assert.match(
    validateOpportunity({ ...base, applicationDeadline: "2027-02-30" }),
    /valid ISO/
  );
  assert.match(
    validateOpportunity({
      ...base,
      status: "active",
      applicationDeadline: "2000-01-01",
    }),
    /future application deadline/
  );
});

test("partial opportunity updates and application statuses reject protected fields", () => {
  assert.equal(validateOpportunity({ status: "closed" }, { partial: true }), null);
  assert.match(validateOpportunity({ recruiter: "other-id" }, { partial: true }), /unsupported fields/);
  assert.equal(validateApplicationStatus({ status: "Shortlisted" }), null);
  assert.match(validateApplicationStatus({ status: "In Review" }), /not supported/);
  assert.match(validateApplicationStatus({ status: "Rejected", changedBy: "spoof" }), /Only the application status/);
});

test("recruiter validation limits track the existing Mongoose models", () => {
  assert.deepEqual(getRecruiterValidationLimits(), {
    company: {
      companyName: 160,
      description: 4000,
      industry: 120,
      location: 160,
      website: 2048,
      logoUrl: 2048,
    },
    opportunity: {
      title: 160,
      description: 12000,
      location: 160,
    },
  });
});
