import express from "express";
import {
  createGroup,
  getMyGroups,
  getGroupById,
  addGroupMember,
} from "../controllers/group.controller.js";
import {
  validateCreateGroup,
  validateAddMember,
} from "../validators/group.validator.js";
import { protect } from "../middleware/auth.middleware.js";

const router = express.Router();

router.use(protect);

router.post("/", validateCreateGroup, createGroup);
router.get("/", getMyGroups);
router.get("/:groupId", getGroupById);
router.post("/:groupId/members", validateAddMember, addGroupMember);

export default router;