# TAL PREMIER LEAGUE (TPL) — Cricket Tournament Management System

A modular full-stack cricket tournament management & real-time live scoring application built with:

- **Frontend:** React.js + Vite + Tailwind CSS
- **Backend:** Node.js + Express.js
- **Database:** MySQL
- **Authentication:** JWT + bcryptjs
- **Real-Time Scoring:** Socket.IO
- **Reports:** PDFKit (`.pdf`) & ExcelJS (`.xlsx`)

## Folder Structure

- `frontend/` — Admin Panel (`/admin/*`) and Public Read-Only Viewer Website (`/*`)
- `backend/` — Express REST API, MySQL models, scoring/points/stats services, Socket.IO server
- `database/schema.sql` — MySQL schema with all 9 core tables (`admins`, `tournaments`, `teams`, `players`, `matches`, `playing_xi`, `innings`, `balls`, `points_table`)

## Setup & Running Locally

### 1. Configure MySQL Credentials
Update `backend/.env` with your local MySQL credentials:
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=tpl_cricket
```

### 2. Initialize the MySQL Database
```bash
cd backend
npm install
npm run init-db
```

### 3. Start Backend & Frontend
In terminal 1:
```bash
cd backend
npm run dev
```

In terminal 2:
```bash
cd frontend
npm install
npm run dev
```

### 4. First-Time Admin Setup
Open `http://localhost:5173/admin/login`.
When the `admins` table is empty, you can create your first Admin account directly from the sign-in screen. There is no hardcoded sample tournament, team, player, or match data — everything displayed in both the Admin Panel and Viewer Website is dynamically created and managed by the Admin in MySQL.

## Deploying Live (Netlify + Backend + MySQL)

Netlify hosts static frontends (`frontend/`), while the Express + Socket.IO backend (`backend/`) and MySQL database need always-on hosting:

1. **MySQL Database** (e.g. Railway MySQL, Aiven, TiDB Cloud, or a VPS):
   - Note your `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`.
   - Set `DB_SSL=true` if the provider requires TLS, and `DB_SKIP_CREATE_DB=true` if your provider gives a pre-created database without `CREATE DATABASE` permissions.
   - Run `npm run init-db` against the remote database once to create all 9 tables.
2. **Backend (Node.js + Express + Socket.IO)** (e.g. Render, Railway, or a VPS):
   - Root directory: `backend` | Build command: `npm install` | Start command: `npm start`
   - Set `FRONTEND_URL=https://your-site.netlify.app`, `JWT_SECRET` (strong random secret), and all `DB_*` variables.
   - Attach persistent disk/volume storage to `backend/uploads` (or use object storage) if you upload team logos and player photos in production.
3. **Frontend on Netlify**:
   - Base directory: `frontend` | Build command: `npm run build` | Publish directory: `frontend/dist`
   - `frontend/public/_redirects` (`/*    /index.html   200`) ensures React Router routes like `/admin/login` and `/live-score` work on direct reload.
   - Set Netlify Environment Variables before deploying:
     - `VITE_API_URL=https://your-backend-domain.com/api`
     - `VITE_SOCKET_URL=https://your-backend-domain.com`
     - `VITE_ASSETS_URL=https://your-backend-domain.com`

