import mongoose from "mongoose";

export const EXPENSE_CATEGORIES = [
  "Food",
  "Travel",
  "Stay",
  "Utilities",
  "Shopping",
  "Other",
];

export const SPLIT_TYPES = ["EQUAL", "EXACT", "PERCENTAGE"];

const splitItemSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "Split amountPaise must be an integer",
      },
    },
    percentage: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      required: true,
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      maxlength: 120,
    },
    category: {
      type: String,
      enum: EXPENSE_CATEGORIES,
      default: "Other",
    },
    totalAmountPaise: {
      type: Number,
      required: true,
      min: [1, "Amount must be at least 1 paisa"],
      validate: {
        validator: Number.isInteger,
        message: "totalAmountPaise must be an integer",
      },
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    splitType: {
      type: String,
      enum: SPLIT_TYPES,
      required: true,
    },
    splits: {
      type: [splitItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "At least one split participant is required",
      },
    },
    expenseDate: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

expenseSchema.index({ groupId: 1, expenseDate: -1 });

export default mongoose.model("Expense", expenseSchema);