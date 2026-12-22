import { useCallback, useEffect, useState } from "react";
import { getStudentApplications, StudentApiError } from "../studentApi.js";

function getErrorMessage(error) {
  return error instanceof StudentApiError
    ? error.message
    : "Unable to load your applications.";
}

export default function StudentApplications({ token, onBrowseOpportunities }) {
  const [applications, setApplications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadApplications = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await getStudentApplications(token);
      setApplications(response.data.applications);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  return (
    <div className="student-content applications-content">
      <section className="student-welcome">
        <div>
          <p className="eyebrow">Application activity</p>
          <h1>My applications</h1>
          <p>Track the opportunities you have applied to and their current status.</p>
        </div>
        <button className="primary-button compact-button" type="button"
          onClick={onBrowseOpportunities}>
          Find opportunities
        </button>
      </section>

      {isLoading ? (
        <div className="student-loading" role="status">Loading your applications...</div>
      ) : error ? (
        <div className="student-error" role="alert">
          <p>{error}</p>
          <button className="text-button" type="button" onClick={loadApplications}>
            Try again
          </button>
        </div>
      ) : applications.length ? (
        <section className="student-card my-applications-list">
          {applications.map((application) => (
            <article className="my-application-row" key={application.id}>
              <div>
                <h2>{application.opportunity?.title || "Opportunity no longer available"}</h2>
                <p>
                  {application.opportunity?.company?.name || "Company"}
                  {application.opportunity?.location
                    ? ` · ${application.opportunity.location}`
                    : ""}
                  {application.opportunity?.type
                    ? ` · ${application.opportunity.type}`
                    : ""}
                </p>
                <small>Applied {new Date(application.appliedAt).toLocaleDateString()}</small>
              </div>
              <span className="student-application-status">{application.status}</span>
            </article>
          ))}
        </section>
      ) : (
        <section className="student-card opportunity-empty">
          <h2>No applications yet</h2>
          <p>When you apply to an opportunity, its status will appear here.</p>
          <button className="primary-button compact-button" type="button"
            onClick={onBrowseOpportunities}>
            Browse opportunities
          </button>
        </section>
      )}
    </div>
  );
}
