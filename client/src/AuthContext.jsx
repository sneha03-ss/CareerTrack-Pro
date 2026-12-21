import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getCurrentUser, loginAccount } from "./authApi.js";

const TOKEN_KEY = "careertrack.accessToken";
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY));
  const [isSessionLoading, setIsSessionLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    let isActive = true;

    async function restoreSession() {
      const storedToken = sessionStorage.getItem(TOKEN_KEY);
      if (!storedToken) {
        if (isActive) setIsSessionLoading(false);
        return;
      }

      try {
        const response = await getCurrentUser(storedToken);
        if (isActive) {
          setToken(storedToken);
          setUser(response.data.user);
        }
      } catch (error) {
        sessionStorage.removeItem(TOKEN_KEY);
        if (isActive) {
          setToken(null);
          setUser(null);
          setSessionError(
            error.status === 401
              ? "Your session has expired. Please log in again."
              : error.message
          );
        }
      } finally {
        if (isActive) setIsSessionLoading(false);
      }
    }

    restoreSession();
    return () => {
      isActive = false;
    };
  }, []);

  async function login(credentials) {
    setSessionError("");
    const response = await loginAccount(credentials);
    const token = response.data?.token;
    if (!token) throw new Error("The server response did not include an access token.");

    try {
      sessionStorage.setItem(TOKEN_KEY, token);
      setToken(token);
      const currentUserResponse = await getCurrentUser(token);
      setUser(currentUserResponse.data.user);
      return currentUserResponse.data.user;
    } catch (error) {
      sessionStorage.removeItem(TOKEN_KEY);
      setToken(null);
      throw error;
    }
  }

  function logout() {
    sessionStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setSessionError("");
  }

  const value = useMemo(
    () => ({
      user,
      token,
      isSessionLoading,
      sessionError,
      clearSessionError: () => setSessionError(""),
      login,
      logout,
    }),
    [user, token, isSessionLoading, sessionError]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
