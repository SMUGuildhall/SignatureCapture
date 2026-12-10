// Site configuration. This is the only file you normally need to edit.
window.SIGCAP_CONFIG = {
  // Address the email draft is addressed to. Leave empty to let the signer fill it in.
  mailTo: "",

  // Subject line. {name} is replaced with the signer's name.
  subject: "Signature: {name}",

  // Text placed in the email body. On desktop the image is pasted below this text.
  body: "Signature from {name}.",

  // Text shown at the top of the page.
  title: "Sign Your Name",
  intro: "Draw your signature below, then press Email signature. Nothing is sent until you send the email yourself.",

  // Pixel multiplier for the PNG. 4 gives roughly 300 DPI at typical signature print sizes.
  pngScale: 4
};
