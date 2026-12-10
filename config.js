// Site configuration. Edit this file after deploying your relay (see README.md).
window.SIGCAP_CONFIG = {
  // URL of the relay that emails signatures to your inbox.
  // Power Automate: the "HTTP POST URL" from the "When an HTTP request is received" trigger.
  // Google Apps Script: the Web App URL ending in /exec.
  // Leave empty to run in demo mode (nothing is sent; you can download the files instead).
  submitUrl: "",

  // Text shown at the top of the page.
  title: "Sign Your Name",
  intro: "Draw your signature below. It will be sent to our team for printing.",

  // Ask for an email address so you can follow up with signers. Set to false to hide the field.
  collectEmail: true,

  // Consent text the signer must accept before submitting.
  consentText: "I agree that my signature may be reproduced and printed for this project.",

  // Pixel multiplier for the PNG export. 4 gives roughly 300 DPI at typical signature print sizes.
  pngScale: 4,

  // "cors" reads the relay's reply, so the page can show real errors. Use with Google Apps Script.
  // "no-cors" sends the request without reading the reply. Use with Power Automate, which does not
  // return CORS headers; the page will report success once the request leaves the browser.
  requestMode: "cors"
};
