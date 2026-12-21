import mongoose from "mongoose";

const skillSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: {
      type: String,
      enum: ["technical", "language", "tool", "soft", "other"],
      default: "technical",
    },
    proficiency: {
      type: String,
      enum: ["basic", "intermediate", "advanced"],
      required: true,
    },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000 },
    technologies: [{ type: String, trim: true, maxlength: 80 }],
    url: { type: String, trim: true, maxlength: 2048 },
  },
  { _id: false }
);

const experienceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    organization: { type: String, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000 },
    startDate: Date,
    endDate: Date,
  },
  { _id: false }
);

const studentProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    phone: { type: String, trim: true, maxlength: 32 },
    location: { type: String, trim: true, maxlength: 120 },
    resumeUrl: { type: String, trim: true, maxlength: 2048 },
    education: {
      institution: { type: String, trim: true, maxlength: 160 },
      degree: { type: String, trim: true, maxlength: 120 },
      graduationYear: { type: Number, min: 1950, max: 2100 },
      cgpa: { type: Number, min: 0, max: 10 },
    },
    skills: { type: [skillSchema], default: [] },
    programmingLanguages: [{ type: String, trim: true, maxlength: 80 }],
    tools: [{ type: String, trim: true, maxlength: 80 }],
    projects: { type: [projectSchema], default: [] },
    experience: { type: [experienceSchema], default: [] },
  },
  { timestamps: true }
);

const StudentProfile =
  mongoose.models.StudentProfile ||
  mongoose.model("StudentProfile", studentProfileSchema);

export default StudentProfile;
