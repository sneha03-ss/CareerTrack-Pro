const API_BASE_URL = import.meta.env.VITE_API_URL || "";

export class StudentApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "StudentApiError";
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
    throw new StudentApiError(
      "Unable to reach the server. Check your connection and try again.",
      0
    );
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new StudentApiError(
      body?.message || "The server could not complete your request.",
      response.status
    );
  }
  return body;
}

export function getStudentProfile(token) {
  return request("/api/student/profile", token);
}

export function updateStudentProfile(token, profile) {
  return request("/api/student/profile", token, {
    method: "PATCH",
    body: JSON.stringify(profile),
  });
}

export function getStudentDashboard(token) {
  return request("/api/student/dashboard", token);
}
