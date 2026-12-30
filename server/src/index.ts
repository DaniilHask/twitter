import "reflect-metadata";
import "dotenv/config";
import http from "node:http";
import path from "node:path";
import express from "express";
import cors from "cors";
import session from "express-session";
import passport from "passport";
import swaggerUi from "swagger-ui-express";
import { AppDataSource } from "./config/data-source.js";
import { getJwtSecret, getSessionSecret } from "./modules/auth/auth.service.js";
import { swaggerDocument } from "./config/swagger.js";
import { initSocket } from "./socket.js";
import { initGooglePassport } from "./modules/auth/google.strategy.js";
import { authRouter } from "./modules/auth/auth.router.js";
import { postsRouter } from "./modules/posts/posts.router.js";
import { usersRouter } from "./modules/users/users.router.js";
import { messagesRouter } from "./modules/messages/messages.router.js";
import { uploadRouter } from "./modules/upload/upload.router.js";
import { errorHandler } from "./middlewares/error.middleware.js";
import { notificationsRouter } from "./modules/notifications/notifications.router.js";
import { groupsRouter } from "./modules/groups/groups.router.js";
import { ApiError } from "./utils/ApiError.js";

const jwtSecret = getJwtSecret();
const sessionSecret = getSessionSecret();
const isProduction = process.env.NODE_ENV === "production";

const app = express();
const httpServer = http.createServer(app);
const PORT = Number(process.env.PORT) || 3000;

initSocket(httpServer, jwtSecret);

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  }),
);
app.use(express.json());
app.use(
  "/uploads",
  express.static(path.resolve("uploads"), {
    setHeaders(res) {
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  }),
);

app.set("trust proxy", 1);
app.use(
  session({
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
      maxAge: 10 * 60 * 1000,
    },
  }),
);
app.use(passport.initialize());
initGooglePassport();

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.get("/", (_req, res) => {
  res.redirect("/api/health");
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/api/auth", authRouter);
app.use("/api/posts", postsRouter);
app.use("/api/users", usersRouter);
app.use("/api/messages", messagesRouter);
app.use("/api/upload", uploadRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/groups", groupsRouter);

app.use((_req, _res, next) => {
  next(ApiError.notFound("Route not found"));
});

app.use(errorHandler);

httpServer.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `Port ${PORT} is already in use. Stop the existing process or set PORT in .env.`,
    );
    process.exit(1);
  }
  throw error;
});

AppDataSource.initialize()
  .then(() => {
    console.log("PostgreSQL connected via TypeORM");
    httpServer.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Database connection error:", error);
    process.exit(1);
  });
