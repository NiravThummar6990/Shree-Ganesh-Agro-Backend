# Deploying Shree Ganesh Agro

One server runs everything: the API **and** the website. You get one address
(`https://shree-ganesh-agro.onrender.com`), so there is no CORS, the login
cookie is a normal first-party cookie, and there is only one thing to deploy.

```
Browser ──► Render (Node server) ──► MongoDB Atlas   (data)
                 │
                 ├── serves the website  (the ./client folder)
                 ├── serves the API      (/api/v1/...)
                 └── Cloudinary (product photos) and Gmail (emails)
```

## 0. Accounts you need (all have a free plan)
GitHub, MongoDB Atlas, Render, Cloudinary, and a Gmail account with an
**App Password** (Google Account > Security > 2-Step Verification > App passwords).

## 1. MongoDB Atlas
1. Create a free **M0** cluster.
2. **Database Access** > add a user with a password. Use letters and digits
   only, otherwise special characters must be URL-encoded.
3. **Network Access** > **Add IP address** > **Allow access from anywhere**
   (`0.0.0.0/0`). Render has no fixed IP, so this is required.
4. **Connect > Drivers** and copy the address. Cut it down to this shape
   (no `/` at the end, no database name; the code adds `/ShreeGaneshAgro`):
   ```
   mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net
   ```

## 2. Put the starter products in Atlas (once, from your own PC)
The seed script refuses to run when `NODE_ENV=production`, so run it locally.

PowerShell, in the backend folder:
```
$env:MONGODB_URI="mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net"
node src/scripts/seed.js
```
Expected: `Seed finished: 21 created, 0 already existed.` Running it again creates
nothing (safe).

## 3. Make the backend ready
1. `package.json` needs these (Render runs `node src/index.js`, `npm start` is
   the same thing):
   ```json
   "scripts": {
     "start": "node src/index.js",
     "dev": "nodemon src/index.js",
     "seed": "node src/scripts/seed.js",
     "build:client": "node scripts/build-client.mjs"
   },
   "engines": { "node": ">=20" }
   ```
2. Make sure `helmet` and `express-rate-limit` are in `dependencies`
   (`pnpm add helmet express-rate-limit`). Render installs with `npm`, so
   `pnpm-lock.yaml` does not have to be perfect.

## 4. Build the website into the backend
The server serves the folder `client/`. Fill it from the frontend project
(change the path to where your frontend folder is):

```
node scripts/build-client.mjs ../Shree-Ganesh-Agro-Frontend
```
Add `--skip-install` if `node_modules` already exists in the frontend and you
get a pnpm permission error. The script builds the website with the API
address `/api/v1` and copies the result into `client/`.

Then commit it. **`client/` must be in git** (it is not ignored; only `dist/`
is):
```
git add client
git commit -m "Update website"
git push
```
You must do this again after **every change to the frontend**.

## 5. Render
1. Push the backend repository to GitHub.
2. Render dashboard > **New > Blueprint** > choose the repository. It reads
   `render.yaml`. (Or **New > Web Service** and use: Build command
   `npm install --omit=dev`, Start command `node src/index.js`, Health check
   path `/api/v1/health`.)
3. Fill in the environment variables it asks for:

| Variable | Value |
|---|---|
| `MONGODB_URI` | the Atlas address from step 1 |
| `ACCESS_TOKEN_SECRET` | Render generates it (needs 32+ characters) |
| `NODE_ENV` | `production` (already in render.yaml) |
| `SMTP_USER`, `SMTP_FROM` | your Gmail address |
| `SMTP_PASS` | the 16 letter Gmail App Password, **no spaces** |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | from your Cloudinary dashboard |

   Not needed: `FRONTEND_URL` (Render sets `RENDER_EXTERNAL_URL` itself and the
   server uses it for password reset emails), `COOKIE_SAMESITE`, `CLIENT_DIR`.
4. Deploy. When the log says `Server is running`, open
   `https://<your-service>.onrender.com/api/v1/health`. You should see
   `{"status":"ok","database":"up"}`.

## 6. Make yourself the admin
Atlas > **Browse Collections** > `ShreeGaneshAgro` > `users` > your user >
change `Role` from `"User"` to `"Admin"`. Refresh the website. The **Admin**
link appears in the navigation bar.

## 7. Test on the live site (10 minutes)
- [ ] Home page shows 5 best sellers with images, and the fonts look right
- [ ] `/products`: 9 products; search works
- [ ] Register a new user, log out, log in
- [ ] Refresh the page while logged in: you stay logged in
- [ ] Forgot password: the email arrives and the link opens the live site
- [ ] Add to cart > checkout > the order appears in **My Orders**
- [ ] As admin: change the order status, add a product with a photo
- [ ] Open a deep link directly, for example `/products/soybean`

## 8. Keep it awake (free plan)
Render's free plan sleeps after 15 minutes without visits. The next visitor
waits about 30 to 60 seconds. To avoid it, create a free monitor on
uptimerobot.com: type **HTTP(s)**, URL `.../api/v1/health`, every **5 minutes**.

## Updating later
| What changed | What to do |
|---|---|
| Backend code | `git push` (Render redeploys by itself) |
| Frontend code | `node scripts/build-client.mjs ../Frontend`, then `git add client`, commit, push |
| An environment variable | Render > Environment > save (it restarts) |

## When something goes wrong
| Problem | What to check |
|---|---|
| Blank page, the console says "Refused to load ... Content Security Policy" | Set `CSP_REPORT_ONLY=true` in Render. The page works and the console lists what the policy would block. Tell me what it says. |
| `MongoDB connection error` in the logs | Atlas Network Access must allow `0.0.0.0/0`; check user and password in `MONGODB_URI` |
| Logs say `Invalid environment configuration` | The listed variable is missing or too short |
| Login does not stay | The site must be opened with `https://`. Do not open the API and the website on two different addresses |
| 403 "request came from an origin that is not allowed" | You are using the API from a different website address. Set `CORS_ORIGIN=https://that-address` |
| 429 Too many requests | The rate limit worked. Wait 15 minutes. It is kept in memory, so a restart also clears it |
| Emails do not arrive | Gmail App Password (no spaces) and `SMTP_USER` must be the same account |
| Photos do not upload | The three `CLOUDINARY_*` variables |
| A frontend change is not visible | You did not run `build-client` and push `client/` again, or the browser cached it (hard refresh) |

## Things to know
- **The AI Chat does not work on Render.** It needs an Ollama server, and the
  free plan cannot run one. The page shows "The AI assistant is not available
  right now". Later you can point `OLLAMA_URL` to an Ollama running somewhere
  else, or switch to a hosted AI service.
- Rate limits live in the server's memory (fine for one server).
- If you ever host the website on a different domain than the API, set
  `COOKIE_SAMESITE=none` and `CORS_ORIGIN=https://the-website`. Some browsers
  (Safari) block such cookies, which is why this guide uses one address.