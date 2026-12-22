import Application from "../models/Application.js";
import CompanyProfile from "../models/CompanyProfile.js";
import Opportunity from "../models/Opportunity.js";

const companyFields = new Set([
  "companyName",
  "description",
  "website",
  "industry",
  "location",
  "logoUrl",
]);
const opportunityFields = new Set([
  "title",
  "description",
  "type",
  "location",
  "workMode",
  "compensation",
  "requiredSkills",
  "eligibility",
  "applicationDeadline",
  "status",
]);
const compensationFields = new Set(["minimum", "maximum", "currency", "period"]);
const eligibilityFields = new Set([
  "minimumCgpa",
  "graduationYears",
  "minimumExperienceYears",
]);
const skillFields = new Set(["name", "category"]);
const applicationStatuses = new Set(
  Application.schema.path("status").enumValues
);
const opportunityStatuses = new Set(
  Opportunity.schema.path("status").enumValues
);
const opportunityTypes = new Set(Opportunity.schema.path("type").enumValues);
const workModes = new Set(Opportunity.schema.path("workMode").enumValues);
const compensationPeriods = new Set(
  Opportunity.schema.path("compensation.period").enumValues
);
const skillCategories = new Set(
  Opportunity.schema.path("requiredSkills").schema.path("category").enumValues
);

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isString(value, maximum, allowEmpty = true) {
  return (
    typeof value === "string" &&
    value.length <= maximum &&
    (allowEmpty || Boolean(value.trim()))
  );
}

function isHttpUrl(value, maximum) {
  if (!isString(value, maximum)) return false;
  if (value === "") return true;

  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidDate(value) {
  if (typeof value !== "string") return false;
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const dateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value);
  if (!dateOnly && !dateTime) return false;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return false;

  const datePart = value.slice(0, 10);
  const [year, month, day] = datePart.split("-").map(Number);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  return (
    calendarDate.getUTCFullYear() === year &&
    calendarDate.getUTCMonth() === month - 1 &&
    calendarDate.getUTCDate() === day
  );
}

function validateCompanyUrl(value, label, maximum) {
  return isHttpUrl(value, maximum)
    ? null
    : `${label} must be a valid HTTP or HTTPS URL.`;
}

export function validateCompanyProfile(input) {
  if (!isPlainObject(input)) return "A company profile object is required.";
  const fields = Object.keys(input);
  if (!fields.length) return "At least one company profile field is required.";
  if (!fields.every((field) => companyFields.has(field))) {
    return "The company profile contains unsupported fields.";
  }
  if (
    "companyName" in input &&
    !isString(input.companyName, 160, false)
  ) {
    return "Company name is required and must be 160 characters or fewer.";
  }
  if ("description" in input && !isString(input.description, 4000)) {
    return "Company description must be 4000 characters or fewer.";
  }
  if ("industry" in input && !isString(input.industry, 120)) {
    return "Industry must be 120 characters or fewer.";
  }
  if ("location" in input && !isString(input.location, 160)) {
    return "Location must be 160 characters or fewer.";
  }
  if ("website" in input) {
    const error = validateCompanyUrl(input.website, "Website", 2048);
    if (error) return error;
  }
  if ("logoUrl" in input) {
    const error = validateCompanyUrl(input.logoUrl, "Logo URL", 2048);
    if (error) return error;
  }
  return null;
}

function validateCompensation(value) {
  if (!isPlainObject(value)) return false;
  if (!Object.keys(value).every((field) => compensationFields.has(field))) {
    return false;
  }
  for (const field of ["minimum", "maximum"]) {
    if (
      field in value &&
      value[field] !== null &&
      (typeof value[field] !== "number" ||
        !Number.isFinite(value[field]) ||
        value[field] < 0)
    ) {
      return false;
    }
  }
  if (
    value.minimum != null &&
    value.maximum != null &&
    value.minimum > value.maximum
  ) {
    return false;
  }
  if (
    "currency" in value &&
    value.currency !== null &&
    !/^[A-Za-z]{3}$/.test(value.currency)
  ) {
    return false;
  }
  return !("period" in value) || compensationPeriods.has(value.period);
}

