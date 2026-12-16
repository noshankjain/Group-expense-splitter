import mongoose from "mongoose";

const settlementSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      required: true,
    },
    fromUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    toUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: [1, "Settlement amount must be at least 1 paisa"],
      validate: {
        validator: Number.isInteger,
        message: "Settlement amountPaise must be an integer",
      },
    },
    note: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "",
    },
    settledAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

settlementSchema.index({ groupId: 1, settledAt: -1 });

export default mongoose.model("Settlement", settlementSchema);