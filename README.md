# Signature Capture

A static GitHub Pages site where people draw their signature and email it from their own mail app. Nothing is sent automatically: the signer always reviews and sends the email.

## How the email step works

A `mailto:` link can only carry plain text. It cannot attach or embed an image. The page uses the two methods browsers do support:

| Device | What happens |
|---|---|
| Phone / tablet | The system share sheet opens. Choosing Mail or Outlook creates a draft with the signature PNG **attached**. |
| Desktop | The signature PNG is copied to the clipboard, and a `mailto:` draft opens with the recipient and subject filled in. The signer presses **Ctrl+V / Cmd+V** to paste the image into the body. |

If either method fails (no default mail app, old browser), the page offers **Download PNG** so the signer can attach the file manually.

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

The share sheet on phones does not take a recipient, so signers on mobile type the address themselves. Put it in `intro` if they need to see it.

## Deploy

Pages is built by GitHub Actions (`.github/workflows/pages.yml`). Each push to `main` or `claude/charming-franklin-e2r81u` publishes `index.html`, `style.css`, `app.js` and `config.js`. You can also run the workflow by hand from the **Actions** tab.

The `github-pages` environment only accepts deployments from branches its protection rules allow (by default, the repository's default branch). If you rename the default branch, update the `branches` list in the workflow to match.

## Local testing

```bash
python3 -m http.server 8000
```

Open http://localhost:8000. Clipboard image copy requires HTTPS or localhost.
