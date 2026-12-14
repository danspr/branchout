# BranchOut

**BranchOut** is a business idea brainstorming and founder-fit validation workspace powered by **Gemini AI**, interactive **Mind Mapping**, **Required Skillset Checklists**, **9-Block Lean Canvas**, and persistent **SQLite** storage—available as a responsive web app and installable mobile **PWA**.

---

## Key Features

- **Local Admin & User Access Control**: Public self-registration is disabled. Create your initial Local Administrator account using a **username & password** on first launch (or via `LOCAL_ADMIN_USERNAME` / `LOCAL_ADMIN_PASSWORD` in `.env`), then manage users, roles, passwords, AI API keys, and **9Router** integration from **Application Settings**.
- **Flexible AI Provider (Gemini Direct or 9Router)**: Choose between direct Google Gemini models (`GEMINI_API_KEY`) or an OpenAI-compatible **9Router** endpoint (`http://localhost:20128/v1`) configured exclusively by the Local Admin.
- **Profile Builder (Multiple Personas)**: Create multiple detailed founder profiles (skills, experience, passion, time & budget constraints) for different roles or domains.
- **Flexible Profile Selection per Idea**: When creating or reviewing an idea, select a specific profile, pick multiple profiles, or click **Select All** to combine every profile you have built.
- **Interactive Mind Map + Mobile Branch List**: Drag, pan, zoom, manually branch nodes, or use AI prompts (`Auto-Map`, `Expand`, `Use My Skills`, `Pivot Angle`, `Stress Test`, or custom prompts).
- **Required Skillset Checklist**: Automatically generates the exact skills needed to run each idea and lets you mark which skills you have completed (`Done` / `Not Done`).
- **AI Strategist Chat**: Chat directly with the AI strategist inside any idea to ask questions, explore pivots, and add AI-suggested branches straight onto your Mind Map.
- **Validation Q&A & Verdict Report**: Answer targeted validation questions and compile a structured report (*Works*, *Needs Pivot*, or *Does Not Work*) combining market viability with your active founder profile and skillset readiness.
- **Business Lean Canvas**: Generate, refine with AI, edit inline, and copy a 9-block Lean Canvas as Markdown.
- **Application Settings & Database Sync**: Separate settings view for Local Admin user/AI management, AI defaults, mobile Mind Map start view, history card density, PWA installation, and **Database Sync & Backup** (checkpoint SQLite WAL to disk, export `.json` snapshots, timestamp-based file merge sync, and full workspace restore).

---

## How to Use BranchOut

1. **Set Up Local Admin & Sign In**
   - On first run, create the **Local Admin** username and password on the setup screen (or configure `LOCAL_ADMIN_USERNAME`, `LOCAL_ADMIN_PASSWORD`, and `LOCAL_ADMIN_NAME` in `.env`).
   - Once configured, self-registration is locked; users sign in with their **username and password**, and the Local Admin can add or manage user accounts and configure Gemini API keys or **9Router** under **Application Settings**.
2. **Build Your Founder Profile(s)**
   - Open **Profile Builder** from the top navigation bar (or **Profiles** on mobile).
   - Add one or more profiles detailing your **Core Skills**, **Industry Experience**, **Passion**, and **Time/Budget Constraints**.
3. **Create a New Business Idea**
   - Click **New Idea** in the top-right header (or bottom bar on mobile).
   - Enter the concept title, problem/solution summary, and optional target market.
   - Choose a specific Founder Profile or click **Select All** to combine all of your profiles.
   - Keep **Auto-map strategies & required skills with Gemini** checked to bootstrap your Mind Map and Required Skillset automatically.
4. **Brainstorm & Interact with AI**
   - From **Home**, click any saved idea to enter its detail workspace (left-side menu on desktop, bottom bar on mobile):
     - **Mind Map**: Select any node to edit details, drag positions, or run AI brainstorm actions.
     - **Gemini AI**: Chat directly with the AI Strategist and click **Add to Map** on suggested strategy branches.
     - **Validation**: Mark required skills as **Done** or **Not Done**, generate and answer AI validation questions, and compile your **Validation Report**.
     - **Lean Canvas**: Generate and refine your 9-block business model, or copy it as Markdown.
5. **Track Idea History & Preferences**
   - On the **Home** page, mark ideas as **Works**, **Pivot**, or **Drop**, search/filter your history, and switch between desktop or mobile PWA seamlessly.
   - Open the top-right **Profile** menu to access **Application Settings** or **Log Out**.

---

## Running Locally

### Prerequisites
- **Node.js 22+** (required for built-in `node:sqlite` and TypeScript execution)
- A **Gemini API key** (`GEMINI_API_KEY`)

### Setup & Start
1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file (or export environment variables):
   ```env
   GEMINI_API_KEY="your_gemini_api_key_here"
   APP_URL="http://localhost:3000"
   ```
3. Run in development mode:
   ```bash
   npm run dev
   ```
   Or build and run in production mode:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```
4. Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Running with Docker

### Pre-Build Verification & Database Sync Check
Before building or updating the Docker image, run:
```bash
npm run docker:check
```
This verifies TypeScript types, builds the Vite frontend bundle, and validates Node 22 native syntax for `server.ts` and `db.ts`. SQLite data is stored at `DATABASE_PATH` (defaulting to `./data/branchout.db`), automatically migrates legacy `ventureatlas.db` if present, checkpoints the WAL file cleanly on shutdown/SIGTERM, and can also be synced or restored via **Settings → Database Sync & Backup**.

### Option 1: Docker Compose (Recommended)
1. Configure your `.env` file (e.g., `GEMINI_API_KEY`, `PORT=3000`, `APP_URL`, `DATABASE_PATH=./data/branchout.db`):
   ```env
   GEMINI_API_KEY="your_gemini_api_key_here"
   PORT=3000
   APP_URL="http://localhost:3000"
   DATABASE_PATH=./data/branchout.db
   ```
2. Build and start the container (`docker compose` automatically reads `.env` for `PORT` mapping, environment variables, and database path):
   ```bash
   docker compose up -d --build
   ```
3. Open `http://localhost:<PORT>` (defaults to [http://localhost:3000](http://localhost:3000)).
   - SQLite data persists in `./data` mounted to `/app/data` across container rebuilds.

### Option 2: Plain Docker CLI
```bash
docker build --build-arg PORT=3000 -t branchout .
docker run -d \
  --name branchout \
  --env-file .env \
  -p 3000:3000 \
  -v "$(pwd)/data:/app/data" \
  branchout
```
