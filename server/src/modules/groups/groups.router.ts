import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware.js";
import { GroupsController } from "./groups.controller.js";

export const groupsRouter = Router();

groupsRouter.use(requireAuth);

groupsRouter.get("/", GroupsController.list);
groupsRouter.post("/", GroupsController.create);
groupsRouter.get("/:id", GroupsController.getById);
groupsRouter.post("/:id/join", GroupsController.join);
groupsRouter.delete("/:id/leave", GroupsController.leave);
groupsRouter.post("/:id/posts", GroupsController.createPost);
groupsRouter.patch("/:id", GroupsController.update);