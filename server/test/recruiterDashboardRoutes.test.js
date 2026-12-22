import assert from "node:assert/strict";
import express from "express";
import { afterEach, test } from "node:test";
import { createRecruiterController } from "../src/controllers/recruiterController.js";
import { createRecruiterRouter } from "../src/routes/recruiterRoutes.js";

const servers = [];
const recruiterId = "507f1f77bcf86cd799439011";

function queryResult(value) {
  return {
    select() { return this; },
    lean: async () => value,
  };
}

function createRecruiterApi({ opportunities = [
  { _id: "opp-1", status: "active" },
  { _id: "opp-2", status: "draft" },
  { _id: "opp-3", status: "active" },
] } = {}) {
  const calls = [];
  const CompanyProfile = {
    findOne(filter) {
      calls.push(["company.findOne", filter]);
      return queryResult({
        _id: "company-id",
        user: recruiterId,
        __v: 4,
        companyName: "Northstar Labs",
      });
    },
  };
  const Opportunity = {
    find(filter) {
      calls.push(["opportunity.find", filter]);
      return queryResult(opportunities);
    },
  };
  const Application = {
    aggregate: async (pipeline) => {
      calls.push(["application.aggregate", pipeline]);
      return [
        { _id: "Applied", count: 5 },
        { _id: "Shortlisted", count: 2 },
      ];
    },
  };
  const authenticateMiddleware = (req, res, next) => {
    const authorization = req.get("authorization");
    if (!authorization) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    const role = authorization === "Bearer student" ? "student" : "recruiter";
    req.user = { id: recruiterId, name: "Taylor Recruiter", role };
    return next();
  };
  const app = express();
  app.use(express.json());
  app.use("/api/recruiter", createRecruiterRouter({
    authenticateMiddleware,
    controller: createRecruiterController({
      CompanyProfile,
      Opportunity,
      Application,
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

test("dashboard is recruiter-only", async () => {
  const api = createRecruiterApi();
  const url = await api.url;
  assert.equal((await fetch(`${url}/dashboard`)).status, 401);
  assert.equal((await fetch(`${url}/dashboard`, {
    headers: { authorization: "Bearer student" },
  })).status, 403);
  assert.equal(api.calls.length, 0);
});

test("dashboard summarizes only the authenticated recruiter's company and opportunities", async () => {
  const api = createRecruiterApi();
  const response = await fetch(`${await api.url}/dashboard`, {
    headers: { authorization: "Bearer recruiter" },
  });
  assert.equal(response.status, 200);
  const data = (await response.json()).data;
  assert.deepEqual(data.recruiter, { id: recruiterId, name: "Taylor Recruiter" });
  assert.equal(data.company.companyName, "Northstar Labs");
  assert.equal(data.company.user, undefined);
  assert.equal(data.company.__v, undefined);
  assert.equal(data.opportunities.total, 3);
  assert.deepEqual(data.opportunities.byStatus, { draft: 1, active: 2, closed: 0 });
  assert.equal(data.applications.total, 7);
  assert.deepEqual(data.applications.byStatus, { Applied: 5, Shortlisted: 2 });
  assert.deepEqual(api.calls[0][1], { user: recruiterId });
  assert.deepEqual(api.calls[1][1], { recruiter: recruiterId });
  assert.deepEqual(api.calls[2][1][0].$match.opportunity.$in, ["opp-1", "opp-2", "opp-3"]);
});

test("dashboard handles recruiters with no opportunities without aggregating applications", async () => {
  const api = createRecruiterApi({ opportunities: [] });
  const response = await fetch(`${await api.url}/dashboard`, {
    headers: { authorization: "Bearer recruiter" },
  });
  assert.equal(response.status, 200);
  const data = (await response.json()).data;
  assert.equal(data.opportunities.total, 0);
  assert.deepEqual(data.opportunities.byStatus, { draft: 0, active: 0, closed: 0 });
  assert.equal(data.applications.total, 0);
  assert.deepEqual(data.applications.byStatus, {});
  assert.equal(api.calls.some(([name]) => name === "application.aggregate"), false);
});
