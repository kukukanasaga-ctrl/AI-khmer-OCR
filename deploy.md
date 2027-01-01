# Deploy Sastra AI: Vercel (frontend) + Render (backend) + Neon (database)

This guide splits the app into free hosts:

| Part | Host | What runs there |
| :--- | :--- | :--- |
| Frontend | Vercel | Static React/Vite build (`frontend/`) |
| Backend API + news collector | Render | FastAPI Docker container (`backend/`), port from `$PORT` |
| Database | Neon | PostgreSQL (free plan, no expiry, no card) |

Why this split: Railway now asks new users to pay for Pro. Render's free web
service needs no card. Render's own free Postgres expires after 30 days, so the
database is on Neon instead. Render's free plan has no separate worker, so the
hourly news collector runs inside the API process (`NEWS_COLLECTOR_ENABLED=true`).

Files prepared for this setup:

- `render.yaml` (repo root): Render Blueprint for the free backend service
  (Docker, Singapore region, health check `/health`, `NEWS_COLLECTOR_ENABLED=true`).
- `backend/Dockerfile`: listens on `$PORT`; seeds and permissions come from the
  entrypoint.
- `backend/docker-entrypoint.sh`: copies the tracked seed files (encyclopedia,
  Khmer fonts, KaTeX) into `/app/data`, then runs the server as user `app`.
- `frontend/vercel.json` and `frontend/.nvmrc`: Vite build and Node 22 for Vercel.
- `frontend/src/config/api.ts` (`VITE_API_BASE`) and
  `frontend/src/components/chat/MarkdownContent.tsx`: backend paths such as
  `/generated/photo.png` load from the Render URL.

## Free plan limits (know these first)

| Limit | What it means for Sastra |
| :--- | :--- |
| Backend sleeps after 15 min without traffic, wakes in about 1 minute | The first chat message after a quiet time is slow. The news collector runs when the service wakes. |
| 512 MB RAM, 0.1 CPU | Chat, login and news work. The embedding model (PyTorch) does not fit, so `EMBEDDING_WARMUP_ENABLED=false` skips its startup load. Document upload (RAG) can still go out of memory when it loads the model on first use; upgrade the instance to use RAG documents. PDF export uses Chromium and can fail or take longer; it falls back to the ReportLab version. Image model warm-up is slower. |
| 750 instance hours per month | Enough for one service awake all month. |
| No persistent disk on the free plan | Files kept on the server disk are lost on each deploy or restart. New workspace originals use the private Neon Object Storage bucket; RAG documents, generated images/docs, and the embedding model cache remain local. Users, chats and news are in Neon Postgres. The seed files come back from the image. |
| 5 GB outbound bandwidth per month | Enough for light use. |
| Neon free: 1 GB storage, 100 compute-hours per month, scale to zero after 5 min | The database sleeps when idle and wakes in under a second on the next query. |

When you need no sleep, a disk, more RAM, or always-on news updates, upgrade the
Render instance (paid). The code does not change.

---

## Part 1: Neon database

