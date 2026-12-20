import express from "express";
import { vi } from "vitest";

export type RepoMap = Record<string, Record<string, any>>;

export function createTestApp(params: {
  repos: RepoMap;
  socketEmit?: ReturnType<typeof vi.fn>;
  routes: Array<{ path: string; router: express.Router }>;
  defaultUserId?: string;
}) {
  const app = express();
  app.use(express.json());

  app.use((req: any, _res, next) => {
    const headerUserId = req.header("x-test-user-id");
    if (headerUserId === "UNAUTHORIZED") {
      return next(Object.assign(new Error("Unauthorized"), { statusCode: 401 }));
    }
    req.userId = headerUserId ?? params.defaultUserId ?? "u-11111111-1111-4111-8111-111111111111";
    next();
  });

  for (const { path, router } of params.routes) {
    app.use(path, router);
  }

  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err?.name === "ZodError") {
      return res.status(400).json({ message: "Validation error", issues: err.issues });
    }
    const status = err?.statusCode ?? 500;
    res.status(status).json({ message: err?.message ?? "Internal Server Error" });
  });

  return app;
}