const profileFields = new Set([
  "phone",
  "location",
  "resumeUrl",
  "education",
  "skills",
  "programmingLanguages",
  "tools",
]);
const educationFields = new Set([
  "institution",
  "degree",
  "graduationYear",
  "cgpa",
]);
const skillFields = new Set(["name", "category", "proficiency"]);
const skillCategories = new Set([
  "technical",
  "language",
  "tool",
  "soft",
  "other",
]);
const proficiencies = new Set(["basic", "intermediate", "advanced"]);

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateString(value, maxLength, { allowEmpty = true } = {}) {
  return (
    typeof value === "string" &&
    value.length <= maxLength &&
    (allowEmpty || Boolean(value.trim()))
  );
}

function validateStringList(value, maxItems = 50) {
  return (
    Array.isArray(value) &&
    value.length <= maxItems &&
    value.every((item) => validateString(item, 80, { allowEmpty: false }))
  );
}

function validateEducation(education) {
  if (!isPlainObject(education)) return false;

  for (const key of Object.keys(education)) {
    if (!educationFields.has(key)) return false;
  }

  if (
    "institution" in education &&
    !validateString(education.institution, 160)
  ) {
    return false;
  }
  if ("degree" in education && !validateString(education.degree, 120)) {
    return false;
  }
  if (
    "graduationYear" in education &&
    education.graduationYear !== null &&
    (!Number.isInteger(education.graduationYear) ||
      education.graduationYear < 1950 ||
      education.graduationYear > 2100)
  ) {
    return false;
  }
  if (
    "cgpa" in education &&
    education.cgpa !== null &&
    (typeof education.cgpa !== "number" ||
      !Number.isFinite(education.cgpa) ||
      education.cgpa < 0 ||
      education.cgpa > 10)
  ) {
    return false;
  }
  return true;
}

function validateSkills(skills) {
  return (
    Array.isArray(skills) &&
    skills.length <= 100 &&
    skills.every(
      (skill) =>
        isPlainObject(skill) &&
        Object.keys(skill).every((key) => skillFields.has(key)) &&
        validateString(skill.name, 80, { allowEmpty: false }) &&
        skillCategories.has(skill.category) &&
        proficiencies.has(skill.proficiency)
    )
  );
}

function validateResumeUrl(value) {
  if (value === "") return true;
  if (!validateString(value, 2048, { allowEmpty: false })) return false;

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateStudentProfileUpdate(input) {
  if (!isPlainObject(input)) return "A profile object is required.";

  const fields = Object.keys(input);
  if (fields.length === 0) return "At least one profile field is required.";
  if (!fields.every((field) => profileFields.has(field))) {
    return "The profile contains unsupported fields.";
  }

  if ("phone" in input && !validateString(input.phone, 32)) {
    return "Phone must be 32 characters or fewer.";
  }
  if ("location" in input && !validateString(input.location, 120)) {
    return "Location must be 120 characters or fewer.";
  }
  if ("resumeUrl" in input && !validateResumeUrl(input.resumeUrl)) {
    return "Resume URL must be a valid HTTP or HTTPS URL.";
  }
  if ("education" in input && !validateEducation(input.education)) {
    return "Education contains invalid or unsupported values.";
  }
  if ("skills" in input && !validateSkills(input.skills)) {
    return "Skills contain invalid or unsupported values.";
  }
  if (
    "programmingLanguages" in input &&
    !validateStringList(input.programmingLanguages)
  ) {
    return "Programming languages must be a list of up to 50 non-empty values.";
  }
  if ("tools" in input && !validateStringList(input.tools)) {
    return "Tools must be a list of up to 50 non-empty values.";
  }

  return null;
}
