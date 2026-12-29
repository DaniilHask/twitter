import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { AppDataSource } from "./config/data-source.js";
import { User } from "./entities/User.js";
import { getJwtSecret } from "./modules/auth/auth.service.js";

let io: Server | null = null;

export function initSocket(httpServer: HttpServer, jwtSecret?: string) {
  const secret = jwtSecret ?? getJwtSecret();

  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) {
      return next(new Error("Unauthorized"));
    }

    try {
      const payload = jwt.verify(token, secret) as {
        sub?: string;
        tv?: number;
      };

      if (!payload.sub) {
        return next(new Error("Invalid token payload"));
      }

      const userRepo = AppDataSource.getRepository(User);
      const dbUser = await userRepo.findOne({
        where: { id: payload.sub },
        select: {
          id: true,
          tokenVersion: true,
        },
      });

      if (!dbUser) {
        return next(new Error("Unauthorized"));
      }

      const tokenVersion = typeof payload.tv === "number" ? payload.tv : 0;
      if (tokenVersion !== dbUser.tokenVersion) {
        return next(new Error("Token revoked"));
      }

      socket.data.userId = dbUser.id;
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.data.userId as string;
    socket.join(`user:${userId}`);
  });

  return io;
}

export function disconnectUserSockets(userId: string): void {
  if (!io) return;
  io.in(`user:${userId}`).disconnectSockets(true);
}

export function getIO(): Server {
  if (!io) {
    throw new Error("Socket.IO is not initialized");
  }
  return io;
}
