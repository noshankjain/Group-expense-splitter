import { AppError } from "../middleware/error.middleware.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateCreateGroup = (req, res, next) => {
  const { name, description } = req.body;

  if (!name || typeof name !== "string" || name.trim().length === 0 || name.trim().length > 60) {
    throw new AppError("Group name is required and must be at most 60 characters", 400);
  }
  if (description !== undefined && (typeof description !== "string" || description.trim().length > 200)) {
    throw new AppError("Description must be at most 200 characters", 400);
  }

  req.body.name = name.trim();
  req.body.description = description ? description.trim() : "";
  next();
};

export const validateAddMember = (req, res, next) => {
  const { email } = req.body;

  if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    throw new AppError("A valid member email address is required", 400);
  }

  req.body.email = email.trim().toLowerCase();
  next();
};