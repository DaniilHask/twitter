import 'reflect-metadata';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { AppDataSource } from './config/data-source.js';
import { initSocket } from './socket.js';
import { authRouter } from './modules/auth/auth.router.js';
import { postsRouter } from './modules/posts/posts.router.js';
import { usersRouter } from './modules/users/users.router.js';
import { messagesRouter } from './modules/messages/messages.router.js';
import { uploadRouter } from './modules/upload/upload.router.js';
import { errorHandler } from './common/errorHandler.js';

dotenv.config();

const app = express();
const httpServer = http.createServer(app);
const PORT = process.env.PORT || 3000;

initSocket(httpServer);

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());

app.use('/uploads', express.static(path.resolve('uploads')));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/posts', postsRouter);
app.use('/api/users', usersRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/upload', uploadRouter);

app.use(errorHandler);

AppDataSource.initialize()
  .then(() => {
    console.log('PostgreSQL connected via TypeORM');
    httpServer.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Database connection error:', error);
    process.exit(1);
  });