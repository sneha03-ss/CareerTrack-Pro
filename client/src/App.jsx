import { useEffect, useState } from "react";
import { AuthApiError, registerAccount } from "./authApi.js";
import { useAuth } from "./AuthContext.jsx";
import StudentDashboard from "./components/StudentDashboard.jsx";
import StudentProfileForm from "./components/StudentProfileForm.jsx";
import RecruiterDashboard from "./components/RecruiterDashboard.jsx";
import StudentOpportunityBrowser from "./components/StudentOpportunityBrowser.jsx";
import StudentApplications from "./components/StudentApplications.jsx";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Brand() {
  return (
    <div className="brand" aria-label="CareerTrack Pro">
      <span className="brand-mark"><span /><span /><span /></span>
      <span className="brand-name">CareerTrack <strong>Pro</strong></span>
    </div>
  );
}

function PasswordField({ id, label, value, onChange, error, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="field-group">
      <label htmlFor={id}>{label}</label>
      <div className="password-control">
        <input id={id} name={id} type={visible ? "text" : "password"} value={value}
          onChange={onChange} autoComplete={autoComplete} aria-invalid={Boolean(error)} />
        <button type="button" className="visibility-button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}>
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

function LoginForm({ onSwitch }) {
  const { login, sessionError, clearSessionError } = useAuth();
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateValue(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
    setSubmitError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!EMAIL_PATTERN.test(values.email.trim())) nextErrors.email = "Enter a valid email address.";
    if (!values.password) nextErrors.password = "Enter your password.";
    if (Object.keys(nextErrors).length) return setErrors(nextErrors);

    setIsSubmitting(true);
    setSubmitError("");
    clearSessionError();
    try {
      await login(values);
    } catch (error) {
      setSubmitError(error instanceof AuthApiError ? error.message : "Unable to log in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <div className="form-heading">
        <p className="eyebrow">Welcome back</p>
        <h1>Sign in to CareerTrack</h1>
        <p>Continue building your career momentum.</p>
      </div>
      {(submitError || sessionError) && <div className="alert alert-error" role="alert">{submitError || sessionError}</div>}
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="field-group">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" value={values.email}
            onChange={updateValue} autoComplete="email" placeholder="you@example.com" />
          {errors.email && <p className="field-error">{errors.email}</p>}
        </div>
        <PasswordField id="password" label="Password" value={values.password}
          onChange={updateValue} error={errors.password} autoComplete="current-password" />
        <button className="primary-button" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
      <p className="form-switch">New to CareerTrack Pro?
        <button type="button" onClick={onSwitch}>Create an account</button>
      </p>
    </>
  );
}

function RegistrationForm({ onSwitch }) {
  const [values, setValues] = useState({ name: "", email: "", password: "", role: "student" });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateValue(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
    setSubmitError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!values.name.trim() || values.name.trim().length > 100) nextErrors.name = "Enter a name of 100 characters or fewer.";
    if (!EMAIL_PATTERN.test(values.email.trim()) || values.email.length > 254) nextErrors.email = "Enter a valid email address.";
    if (values.password.length < 8) nextErrors.password = "Password must be at least 8 characters.";
    else if (new TextEncoder().encode(values.password).length > 72) nextErrors.password = "Password must be no more than 72 UTF-8 bytes.";
    if (!["student", "recruiter"].includes(values.role)) nextErrors.role = "Choose a role.";
    if (Object.keys(nextErrors).length) return setErrors(nextErrors);

    setIsSubmitting(true);
    setSubmitError("");
    setSuccess("");
    try {
      const response = await registerAccount(values);
      setSuccess(response.message || "Registration received. Please log in to continue.");
    } catch (error) {
      setSubmitError(error instanceof AuthApiError ? error.message : "Unable to create your account. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <div className="form-heading">
        <p className="eyebrow">Get started</p>
        <h1>Create your account</h1>
        <p>Choose how you will use CareerTrack Pro.</p>
      </div>
      {submitError && <div className="alert alert-error" role="alert">{submitError}</div>}
      {success && (
        <div className="alert alert-success" role="status">
          <strong>Account request received</strong>
          <p>{success}</p>
        </div>
      )}
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <fieldset className="role-picker">
          <legend>I am a</legend>
          <div className="role-options">
            {[["student", "Student", "Find opportunities"], ["recruiter", "Recruiter", "Discover talent"]].map(
              ([role, title, subtitle]) => (
                <label className={values.role === role ? "role-card selected" : "role-card"} key={role}>
                  <input type="radio" name="role" value={role} checked={values.role === role} onChange={updateValue} />
                  <span><strong>{title}</strong><small>{subtitle}</small></span>
                </label>
              )
            )}
          </div>
        </fieldset>
        <div className="field-group">
          <label htmlFor="name">Full name</label>
          <input id="name" name="name" value={values.name} onChange={updateValue}
            autoComplete="name" placeholder="Taylor Morgan" />
          {errors.name && <p className="field-error">{errors.name}</p>}
        </div>
        <div className="field-group">
          <label htmlFor="register-email">Email address</label>
          <input id="register-email" name="email" type="email" value={values.email}
            onChange={updateValue} autoComplete="email" placeholder="you@example.com" />
          {errors.email && <p className="field-error">{errors.email}</p>}
        </div>
        <PasswordField id="register-password" label="Password" value={values.password}
          onChange={(event) => updateValue({ target: { name: "password", value: event.target.value } })}
          error={errors.password} autoComplete="new-password" />
        <button className="primary-button" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating account..." : "Create account"}
        </button>
        {success && <button className="secondary-button" type="button" onClick={onSwitch}>Continue to sign in</button>}
      </form>
      {!success && <p className="form-switch">Already have an account?
        <button type="button" onClick={onSwitch}>Sign in</button>
      </p>}
    </>
  );
}

function AuthenticatedView() {
  const { user, token, logout } = useAuth();
  const [studentView, setStudentView] = useState("dashboard");

  if (user.role !== "student") {
    return <RecruiterDashboard token={token} onLogout={logout} />;
  }

  return (
    <main className="authenticated-shell">
      <header className="topbar student-topbar">
        <Brand />
        <nav className="student-nav" aria-label="Student navigation">
          <button type="button" className={studentView === "dashboard" ? "active" : ""}
            onClick={() => setStudentView("dashboard")}>Overview</button>
          <button type="button" className={studentView === "opportunities" ? "active" : ""}
            onClick={() => setStudentView("opportunities")}>Opportunities</button>
          <button type="button" className={studentView === "applications" ? "active" : ""}
            onClick={() => setStudentView("applications")}>My applications</button>
          <button type="button" className={studentView === "profile" ? "active" : ""}
            onClick={() => setStudentView("profile")}>My profile</button>
        </nav>
        <button className="logout-button" type="button" onClick={logout}>Log out</button>
      </header>
      {studentView === "dashboard" ? (
        <StudentDashboard
          token={token}
          user={user}
          onEditProfile={() => setStudentView("profile")}
          onBrowseOpportunities={() => setStudentView("opportunities")}
        />
      ) : studentView === "profile" ? (
        <StudentProfileForm
          token={token}
          user={user}
          onBack={() => setStudentView("dashboard")}
        />
      ) : studentView === "opportunities" ? (
        <StudentOpportunityBrowser token={token} />
      ) : (
        <StudentApplications
          token={token}
          onBrowseOpportunities={() => setStudentView("opportunities")}
        />
      )}
    </main>
  );
}

function App() {
  const { user, isSessionLoading } = useAuth();
  const [mode, setMode] = useState("login");
  useEffect(() => { document.title = "CareerTrack Pro"; }, []);

  if (isSessionLoading) return <main className="loading-shell"><Brand /><p>Restoring your session...</p></main>;
  if (user) return <AuthenticatedView />;

  return (
    <main className="auth-shell">
      <aside className="auth-showcase">
        <Brand />
        <div className="showcase-copy">
          <p className="eyebrow">Career readiness, simplified</p>
          <h2>Turn every opportunity into a clear next step.</h2>
          <p>Discover roles, strengthen your readiness, and move toward the career you want.</p>
        </div>
      </aside>
      <section className="auth-panel">
        <div className="mobile-brand"><Brand /></div>
        <div className="auth-card">
          {mode === "login" ? <LoginForm onSwitch={() => setMode("register")} /> :
            <RegistrationForm onSwitch={() => setMode("login")} />}
        </div>
      </section>
    </main>
  );
}

export default App;

