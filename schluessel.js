"use strict";
document.getElementById("go").onclick = async () => {
  const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", k.publicKey));
  document.getElementById("pub").value = btoa(String.fromCharCode(...raw)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  document.getElementById("priv").value = (await crypto.subtle.exportKey("jwk", k.privateKey)).d;
};
document.querySelectorAll("input").forEach((i) => { i.onfocus = () => i.select(); });
