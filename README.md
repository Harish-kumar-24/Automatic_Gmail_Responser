# MailCraft — Automatic Email Response Generator

A full-stack TypeScript monorepo consisting of a **Chrome Extension (Manifest V3)** for Gmail and a **Node.js + Express + PostgreSQL (Prisma) + Anthropic Claude** backend API.

MailCraft reads the open email thread in Gmail, lets you choose a tone, length, and optional instructions, and generates an editable reply draft via Claude. Nothing is ever sent automatically — you stay in complete control to edit, copy, or insert the draft directly into Gmail's reply box.

---

## Monorepo Structure

```text
├── shared/                   # Shared TypeScript types, enums, and constants
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── constants.ts
│       ├── index.ts
│       └── types.ts
├── backend/                  # Express + Prisma + Anthropic Claude API
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/0001_init/migration.sql
│   ├── src/
│   │   ├── app.ts
│   │   ├── server.ts
│   │   ├── config/env.ts
│   │   ├── lib/
│   │   │   ├── logger.ts     # Redacts email contents & tokens from all logs
│   │   │   └── prisma.ts
│   │   ├── middleware/
│   │   │   ├── auth.ts
│   │   │   ├── cors.ts
│   │   │   ├── errorHandler.ts
│   │   │   ├── rateLimit.ts
│   │   │   └── validate.ts
│   │   ├── validators/schemas.ts
│   │   ├── services/
│   │   │   ├── authService.ts
│   │   │   ├── mappers.ts
│   │   │   ├── promptBuilder.ts
│   │   │   ├── replyService.ts
│   │   │   └── settingsService.ts
│   │   ├── controllers/
│   │   │   ├── authController.ts
│   │   │   ├── replyController.ts
│   │   │   └── settingsController.ts
│   │   └── routes/
│   │       ├── authRoutes.ts
│   │       ├── replyRoutes.ts
│   │       └── settingsRoutes.ts
│   └── tests/
│       └── replyService.test.ts
├── extension/                # Chrome Manifest V3 Extension (React + Vite + CRXJS + Tailwind)
│   ├── manifest.json
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── sidepanel.html
│   ├── popup.html
│   ├── options.html
│   ├── public/icons/
│   └── src/
│       ├── background/serviceWorker.ts
│       ├── content/
│       │   ├── gmailDom.ts
│       │   └── index.ts
│       ├── components/
│       │   ├── AuthGate.tsx
│       │   ├── HistoryDrawer.tsx
│       │   ├── LengthSelector.tsx
│       │   └── ToneSelector.tsx
│       ├── options/
│       │   ├── OptionsApp.tsx
│       │   └── main.tsx
│       ├── sidepanel/
│       │   ├── SidePanelApp.tsx
│       │   └── main.tsx
│       ├── shared/
│       │   ├── api.ts
│       │   └── storage.ts
│       └── styles/index.css
└── README.md
```

---

## Prerequisites

- **Node.js** `20.x` or `22.x` and `npm` `10+`
- **PostgreSQL** `15+` (local Postgres, Docker, or hosted Postgres)
- **Google Chrome** (desktop)
- **Anthropic Console account** for an `ANTHROPIC_API_KEY`
- **Google Cloud Console project** for OAuth 2.0 credentials

---

## 1. Get an Anthropic API Key

