import 'reflect-metadata';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { AppDataSource } from './config/data-source.js';
import { authRouter } from './modules/auth/auth.router.js';
import { errorHandler } from './common/errorHandler.js';
dotenv.config();
const app = express();
const PORT = process.env.PORT || 3000;
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
app.use('/api/auth', authRouter);
app.use(errorHandler);
AppDataSource.initialize()
    .then(() => {
    console.log('PostgreSQL connected via TypeORM');
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
})
    .catch((error) => {
    console.error('Database connection error:', error);
    process.exit(1);
});
//# sourceMappingURL=index.js.map