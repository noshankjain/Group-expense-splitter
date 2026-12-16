import Group from "../models/Group.js";
import User from "../models/User.js";
import { AppError } from "../middleware/error.middleware.js";
import { assertGroupMember } from "../services/group.service.js";

export const createGroup = async (req, res) => {
  const { name, description } = req.body;

  const group = await Group.create({
    name,
    description,
    createdBy: req.user._id,
    members: [req.user._id],
  });

  await group.populate("members", "name email");

  res.status(201).json({
    success: true,
    data: { group },
  });
};

export const getMyGroups = async (req, res) => {
  const groups = await Group.find({ members: req.user._id })
    .populate("members", "name email")
    .sort({ updatedAt: -1 });

  res.json({
    success: true,
    data: { groups },
  });
};

export const getGroupById = async (req, res) => {
  const group = await assertGroupMember(req.params.groupId, req.user._id);
  await group.populate("members", "name email");
  await group.populate("createdBy", "name email");

  res.json({
    success: true,
    data: { group },
  });
};

export const addGroupMember = async (req, res) => {
  const group = await assertGroupMember(req.params.groupId, req.user._id);
  const { email } = req.body;

  const userToAdd = await User.findOne({ email });
  if (!userToAdd) {
    throw new AppError("No registered user found with that email", 404);
  }

  const alreadyMember = group.members.some(
    (memberId) => String(memberId) === String(userToAdd._id)
  );
  if (alreadyMember) {
    throw new AppError("User is already a member of this group", 409);
  }

  group.members.push(userToAdd._id);
  await group.save();
  await group.populate("members", "name email");

  res.json({
    success: true,
    data: { group },
  });
};