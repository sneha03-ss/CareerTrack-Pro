import { useCallback, useEffect, useState } from "react";
import {
  applyToStudentOpportunity,
  getStudentApplications,
  getStudentOpportunity,
  getStudentOpportunities,
  StudentApiError,
} from "../studentApi.js";

const EMPTY_FILTERS = { title: "", location: "", skill: "" };

function getErrorMessage(error, fallback) {
  return error instanceof StudentApiError ? error.message : fallback;
}

function formatDeadline(value) {
  if (!value) return "Not specified";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not specified" : date.toLocaleDateString();
}

export default function StudentOpportunityBrowser({ token }) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [formValues, setFormValues] = useState(EMPTY_FILTERS);
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [selected, setSelected] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadResults = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [opportunityResponse, applicationResponse] = await Promise.all([
        getStudentOpportunities(token, filters),
        getStudentApplications(token),
      ]);
      setOpportunities(opportunityResponse.data.opportunities);
      setApplications(applicationResponse.data.applications);
    } catch (loadError) {
      setError(getErrorMessage(loadError, "Unable to load opportunities."));
    } finally {
      setIsLoading(false);
    }
  }, [filters, token]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  async function openDetails(opportunityId) {
    setSelected(null);
    setConfirming(false);
    setNotice("");
    setError("");
    setIsLoadingDetail(true);
    try {
      const response = await getStudentOpportunity(token, opportunityId);
      setSelected(response.data.opportunity);
    } catch (detailError) {
      setError(getErrorMessage(detailError, "Unable to load this opportunity."));
    } finally {
      setIsLoadingDetail(false);
    }
  }

  async function submitApplication() {
    if (!selected) return;
    setIsApplying(true);
    setError("");
    try {
      const response = await applyToStudentOpportunity(token, selected.id);
      const applicationResponse = await getStudentApplications(token);
      setApplications(applicationResponse.data.applications);
      setConfirming(false);
      setNotice(response.message || "Your application was submitted.");
    } catch (applyError) {
      setError(getErrorMessage(applyError, "Unable to submit your application."));
    } finally {
      setIsApplying(false);
    }
  }

  function applyFilters(event) {
    event.preventDefault();
    setFilters({
      title: formValues.title.trim(),
      location: formValues.location.trim(),
      skill: formValues.skill.trim(),
    });
    setSelected(null);
    setNotice("");
  }

  const existingApplication = selected
    ? applications.find(
        (application) => application.opportunity?.id === selected.id
      )
    : null;

  return (
    <div className="student-content opportunity-content">
      <section className="student-welcome">
        <div>
          <p className="eyebrow">Explore opportunities</p>
          <h1>Find your next step</h1>
          <p>Browse current roles and apply directly through CareerTrack Pro.</p>
        </div>
      </section>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}

      {selected ? (
        <section className="student-card opportunity-detail">
          <button
            type="button"
            className="text-button opportunity-back"
            onClick={() => {
              setSelected(null);
              setConfirming(false);
            }}
          >
            Back to opportunities
          </button>
          <p className="eyebrow">{selected.type} · {selected.workMode}</p>
          <h2>{selected.title}</h2>
          <p className="opportunity-company">
            {selected.company?.name || "Company"}
            {selected.location ? ` · ${selected.location}` : ""}
          </p>
          <div className="opportunity-detail-grid">
            <section>
              <h3>About the role</h3>
              <p className="opportunity-description">{selected.description}</p>
            </section>
            <section>
              <h3>Requirements</h3>
              {selected.requiredSkills.length ? (
                <ul className="opportunity-skill-list">
                  {selected.requiredSkills.map((skill) => (
                    <li key={`${skill.name}-${skill.category}`}>{skill.name}</li>
                  ))}
                </ul>
              ) : <p className="muted-note">No specific skills listed.</p>}
            </section>
            <section>
              <h3>Eligibility</h3>
              <ul className="opportunity-facts">
                {selected.eligibility.minimumCgpa != null && (
                  <li>Minimum CGPA: {selected.eligibility.minimumCgpa}</li>
                )}
                {selected.eligibility.graduationYears?.length > 0 && (
                  <li>Graduation years: {selected.eligibility.graduationYears.join(", ")}</li>
                )}
                {selected.eligibility.minimumExperienceYears != null && (
                  <li>Experience: {selected.eligibility.minimumExperienceYears}+ years</li>
                )}
                {!selected.eligibility.minimumCgpa &&
                  !selected.eligibility.graduationYears?.length &&
                  selected.eligibility.minimumExperienceYears == null && (
                    <li>No additional eligibility criteria listed.</li>
                  )}
              </ul>
            </section>
            <section>
              <h3>Application deadline</h3>
              <p>{formatDeadline(selected.applicationDeadline)}</p>
            </section>
          </div>
          {selected.compensation && (
            <p className="opportunity-compensation">
              Compensation: {selected.compensation.minimum ?? "—"}
              {selected.compensation.maximum != null
                ? `–${selected.compensation.maximum}`
                : ""}{" "}
              {selected.compensation.currency || ""}
              {selected.compensation.period &&
              selected.compensation.period !== "unspecified"
                ? ` · ${selected.compensation.period}`
                : ""}
            </p>
          )}

          {existingApplication ? (
            <p className="application-already-submitted" role="status">
              You applied to this opportunity · {existingApplication.status}
            </p>
          ) : (
            <button
              type="button"
              className="primary-button compact-button"
              onClick={() => setConfirming(true)}
            >
              Apply now
            </button>
          )}
          {confirming && (
            <div className="application-confirmation" role="dialog" aria-modal="true"
              aria-labelledby="application-confirm-title">
              <h3 id="application-confirm-title">Confirm your application</h3>
              <p>
                Submit an application for <strong>{selected.title}</strong> at{" "}
                <strong>{selected.company?.name || "this company"}</strong>?
              </p>
              <div className="profile-form-actions">
                <button className="secondary-button" type="button"
                  disabled={isApplying} onClick={() => setConfirming(false)}>
                  Cancel
                </button>
                <button className="primary-button" type="button"
                  disabled={isApplying} onClick={submitApplication}>
                  {isApplying ? "Submitting..." : "Confirm application"}
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        <>
          <form className="student-card opportunity-filter-form" onSubmit={applyFilters}>
            <div className="field-group">
              <label htmlFor="opportunity-title-filter">Job title</label>
              <input id="opportunity-title-filter" maxLength={160}
                value={formValues.title}
                onChange={(event) => setFormValues({
                  ...formValues,
                  title: event.target.value,
                })} />
            </div>
            <div className="field-group">
              <label htmlFor="opportunity-location-filter">Location</label>
              <input id="opportunity-location-filter" maxLength={160}
                value={formValues.location}
                onChange={(event) => setFormValues({
                  ...formValues,
                  location: event.target.value,
                })} />
            </div>
            <div className="field-group">
              <label htmlFor="opportunity-skill-filter">Required skill</label>
              <input id="opportunity-skill-filter" maxLength={80}
                value={formValues.skill}
                onChange={(event) => setFormValues({
                  ...formValues,
                  skill: event.target.value,
                })} />
            </div>
            <button className="primary-button compact-button" type="submit">
              Search
            </button>
          </form>

          {isLoading ? (
            <div className="student-loading" role="status">Loading opportunities...</div>
          ) : isLoadingDetail ? (
            <div className="student-loading" role="status">Loading opportunity details...</div>
          ) : opportunities.length ? (
            <div className="opportunity-results">
              {opportunities.map((opportunity) => {
                const application = applications.find(
                  (item) => item.opportunity?.id === opportunity.id
                );
                return (
                  <article className="student-card opportunity-result" key={opportunity.id}>
                    <div className="opportunity-result-main">
                      <p className="eyebrow">{opportunity.type} · {opportunity.workMode}</p>
                      <h2>{opportunity.title}</h2>
                      <p>{opportunity.company?.name || "Company"}
                        {opportunity.location ? ` · ${opportunity.location}` : ""}
                      </p>
                      <div className="applicant-skills">
                        {opportunity.requiredSkills.slice(0, 5).map((skill) => (
                          <span key={`${opportunity.id}-${skill.name}`}>{skill.name}</span>
                        ))}
                      </div>
                    </div>
                    <div className="opportunity-result-action">
                      {application ? (
                        <span className="application-already-submitted">
                          Applied · {application.status}
                        </span>
                      ) : (
                        <span className="opportunity-deadline">
                          Deadline {formatDeadline(opportunity.applicationDeadline)}
                        </span>
                      )}
                      <button className="secondary-button" type="button"
                        onClick={() => openDetails(opportunity.id)}>
                        View details
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <section className="student-card opportunity-empty">
              <h2>No opportunities found</h2>
              <p>Try changing your title, location, or skill filters.</p>
              {(filters.title || filters.location || filters.skill) && (
                <button className="text-button" type="button"
                  onClick={() => {
                    setFormValues(EMPTY_FILTERS);
                    setFilters(EMPTY_FILTERS);
                  }}>
                  Clear filters
                </button>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