function validateSkills(skills) {
  return (
    Array.isArray(skills) &&
    skills.length <= 100 &&
    skills.every(
      (skill) =>
        isPlainObject(skill) &&
        Object.keys(skill).every((field) => skillFields.has(field)) &&
        isString(skill.name, 80, false) &&
        (skill.category === undefined || skillCategories.has(skill.category))
    )
  );
}

function validateEligibility(value) {
  if (!isPlainObject(value)) return false;
  if (!Object.keys(value).every((field) => eligibilityFields.has(field))) {
    return false;
  }
  if (
    "minimumCgpa" in value &&
    value.minimumCgpa !== null &&
    (typeof value.minimumCgpa !== "number" ||
      !Number.isFinite(value.minimumCgpa) ||
      value.minimumCgpa < 0 ||
      value.minimumCgpa > 10)
  ) {
    return false;
  }
  if (
    "minimumExperienceYears" in value &&
    value.minimumExperienceYears !== null &&
    (typeof value.minimumExperienceYears !== "number" ||
      !Number.isFinite(value.minimumExperienceYears) ||
      value.minimumExperienceYears < 0)
  ) {
    return false;
  }
  if (
    "graduationYears" in value &&
    (!Array.isArray(value.graduationYears) ||
      value.graduationYears.length > 30 ||
      !value.graduationYears.every(
        (year) => Number.isInteger(year) && year >= 1950 && year <= 2100
      ))
  ) {
    return false;
  }
  return true;
}

export function validateOpportunity(
  input,
  { partial = false, validateActiveDeadline = true } = {}
) {
  if (!isPlainObject(input)) return "An opportunity object is required.";
  const fields = Object.keys(input);
  if (!fields.length) return "At least one opportunity field is required.";
  if (!fields.every((field) => opportunityFields.has(field))) {
    return "The opportunity contains unsupported fields.";
  }
  if (!partial) {
    for (const field of ["title", "description", "type"]) {
      if (!(field in input)) return `${field} is required.`;
    }
  }
  if ("title" in input && !isString(input.title, 160, false)) {
    return "Title is required and must be 160 characters or fewer.";
  }
  if ("description" in input && !isString(input.description, 12000, false)) {
    return "Description is required and must be 12000 characters or fewer.";
  }
  if ("type" in input && !opportunityTypes.has(input.type)) {
    return "Type must be internship or full-time.";
  }
  if ("location" in input && !isString(input.location, 160)) {
    return "Location must be 160 characters or fewer.";
  }
  if ("workMode" in input && !workModes.has(input.workMode)) {
    return "Work mode must be onsite, hybrid, or remote.";
  }
  if ("compensation" in input && !validateCompensation(input.compensation)) {
    return "Compensation contains invalid or unsupported values.";
  }
  if ("requiredSkills" in input && !validateSkills(input.requiredSkills)) {
    return "Required skills contain invalid or unsupported values.";
  }
  if ("eligibility" in input && !validateEligibility(input.eligibility)) {
    return "Eligibility contains invalid or unsupported values.";
  }
  if (
    "applicationDeadline" in input &&
    input.applicationDeadline !== null &&
    !isValidDate(input.applicationDeadline)
  ) {
    return "Application deadline must be a valid ISO date or timezone-qualified datetime.";
  }
  if (
    "status" in input &&
    !opportunityStatuses.has(input.status)
  ) {
    return "Status must be draft, active, or closed.";
  }
  if (
    validateActiveDeadline &&
    input.status === "active" &&
    (!input.applicationDeadline ||
      Date.parse(input.applicationDeadline) <= Date.now())
  ) {
    return "An active opportunity must have a future application deadline.";
  }
  return null;
}

export function validateApplicationStatus(input) {
  if (!isPlainObject(input)) return "A status object is required.";
  if (Object.keys(input).length !== 1 || !("status" in input)) {
    return "Only the application status may be updated.";
  }
  if (!applicationStatuses.has(input.status)) {
    return "Application status is not supported.";
  }
  return null;
}

export function getRecruiterValidationLimits() {
  return {
    company: Object.fromEntries(
      ["companyName", "description", "industry", "location", "website", "logoUrl"]
        .map((field) => [field, CompanyProfile.schema.path(field).options.maxlength])
    ),
    opportunity: {
      title: Opportunity.schema.path("title").options.maxlength,
      description: Opportunity.schema.path("description").options.maxlength,
      location: Opportunity.schema.path("location").options.maxlength,
    },
  };
}
