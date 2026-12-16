import { AppError } from "../middleware/error.middleware.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateRegister = (req, res, next) => {
  const { name, email, password } = req.body;

  if (!name || typeof name !== "string" || name.trim().length < 2 || name.trim().length > 60) {
    throw new AppError("Name must be between 2 and 60 characters", 400);
  }
  if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    throw new AppError("A valid email address is required", 400);
  }
  if (!password || typeof password !== "string" || password.length < 6) {
    throw new AppError("Password must be at least 6 characters long", 400);
  }

  req.body.name = name.trim();
  req.body.email = email.trim().toLowerCase();
  next();
};

export const validateLogin = (req, res, next) => {
  const { email, password } = req.body;

  if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    throw new AppError("A valid email address is required", 400);
  }
  if (!password || typeof password !== "string") {
    throw new AppError("Password is required", 400);
  }

  req.body.email = email.trim().toLowerCase();
  next();
};