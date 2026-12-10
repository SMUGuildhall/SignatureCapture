# Signature Capture

A static GitHub Pages site where people draw their signature. Each submission is emailed to an inbox as:

- **SVG**: vector, scales to any size without blur. Send this to print vendors.
- **PNG**: transparent background, cropped to the ink, 4x resolution (about 300 DPI at typical signature sizes).

The email also includes the signer's name, optional email, timestamp, and the consent statement they accepted.

## How it works

GitHub Pages serves static files only and cannot send email. The page posts each signature to a **relay** you control, and the relay emails it.

```
Browser (GitHub Pages)  --POST JSON-->  Relay (Apps Script or Power Automate)  --email-->  Your inbox
```

Until a relay is configured, the site runs in **demo mode**: nothing is sent, and you can download the PNG and SVG to check print quality.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page markup |
| `style.css` | Styles |
| `app.js` | Signature pad, PNG/SVG export, submission |
| `config.js` | **The only file you normally edit**: relay URL, page text, consent wording |
| `relay/google-apps-script.gs` | Relay code for Google Apps Script |

## 1. Publish the page

1. Push this repository to GitHub.
2. Go to **Settings > Pages**.
3. Under **Build and deployment**, set Source to **Deploy from a branch**, pick your branch and `/ (root)`, and save.
4. The site appears at `https://<org>.github.io/<repo>/` within a minute or two.

Note: GitHub Pages on a private repository requires a paid GitHub plan. The page itself contains no secrets, but the relay URL in `config.js` will be publicly visible.

## 2. Set up a relay (pick one)

### Option A: Google Apps Script (free, no premium license)

1. Go to https://script.google.com and create a new project.
2. Replace the contents of `Code.gs` with `relay/google-apps-script.gs`.
3. Set `RECIPIENT` to your inbox. Optionally set `DRIVE_FOLDER_ID` to archive files in Drive.
4. **Deploy > New deployment > Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Authorize the requested permissions (send mail, and Drive if used).
6. Copy the Web App URL (ends in `/exec`) into `config.js` as `submitUrl`. Leave `requestMode: "cors"`.

Each time you edit the script, use **Deploy > Manage deployments > Edit > New version**, or changes will not take effect.

Daily email quota for consumer Gmail accounts is about 100 recipients per day; Workspace accounts get more.

### Option B: Power Automate (Microsoft 365)

Requires a **premium** Power Automate license because of the HTTP trigger.

1. Create an **Instant cloud flow** with trigger **When an HTTP request is received**.
   - Set **Who can trigger the flow** to **Anyone**.
   - Leave the JSON schema empty. The page sends `text/plain` to avoid a CORS preflight, so you will parse the body yourself.
2. Add **Compose** (rename it `Payload`) with the expression:
   ```
   json(triggerBody())
   ```
   If the run history shows the body arriving wrapped as `{"$content-type": ..., "$content": ...}`, use this instead:
   ```
   json(base64ToString(triggerBody()?['$content']))
   ```
3. Add **Office 365 Outlook > Send an email (V2)**:
   - To: your inbox (or a shared mailbox)
   - Subject: `New signature: @{outputs('Payload')?['name']}`
   - Body: name, email, submittedAt, consentText fields from `Payload`
   - Attachments (switch to array input):
     ```json
     [
       {
         "Name": "@{outputs('Payload')?['fileBase']}.png",
         "ContentBytes": "@{outputs('Payload')?['pngBase64']}"
       },
       {
         "Name": "@{outputs('Payload')?['fileBase']}.svg",
         "ContentBytes": "@{base64(outputs('Payload')?['svg'])}"
       }
     ]
     ```
4. Optionally add **SharePoint > Create file** or **OneDrive > Create file** to archive each signature.
5. Save, then copy the **HTTP POST URL** into `config.js` as `submitUrl`.
6. Set `requestMode: "no-cors"` in `config.js`. Power Automate does not return CORS headers, so the browser cannot read its reply. The flow still runs; the page just reports success once the request is sent. Check the flow's run history to confirm deliveries.

Treat the HTTP POST URL like a password for the flow: anyone with it can trigger it. Because it sits in a public `config.js`, add a condition in the flow that rejects payloads missing `name`, `pngBase64`, or `consent`.

## 3. Configure the page

Edit `config.js`:

| Setting | Default | Notes |
|---|---|---|
| `submitUrl` | `""` | Relay URL. Empty means demo mode. |
| `title`, `intro` | | Page heading and instructions |
| `collectEmail` | `true` | Shows an optional email field |
| `consentText` | | Statement the signer must accept |
| `pngScale` | `4` | PNG resolution multiplier |
| `requestMode` | `"cors"` | `"cors"` for Apps Script, `"no-cors"` for Power Automate |

## Payload format

The page sends one JSON object (as `text/plain`):

```json
{
  "name": "Jane Doe",
  "email": "jane@example.edu",
  "consent": true,
  "consentText": "I agree that my signature may be reproduced...",
  "submittedAt": "2026-12-10T18:22:04.512Z",
  "page": "https://org.github.io/repo/",
  "fileBase": "jane-doe-1765390924512",
  "pngBase64": "iVBORw0KGgo...",
  "svg": "<?xml version=\"1.0\"...<svg ...>...</svg>"
}
```

## Spam protection

The form has a hidden honeypot field. Submissions that fill it are silently dropped in the browser. This stops simple bots only. If you see abuse, add a CAPTCHA (Cloudflare Turnstile works on static sites) and verify its token in the relay.

## Local testing

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Pointer events work with mouse, touch, and stylus; stylus pressure changes line width.
