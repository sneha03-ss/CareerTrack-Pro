import assert from "node:assert/strict";
import express from "express";
import { afterEach, test } from "node:test";
import { createRecruiterController } from "../src/controllers/recruiterController.js";
import { createRecruiterRouter } from "../src/routes/recruiterRoutes.js";

const servers = [];
const recruiterId = "507f1f77bcf86cd799439011";
const opportunityId = "507f1f77bcf86cd799439012";

function queryResult(value) {
  return {
    sort() { return this; },
    select() { return this; },
    lean: async () => value,
  };
}

function createRecruiterApi({
  hasCompany = true,
  hasApplications = false,
  opportunityOverrides = {},
} = {}) {
  const calls = [];
  const opportunity = {
    _id: opportunityId,
    recruiter: recruiterId,
    company: "company-id",
    title: "Software Intern",
    description: "Build useful software.",
    type: "internship",
    status: "draft",
    applicationDeadline: new Date(Date.now() + 86400000),
    compensation: { minimum: 20, maximum: 40, currency: "USD" },
    eligibility: { minimumCgpa: 7, graduationYears: [2027, 2028] },
    ...opportunityOverrides,
  };
  const CompanyProfile = {
    findOne(filter) {
      calls.push(["company.findOne", filter]);
      return queryResult(hasCompany ? { _id: "company-id" } : null);
    },
  };
  const Opportunity = {
    find(filter) {
      calls.push(["opportunity.find", filter]);
      return queryResult([{ ...opportunity }]);
    },
    create: async (data) => {
      calls.push(["opportunity.create", data]);
      return { _id: opportunityId, ...data };
    },
    findOne(filter) {
      calls.push(["opportunity.findOne", filter]);
      return queryResult(
        filter._id === opportunityId && filter.recruiter === recruiterId
          ? { ...opportunity }
          : null
      );
    },
    findOneAndUpdate(filter, update, options) {
      calls.push(["opportunity.findOneAndUpdate", filter, update, options]);
      return queryResult({ ...opportunity, ...update.$set });
    },
    deleteOne: async (filter) => {
      calls.push(["opportunity.deleteOne", filter]);
      return { deletedCount: 1 };
    },
  };
  const Application = {
    exists: async (filter) => {
      calls.push(["application.exists", filter]);
      return hasApplications ? { _id: "application-id" } : null;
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
    controller: createRecruiterController({ CompanyProfile, Opportunity, Application }),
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

const validOpportunity = {
  title: "Software Intern",
  description: "Build useful software.",
  type: "internship",
};

test("opportunity routes require authentication and recruiter authorization", async () => {
  const api = createRecruiterApi();
  const url = await api.url;
  assert.equal((await fetch(`${url}/opportunities`)).status, 401);
  assert.equal((await fetch(`${url}/opportunities`, {
    headers: { authorization: "Bearer student" },
  })).status, 403);
  assert.equal(api.calls.length, 0);
});

test("recruiter opportunity listing and creation are scoped to their user and company", async () => {
  const api = createRecruiterApi();
  const url = await api.url;
  const headers = {
    authorization: "Bearer recruiter",
    "content-type": "application/json",
  };

  const listResponse = await fetch(`${url}/opportunities`, { headers });
  assert.equal(listResponse.status, 200);
  assert.equal((await listResponse.json()).data.opportunities[0].recruiter, undefined);
  assert.equal(api.calls[0][1].recruiter, recruiterId);

  const createResponse = await fetch(`${url}/opportunities`, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...validOpportunity, recruiter: "spoofed" }),
  });
  assert.equal(createResponse.status, 400);
  const validCreate = await fetch(`${url}/opportunities`, {
    method: "POST",
    headers,
    body: JSON.stringify(validOpportunity),
  });
  assert.equal(validCreate.status, 201);
  const created = (await validCreate.json()).data.opportunity;
  assert.equal(created.recruiter, undefined);
  const createCall = api.calls.find(([name]) => name === "opportunity.create");
  assert.equal(createCall[1].recruiter, recruiterId);
  assert.equal(createCall[1].company, "company-id");
});

test("opportunity creation requires a company profile", async () => {
  const api = createRecruiterApi({ hasCompany: false });
  const response = await fetch(`${await api.url}/opportunities`, {
    method: "POST",
    headers: {
      authorization: "Bearer recruiter",
      "content-type": "application/json",
    },
    body: JSON.stringify(validOpportunity),
  });
  assert.equal(response.status, 400);
  assert.equal(api.calls.some(([name]) => name === "opportunity.create"), false);
});

test("opportunity updates are owner-scoped and allow closing", async () => {
  const api = createRecruiterApi();
  const url = await api.url;
  const response = await fetch(`${url}/opportunities/${opportunityId}`, {
    method: "PATCH",
    headers: {
      authorization: "Bearer recruiter",
      "content-type": "application/json",
    },
    body: JSON.stringify({ status: "closed" }),
  });
  assert.equal(response.status, 200);
  const lookup = api.calls.find(([name]) => name === "opportunity.findOne");
  assert.deepEqual(lookup[1], { _id: opportunityId, recruiter: recruiterId });
  const update = api.calls.find(([name]) => name === "opportunity.findOneAndUpdate");
  assert.deepEqual(update[1], { _id: opportunityId, recruiter: recruiterId });
  assert.deepEqual(update[2].$set, { status: "closed" });
});

