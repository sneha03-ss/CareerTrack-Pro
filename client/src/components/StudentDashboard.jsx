import { useCallback, useEffect, useState } from "react";
import { getStudentDashboard, StudentApiError } from "../studentApi.js";

function LoadingPanel({ message }) {
  return <div className="student-loading" role="status">{message}</div>;
}

function ApiError({ message, onRetry }) {
  return (
    <div className="student-error" role="alert">
      <p>{message}</p>
      <button className="text-button" type="button" onClick={onRetry}>Try again</button>
    </div>
  );
}

export default function StudentDashboard({
  token,
  user,
  onEditProfile,
  onBrowseOpportunities,
}) {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await getStudentDashboard(token);
      setDashboard(response.data);
    } catch (requestError) {
      setError(
        requestError instanceof StudentApiError
          ? requestError.message
          : "Unable to load your dashboard."
      );
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (isLoading) return <LoadingPanel message="Loading your dashboard..." />;
  if (error) return <ApiError message={error} onRetry={loadDashboard} />;

  const completion = dashboard.profileCompletion;
  return (
    <div className="student-content">
      <section className="student-welcome">
        <div>
          <p className="eyebrow">Student workspace</p>
          <h1>Welcome back, {user.name.split(" ")[0]}</h1>
          <p>Your next career step starts with a strong profile.</p>
        </div>
        <div className="student-welcome-actions">
          <button className="secondary-button compact-button" type="button"
            onClick={onEditProfile}>
            Edit profile
          </button>
          <button className="primary-button compact-button" type="button"
            onClick={onBrowseOpportunities}>
            Browse opportunities
          </button>
        </div>
      </section>

      <section className="student-stat-grid" aria-label="Career overview">
        <article className="student-stat-card">
          <span className="stat-label">Profile complete</span>
          <strong>{completion.percentage}%</strong>
          <span>{completion.completed} of {completion.total} profile steps</span>
        </article>
        <article className="student-stat-card">
          <span className="stat-label">Saved opportunities</span>
          <strong>{dashboard.savedOpportunities.count}</strong>
          <span>Roles to revisit</span>
        </article>
        <article className="student-stat-card">
          <span className="stat-label">Applications</span>
          <strong>{dashboard.applications.total}</strong>
          <span>Submitted applications</span>
        </article>
      </section>

      <div className="student-dashboard-grid">
        <section className="student-card completion-card">
          <div className="student-card-heading">
            <div>
              <p className="eyebrow">Profile strength</p>
              <h2>Ready for your next step</h2>
            </div>
            <strong className="completion-number">{completion.percentage}%</strong>
          </div>
          <div
            className="completion-track"
            role="progressbar"
            aria-label="Profile completion"
            aria-valuenow={completion.percentage}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${completion.percentage}%` }} />
          </div>
          <ul className="completion-list">
            {completion.items.map((item) => (
              <li key={item.key} className={item.complete ? "is-complete" : ""}>
                <span aria-hidden="true">{item.complete ? "✓" : "○"}</span>
                {item.label}
              </li>
            ))}
          </ul>
          <p className="muted-note">Profile completion is a setup checklist, not a readiness score.</p>
        </section>

        <section className="student-card application-card">
          <div className="student-card-heading">
            <div>
              <p className="eyebrow">Application activity</p>
              <h2>Your applications</h2>
            </div>
            <strong className="section-total">{dashboard.applications.total}</strong>
          </div>
          <div className="status-grid">
            {Object.entries(dashboard.applications.byStatus).map(([status, count]) => (
              <div className="status-row" key={status}>
                <span>{status}</span><strong>{count}</strong>
              </div>
            ))}
          </div>
          {dashboard.applications.recent.length > 0 && (
            <ul className="summary-list">
              {dashboard.applications.recent.map((application) => (
                <li key={application.id}>
                  <span>{application.opportunity?.title || "Opportunity"}</span>
                  <small>{application.status}</small>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="student-card saved-card">
        <div className="student-card-heading">
          <div>
            <p className="eyebrow">Shortlist</p>
            <h2>Saved opportunities</h2>
          </div>
          <strong className="section-total">{dashboard.savedOpportunities.count}</strong>
        </div>
        {dashboard.savedOpportunities.recent.length === 0 ? (
          <p className="empty-state">Your saved opportunities will appear here.</p>
        ) : (
          <div className="saved-opportunity-list">
            {dashboard.savedOpportunities.recent.map((saved) => (
              <article className="saved-opportunity" key={saved.id}>
                <span className="opportunity-icon" aria-hidden="true">↗</span>
                <div>
                  <h3>{saved.opportunity?.title || "Opportunity"}</h3>
                  <p>
                    {saved.opportunity?.company?.name || "Company"}
                    {saved.opportunity?.location ? ` · ${saved.opportunity.location}` : ""}
                  </p>
                </div>
                <span className="opportunity-type">{saved.opportunity?.type || "Role"}</span>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
