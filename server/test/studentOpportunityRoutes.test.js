import assert from "node:assert/strict";
import express from "express";
import { afterEach, test } from "node:test";
import { createStudentController } from "../src/controllers/studentController.js";
import { createStudentRouter } from "../src/routes/studentRoutes.js";

const servers = [];
const studentId = "507f1f77bcf86cd799439011";
const opportunityId = "507f1f77bcf86cd799439012";
const applicationId = "507f1f77bcf86cd799439013";

function queryResult(value) {
  return {
    sort() { return this; },
    select() { return this; },
    populate() { return this; },
    lean: async () => value,
  };
}

function createStudentApi({
  applicationExists = false,
  duplicateOnCreate = false,
  opportunityAvailable = true,
} = {}) {
  const calls = [];
  const opportunity = {
    _id: opportunityId,
    recruiter: "private-recruiter-id",
    title: "Frontend Engineer Intern",
    description: "Build accessible web experiences.",
    type: "internship",
    location: "Boston",
    workMode: "hybrid",
    compensation: { minimum: 25, currency: "USD", period: "hourly" },
    requiredSkills: [{ name: "React", category: "technical" }],
    eligibility: { minimumCgpa: 7, graduationYears: [2027, 2028] },
    applicationDeadline: new Date(Date.now() + 86400000),
    company: {
      _id: "company-id",
      companyName: "Example Labs",
      location: "Boston",
      website: "https://example.test",
      logoUrl: "https://example.test/logo.png",
      privateField: "omit",
    },
  };
  const OpportunityModel = {
    find(filter) {
      calls.push(["opportunity.find", filter]);
      return queryResult([opportunity]);
    },
    findOne(filter) {
      calls.push(["opportunity.findOne", filter]);
      return queryResult(
        opportunityAvailable && filter._id === opportunityId
          ? opportunity
          : null
      );
    },
  };
  const Application = {
    exists: async (filter) => {
      calls.push(["application.exists", filter]);
      return applicationExists ? { _id: applicationId } : null;
    },
    create: async (data) => {
      calls.push(["application.create", data]);
      if (duplicateOnCreate) {
        const error = new Error("Duplicate key");
        error.code = 11000;
        error.keyPattern = { student: 1, opportunity: 1 };
        throw error;
      }
      return { _id: applicationId, ...data };
    },
    find(filter) {
      calls.push(["application.find", filter]);
      return queryResult([{
        _id: applicationId,
        student: studentId,
        status: "Shortlisted",
        appliedAt: "2026-03-01T00:00:00.000Z",
        readinessSnapshot: { skillMatchPercentage: 100 },
        opportunity: {
          _id: opportunityId,
          title: "Frontend Engineer Intern",
          type: "internship",
          location: "Boston",
          workMode: "hybrid",
          company: { companyName: "Example Labs" },
          description: "private details not required in list",
        },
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
      id: studentId,
      name: "Taylor Student",
      email: "taylor@example.test",
      role,
    };
    return next();
  };
  const app = express();
  app.use(express.json());
  app.use("/api/student", createStudentRouter({
    authenticateMiddleware,
    controller: createStudentController({
      StudentProfile: {},
      SavedOpportunity: {},
      Application,
      OpportunityModel,
    }),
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

test("student opportunity endpoints require authentication and student role", async () => {
  const api = createStudentApi();
  const url = await api.url;
  assert.equal((await fetch(`${url}/opportunities`)).status, 401);
  assert.equal((await fetch(`${url}/opportunities`, {
    headers: { authorization: "Bearer recruiter" },
  })).status, 403);
  assert.equal((await fetch(`${url}/applications`, {
    headers: { authorization: "Bearer recruiter" },
  })).status, 403);
  assert.equal(api.calls.length, 0);
});

test("opportunity browsing filters active current listings and safely escapes search terms", async () => {
  const api = createStudentApi();
  const response = await fetch(
    `${await api.url}/opportunities?title=DevOps.&location=Boston&skill=React`,
    { headers: { authorization: "Bearer student" } }
  );
  assert.equal(response.status, 200);
  const body = await response.json();
  const filter = api.calls.find(([name]) => name === "opportunity.find")[1];
  assert.equal(filter.status, "active");
  assert.ok(filter.applicationDeadline.$gt instanceof Date);
  assert.equal(filter.title.test("DevOps."), true);
  assert.equal(filter.title.test("DevOpsX"), false);
  assert.equal(filter.location.test("Boston"), true);
  assert.equal(filter["requiredSkills.name"].test("React"), true);
  assert.equal(body.data.opportunities[0].title, "Frontend Engineer Intern");
  assert.equal(body.data.opportunities[0].recruiter, undefined);
  assert.equal(body.data.opportunities[0].company.privateField, undefined);
});

test("opportunity filters reject unsupported or malformed query values", async () => {
  const api = createStudentApi();
  const response = await fetch(
    `${await api.url}/opportunities?title=one&title=two`,
    { headers: { authorization: "Bearer student" } }
  );
  assert.equal(response.status, 400);
  assert.equal(api.calls.some(([name]) => name === "opportunity.find"), false);
});

test("student opportunity detail returns requirements and hides unavailable listings", async () => {
  const api = createStudentApi();
  const response = await fetch(
    `${await api.url}/opportunities/${opportunityId}`,
    { headers: { authorization: "Bearer student" } }
  );
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.data.opportunity.description, "Build accessible web experiences.");
  assert.deepEqual(body.data.opportunity.requiredSkills, [
    { name: "React", category: "technical" },
  ]);
  assert.equal(body.data.opportunity.eligibility.minimumCgpa, 7);
  assert.equal(body.data.opportunity.company.name, "Example Labs");
  assert.equal(body.data.opportunity.recruiter, undefined);

  const unavailableApi = createStudentApi({ opportunityAvailable: false });
  const unavailable = await fetch(
    `${await unavailableApi.url}/opportunities/${opportunityId}`,
    { headers: { authorization: "Bearer student" } }
  );
  assert.equal(unavailable.status, 404);
});

test("students apply with server-assigned identity and initial status history", async () => {
  const api = createStudentApi();
  const response = await fetch(
    `${await api.url}/opportunities/${opportunityId}/applications`,
    {
      method: "POST",
      headers: {
        authorization: "Bearer student",
        "content-type": "application/json",
      },
      body: JSON.stringify({ student: "spoofed", status: "Selected" }),
    }
  );
  assert.equal(response.status, 201);
  const create = api.calls.find(([name]) => name === "application.create")[1];
  assert.equal(create.student, studentId);
  assert.equal(create.opportunity, opportunityId);
  assert.equal(create.status, "Applied");
  assert.equal(create.statusHistory[0].changedBy, studentId);
  assert.equal((await response.json()).data.application.status, "Applied");
});

test("duplicate applications are rejected before create and on unique-index races", async () => {
  const existingApi = createStudentApi({ applicationExists: true });
  const existingResponse = await fetch(
    `${await existingApi.url}/opportunities/${opportunityId}/applications`,
    { method: "POST", headers: { authorization: "Bearer student" } }
  );
  assert.equal(existingResponse.status, 409);
  assert.equal(
    existingApi.calls.some(([name]) => name === "application.create"),
    false
  );

  const raceApi = createStudentApi({ duplicateOnCreate: true });
  const raceResponse = await fetch(
    `${await raceApi.url}/opportunities/${opportunityId}/applications`,
    { method: "POST", headers: { authorization: "Bearer student" } }
  );
  assert.equal(raceResponse.status, 409);
});

test("students can list their applications with statuses and safe opportunity summaries", async () => {
  const api = createStudentApi();
  const response = await fetch(`${await api.url}/applications`, {
    headers: { authorization: "Bearer student" },
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  const query = api.calls.find(([name]) => name === "application.find")[1];
  assert.equal(query.student, studentId);
  assert.equal(body.data.applications[0].status, "Shortlisted");
  assert.equal(body.data.applications[0].opportunity.title, "Frontend Engineer Intern");
  assert.equal(body.data.applications[0].opportunity.description, undefined);
  assert.equal(body.data.applications[0].readinessSnapshot, undefined);
});