test("publishing a draft checks its saved deadline against the effective opportunity", async () => {
  const futureApi = createRecruiterApi();
  const futureResponse = await fetch(
    `${await futureApi.url}/opportunities/${opportunityId}`,
    {
      method: "PATCH",
      headers: {
        authorization: "Bearer recruiter",
        "content-type": "application/json",
      },
      body: JSON.stringify({ status: "active" }),
    }
  );
  assert.equal(futureResponse.status, 200);
  const futureUpdate = futureApi.calls.find(
    ([name]) => name === "opportunity.findOneAndUpdate"
  );
  assert.deepEqual(futureUpdate[2].$set, { status: "active" });

  const expiredApi = createRecruiterApi({
    opportunityOverrides: {
      applicationDeadline: new Date(Date.now() - 86400000),
    },
  });
  const expiredResponse = await fetch(
    `${await expiredApi.url}/opportunities/${opportunityId}`,
    {
      method: "PATCH",
      headers: {
        authorization: "Bearer recruiter",
        "content-type": "application/json",
      },
      body: JSON.stringify({ status: "active" }),
    }
  );
  assert.equal(expiredResponse.status, 400);
  assert.equal(
    expiredApi.calls.some(([name]) => name === "opportunity.findOneAndUpdate"),
    false
  );
});

test("active opportunity creation requires a future deadline", async () => {
  const headers = {
    authorization: "Bearer recruiter",
    "content-type": "application/json",
  };
  const missingApi = createRecruiterApi();
  const missingResponse = await fetch(
    `${await missingApi.url}/opportunities`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ ...validOpportunity, status: "active" }),
    }
  );
  assert.equal(missingResponse.status, 400);
  assert.equal(
    missingApi.calls.some(([name]) => name === "opportunity.create"),
    false
  );

  const futureApi = createRecruiterApi();
  const futureResponse = await fetch(
    `${await futureApi.url}/opportunities`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        ...validOpportunity,
        status: "active",
        applicationDeadline: new Date(Date.now() + 86400000).toISOString(),
      }),
    }
  );
  assert.equal(futureResponse.status, 201);
  const createCall = futureApi.calls.find(
    ([name]) => name === "opportunity.create"
  );
  assert.equal(createCall[1].status, "active");
});

test("active opportunities with expired or missing deadlines reject unrelated partial updates", async () => {
  const expiredApi = createRecruiterApi({
    opportunityOverrides: {
      status: "active",
      applicationDeadline: new Date(Date.now() - 86400000),
    },
  });
  const expiredResponse = await fetch(
    `${await expiredApi.url}/opportunities/${opportunityId}`,
    {
      method: "PATCH",
      headers: {
        authorization: "Bearer recruiter",
        "content-type": "application/json",
      },
      body: JSON.stringify({ description: "Updated details." }),
    }
  );
  assert.equal(expiredResponse.status, 400);
  assert.equal(
    expiredApi.calls.some(([name]) => name === "opportunity.findOneAndUpdate"),
    false
  );

  const missingApi = createRecruiterApi({
    opportunityOverrides: { status: "active", applicationDeadline: undefined },
  });
  const missingResponse = await fetch(
    `${await missingApi.url}/opportunities/${opportunityId}`,
    {
      method: "PATCH",
      headers: {
        authorization: "Bearer recruiter",
        "content-type": "application/json",
      },
      body: JSON.stringify({ description: "Updated details." }),
    }
  );
  assert.equal(missingResponse.status, 400);
  assert.equal(
    missingApi.calls.some(([name]) => name === "opportunity.findOneAndUpdate"),
    false
  );
});

test("partial opportunity updates validate effective state and preserve nested fields", async () => {
  const api = createRecruiterApi();
  const response = await fetch(
    `${await api.url}/opportunities/${opportunityId}`,
    {
      method: "PATCH",
      headers: {
        authorization: "Bearer recruiter",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        compensation: { minimum: 25 },
        eligibility: { minimumExperienceYears: 1 },
      }),
    }
  );
  assert.equal(response.status, 200);
  const update = api.calls.find(([name]) => name === "opportunity.findOneAndUpdate");
  assert.deepEqual(update[2].$set.compensation, {
    minimum: 25,
    maximum: 40,
    currency: "USD",
  });
  assert.deepEqual(update[2].$set.eligibility, {
    minimumCgpa: 7,
    graduationYears: [2027, 2028],
    minimumExperienceYears: 1,
  });
});

test("valid partial update to an active opportunity is accepted with a future deadline", async () => {
  const api = createRecruiterApi({
    opportunityOverrides: {
      status: "active",
      applicationDeadline: new Date(Date.now() + 86400000),
    },
  });
  const response = await fetch(
    `${await api.url}/opportunities/${opportunityId}`,
    {
      method: "PATCH",
      headers: {
        authorization: "Bearer recruiter",
        "content-type": "application/json",
      },
      body: JSON.stringify({ description: "Updated details." }),
    }
  );
  assert.equal(response.status, 200);
  const update = api.calls.find(([name]) => name === "opportunity.findOneAndUpdate");
  assert.deepEqual(update[2].$set, { description: "Updated details." });
});

test("opportunities with applications cannot be deleted, while empty ones can", async () => {
  const blockedApi = createRecruiterApi({ hasApplications: true });
  const blockedResponse = await fetch(
    `${await blockedApi.url}/opportunities/${opportunityId}`,
    { method: "DELETE", headers: { authorization: "Bearer recruiter" } }
  );
  assert.equal(blockedResponse.status, 409);
  assert.equal(blockedApi.calls.some(([name]) => name === "opportunity.deleteOne"), false);

  const deletableApi = createRecruiterApi();
  const deletedResponse = await fetch(
    `${await deletableApi.url}/opportunities/${opportunityId}`,
    { method: "DELETE", headers: { authorization: "Bearer recruiter" } }
  );
  assert.equal(deletedResponse.status, 200);
  const deletion = deletableApi.calls.find(([name]) => name === "opportunity.deleteOne");
  assert.deepEqual(deletion[1], { _id: opportunityId, recruiter: recruiterId });
});
