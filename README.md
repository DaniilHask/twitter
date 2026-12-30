# KoVa / Twitter Clone

Фінальний проєкт курсу Node.js: повнофункціональний аналог соцмережі Twitter із постами в реальному часі, підписками, лайками, особистими повідомленнями та входом через Google.

- **API:** `http://localhost:3000/api-docs/`
- **Тестовий акаунт (після seed):** `demo@example.com` / `demo12345`

## Можливості
- **Автентифікація та безпека:** реєстрація, підтвердження пошти з обмеженням доступу, одноразове відновлення пароля з відкликанням JWT/токенів і сокетів, rate limit на вхід, обов'язковий `JWT_SECRET` (від 16 символів), Google OAuth 2.0 (без pre-account takeover).
- **Стрічка новин:** пагінація, підписки, оновлення в реальному часі через Socket.IO.
- **Публікації та взаємодія:** пости до 280 символів, валідація завантажень за сигнатурою/типом, лайки, репости, коментарі, «Обране».
- **Спільноти (Групи):** створення груп (назва до 80 символів), учасники, пости в групах.
- **Профіль, пошук і DM:** редагування профілю, завантаження аватара/банера, пошук за постами/хештегами/користувачами, особисті повідомлення через WebSocket.

## Технології
- **Backend:** Node.js, Express 5, TypeScript, PostgreSQL, TypeORM, Socket.IO, Passport.js, Zod, Multer, Nodemailer
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Socket.IO Client

## Змінні оточення (`server/.env`)
Створіть `server/.env` на основі `server/.env.example` та заповніть обов'язкові секрети:

| Змінна | Обов'язкова | Опис |
|---|---|---|
| `PORT` | Ні (за замовчуванням `3000`) | Порт API-сервера |
| `DATABASE_URL` або `DB_*` | Так | Підключення до PostgreSQL (у compose на хості проброшено порт `5433`) |
| `JWT_SECRET` | Так (мін. 16 символів) | Секрет підпису JWT (без fallback у коді) |
| `SESSION_SECRET` | Так | Секрет сесій / OAuth |
| `CLIENT_URL` | Так | URL фронтенду для CORS та редиректів (напр. `http://localhost:5173`) |
| `API_URL` | Так | Базовий URL бекенду (напр. `http://localhost:3000`) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Для Google OAuth | Облікові дані OAuth 2.0 |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | Для листів | Відправка верифікації та скидання пароля |

## Як запустити локально

1. **Підніміть PostgreSQL:**
   - З кореня репозиторію:
     ```bash
     docker compose -f server/docker-compose.yml up -d
     docker compose -f server/docker-compose.yml ps
     ```
   - Або з каталогу `server/`:
     ```bash
     cd server
     docker compose up -d
     docker compose ps
     ```

2. **Підготуйте змінні оточення та встановіть залежності бекенду:**
   ```bash
   cd server
   cp .env.example .env
   npm ci