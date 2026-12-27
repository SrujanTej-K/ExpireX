# ExpireX — Smart Expiry & Warranty Management System

ExpireX is an intelligent, cost-effective household management web application that tracks **expiry dates for groceries and medicines** alongside **warranty periods for electronic devices**. Users upload photos of product labels, bills, invoices, or warranty cards. Client-side **Tesseract.js (OCR)** extracts raw text, **Gemini AI (`gemini-2.5-flash`)** structures and distinguishes manufacturing dates, expiry dates, best-before periods, purchase dates, and warranty dates, and users verify the fields before saving to **Supabase**.

---

## Folder Architecture

```text
TexpireX/
├── client/                     # React + Vite + Tailwind CSS + Tesseract.js frontend
│   ├── src/
│   │   ├── components/         # AppLayout, ProtectedRoute, CategoryIcon, StoragePreview
│   │   ├── context/            # AuthContext (Supabase Auth + Profile state)
│   │   ├── lib/                # supabase.js (auth & storage helpers), api.js
│   │   ├── pages/              # Landing, Login, Register, Dashboard, AddItem (OCR+AI),
│   │   │                       # ItemsList, ItemDetails, Calendar, Notifications, Vault, Settings
│   │   └── utils/              # dateStatus.js (countdowns & status badges)
│   └── .env.example
├── server/                     # Node.js + Express.js backend
│   ├── config/                 # supabase.js (service-role admin client)
│   ├── jobs/                   # reminderCron.js (daily node-cron + test trigger)
│   ├── middleware/             # auth.js (Supabase JWT verification)
│   ├── routes/                 # ai.js, items.js, notifications.js, preferences.js, reminders.js
│   ├── services/               # geminiService.js, emailService.js (Nodemailer)
│   ├── supabase/               # schema.sql (tables, triggers, RLS, storage bucket)
│   └── .env.example
└── README.md
```

---

## 1. Supabase Setup (Database & Storage)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open your Supabase Project → **SQL Editor** → **New Query**.
3. Copy and paste the full contents of [`server/supabase/schema.sql`](server/supabase/schema.sql) and click **Run**.
   - This creates the `profiles`, `items`, and `notifications` tables, sets up Row Level Security (RLS) policies, adds an automatic signup profile trigger, and provisions the private `expirex-documents` storage bucket with user-scoped RLS policies.
4. *(Optional check)* Go to **Storage** in the Supabase Dashboard and verify that the `expirex-documents` bucket exists (with **Public bucket** toggled OFF). If your SQL role didn't create it automatically, create a private bucket named `expirex-documents` manually in the Storage UI.
5. Note your credentials from **Project Settings → API**:
   - `Project URL` (`SUPABASE_URL` / `VITE_SUPABASE_URL`)
   - `anon public` key (`VITE_SUPABASE_ANON_KEY`)
   - `service_role` key (`SUPABASE_SERVICE_ROLE_KEY` — keep secret, backend only!)

---

## 2. Gemini API & Gmail App Password Setup

### Gemini API Key
1. Visit [Google AI Studio](https://aistudio.google.com/apikey) and generate an API key.
2. Put this value into `GEMINI_API_KEY` inside `server/.env`.

### Gmail App Password (Free-Tier Email Alerts via Nodemailer)
1. Enable **2-Step Verification** on your Google Account.
2. Open **Google Account → Security → App passwords** (or search "App passwords" in Google Account settings).
3. Create an App Password named `ExpireX` and copy the 16-character password.
4. Set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER=your-email@gmail.com`, and `SMTP_PASS=<16-char-app-password>` in `server/.env`.

---

## 3. Environment Configuration

### Backend (`server/.env`)
Copy `server/.env.example` to `server/.env` and fill in your values:

```env
PORT=5000
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
GEMINI_API_KEY=your-gemini-api-key
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-gmail-16-char-app-password
CLIENT_URL=http://localhost:5173
```

### Frontend (`client/.env`)
Copy `client/.env.example` to `client/.env` and fill in your values:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_API_URL=http://localhost:5000
```

---

## 4. Install Dependencies & Start Servers

### Start the Backend (`/server`)
```bash
cd server
npm install
npm run dev
```
The API server starts on `http://localhost:5000` and schedules the daily `node-cron` reminder check (`0 8 * * *`).

### Start the Frontend (`/client`)
Open a second terminal:
```bash
cd client
npm install
npm run dev
```
The Vite dev server starts on `http://localhost:5173`.

---

## 5. Demoing the Reminder System

1. Add an item whose `expiry_date` or `warranty_end_date` is within the next 14 days (or already past).
2. Navigate to **Notifications** (`/notifications`).
3. Click **Run Reminder Check Now** (`POST /api/reminders/trigger-test`) to immediately scan your items, generate in-app alerts (without creating duplicates on repeat runs), trigger Browser Push Notifications (if permitted), and send HTML emails via Nodemailer.
