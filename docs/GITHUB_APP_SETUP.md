# GitHub App Setup for MergeEcho

This document explains how to create and configure the GitHub App required for MergeEcho (Sprint 1).

## 1. Create the GitHub App

1. Go to https://github.com/settings/apps (or your org settings)
2. Click **New GitHub App**
3. Fill in:

   - **GitHub App name**: `MergeEcho` (or your preferred name, must be unique)
   - **Homepage URL**: `https://mergeecho.com` (or your local `http://localhost:3000` during development)
   - **Description**: AI-powered release notes from merged pull requests or direct branch commits

   - **Setup URL**: `https://your-domain.com/api/github/callback`
     - GitHub uses this URL to return to MergeEcho after an installation or repository selection.
     - For a local tunnel, replace `your-domain.com` with the current tunnel host.

4. **Webhook**:
   - **Active**: checked
   - **Webhook URL**: 
     - Local dev: Use a tool like ngrok or Cloudflare Tunnel, e.g. `https://abc123.ngrok.io/api/webhook/github`
     - Production: `https://your-domain.com/api/webhook/github`
   - **Webhook secret**: Generate a strong random string (store in `GITHUB_WEBHOOK_SECRET`)

5. **Permissions** (minimum required):

   **Repository permissions:**
   - Pull requests: **Read**
   - Contents: **Read** (needed to fetch diff summaries and commit details)
   - Issues: **Read** (for linked issues)
   - Metadata: **Read** (required)

   **Account permissions:**
   - (none needed for basic flow)

6. **Subscribe to events**:
   - **Pull request** (for repositories using merged pull requests)
   - **Push** (required for repositories using direct commits to a watched branch)

7. **Where can this app be installed?**
   - Only on this account (for personal testing)
   - Any account (recommended for the product)

8. Click **Create GitHub App**

## 2. After Creation - Get Credentials

On the app settings page:

- **App ID**: Copy it → `GITHUB_APP_ID`
- **Client ID** and **Client secrets** (not heavily used for App flow, but note them)
- **Private key**:
  1. Scroll to **Private keys**
  2. Click **Generate a private key**
  3. Download the `.pem` file
  4. In your `.env`, set `GITHUB_APP_PRIVATE_KEY` to the **entire content** of the PEM (including newlines), or base64 encode it.

## 3. Environment Variables

Add to your `.env`:

```env
GITHUB_APP_ID=123456
GITHUB_APP_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----
...
-----END RSA PRIVATE KEY-----"
GITHUB_WEBHOOK_SECRET=your-super-secret-webhook-string
```

For production on Vercel, add them as environment variables (Private key can be multi-line).

## 4. App Installation Flow

Users will be sent to:
```
https://github.com/apps/<your-app-slug>/installations/new?state=...
```

After installation, GitHub redirects back to your callback with `installation_id` and `setup_action`.

We will implement:
- `/api/github/install` – starts the flow (generates install link)
- `/api/github/callback` – handles the redirect after install

## 5. Submitting for Public / Review (Launch)

Once your app is stable:

1. Go to your GitHub App settings.
2. Fill in:
   - Privacy policy URL → https://yourdomain.com/privacy
   - Terms of service URL → https://yourdomain.com/terms
   - Full description and screenshots of the install + changelog flow
3. Under "Where can this GitHub App be installed?" choose **Any account**.
4. Click **Make this GitHub App public** (or submit for review if prompted by GitHub).
5. Update production env with the real App credentials.
6. Set production webhook URL to `https://yourdomain.com/api/webhook/github`.

See `docs/PRODUCTION_SETUP.md` for the full launch sequence.


## 5. Testing Locally

For local webhook testing:

Recommended tools:
- `ngrok http 3000`
- `cloudflared tunnel --url http://localhost:3000`

Then set the Webhook URL in the GitHub App settings to the public tunnel URL.

## 6. Important Notes

- The GitHub App uses **Installation Access Tokens**, not user tokens.
- We only request **Read** permissions (least privilege).
- We subscribe to pull request and push events. Each repository chooses one source mode: merged PRs or direct branch commits.
- All processing is asynchronous via Inngest after quick webhook ack.

## 7. Next Steps After Setup

1. Set the env vars
2. Implement installation UI in the dashboard (Sprint 1)
3. Connect repositories to a Project
4. Merge a PR or push a direct commit to a watched branch → see SourceEvent appear

See `MergeEcho_DevPlan.md` Sprint 1 for full acceptance criteria.
