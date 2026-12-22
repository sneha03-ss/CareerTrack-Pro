import assert from "node:assert/strict";
import express from "express";
import { afterEach, test } from "node:test";
import { createRecruiterController } from "../src/controllers/recruiterController.js";
import { createRecruiterRouter } from "../src/routes/recruiterRoutes.js";

const servers = [];
const recruiterId = "507f1f77bcf86cd799439011";
const opportunityId = "507f1f77bcf86cd799439012";
const applicationId = "507f1f77bcf86cd799439013";
const studentId = "507f1f77bcf86cd799439014";

function queryResult(value) {
  return {
    sort() { return this; },
    select() { return this; },
    populate() { return this; },
    lean: async () => value,
  };
}

function createRecruiterApi() {
  const calls = [];
  const Opportunity = {
    find(filter) {
      calls.push(["opportunity.find", filter]);
      return queryResult([{ _id: opportunityId }]);
    },
  };
  const Application = {
    find(filter) {
      calls.push(["application.find", filter]);
      return queryResult([{
        _id: applicationId,
        status: "Applied",
        appliedAt: "2026-03-01T00:00:00.000Z",
        statusHistory: [{
          status: "Applied",
          changedAt: "2026-03-01T00:00:00.000Z",
          changedBy: "student-id",
          note: "private note",
        }],
        readinessSnapshot: { skillMatchPercentage: 100 },
        student: { _id: studentId, name: "Casey Student", email: "private@example.com" },
        opportunity: { _id: opportunityId, title: "Software Intern" },
      }]);
    },
    findOneAndUpdate(filter, update, options) {
      calls.push(["application.findOneAndUpdate", filter, update, options]);
      return queryResult({
        _id: applicationId,
        status: update.$set.status,
        appliedAt: "2026-03-01T00:00:00.000Z",
        statusHistory: [update.$push.statusHistory],
      });
    },
  };
  const StudentProfile = {
    find(filter) {
      calls.push(["studentProfile.find", filter]);
      return queryResult([{
        user: studentId,
        phone: "private-phone",
        resumeUrl: "https://example.com/resume",
        education: { institution: "Example University", degree: "Computer Science" },
        skills: [{ name: "JavaScript", proficiency: "advanced" }],
      }]);
    },
  };
  const authenticateMiddleware = (req, res, next) => {
    const authorization = req.get("authorization");
    if (!authorization) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    const role = authorization === "Bearer student" ? "student" : "recruiter";
    req.user = { id: recruiterId, role };
    return next();
  };
  const app = express();
  app.use(express.json());
  app.use("/api/recruiter", createRecruiterRouter({
    authenticateMiddleware,
    controller: createRecruiterController({
      Opportunity,
      Application,
      StudentProfile,
    }),
  }));
  const server = app.listen(0);
  servers.push(server);
  return {
    calls,
    url: new Promise((resolve) => server.once("listening", () => {
      resolve(`http://127.0.0.1:${server.address().port}/api/recruiter`);
    })),
  };
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  })));
});

test("applicant routes require authentication and recruiter authorization", async () => {
  const api = createRecruiterApi();
  const url = await api.url;
  assert.equal((await fetch(`${url}/applications`)).status, 401);
  assert.equal((await fetch(`${url}/applications`, {
    headers: { authorization: "Bearer student" },
  })).status, 403);
  assert.equal(api.calls.length, 0);
});

test("recruiters see applications only for their opportunities and limited student details", async () => {
  const api = createRecruiterApi();
  const response = await fetch(`${await api.url}/applications`, {
    headers: { authorization: "Bearer recruiter" },
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(api.calls[0][1], { recruiter: recruiterId });
  assert.deepEqual(api.calls[1][1], { opportunity: { $in: [opportunityId] } });
  assert.deepEqual(api.calls[2][1], { user: { $in: [studentId] } });
  assert.equal(body.data.applications[0].student.name, "Casey Student");
  assert.equal(body.data.applications[0].student.email, undefined);
  assert.equal(body.data.applications[0].student.profile.phone, undefined);
  assert.equal(body.data.applications[0].student.profile.resumeUrl, "https://example.com/resume");
  assert.equal(body.data.applications[0].readinessSnapshot, undefined);
  assert.equal(body.data.applications[0].statusHistory[0].note, undefined);
  assert.equal(body.data.applications[0].statusHistory[0].changedBy, undefined);
});

test("application status updates accept only supported status and scope through owned opportunities", async () => {
  const api = createRecruiterApi();
  const url = await api.url;
  const headers = {
    authorization: "Bearer recruiter",
    "content-type": "application/json",
  };
  const invalid = await fetch(`${url}/applications/${applicationId}/status`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ status: "Hired", note: "unsupported" }),
  });
  assert.equal(invalid.status, 400);
  assert.equal(api.calls.some(([name]) => name === "application.findOneAndUpdate"), false);

  const updated = await fetch(`${url}/applications/${applicationId}/status`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ status: "Shortlisted" }),
  });
  assert.equal(updated.status, 200);
  const update = api.calls.find(([name]) => name === "application.findOneAndUpdate");
  assert.deepEqual(update[1], {
    _id: applicationId,
    opportunity: { $in: [opportunityId] },
  });
  assert.equal(update[2].$set.status, "Shortlisted");
  assert.equal(update[2].$push.statusHistory.changedBy, recruiterId);
  const result = (await updated.json()).data.application;
  assert.equal(result.status, "Shortlisted");
  assert.equal(result.statusHistory[0].changedBy, undefined);
});
