/**
 * Signature relay for Google Apps Script.
 * Receives a signature from the GitHub Pages site and emails it as PNG + SVG attachments.
 * Setup steps are in README.md.
 */

// ---- Settings ----
var RECIPIENT = "you@example.edu";         // Inbox that receives signatures
var SUBJECT_PREFIX = "New signature: ";
var DRIVE_FOLDER_ID = "";                   // Optional: also save files to this Drive folder
var MAX_BYTES = 3 * 1024 * 1024;            // Reject oversized posts

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents;
    if (!raw || raw.length > MAX_BYTES) return reply_(400, "Bad request");

    var data = JSON.parse(raw);
    var name = String(data.name || "").trim().slice(0, 120);
    if (!name || !data.pngBase64 || !data.svg || data.consent !== true) return reply_(400, "Missing fields");
    if (String(data.svg).indexOf("<svg") === -1) return reply_(400, "Invalid SVG");

    var base = String(data.fileBase || "signature").replace(/[^a-zA-Z0-9-]/g, "").slice(0, 80) || "signature";
    var png = Utilities.newBlob(Utilities.base64Decode(data.pngBase64), "image/png", base + ".png");
    var svg = Utilities.newBlob(String(data.svg), "image/svg+xml", base + ".svg");

    var email = String(data.email || "").trim().slice(0, 200);
    var body = [
      "Name: " + name,
      "Email: " + (email || "(not provided)"),
      "Submitted: " + (data.submittedAt || new Date().toISOString()),
      "Consent: " + (data.consentText || "yes"),
      "",
      "Attached: " + base + ".png (transparent, high-res) and " + base + ".svg (vector, best for print)."
    ].join("\n");

    MailApp.sendEmail({
      to: RECIPIENT,
      subject: SUBJECT_PREFIX + name,
      body: body,
      replyTo: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : undefined,
      attachments: [png, svg]
    });

    if (DRIVE_FOLDER_ID) {
      var folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
      folder.createFile(png);
      folder.createFile(svg);
    }

    return reply_(200, "ok");
  } catch (err) {
    console.error(err);
    return reply_(500, "Server error");
  }
}

function reply_(status, message) {
  // Apps Script cannot set HTTP status codes; the page checks the "ok" field instead.
  return ContentService
    .createTextOutput(JSON.stringify({ ok: status === 200, message: message }))
    .setMimeType(ContentService.MimeType.JSON);
}