1. Sign in at [neon.com](https://neon.com) with GitHub.
2. Click **New Project**.
   - Name: `sastra`
   - Region: **Asia Pacific (Singapore)** (closest to Cambodia)
3. After the project opens, copy the **Direct connection** string (not the
   pooled one). It looks like:
   `postgresql://USER:PASSWORD@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require`
   Keep the password secret. The backend converts `postgresql://` to
   `postgresql+asyncpg://`, handles `sslmode=require` by itself and drops
   `channel_binding`, which asyncpg does not accept.
4. Optional CLI route (no account needed to start): `npx neon@latest claim
   create --region-id aws-ap-southeast-1 --project-name sastra --no-env-pull`
   creates a claimable project. Run `npx neon@latest claim accept <project-id>`
   to open the sign-in page and claim it, then `npx neon@latest connection-string
   --ssl require` prints the Direct connection string.
4. Do not use the Neon pooled connection string. The app uses prepared
   statements, which can fail behind a transaction pooler.

## Part 2: Backend on Render

1. Sign in at [render.com](https://render.com) with GitHub. No card is needed
   for the free plan.
2. Allow Render to read the `kukukanasaga-ctrl/sastra` repo when asked.
3. Click **New** → **Blueprint** → select `kukukanasaga-ctrl/sastra` →
   **Connect**. Render reads `render.yaml` and shows one service:
   `sastra-backend` (Docker, Free, Singapore, health check `/health`).
4. Render asks for these environment variables (marked `sync: false` in
   `render.yaml`):

   | Variable | Value |
   | :--- | :--- |
   | `DATABASE_URL` | The Neon Direct connection string from Part 1 |
   | `GEMINI_API_KEY` | Your Google Gemini API key (or set `COARENA_API_KEY` and `DEFAULT_PROVIDER=coarena` after deploy) |
   | `ALLOWED_ORIGINS` | `https://placeholder.example` for now; you set the real Vercel URL in Part 4 |
   | `WORKSPACE_STORAGE_ACCESS_KEY_ID` / `WORKSPACE_STORAGE_SECRET_ACCESS_KEY` | A Neon credential for the `main` branch with `storage:read` and `storage:write` scopes |

   `JWT_SECRET` is generated by Render and stays the same between deploys.
   `NEWS_COLLECTOR_ENABLED=true`, `GENERATED_IMAGES_DIR=/app/data/generated_images`,
   `WORKSPACE_STORAGE_BACKEND=s3`, `WORKSPACE_OBJECT_STORAGE_BUCKET=sastra-originals`,
   `AGENT_ENABLED=false`, `DEBUG=false` and `EMBEDDING_WARMUP_ENABLED=false`
   are already set in `render.yaml`. The S3 endpoint and region are set there too.
   Before applying the Blueprint, create a Neon credential on the `main` branch
   with both `storage:read` and `storage:write` scopes. Set its `token_id` as
   `WORKSPACE_STORAGE_ACCESS_KEY_ID` and its `s3_secret_access_key` as
   `WORKSPACE_STORAGE_SECRET_ACCESS_KEY` in Render. Keep both values server-side;
   never add them to the repository or frontend.
   This blueprint's bucket and endpoint target the linked project's `main`
   branch. For a different Neon project or branch, create a private
   `sastra-originals` bucket there and update the endpoint and region in
   `render.yaml` to match.
5. Click **Apply**. The first build installs Python packages and takes several
   minutes. The first start downloads the embedding model (~90 MB) into the
   container; wait for `Database & RAG Embedding model ready.` in the logs.
6. Copy the service URL, for example
   `https://sastra-backend.onrender.com` (Render adds a suffix if the name is
   taken; the deployed service is `sastra-backend-3hn4` at
   `https://sastra-backend-3hn4.onrender.com`).
7. Check it works:
   - Open `https://<render-url>/health` → `{"status":"ok","ok":true}`
   - Open `https://<render-url>/docs` → API docs page

Notes:
- Optional: to archive news to S3, add `NEWS_ARCHIVE_BUCKET`, `AWS_REGION`,
  `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` to the Render service.
- The news collector runs at startup and then at the start of each hour while
  the service is awake. It catches its own errors, so it never stops the API.
- Do not commit a real `.env` file. Set secrets in the Render dashboard only.

## Part 3: Frontend on Vercel

1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. **Add New** → **Project** → import `kukukanasaga-ctrl/sastra`.
3. Configure the project:
   - **Root Directory**: `frontend` (click Edit and select it)
   - **Framework Preset**: Vite (from `frontend/vercel.json`)
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm ci`
4. **Environment Variables** → add for Production and Preview:
   - `VITE_API_BASE` = `https://<render-url>` (no trailing slash, no `/api`).
     For the current deployment: `https://sastra-backend-3hn4.onrender.com`.
5. Click **Deploy**. Copy the production URL, for example
   `https://sastra-xxxx.vercel.app`.

Important:
- `VITE_API_BASE` is baked in at build time. After you change it, redeploy the
  Vercel project.
- Each Vercel preview deployment has a different `*.vercel.app` URL. To test a
  preview, add its URL to `ALLOWED_ORIGINS`. Do not set `ALLOWED_ORIGINS=*` on a
  public backend.

## Part 4: Allow the Vercel URL in the backend

1. In Render → `sastra-backend` → **Environment** → edit `ALLOWED_ORIGINS`.
   Set it to your Vercel production URL, for example
   `https://sastra-xxxx.vercel.app` (comma-separated, no trailing slash).
   For the current deployment: `https://sastra-five.vercel.app`.
2. Save. Render redeploys the service automatically.
3. Wait for the deploy to finish, then open the Vercel URL.

## Part 5: Check the deployment

1. Open the Vercel URL. Register or sign in.
2. Send a chat message. The reply streams from the Render backend. If the
   service was asleep, the first message waits about one minute.
3. Ask for an image. The image loads from `https://<render-url>/generated/...`.
4. Open the News panel. Headlines appear after the collector runs at startup.
5. Upload a file or document, then check the Render logs for errors. New
   workspace originals are stored in Neon Object Storage; originals already
   lost from Render's ephemeral disk cannot be recovered from the database and
   must be restored from backup or uploaded again.

## Part 6: Google sign-in (optional)

1. Open [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
   Create (or pick) a project, then **Create credentials** → **OAuth client ID** → **Web application**.
2. Under **Authorized JavaScript origins**, add your site origin with no path:
   `https://sastra-five.vercel.app` (and `http://localhost:5173` for local dev).
   No redirect URI is needed.
3. Copy the **Client ID** (ends in `.apps.googleusercontent.com`).
4. Set the same value in two places:
   - Render → `sastra-backend` → **Environment** → `GOOGLE_CLIENT_ID`
   - Vercel → `sastra` → **Settings** → **Environment Variables** → `VITE_GOOGLE_CLIENT_ID` (Production and Preview)
5. Redeploy the backend and the frontend (the frontend value is baked in at build time).
6. Open the site, click **Continue with Google**, and choose a Google account.
   First use creates the account; later uses sign in to the same account.

The backend checks every Google token with Google and rejects tokens issued for
other apps. Keep the client ID out of screenshots but it is not a secret.

## Troubleshooting

| Problem | Fix |
| :--- | :--- |
| Browser console shows a CORS error | `ALLOWED_ORIGINS` must match the Vercel origin exactly (scheme + host, no trailing slash). Save it to redeploy. |
| Build fails at `uv` or package install | Check the Render build log. The free build has 500 minutes per month. |
| Backend crashes at startup or health check fails | Check logs. `DATABASE_URL` must be the Neon **Direct** connection string and end with `?sslmode=require`. The log `Out of memory (used over 512Mi)` at startup means the embedding model is loading: keep `EMBEDDING_WARMUP_ENABLED=false` on the free plan. |
| Login is lost after each deploy | Check `JWT_SECRET` in Render. It is generated once; do not change it. |
| Generated image does not load | Check `VITE_API_BASE` in Vercel, then redeploy the frontend. |
| First request is slow | Expected: the free service sleeps after 15 min idle and wakes in about 1 minute. |
| PDF export fails or is slow | 512 MB RAM is small for Chromium. The app falls back to the ReportLab PDF. Upgrade the Render instance if you need top quality. |
| An uploaded original does not load | Check that Render has `WORKSPACE_STORAGE_BACKEND=s3`, the bucket name, S3 endpoint/region, and a Neon credential with both `storage:read` and `storage:write`. Originals lost before Object Storage was configured need a backup or re-upload. |
| RAG documents or generated images/docs are gone | These are still stored on Render's ephemeral disk and are lost after deploys/restarts. |
| News is not updated every hour | Expected on the free plan: the service sleeps when idle, so the collector runs when it wakes. Upgrade to keep the service always on. |
| 429 rate limit errors for all users | Render sits behind Cloudflare, which sets `CF-Connecting-IP`. The backend uses it for the real visitor IP. If you use a custom domain without Cloudflare in front, tell the maintainer. |
| Chat needs a provider key | Set `GEMINI_API_KEY` with `DEFAULT_PROVIDER=gemini`, or `COARENA_API_KEY` with `DEFAULT_PROVIDER=coarena`. |
| Neon database stops answering | The free plan allows 100 compute-hours per month. When used up, it resumes at the next billing period. |

## Security notes

- Keep `AGENT_ENABLED=false` on Render. Agent mode reads files and runs
  commands on the server.
- Keep API keys, `DATABASE_URL` and `JWT_SECRET` in Render and Neon only. Do
  not put them in the repo.
- Do not commit a real `.env` file. Only `.env.example` files are tracked.
