# Signature Capture

A static GitHub Pages site where people draw their signature and email it from their own mail app. Nothing is sent automatically: the signer always reviews and sends the email.

## How the email step works

A `mailto:` link can only carry plain text. It cannot attach or embed an image. So the page works in three taps, with instructions on screen:

1. **Email signature**: copies the signature PNG to the clipboard and shows a steps screen.
2. **Open email draft**: opens the mail app with recipient and subject filled in.
3. The signer pastes into the message body (press and hold > Paste on phones, Ctrl/Cmd+V on desktop) and sends.

If paste doesn't work in their mail app, **Attach with share menu** opens the system share sheet; choosing Mail or Outlook creates a draft with the PNG attached (the recipient must be typed). **Download PNG** is the last resort.

The PNG has a transparent background, is cropped to the ink, and is 4x resolution (about 300 DPI at typical signature sizes). **Download SVG** gives a vector version for print vendors.

## Configure

Edit `config.js`:

| Setting | Purpose |
|---|---|
| `mailTo` | Recipient address. Empty lets the signer choose. |
| `subject` | Subject line. `{name}` becomes the signer's name. |
| `body` | Body text. `{name}` works here too. |
| `title`, `intro` | Page heading and instructions |
| `pngScale` | PNG resolution multiplier (default 4) |

The share menu option can't prefill a recipient, so the page shows the `mailTo` address next to that button.

## Deploy

Pages is built by GitHub Actions (`.github/workflows/pages.yml`). Each push to `main` or `claude/charming-franklin-e2r81u` publishes `index.html`, `style.css`, `app.js` and `config.js`. You can also run the workflow by hand from the **Actions** tab.

The `github-pages` environment only accepts deployments from branches its protection rules allow (by default, the repository's default branch). If you rename the default branch, update the `branches` list in the workflow to match.

## Local testing

```bash
python3 -m http.server 8000
```

Open http://localhost:8000. Clipboard image copy requires HTTPS or localhost.
