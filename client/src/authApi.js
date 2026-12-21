const API_BASE_URL = import.meta.env.VITE_API_URL || "";

async function request(path, options = {}) {
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  } catch {
    throw new AuthApiError(
      "Unable to reach the server. Check that the backend is running.",
      0
    );
  }

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new AuthApiError(
      body?.message || "The server could not complete your request.",
      response.status
    );
  }

  return body;
}

export class AuthApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "AuthApiError";
    this.status = status;
  }
}

export function registerAccount({ name, email, password, role }) {
  return request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password, role }),
  });
}

export function loginAccount({ email, password }) {
  return request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function getCurrentUser(token) {
  return request("/api/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
}
