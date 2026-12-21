import { useCallback, useEffect, useState } from "react";
import {
  getStudentProfile,
  StudentApiError,
  updateStudentProfile,
} from "../studentApi.js";

const emptyProfile = {
  phone: "",
  location: "",
  resumeUrl: "",
  education: { institution: "", degree: "", graduationYear: "", cgpa: "" },
  skills: [],
  programmingLanguages: [],
  tools: [],
};

function toFormProfile(profile) {
  return {
    ...emptyProfile,
    ...profile,
    education: { ...emptyProfile.education, ...profile?.education },
    skills: profile?.skills || [],
    programmingLanguages: profile?.programmingLanguages || [],
    tools: profile?.tools || [],
  };
}

function splitLines(value) {
  return value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
}

export default function StudentProfileForm({ token, user, onBack }) {
  const [values, setValues] = useState(emptyProfile);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadProfile = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await getStudentProfile(token);
      setValues(toFormProfile(response.data.profile));
      setHasLoaded(true);
    } catch (requestError) {
      setError(
        requestError instanceof StudentApiError
          ? requestError.message
          : "Unable to load your profile."
      );
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  function updateField(event) {
    const { name, value } = event.target;
    if (name.startsWith("education.")) {
      const key = name.slice("education.".length);
      setValues((current) => ({
        ...current,
        education: { ...current.education, [key]: value },
      }));
    } else {
      setValues((current) => ({ ...current, [name]: value }));
    }
    setSuccess("");
  }

  function updateSkill(index, key, value) {
    setValues((current) => ({
      ...current,
      skills: current.skills.map((skill, skillIndex) =>
        skillIndex === index ? { ...skill, [key]: value } : skill
      ),
    }));
    setSuccess("");
  }

  function addSkill() {
    setValues((current) => ({
      ...current,
      skills: [...current.skills, { name: "", category: "technical", proficiency: "intermediate" }],
    }));
  }

  function removeSkill(index) {
    setValues((current) => ({
      ...current,
      skills: current.skills.filter((_, skillIndex) => skillIndex !== index),
    }));
    setSuccess("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const education = {};
    for (const key of ["institution", "degree"]) {
      if (values.education[key].trim()) education[key] = values.education[key].trim();
    }
    if (values.education.graduationYear !== "") {
      education.graduationYear = Number(values.education.graduationYear);
    }
    if (values.education.cgpa !== "") education.cgpa = Number(values.education.cgpa);

    const payload = {
      phone: values.phone.trim(),
      location: values.location.trim(),
      resumeUrl: values.resumeUrl.trim(),
      education,
      skills: values.skills.filter((skill) => skill.name.trim()).map((skill) => ({
        ...skill,
        name: skill.name.trim(),
      })),
      programmingLanguages: splitLines(values.programmingLanguagesText || ""),
      tools: splitLines(values.toolsText || ""),
    };

    setIsSaving(true);
    try {
      const response = await updateStudentProfile(token, payload);
      setValues(toFormProfile(response.data.profile));
      setSuccess("Your profile has been saved.");
    } catch (requestError) {
      setError(
        requestError instanceof StudentApiError
          ? requestError.message
          : "Unable to save your profile."
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <div className="student-loading" role="status">Loading your profile...</div>;
  if (error && !hasLoaded) {
    return (
      <div className="student-error" role="alert">
        <p>{error}</p>
        <button className="text-button" type="button" onClick={loadProfile}>Try again</button>
      </div>
    );
  }

  return (
    <section className="profile-editor">
      <div className="profile-editor-heading">
        <button className="text-button back-button" type="button" onClick={onBack}>← Dashboard</button>
        <p className="eyebrow">Your profile</p>
        <h1>Build your student profile</h1>
        <p>Complete your details so you can keep your career information in one place.</p>
      </div>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {success && <div className="alert alert-success" role="status">{success}</div>}

      <form className="profile-form" onSubmit={handleSubmit}>
        <section className="profile-section">
          <h2>Personal details</h2>
          <div className="profile-form-grid">
            <div className="field-group">
              <label htmlFor="profile-name">Name</label>
              <input id="profile-name" value={user.name} readOnly />
            </div>
            <div className="field-group">
              <label htmlFor="profile-email">Account email</label>
              <input id="profile-email" value={user.email} readOnly />
            </div>
            <div className="field-group">
              <label htmlFor="profile-phone">Phone</label>
              <input id="profile-phone" name="phone" value={values.phone}
                maxLength={32} onChange={updateField} autoComplete="tel" />
            </div>
            <div className="field-group">
              <label htmlFor="profile-location">Location</label>
              <input id="profile-location" name="location" value={values.location}
                maxLength={120} onChange={updateField} autoComplete="address-level2" />
            </div>
          </div>
        </section>

        <section className="profile-section">
          <h2>Education</h2>
          <div className="profile-form-grid">
            <div className="field-group">
              <label htmlFor="education-institution">Institution</label>
              <input id="education-institution" name="education.institution"
                value={values.education.institution || ""} maxLength={160} onChange={updateField} />
            </div>
            <div className="field-group">
              <label htmlFor="education-degree">Degree or program</label>
              <input id="education-degree" name="education.degree"
                value={values.education.degree || ""} maxLength={120} onChange={updateField} />
            </div>
            <div className="field-group">
              <label htmlFor="education-year">Graduation year</label>
              <input id="education-year" name="education.graduationYear" type="number"
                min="1950" max="2100" value={values.education.graduationYear ?? ""} onChange={updateField} />
            </div>
            <div className="field-group">
              <label htmlFor="education-cgpa">CGPA (0–10)</label>
              <input id="education-cgpa" name="education.cgpa" type="number"
                min="0" max="10" step="0.01" value={values.education.cgpa ?? ""} onChange={updateField} />
            </div>
          </div>
        </section>

        <section className="profile-section">
          <div className="profile-section-title">
            <h2>Skills</h2>
            <button className="text-button" type="button" onClick={addSkill}>+ Add skill</button>
          </div>
          {values.skills.length === 0 && <p className="empty-state">Add skills and choose a category and proficiency.</p>}
          <div className="skill-editor-list">
            {values.skills.map((skill, index) => (
              <div className="skill-editor-row" key={`${index}-${skill.name}`}>
                <div className="field-group">
                  <label htmlFor={`skill-name-${index}`}>Skill</label>
                  <input id={`skill-name-${index}`} value={skill.name} maxLength={80}
                    onChange={(event) => updateSkill(index, "name", event.target.value)} />
                </div>
                <div className="field-group">
                  <label htmlFor={`skill-category-${index}`}>Category</label>
                  <select id={`skill-category-${index}`} value={skill.category}
                    onChange={(event) => updateSkill(index, "category", event.target.value)}>
                    {["technical", "language", "tool", "soft", "other"].map((category) =>
                      <option key={category} value={category}>{category}</option>)}
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor={`skill-level-${index}`}>Proficiency</label>
                  <select id={`skill-level-${index}`} value={skill.proficiency}
                    onChange={(event) => updateSkill(index, "proficiency", event.target.value)}>
                    {["basic", "intermediate", "advanced"].map((level) =>
                      <option key={level} value={level}>{level}</option>)}
                  </select>
                </div>
                <button className="remove-skill" type="button" onClick={() => removeSkill(index)}
                  aria-label={`Remove ${skill.name || "skill"}`}>×</button>
              </div>
            ))}
          </div>
        </section>

        <section className="profile-section">
          <h2>Languages and tools</h2>
          <div className="profile-form-grid">
            <div className="field-group">
              <label htmlFor="programming-languages">Programming languages</label>
              <textarea id="programming-languages" value={values.programmingLanguagesText ??
                (values.programmingLanguages || []).join("\n")}
                onChange={(event) => setValues((current) => ({
                  ...current,
                  programmingLanguagesText: event.target.value,
                }))} rows={3} placeholder="One per line" />
            </div>
            <div className="field-group">
              <label htmlFor="profile-tools">Tools</label>
              <textarea id="profile-tools" value={values.toolsText ??
                (values.tools || []).join("\n")}
                onChange={(event) => setValues((current) => ({
                  ...current,
                  toolsText: event.target.value,
                }))} rows={3} placeholder="One per line" />
            </div>
          </div>
        </section>

        <section className="profile-section">
          <h2>Resume</h2>
          <div className="field-group">
            <label htmlFor="resume-url">Resume link</label>
            <input id="resume-url" name="resumeUrl" type="url" value={values.resumeUrl}
              onChange={updateField} maxLength={2048} placeholder="https://example.com/your-resume.pdf" />
            <small className="field-hint">Add a public HTTP or HTTPS link. File uploads are not available.</small>
          </div>
        </section>

        <div className="profile-form-actions">
          <button className="secondary-button" type="button" onClick={onBack}>Cancel</button>
          <button className="primary-button" type="submit" disabled={isSaving}>
            {isSaving ? "Saving..." : "Save profile"}
          </button>
        </div>
      </form>
    </section>
  );
}
