# just_bi server

The server stores published reports and serves the contents page that people sign in to. It is one small Node.js program with no dependencies, so it runs almost anywhere: a cheap VPS, Azure App Service, a container platform, or a Raspberry Pi.

## What the server can and can't see

- The just_bi app encrypts everything **before** it uploads it: one dataset file (`.jbd`) and one file per report (`.jbr`).
- Each file is split into sections:
  - one per security value (for example one per region)
  - one for each restricted column
  - one per report page
- Every section has its own random AES-256 key.
- Those keys are locked separately for each person, using that person's public key. People get keys only for what their roles allow.
- Passwords never reach the server. The browser derives two different things from a password:
  - a sign-in proof, which the server stores only as a scrypt hash
  - a separate key that unlocks the person's private key on their own device
- When someone opens a report, the server sends **only the sections their keys open**. They never receive other people's rows, even in encrypted form.
- Anyone who copies the server's disk sees encrypted blobs, names, email addresses and an activity log. They see no report data.

What follows from this design:

- **Forgotten passwords:** the server can't reset one. An author sends a new invitation, and then gives that person access again.
- **Refreshing data:** refreshes are published from the author's app. The server can't decrypt anything, so it can't refresh data on its own.
- **Removing someone:** they keep anything they had already downloaded. Every publish uses new keys, so they can't open anything newer.

## Run it

You need Node.js 20 or later, or Docker.

```bash
# from the repo root
node scripts/bundle.js          # builds just_bi.html, the page the server sends to browsers
node server/server.js           # http://localhost:8787
```

On the first run the console prints a one-time **setup link** and **setup code**. To create the first author account, either:

- open the link in a browser, or
- in the just_bi app, go to **Publish → Server**, enter the server address, then enter the code.

### Docker with HTTPS

Browsers only allow the encryption the server relies on over **HTTPS** (or on `localhost`), so use HTTPS for real use. The included compose file puts Caddy in front of the server. Caddy gets certificates automatically.

```bash
JUSTBI_DOMAIN=reports.example.com docker compose up -d
docker compose logs justbi        # shows the setup link
```

Or run the server image on its own, behind your own proxy:

```bash
docker build -t just_bi-server .
docker run -d -p 8787:8787 -v justbi-data:/data -e PUBLIC_URL=https://reports.example.com just_bi-server
```

## Settings (environment variables)

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `8787` | Port to listen on |
| `DATA_DIR` | `server/data` (`/data` in Docker) | Where accounts, files, contents and the log are kept. Back this folder up. |
| `PUBLIC_URL` | taken from the request | Address used in invitation links, e.g. `https://reports.example.com` |
| `FRAME_ANCESTORS` | `*` | Which sites may embed the pages, e.g. `'self' https://yourcompany.sharepoint.com` |
| `KEEP_VERSIONS` | `10` | Published versions kept per file, for rolling back |
| `MAX_UPLOAD_MB` | `200` | Largest file accepted |
| `JUSTBI_SECRET` | generated into `DATA_DIR/secret.key` | Signs sign-in tokens |
| `APP_FILE` | `public/just_bi.html` or `../just_bi.html` | The page sent to browsers |

## Day to day

1. **Publish** from the app (**Publish** section):
   - Sign in as an author.
   - Add email addresses for the people in **Security**, then send them their invitation links.
   - Click **Publish changes**.
2. **People accept** their invitation and choose a password. Their browser creates their keys.
3. **Give access.** The next publish gives the waiting people their keys. You can also click **Give access**, either in the app or on the **Manage** page.
4. **Manage**: authors sign in to the server in a browser and open **Manage**. From there they can:
   - see who has access
   - send new invitation links
   - restore an earlier version of a file
   - hide a report or tile
   - read the activity log

## Embedding

The contents page, any report and any single page can be embedded with an iframe. **Publish → Share and embed** gives you the code.

In SharePoint Online, use the **Embed** web part. Before that works, a site collection admin must add the server's domain under **Site settings → HTML Field Security**. This is a one-off step. People sign in inside the frame, and each person sees only their own data.

## Backups

Everything is in `DATA_DIR`:

- `users.json`
- `contents.json`
- `access.json`
- `files/`
- `log.jsonl`
- `secret.key`

Copy that folder to back up the server.
