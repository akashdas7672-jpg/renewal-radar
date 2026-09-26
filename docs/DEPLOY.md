# Deploying to Cloudflare Pages from a private GitHub repo

Nothing here has been run. These are the steps for you to take. The Cloudflare UI labels were checked against Cloudflare's docs in September 2026.

## What's already in the repo

- `.node-version` pins Node 22. Cloudflare's v3 build image reads it, so there's no need to set `NODE_VERSION`.
- `npm run build` writes the whole site to `dist/`, including `404.html`, `robots.txt` and `_headers` (security headers, a strict script policy, and caching for `/assets/*` and `/data/*`).
- **Publish guard:** on Cloudflare (`CF_PAGES=1`) the build **fails** unless `CORRECTIONS_EMAIL` is set to a real address. The placeholder can't go live by accident.
- `sitemap.xml` is written whenever `SITE_URL` is set.

## 1. Push to a private GitHub repo

From `~/Desktop/Personal/renewal-radar`, with the GitHub CLI signed in:

```bash
gh repo create renewal-radar --private --source=. --remote=origin --push
```

Or create an empty private repo on github.com, then run `git remote add origin …` and `git push -u origin main`.

The CI workflow (`.github/workflows/ci.yml`) runs on every push and pull request: typecheck, tests, validate, the published-value guard, and build. Private repos use your GitHub Actions minutes (2,000 a month on the Free plan). A run takes a minute or two.

## 2. Create the Pages project

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. **+ Add account** → GitHub. This installs the **Cloudflare Workers and Pages** GitHub App. When GitHub asks, choose **Only select repositories** and pick `renewal-radar`. You can change this later at github.com/settings/installations.
3. Select the repo, then **Begin setup**.

## 3. Build settings

| Field | Value |
|---|---|
| Production branch | `main` |
| Framework preset | `None` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | *(leave blank)* |

## 4. Environment variables

Under **Settings → Environment variables**, set these for **Production**. Set them for **Preview** too if you want preview builds to succeed.

| Variable | Value | Notes |
|---|---|---|
| `CORRECTIONS_EMAIL` | your corrections inbox | **Required.** The build fails without it. |
| `SITE_URL` | `https://<project>.pages.dev/` or your domain | Optional. Enables `sitemap.xml` and the `Sitemap:` line in robots.txt. |
| `BASE_PATH` | *(don't set)* | Pages serves from the root. |
| `REPO_URL` | *(don't set while the repo is private)* | Otherwise the per-record "git log" links would 404 for readers. |

Then **Save and Deploy**. The first build installs dependencies and takes about a minute.

## 5. Previews and access

- Every pull request gets its own preview URL, which updates with each push. Fork PRs don't get one.
- To stop previews being public, go to **Settings → Builds → Branch control** and set the preview branches to *None*. Or protect `*.pages.dev` previews with Cloudflare Access (free for small teams).
- To skip a deploy for one commit, put `[CF-Pages-Skip]` in the commit message.

## 6. Custom domain (optional)

Project → **Custom domains** → **Set up a custom domain**. Afterwards, update `SITE_URL` to the new domain and redeploy.

## Weekly routine after launch

```bash
npm run weekly      # collect → review → corrections → validate → brief → build
git add data CORRECTIONS.md briefs && git commit -m "Week of …" && git push
```

Pushing to `main` redeploys the site automatically. The brief files in `briefs/` are for you and aren't published on the site.

## What becomes public

Only `dist/`: the pages, the dataset export at `/data/renewal-radar.json`, and assets. The site build and the brief never read `private/`, which git ignores and `tests/private-isolation.test.ts` checks. The repo itself stays private.
