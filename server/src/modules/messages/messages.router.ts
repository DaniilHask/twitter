import { Router } from "express";
import { MessagesController } from "./messages.controller.js";
import {
  requireAuth,
  requireVerifiedEmail,
} from "../../middlewares/auth.middleware.js";
import { validateUuidParam } from "../../middlewares/validate-uuid.middleware.js";

export const messagesRouter = Router();

messagesRouter.use(requireAuth);
messagesRouter.param("userId", validateUuidParam("userId"));

messagesRouter.get("/", MessagesController.getConversations);
messagesRouter.get("/:userId", MessagesController.getChat);
messagesRouter.post("/:userId", requireVerifiedEmail, MessagesController.send);