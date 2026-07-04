# Bookify - Service Management & Appointment Booking System

A production-quality, enterprise-grade Service Management and Appointment Booking System featuring separate Admin, Employee, and Client dashboards, dynamic CSS-variable theme configurations, Nodemailer SMTP handlers, analytical dashboards, database backups, and self-configuring automated initial database creation.

## Tech Stack
* **Backend**: Node.js, Express.js, Prisma ORM, JWT, bcryptjs, Nodemailer, Multer
* **Frontend**: EJS, Bootstrap 5, Bootstrap Icons, Chart.js

---

## Getting Started

### 1. Prerequisites
Ensure you have Node.js (>= 18) installed on your system.

### 2. Installation
Extract or clone the project and install all dependencies:
```bash
npm install
```

### 3. Environment Configuration
Verify configuration variables in the `.env` file (automatically created on first startup with defaults):
```env
PORT=3000
NODE_ENV=development
DATABASE_URL="file:./dev.db" # Default SQLite file for zero-config
JWT_SECRET="your-access-secret"
JWT_REFRESH_SECRET="your-refresh-secret"
SESSION_SECRET="your-session-secret"
```

### 4. Running Development Server
You can launch the platform with **a single command**:
```bash
npm run dev
```
Running this command automatically:
1. Starts the Nodemon watcher for backend changes.
2. Checks the database state. If the tables are missing, it executes `prisma db push` to generate tables.
3. Automatically seeds the database if empty (inserts 1 Super Admin, 3 Admins, 5 Employees, 30 Clients, 20 Services, 100 Bookings, and audit logs).
4. Launches the Express server on [http://localhost:3000](http://localhost:3000).

---

## Default Accounts

| Role | Email | Password |
|---|---|---|
| **Super Admin** | `admin@example.com` | `Admin123!` *(Forces password change on first login)* |
| **Admin** | `sarah@example.com` | `Admin123!` |
| **Employee** | `emily@example.com` | `Staff123!` |
| **Client** | `alice.smith@example.com` | `Client123!` |

---

## Folder Structure

```
src/
  config/         # Prisma client configuration
  controllers/    # HTTP Controllers (Auth, Dashboard, Users, Clients, Services, Bookings, Settings, Reports)
  helpers/        # Logger utility
  middleware/     # Auth, Roles checking, Multer uploaders, Security filters, error treatment
  repositories/   # Encapsulated Prisma database queries (decouples ORM layers)
  routes/         # Express router registry modules
  services/       # Business services (Analytics aggregators, email managers, backup file packers)
  views/          # EJS layout templates (admin workspace, client portal, login panels)
uploads/          # Dynamic uploads repository (avatars, logos, favicons)
prisma/           # Prisma schema definition file and seeder script
```

---

## Backups & Themes

* **Backup & Restore**: Super Admins can download a full backup package containing serialized database records and uploads directory files. Uploading the backup file will restore the platform states instantly.
* **Instant Themes**: Themes are customized via CSS variables stored in the database. Selecting blue, green, dark, or custom preset palettes will adjust styles instantly across sidebars, buttons, and layouts without recompiling assets.
