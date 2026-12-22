import { useCallback, useEffect, useState } from "react";
import {
  createRecruiterOpportunity,
  deleteRecruiterOpportunity,
  getRecruiterApplications,
  getRecruiterCompany,
  getRecruiterDashboard,
  getRecruiterOpportunities,
  RecruiterApiError,
  saveRecruiterCompany,
  updateRecruiterApplicationStatus,
  updateRecruiterOpportunity,
} from "../recruiterApi.js";

const APPLICATION_STATUSES = [
  "Applied",
  "Under Review",
  "Shortlisted",
  "Interview",
  "Selected",
  "Rejected",
];

const EMPTY_OPPORTUNITY = {
  title: "",
  description: "",
  type: "internship",
  location: "",
  workMode: "onsite",
  applicationDeadline: "",
  requiredSkills: "",
  minimumCgpa: "",
  graduationYears: "",
};

function getErrorMessage(error, fallback) {
  return error instanceof RecruiterApiError ? error.message : fallback;
}

function LoadingPanel() {
  return <div className="student-loading" role="status">Loading your recruiter workspace...</div>;
}

function DashboardOverview({ dashboard }) {
  return (
    <>
      <section className="student-welcome">
        <div>
          <p className="eyebrow">Recruiter workspace</p>
          <h1>Welcome back, {dashboard.recruiter.name.split(" ")[0]}</h1>
          <p>{dashboard.company?.companyName || "Complete your company profile to get started."}</p>
        </div>
      </section>
      <section className="student-stat-grid recruiter-stat-grid" aria-label="Recruiter overview">
        <article className="student-stat-card">
          <span className="stat-label">Total opportunities</span>
          <strong>{dashboard.opportunities.total}</strong>
          <span>{dashboard.opportunities.byStatus.active} currently active</span>
        </article>
        <article className="student-stat-card">
          <span className="stat-label">Applications</span>
          <strong>{dashboard.applications.total}</strong>
          <span>Across your opportunities</span>
        </article>
        <article className="student-stat-card">
          <span className="stat-label">Shortlisted</span>
          <strong>{dashboard.applications.byStatus.Shortlisted || 0}</strong>
          <span>Applicants to follow up</span>
        </article>
      </section>
      <div className="recruiter-overview-grid">
        <section className="student-card">
          <div className="student-card-heading">
            <div><p className="eyebrow">Opportunity status</p><h2>Your listings</h2></div>
          </div>
          <div className="status-grid">
            {Object.entries(dashboard.opportunities.byStatus).map(([status, count]) => (
              <div className="status-row" key={status}>
                <span>{status}</span><strong>{count}</strong>
              </div>
            ))}
          </div>
        </section>
        <section className="student-card">
          <div className="student-card-heading">
            <div><p className="eyebrow">Applicant activity</p><h2>Application pipeline</h2></div>
          </div>
          <div className="status-grid">
            {APPLICATION_STATUSES.map((status) => (
              <div className="status-row" key={status}>
                <span>{status}</span><strong>{dashboard.applications.byStatus[status] || 0}</strong>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function CompanyEditor({ company, onSave, isSaving }) {
  const [values, setValues] = useState({
    companyName: company?.companyName || "",
    description: company?.description || "",
    website: company?.website || "",
    industry: company?.industry || "",
    location: company?.location || "",
    logoUrl: company?.logoUrl || "",
  });
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    setValues({
      companyName: company?.companyName || "",
      description: company?.description || "",
      website: company?.website || "",
      industry: company?.industry || "",
      location: company?.location || "",
      logoUrl: company?.logoUrl || "",
    });
  }, [company]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSaved("");
    if (!values.companyName.trim()) {
      setError("Company name is required.");
      return;
    }
    try {
      await onSave(values);
      setSaved("Company profile saved.");
    } catch (saveError) {
      setError(getErrorMessage(saveError, "Unable to save your company profile."));
    }
  }

  return (
    <section className="student-card recruiter-panel">
      <div className="student-card-heading">
        <div><p className="eyebrow">Company profile</p><h2>Represent your organization</h2></div>
      </div>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {saved && <div className="alert alert-success" role="status">{saved}</div>}
      <form className="profile-form recruiter-form" onSubmit={submit}>
        <div className="profile-form-grid">
          <Field label="Company name" value={values.companyName} maxLength={160}
            onChange={(companyName) => setValues({ ...values, companyName })} required />
          <Field label="Industry" value={values.industry} maxLength={120}
            onChange={(industry) => setValues({ ...values, industry })} />
          <Field label="Location" value={values.location} maxLength={160}
            onChange={(location) => setValues({ ...values, location })} />
          <Field label="Website" value={values.website} maxLength={2048}
            onChange={(website) => setValues({ ...values, website })} type="url" />
          <Field label="Logo URL" value={values.logoUrl} maxLength={2048}
            onChange={(logoUrl) => setValues({ ...values, logoUrl })} type="url" />
        </div>
        <Field label="Company description" value={values.description} maxLength={4000}
          onChange={(description) => setValues({ ...values, description })} multiline />
        <button className="primary-button compact-button" type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save company profile"}
        </button>
      </form>
    </section>
  );
}

function Field({ label, value, onChange, type = "text", maxLength, required = false, multiline = false }) {
  const id = `recruiter-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className="field-group">
      <label htmlFor={id}>{label}</label>
      {multiline ? (
        <textarea id={id} value={value} maxLength={maxLength} onChange={(event) => onChange(event.target.value)} rows={4} />
      ) : (
        <input id={id} type={type} value={value} maxLength={maxLength} required={required}
          onChange={(event) => onChange(event.target.value)} />
      )}
    </div>
  );
}

function OpportunityEditor({ initial, onSubmit, onCancel, isSaving }) {
  const [values, setValues] = useState(() => initial ? {
    ...EMPTY_OPPORTUNITY,
    ...initial,
    applicationDeadline: initial.applicationDeadline?.slice(0, 10) || "",
    requiredSkills: (initial.requiredSkills || []).map((skill) => skill.name).join(", "),
    minimumCgpa: initial.eligibility?.minimumCgpa ?? "",
    graduationYears: (initial.eligibility?.graduationYears || []).join(", "),
  } : EMPTY_OPPORTUNITY);
  const [error, setError] = useState("");

  function set(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    const skills = values.requiredSkills.split(",").map((name) => name.trim()).filter(Boolean);
    const years = values.graduationYears.split(",").map((year) => year.trim()).filter(Boolean);
    const payload = {
      title: values.title,
      description: values.description,
      type: values.type,
      location: values.location,
      workMode: values.workMode,
      applicationDeadline: values.applicationDeadline || null,
      requiredSkills: skills.map((name) => ({ name, category: "technical" })),
      eligibility: {
        ...(values.minimumCgpa !== "" ? { minimumCgpa: Number(values.minimumCgpa) } : {}),
        ...(years.length ? { graduationYears: years.map(Number) } : {}),
      },
    };
    if (initial) {
      payload.status = initial.status;
    }
    try {
      await onSubmit(payload);
    } catch (submitError) {
      setError(getErrorMessage(submitError, "Unable to save this opportunity."));
    }
  }

  return (
    <form className="student-card profile-form recruiter-opportunity-form" onSubmit={submit}>
      <div className="student-card-heading">
        <div><p className="eyebrow">{initial ? "Update listing" : "New listing"}</p>
          <h2>{initial ? "Edit opportunity" : "Create an opportunity"}</h2></div>
      </div>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="profile-form-grid">
        <Field label="Opportunity title" value={values.title} maxLength={160} required onChange={(value) => set("title", value)} />
        <div className="field-group">
          <label htmlFor="opportunity-type">Type</label>
          <select id="opportunity-type" value={values.type} onChange={(event) => set("type", event.target.value)}>
            <option value="internship">Internship</option><option value="full-time">Full-time</option>
          </select>
        </div>
        <Field label="Location" value={values.location} maxLength={160} onChange={(value) => set("location", value)} />
        <div className="field-group">
          <label htmlFor="opportunity-work-mode">Work mode</label>
          <select id="opportunity-work-mode" value={values.workMode} onChange={(event) => set("workMode", event.target.value)}>
            <option value="onsite">On-site</option><option value="hybrid">Hybrid</option><option value="remote">Remote</option>
          </select>
        </div>
        <Field label="Application deadline" value={values.applicationDeadline} type="date" required
          onChange={(value) => set("applicationDeadline", value)} />
        <Field label="Required skills (comma-separated)" value={values.requiredSkills}
          onChange={(value) => set("requiredSkills", value)} />
        <Field label="Minimum CGPA" value={values.minimumCgpa} type="number"
          onChange={(value) => set("minimumCgpa", value)} />
        <Field label="Eligible graduation years" value={values.graduationYears}
          onChange={(value) => set("graduationYears", value)} />
      </div>
      <Field label="Description" value={values.description} maxLength={12000} required multiline
        onChange={(value) => set("description", value)} />
      <div className="profile-form-actions">
        <button className="secondary-button" type="button" onClick={onCancel}>Cancel</button>
        <button className="primary-button" type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : initial ? "Save changes" : "Create listing"}
        </button>
      </div>
    </form>
  );
}

function OpportunitiesPanel({ token, opportunities, onRefresh }) {
  const [editing, setEditing] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(payload) {
    setIsSaving(true);
    try {
      if (editing) {
        await updateRecruiterOpportunity(token, editing._id, payload);
      } else {
        await createRecruiterOpportunity(token, payload);
      }
      setEditing(null);
      setIsCreating(false);
      await onRefresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function setStatus(opportunity) {
    setError("");
    try {
      const status = opportunity.status === "active" ? "closed" : "active";
      await updateRecruiterOpportunity(token, opportunity._id, { status });
      await onRefresh();
    } catch (actionError) {
      setError(getErrorMessage(actionError, "Unable to update this opportunity."));
    }
  }

  async function remove(opportunity) {
    setError("");
    if (!window.confirm(`Delete "${opportunity.title}"? Opportunities with applications cannot be deleted.`)) return;
    try {
      await deleteRecruiterOpportunity(token, opportunity._id);
      await onRefresh();
    } catch (actionError) {
      setError(getErrorMessage(actionError, "Unable to delete this opportunity."));
    }
  }

  return (
    <div className="recruiter-panel-stack">
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!editing && !isCreating && (
        <section className="student-card recruiter-panel">
          <div className="student-card-heading">
            <div><p className="eyebrow">Opportunity management</p><h2>Your listings</h2></div>
            <button className="primary-button compact-button" type="button" onClick={() => setIsCreating(true)}>New opportunity</button>
          </div>
          {opportunities.length === 0 ? <p className="empty-state">No opportunities yet. Create your first listing.</p> : (
            <div className="recruiter-opportunity-list">
              {opportunities.map((opportunity) => (
                <article className="recruiter-opportunity" key={opportunity._id}>
                  <div className="recruiter-opportunity-copy">
                    <span className={`opportunity-status status-${opportunity.status}`}>{opportunity.status}</span>
                    <h3>{opportunity.title}</h3>
                    <p>{opportunity.type} · {opportunity.location || "Location not specified"} · Deadline {opportunity.applicationDeadline?.slice(0, 10) || "not set"}</p>
                  </div>
                  <div className="recruiter-opportunity-actions">
                    <button type="button" className="text-button" onClick={() => setEditing(opportunity)}>Edit</button>
                    <button type="button" className="text-button" onClick={() => setStatus(opportunity)}>
                      {opportunity.status === "active" ? "Close" : "Publish"}
                    </button>
                    <button type="button" className="danger-text-button" onClick={() => remove(opportunity)}>Delete</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
      {(editing || isCreating) && (
        <OpportunityEditor
          initial={editing}
          isSaving={isSaving}
          onSubmit={save}
          onCancel={() => { setEditing(null); setIsCreating(false); }}
        />
      )}
    </div>
  );
}

function ApplicationsPanel({ token, applications, onRefresh }) {
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  async function changeStatus(application, status) {
    setError("");
    setUpdatingId(application.id);
    try {
      await updateRecruiterApplicationStatus(token, application.id, status);
      await onRefresh();
    } catch (updateError) {
      setError(getErrorMessage(updateError, "Unable to update this application."));
    } finally {
      setUpdatingId("");
    }
  }

  return (
    <section className="student-card recruiter-panel">
      <div className="student-card-heading">
        <div><p className="eyebrow">Applicant management</p><h2>Applications to your opportunities</h2></div>
      </div>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {applications.length === 0 ? <p className="empty-state">Applications will appear here when students apply.</p> : (
        <div className="recruiter-applications">
          {applications.map((application) => (
            <article className="recruiter-application" key={application.id}>
              <div>
                <h3>{application.student?.name || "Student"}</h3>
                <p>{application.opportunity?.title || "Opportunity"} · Applied {new Date(application.appliedAt).toLocaleDateString()}</p>
                {application.student?.profile?.education?.institution && (
                  <small>{application.student.profile.education.institution}
                    {application.student.profile.education.degree ? ` · ${application.student.profile.education.degree}` : ""}
                  </small>
                )}
                {application.student?.profile?.skills?.length > 0 && (
                  <div className="applicant-skills">
                    {application.student.profile.skills.map((skill) => <span key={skill.name}>{skill.name}</span>)}
                  </div>
                )}
                {application.student?.profile?.resumeUrl && (
                  <a href={application.student.profile.resumeUrl} target="_blank" rel="noreferrer">View resume</a>
                )}
              </div>
              <div className="application-status-control">
                <label htmlFor={`status-${application.id}`}>Status</label>
                <select id={`status-${application.id}`} value={application.status}
                  disabled={updatingId === application.id}
                  onChange={(event) => changeStatus(application, event.target.value)}>
                  {APPLICATION_STATUSES.map((status) => <option key={status}>{status}</option>)}
                </select>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function RecruiterDashboard({ token, onLogout }) {
  const [tab, setTab] = useState("overview");
  const [dashboard, setDashboard] = useState(null);
  const [company, setCompany] = useState(null);
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingCompany, setIsSavingCompany] = useState(false);
  const [error, setError] = useState("");

  const refreshDashboard = useCallback(async () => {
    const response = await getRecruiterDashboard(token);
    setDashboard(response.data);
    setCompany(response.data.company);
  }, [token]);

  const refreshOpportunities = useCallback(async () => {
    const response = await getRecruiterOpportunities(token);
    setOpportunities(response.data.opportunities);
  }, [token]);

  const refreshApplications = useCallback(async () => {
    const response = await getRecruiterApplications(token);
    setApplications(response.data.applications);
  }, [token]);

  const loadWorkspace = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [dashboardResponse, companyResponse, opportunityResponse, applicationResponse] =
        await Promise.all([
          getRecruiterDashboard(token),
          getRecruiterCompany(token),
          getRecruiterOpportunities(token),
          getRecruiterApplications(token),
        ]);
      setDashboard(dashboardResponse.data);
      setCompany(companyResponse.data.company);
      setOpportunities(opportunityResponse.data.opportunities);
      setApplications(applicationResponse.data.applications);
    } catch (loadError) {
      setError(getErrorMessage(loadError, "Unable to load your recruiter workspace."));
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => { loadWorkspace(); }, [loadWorkspace]);

  async function saveCompany(values) {
    setIsSavingCompany(true);
    try {
      const response = await saveRecruiterCompany(token, values);
      setCompany(response.data.company);
      await refreshDashboard();
    } finally {
      setIsSavingCompany(false);
    }
  }

  if (isLoading) return <LoadingPanel />;
  if (error) return (
    <div className="student-error recruiter-load-error" role="alert">
      <p>{error}</p>
      {error && <button className="text-button" type="button" onClick={loadWorkspace}>Try again</button>}
    </div>
  );
  if (!dashboard) return null;

  const tabs = [
    ["overview", "Overview"],
    ["company", "Company profile"],
    ["opportunities", "Opportunities"],
    ["applications", "Applicants"],
  ];
  return (
    <main className="authenticated-shell">
      <header className="topbar student-topbar">
        <div className="brand" aria-label="CareerTrack Pro">
          <span className="brand-mark"><span /><span /><span /></span>
          <span className="brand-name">CareerTrack <strong>Pro</strong></span>
        </div>
        <nav className="student-nav" aria-label="Recruiter navigation">
          {tabs.map(([id, label]) => (
            <button type="button" key={id} className={tab === id ? "active" : ""}
              onClick={() => setTab(id)}>{label}</button>
          ))}
        </nav>
        <button className="logout-button" type="button" onClick={onLogout}>Log out</button>
      </header>
      <div className="student-content recruiter-content">
        {tab === "overview" && <DashboardOverview dashboard={dashboard} />}
        {tab === "company" && (
          <CompanyEditor company={company} onSave={saveCompany} isSaving={isSavingCompany} />
        )}
        {tab === "opportunities" && (
          <OpportunitiesPanel token={token} opportunities={opportunities} onRefresh={refreshOpportunities} />
        )}
        {tab === "applications" && (
          <ApplicationsPanel token={token} applications={applications} onRefresh={refreshApplications} />
        )}
      </div>
    </main>
  );
}
