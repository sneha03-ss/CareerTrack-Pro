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

function createRecruiterApi({ existingCompany = null } = {}) {
  const calls = [];
  let company = existingCompany;
  const CompanyProfile = {
    findOne(filter) {
      calls.push(["findOne", filter]);
      return queryResult(company);
    },
    findOneAndUpdate(filter, update, options) {
      calls.push(["findOneAndUpdate", filter, update, options]);
      company = {
        _id: "company-id",
        user: recruiterId,
        companyName: update.$set.companyName || company?.companyName,
        description: update.$set.description,
        website: update.$set.website,
        industry: update.$set.industry,
        location: update.$set.location,
        logoUrl: update.$set.logoUrl,
      };
      return queryResult(company);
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
    controller: createRecruiterController({ CompanyProfile }),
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

test("company profile routes require authentication and recruiter role", async () => {
  const api = createRecruiterApi();
  const url = await api.url;

  const unauthenticated = await fetch(`${url}/company`);
  assert.equal(unauthenticated.status, 401);
  const student = await fetch(`${url}/company`, {
    headers: { authorization: "Bearer student" },
  });
  assert.equal(student.status, 403);
  assert.equal(api.calls.length, 0);
});

test("company profile read and upsert use the authenticated recruiter and omit owner id", async () => {
  const api = createRecruiterApi();
  const url = await api.url;
  const headers = { authorization: "Bearer recruiter" };

  const getResponse = await fetch(`${url}/company`, { headers });
  assert.equal(getResponse.status, 200);
  assert.equal((await getResponse.json()).data.company, null);
  assert.equal(api.calls[0][1].user, recruiterId);

  const saveResponse = await fetch(`${url}/company`, {
    method: "PUT",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({
      companyName: "Northstar Labs",
      website: "https://northstar.example",
      user: "spoofed-owner",
    }),
  });
  assert.equal(saveResponse.status, 400);

  const validResponse = await fetch(`${url}/company`, {
    method: "PUT",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({
      companyName: "Northstar Labs",
      website: "https://northstar.example",
    }),
  });
  assert.equal(validResponse.status, 200);
  const result = await validResponse.json();
  assert.equal(result.data.company.user, undefined);
  const update = api.calls.find(([operation]) => operation === "findOneAndUpdate");
  assert.equal(update[1].user, recruiterId);
  assert.equal(update[2].$setOnInsert.user, recruiterId);
  assert.equal(update[2].$set.user, undefined);
  assert.equal(update[3].upsert, true);
});

test("creating a company requires companyName and existing profiles can update other fields", async () => {
  const noCompanyApi = createRecruiterApi();
  const noCompanyUrl = await noCompanyApi.url;
  const headers = {
    authorization: "Bearer recruiter",
    "content-type": "application/json",
  };

  const missingName = await fetch(`${noCompanyUrl}/company`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ location: "Boston" }),
  });
  assert.equal(missingName.status, 400);
  assert.equal(noCompanyApi.calls.some(([operation]) => operation === "findOneAndUpdate"), false);

  const existingApi = createRecruiterApi({
    existingCompany: { _id: "existing-id", companyName: "Northstar Labs" },
  });
  const existingUrl = await existingApi.url;
  const updateResponse = await fetch(`${existingUrl}/company`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ location: "Boston" }),
  });
  assert.equal(updateResponse.status, 200);
  const update = existingApi.calls.find(([operation]) => operation === "findOneAndUpdate");
  assert.equal(update[1].user, recruiterId);
});
