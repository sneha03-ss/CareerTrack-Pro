import mongoose from "mongoose";

const preparationTaskSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 2000 },
    relatedSkill: { type: String, trim: true, maxlength: 80 },
    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
    },
    status: {
      type: String,
      enum: ["todo", "in-progress", "completed"],
      default: "todo",
      index: true,
    },
    dueDate: Date,
  },
  { timestamps: true }
);

preparationTaskSchema.index({ student: 1, status: 1, createdAt: -1 });

const PreparationTask =
  mongoose.models.PreparationTask ||
  mongoose.model("PreparationTask", preparationTaskSchema);

export default PreparationTask;