1. Sign in to [https://console.anthropic.com/](https://console.anthropic.com/).
2. Navigate to **API Keys** and click **Create Key**.
3. Copy the key (`sk-ant-...`). You will place it in `backend/.env` as `ANTHROPIC_API_KEY`.
   Never commit `.env` or hardcode the key in source files.

---

## 2. Set Up Google OAuth 2.0 Credentials

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Go to **APIs & Services → OAuth consent screen**:
   - Choose **External** (or **Internal** for Google Workspace orgs).
   - Fill in the app name (**MailCraft**) and support email.
   - Add only the minimal non-sensitive scopes: `openid`, `email`, `profile`.
   - If in Testing mode, add your Gmail address under **Test users**.
3. Build the Chrome extension first (see Section 4) and load `extension/dist` in `chrome://extensions` to obtain your **Extension ID** (32-character string like `abcdefghijklmnopqrstuvwxyzabcdef`).
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Chrome Extension**
   - Item ID: paste your 32-character Chrome Extension ID.
5. Copy the generated **Client ID** (`...apps.googleusercontent.com`):
   - Paste it into `extension/manifest.json` under `oauth2.client_id`.
   - Paste the same Client ID into `backend/.env` as `GOOGLE_CLIENT_ID`.
   - Add your Extension ID into `backend/.env` as `ALLOWED_EXTENSION_IDS`.
6. Rebuild the extension (`npm run build` in `extension/`) and reload it in `chrome://extensions`.

---

## 3. Set Up PostgreSQL & Run Prisma Migrations

1. Ensure PostgreSQL is running and create a database (for example, `mailcraft`):

   ```bash
   createdb mailcraft
   ```

2. Configure backend environment variables:

   ```bash
   cd backend
   cp .env.example .env
   ```

   Edit `backend/.env` and set:
   - `DATABASE_URL` (e.g., `postgresql://postgres:postgres@localhost:5432/mailcraft?schema=public`)
   - `ANTHROPIC_API_KEY`
   - `JWT_SECRET` (a strong random string of at least 32 characters; e.g., `openssl rand -hex 32`)
   - `GOOGLE_CLIENT_ID`
   - `ALLOWED_EXTENSION_IDS`

3. Install dependencies, generate the Prisma client, and apply migrations:

   ```bash
   cd backend
   npm install
   npm run prisma:generate
   npm run prisma:migrate
   ```

   For production deployments, run:

   ```bash
   npm run prisma:deploy
   ```

---

## 4. Run the Backend & Unit Tests

```bash
cd backend

# Run unit tests (prompt engineering, structured JSON parsing, privacy history toggle)
npm test

# Typecheck
npm run lint

# Start development server with hot reload (default http://localhost:4000)
npm run dev

# Build and run compiled production server
npm run build
npm start
```

### API Endpoints

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/auth/google` | Public | Verifies Google `idToken` or `accessToken`, upserts user, returns JWT |
| `GET` | `/api/auth/me` | Bearer JWT | Returns current user profile and settings |
| `POST` | `/api/replies/generate` | Bearer JWT | Generates `{ draft, intent, priority }` using Claude |
| `GET` | `/api/replies/history` | Bearer JWT | Lists past generated drafts (when `saveHistory` is enabled) |
| `DELETE` | `/api/replies/history` | Bearer JWT | Deletes all stored reply history for the user |
| `GET` | `/api/settings` | Bearer JWT | Retrieves user preferences (`defaultTone`, `defaultLength`, `signature`, `language`, `saveHistory`) |
| `PUT` | `/api/settings` | Bearer JWT | Saves user preferences |

---

## 5. Build & Load the Chrome Extension

```bash
cd extension
npm install
npm run build
```

This outputs the production Manifest V3 extension bundle to `extension/dist/`.

To load it in Google Chrome:

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode** (toggle in the top-right corner).
3. Click **Load unpacked** and select the `extension/dist` folder.
4. Note the **Extension ID** shown on the card, configure your Google OAuth Client ID and `ALLOWED_EXTENSION_IDS` (Section 2), then rebuild and click the **Reload** icon on the extension card.
5. Open [https://mail.google.com](https://mail.google.com), open any email thread, and click **Generate Reply** next to Gmail's reply area (or open the extension icon / Side Panel).

---

## Security & Privacy Highlights

- **No Automatic Sending**: Drafts are always editable and only inserted into Gmail's compose box on explicit user click.
- **No Email Content Logging**: The backend logger explicitly redacts and never logs `emailBody`, `subject`, `sender`, `threadContext`, `draft`, `instructions`, or auth tokens.
- **Privacy Toggle**: Users can disable reply history persistence in the Options page (`saveHistory: false`) and delete any stored history at any time.
- **Strict CORS & Rate Limiting**: Backend CORS permits only configured `chrome-extension://<id>` origins, applies `helmet` headers, validates/sanitizes all inputs with `zod`, and rate-limits auth and AI generation endpoints.
- **Minimal OAuth Scopes**: Requests only `openid`, `email`, and `profile`.
