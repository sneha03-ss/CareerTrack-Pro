import mongoose from "mongoose";

const swipeDecisionSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    opportunity: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Opportunity",
      required: true,
    },
    decision: {
      type: String,
      enum: ["skip", "interested"],
      required: true,
    },
  },
  { timestamps: true }
);

swipeDecisionSchema.index(
  { student: 1, opportunity: 1 },
  { unique: true }
);

const SwipeDecision =
  mongoose.models.SwipeDecision ||
  mongoose.model("SwipeDecision", swipeDecisionSchema);

export default SwipeDecision;
