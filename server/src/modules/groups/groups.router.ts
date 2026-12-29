import { Router } from "express";
import {
  requireAuth,
  requireVerifiedEmail,
} from "../../middlewares/auth.middleware.js";
import { validateUuidParam } from "../../middlewares/validate-uuid.middleware.js";
import { GroupsController } from "./groups.controller.js";

export const groupsRouter = Router();

groupsRouter.use(requireAuth);
groupsRouter.param("id", validateUuidParam("id"));

groupsRouter.get("/", GroupsController.list);
groupsRouter.post("/", requireVerifiedEmail, GroupsController.create);
groupsRouter.get("/:id", GroupsController.getById);
groupsRouter.post("/:id/join", requireVerifiedEmail, GroupsController.join);
groupsRouter.delete("/:id/leave", requireVerifiedEmail, GroupsController.leave);
groupsRouter.post("/:id/posts", requireVerifiedEmail, GroupsController.createPost);
groupsRouter.patch("/:id", requireVerifiedEmail, GroupsController.update);