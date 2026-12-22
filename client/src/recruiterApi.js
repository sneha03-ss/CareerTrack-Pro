const API_BASE_URL = import.meta.env.VITE_API_URL || "";

export class RecruiterApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "RecruiterApiError";
    this.status = status;
  }
}

async function request(path, token, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new RecruiterApiError(
      "Unable to reach the server. Check your connection and try again.",
      0
    );
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new RecruiterApiError(
      body?.message || "The server could not complete your request.",
      response.status
    );
  }
  return body;
}

function sendJson(path, token, method, data) {
  return request(path, token, { method, body: JSON.stringify(data) });
}

export function getRecruiterDashboard(token) {
  return request("/api/recruiter/dashboard", token);
}

export function getRecruiterCompany(token) {
  return request("/api/recruiter/company", token);
}

export function saveRecruiterCompany(token, company) {
  return sendJson("/api/recruiter/company", token, "PUT", company);
}

export function getRecruiterOpportunities(token) {
  return request("/api/recruiter/opportunities", token);
}

export function createRecruiterOpportunity(token, opportunity) {
  return sendJson("/api/recruiter/opportunities", token, "POST", opportunity);
}

export function updateRecruiterOpportunity(token, opportunityId, changes) {
  return sendJson(
    `/api/recruiter/opportunities/${encodeURIComponent(opportunityId)}`,
    token,
    "PATCH",
    changes
  );
}

export function deleteRecruiterOpportunity(token, opportunityId) {
  return request(
    `/api/recruiter/opportunities/${encodeURIComponent(opportunityId)}`,
    token,
    { method: "DELETE" }
  );
}

export function getRecruiterApplications(token) {
  return request("/api/recruiter/applications", token);
}

export function updateRecruiterApplicationStatus(token, applicationId, status) {
  return sendJson(
    `/api/recruiter/applications/${encodeURIComponent(applicationId)}/status`,
    token,
    "PATCH",
    { status }
  );
}
