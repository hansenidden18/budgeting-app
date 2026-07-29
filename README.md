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

The directory must be owned by uid/gid **1001**, which is the `nextjs` user the
container runs as:

```bash
sudo install -d -o 1001 -g 1001 -m 755 /mnt/nvme1/budget-app
```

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

```bash
# Backup (stop the app first so the DB is not mid-write)
docker-compose down
tar czf budget-$(date +%Y%m%d).tar.gz -C /mnt/nvme1 budget-app
docker-compose up -d

# Restore
docker-compose down
tar xzf budget-YYYYMMDD.tar.gz -C /mnt/nvme1
docker-compose up -d
```

---

## Importing Your CSV

Go to **Expenses -> Import CSV**. Expected columns: `Date, Description, Category, Amount`.

To export your data at any time: **Expenses -> Export CSV**.
