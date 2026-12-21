import mongoose from "mongoose";

const requiredSkillSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: {
      type: String,
      enum: ["technical", "language", "tool", "soft", "other"],
      default: "technical",
    },
  },
  { _id: false }
);

const opportunitySchema = new mongoose.Schema(
  {
    recruiter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CompanyProfile",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    description: { type: String, required: true, trim: true, maxlength: 12000 },
    type: {
      type: String,
      enum: ["internship", "full-time"],
      required: true,
      index: true,
    },
    location: { type: String, trim: true, maxlength: 160 },
    workMode: {
      type: String,
      enum: ["onsite", "hybrid", "remote"],
      default: "onsite",
    },
    compensation: {
      minimum: { type: Number, min: 0 },
      maximum: { type: Number, min: 0 },
      currency: { type: String, trim: true, uppercase: true, maxlength: 3 },
      period: {
        type: String,
        enum: ["hourly", "monthly", "yearly", "stipend", "unspecified"],
        default: "unspecified",
      },
    },
    requiredSkills: { type: [requiredSkillSchema], default: [] },
    eligibility: {
      minimumCgpa: { type: Number, min: 0, max: 10 },
      graduationYears: [{ type: Number, min: 1950, max: 2100 }],
      minimumExperienceYears: { type: Number, min: 0 },
    },
    applicationDeadline: Date,
    status: {
      type: String,
      enum: ["draft", "active", "closed"],
      default: "draft",
      index: true,
    },
  },
  { timestamps: true }
);

opportunitySchema.index({ status: 1, type: 1, createdAt: -1 });
opportunitySchema.index({ recruiter: 1, createdAt: -1 });

const Opportunity =
  mongoose.models.Opportunity ||
  mongoose.model("Opportunity", opportunitySchema);

export default Opportunity;
