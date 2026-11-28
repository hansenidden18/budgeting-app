# Budget Tracker

Personal budgeting and investment tracker. Track expenses by category, visualize spending with charts, and monitor your investment portfolio.

---

## Running Locally

**Requirements**: Node.js 20+

```bash
# 1. Install dependencies
npm install

# 2. Set up the database
npx prisma db push
npx tsx prisma/seed.ts

# 3. Start
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

**To stop**: press `Ctrl+C` in the terminal.

Data is stored in `data/budget.db` (a local SQLite file). It persists between restarts automatically.

---

## Docker Deployment (Homelab / NAS)

**Requirements**: Docker + Docker Compose

### First-time setup

```bash
docker-compose up --build -d
```

Open `http://<your-machine-ip>:3000`.

### Start

```bash
docker-compose up -d
```

### Stop (data is safe)

```bash
docker-compose down
```

### Stop and delete all data

```bash
docker-compose down -v
```

### Update the app

```bash
git pull
docker-compose up --build -d
```

### Change the port

Set `BUDGET_PORT` in `.env` (no need to edit `docker-compose.yml`):

```bash
BUDGET_PORT="8080"   # now accessible at http://<ip>:8080
```

---

## Where the data lives

The SQLite database is **not** in a Docker volume. It is bind-mounted from a host
directory so the whole dataset is one portable file you can move between machines:

```
${BUDGET_DATA_DIR}/budget.db   ->   /app/data/budget.db inside the container
```

`BUDGET_DATA_DIR` defaults to `/mnt/nvme1/budget-app`. Override it in `.env` when
the disk is mounted somewhere else.

The data and backup directories must be writable by the configured container
user. The defaults are uid/gid **1000**, matching a typical first Linux user:

```bash
sudo install -d -o 1000 -g 1000 -m 755 /mnt/nvme1/budget-app
sudo install -d -o 1000 -g 1000 -m 755 /mnt/vellside/db-backups
```

Set `BUDGET_UID` and `BUDGET_GID` in `.env` when the host user uses different IDs.

Because this is a bind mount, `docker-compose down -v` no longer deletes your data.

### Moving the data to another machine

```bash
docker-compose down          # stop first - never copy a live SQLite file
# unplug the disk, plug it into the new machine, then there:
git clone https://github.com/hansenidden18/budgeting-app.git
cd budgeting-app
echo 'BUDGET_DATA_DIR="/path/where/disk/is/mounted/budget-app"' > .env
docker-compose up --build -d
```

The existing `budget.db` is picked up as-is; `prisma db push` on startup is
idempotent and the seed step skips a non-empty database.

## Backup & Restore

The app includes a **Backups** page that creates, downloads, restores, and
rotates SQLite backups. Docker stores these files on the host at
`/mnt/vellside/db-backups` by default. Override that location with
`BUDGET_BACKUP_DIR` in `.env`.

For a manual backup:

```bash
# Backup (stop the app first so the DB is not mid-write)
docker compose down
sudo install -d -m 755 /mnt/vellside/db-backups
tar czf /mnt/vellside/db-backups/budget-$(date +%Y%m%d).tar.gz -C /mnt/nvme1 budget-app
docker compose up -d

# Restore
docker compose down
tar xzf /mnt/vellside/db-backups/budget-YYYYMMDD.tar.gz -C /mnt/nvme1
docker compose up -d
```

---

## Daily budgeting

The overview shows net monthly spending, the remaining budget (including the
existing rollover), category limits, and recurring bills due in the next 30 days.
Bills that already have a linked expense on their scheduled day are excluded.
The month-end projection uses spending recorded so far and elapsed calendar days;
it is an estimate of expenses, not a forecast of your bank balance. Historical
months show actual spending and future months do not extrapolate.

Use **Add expense** from any page, or press **N** when you are not typing. The
form remembers the last category, supports refunds, and can stay open for multiple
entries. Use **Duplicate** beside an expense to start a new entry dated today.

Expense filters are remembered in the current browser session. Search, categories,
date ranges, signed amount ranges, and sorting apply to all matching records.
Pagination displays complete counts and totals; CSV export includes every matching
record across all pages. Selection for bulk changes applies to the current page.
Monthly charts and the year-to-date table are available under spending history.

## Importing Your CSV

Go to **Expenses -> Import CSV**. Expected columns: `Date, Description, Category, Amount`.

To export your data at any time: **Expenses -> Export CSV**.
