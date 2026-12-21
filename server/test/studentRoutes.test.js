import assert from "node:assert/strict";
import express from "express";
import { afterEach, test } from "node:test";
import { createStudentController } from "../src/controllers/studentController.js";
import { createStudentRouter } from "../src/routes/studentRoutes.js";

const servers = [];

function queryResult(value) {
  return {
    sort() { return this; },
    limit() { return this; },
    select() { return this; },
    populate() { return this; },
    lean: async () => value,
  };
}

function createStudentApi() {
  const calls = [];
  const profile = {
    phone: "555-0100",
    location: "Boston",
    education: { institution: "Example University", degree: "CS" },
    skills: [{ name: "JavaScript" }],
    resumeUrl: "https://example.com/resume",
    user: "must-not-be-returned",
  };
  const StudentProfile = {
    findOne(filter) {
      calls.push(["profile.findOne", filter]);
      return queryResult(profile);
    },
    findOneAndUpdate(filter, update, options) {
      calls.push(["profile.findOneAndUpdate", filter, update, options]);
      return queryResult(profile);
    },
  };
  const SavedOpportunity = {
    countDocuments: async (filter) => {
      calls.push(["saved.countDocuments", filter]);
      return 1;
    },
    find(filter) {
      calls.push(["saved.find", filter]);
      return queryResult([{
        _id: "saved-id",
        createdAt: "2026-01-01",
        opportunity: {
          title: "Frontend Intern",
          type: "internship",
          location: "Remote",
          workMode: "remote",
          company: { companyName: "Example Co", secret: "omit" },
          description: "omit",
        },
      }]);
    },
  };
  const Application = {
    aggregate: async (pipeline) => {
      calls.push(["application.aggregate", pipeline]);
      return [{ _id: "Applied", count: 2 }];
    },
    find(filter) {
      calls.push(["application.find", filter]);
      return queryResult([{
        _id: "application-id",
        status: "Applied",
        appliedAt: "2026-01-02",
        opportunity: {
          title: "Frontend Intern",
          type: "internship",
          location: "Remote",
          description: "omit",
        },
        readinessSnapshot: { skillMatchPercentage: 99 },
      }]);
    },
  };

  const authenticateMiddleware = (req, res, next) => {
    const authorization = req.get("authorization");
    if (!authorization) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    const role = authorization === "Bearer recruiter" ? "recruiter" : "student";
    req.user = {
      id: "507f1f77bcf86cd799439011",
      name: "Taylor Student",
      email: "taylor@example.com",
      role,
    };
    return next();
  };

  const app = express();
  app.use(express.json());
  app.use("/api/student", createStudentRouter({
    authenticateMiddleware,
    controller: createStudentController({ StudentProfile, SavedOpportunity, Application }),
  }));
  const server = app.listen(0);
  servers.push(server);
  return {
    calls,
    url: new Promise((resolve) => server.once("listening", () => {
      resolve(`http://127.0.0.1:${server.address().port}/api/student`);
    })),
  };
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  })));
});

test("student profile endpoints require authentication and student role", async () => {
  const api = await createStudentApi();
  const url = await api.url;

  const unauthenticated = await fetch(`${url}/profile`);
  assert.equal(unauthenticated.status, 401);

  const recruiter = await fetch(`${url}/profile`, {
    headers: { authorization: "Bearer recruiter" },
  });
  assert.equal(recruiter.status, 403);
  assert.equal(api.calls.length, 0);
});

test("profile reads and writes are scoped to authenticated student and omit owner id", async () => {
  const api = await createStudentApi();
  const url = await api.url;

  const profileResponse = await fetch(`${url}/profile`, {
    headers: { authorization: "Bearer student" },
  });
  assert.equal(profileResponse.status, 200);
  const profileBody = await profileResponse.json();
  assert.equal(profileBody.data.profile.user, undefined);
  assert.equal(api.calls[0][1].user, "507f1f77bcf86cd799439011");

  const updateResponse = await fetch(`${url}/profile`, {
    method: "PATCH",
    headers: {
      authorization: "Bearer student",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      phone: "555-0199",
      user: "another-user",
    }),
  });
  assert.equal(updateResponse.status, 400);
  assert.equal(api.calls.filter(([name]) => name === "profile.findOneAndUpdate").length, 0);

  const validUpdateResponse = await fetch(`${url}/profile`, {
    method: "PATCH",
    headers: {
      authorization: "Bearer student",
      "content-type": "application/json",
    },
    body: JSON.stringify({ phone: "555-0199" }),
  });
  assert.equal(validUpdateResponse.status, 200);
  const updateCall = api.calls.find(([name]) => name === "profile.findOneAndUpdate");
  assert.equal(updateCall[1].user, "507f1f77bcf86cd799439011");
  assert.equal(updateCall[2].$set.user, undefined);
});

test("dashboard returns profile completion and safe student-scoped summaries", async () => {
  const api = await createStudentApi();
  const url = await api.url;

  const response = await fetch(`${url}/dashboard`, {
    headers: { authorization: "Bearer student" },
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.data.profileCompletion.percentage, 100);
  assert.equal(body.data.savedOpportunities.count, 1);
  assert.equal(body.data.savedOpportunities.recent[0].opportunity.description, undefined);
  assert.equal(body.data.savedOpportunities.recent[0].opportunity.company.secret, undefined);
  assert.equal(body.data.applications.total, 2);
  assert.equal(body.data.applications.byStatus.Applied, 2);
  assert.equal(body.data.applications.recent[0].readinessSnapshot, undefined);

  const savedFilter = api.calls.find(([name]) => name === "saved.find")[1];
  const applicationFilter = api.calls.find(([name]) => name === "application.find")[1];
  assert.equal(savedFilter.student.toString(), "507f1f77bcf86cd799439011");
  assert.equal(applicationFilter.student.toString(), "507f1f77bcf86cd799439011");
});
