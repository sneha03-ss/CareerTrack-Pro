import mongoose from "mongoose";

const applicationStatusValues = [
  "Applied",
  "Under Review",
  "Shortlisted",
  "Interview",
  "Selected",
  "Rejected",
];

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: applicationStatusValues, required: true },
    changedAt: { type: Date, default: Date.now },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    note: { type: String, trim: true, maxlength: 1000 },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    opportunity: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Opportunity",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: applicationStatusValues,
      default: "Applied",
      required: true,
      index: true,
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    readinessSnapshot: {
      skillMatchPercentage: { type: Number, min: 0, max: 100 },
      matchedSkills: [{ type: String, trim: true }],
      partialSkills: [{ type: String, trim: true }],
      missingSkills: [{ type: String, trim: true }],
      eligibility: [
        {
          requirement: { type: String, trim: true },
          result: {
            type: String,
            enum: ["satisfied", "not-satisfied", "unknown"],
          },
        },
      ],
    },
    appliedAt: { type: Date, default: Date.now, required: true },
  },
  { timestamps: true }
);

applicationSchema.index({ student: 1, opportunity: 1 }, { unique: true });

const Application =
  mongoose.models.Application ||
  mongoose.model("Application", applicationSchema);

export default Application;
