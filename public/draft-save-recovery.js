/* One-time recovery for an already-open PageMint tab; never loaded by the app. */
(() => {
  "use strict";
  if (!["generator.pagemint1.gautamenterprises.org", "localhost", "127.0.0.1"].includes(location.hostname)) return;
  const form = document.querySelector('dialog[aria-label="Save Newspaper Draft"] form');
  if (!form || form.dataset.pagemintSaveRecovery) return;
  form.dataset.pagemintSaveRecovery = "ready";
  let prepared = false, preparing = false;
  const nativeClick = HTMLAnchorElement.prototype.click;
  const draftBlobs = new Map(), createObjectURL = URL.createObjectURL;
  URL.createObjectURL = function (blob) {
    const url = createObjectURL.call(URL, blob);
    if (blob?.type === "application/vnd.pagemint.draft+json") draftBlobs.set(url, blob);
    return url;
  };
  // Repair only the old draft download's Arial descriptors. Its native-font
  // importer could mistake Arial Narrow for Arial; the included Helvetica
  // alias below carries the correct native Arial bytes and licence metadata.
  HTMLAnchorElement.prototype.click = function () {
    if (!prepared || !this.download.toLowerCase().endsWith(".pagemint") || !this.href.startsWith("blob:")) return nativeClick.call(this);
    const source = this.href, filename = this.download;
    void (async () => {
      const blob = draftBlobs.get(source);
      if (!blob) throw new Error("Unable to read the prepared draft.");
      const file = JSON.parse(await blob.text()); draftBlobs.delete(source);
      if (file.format !== "pagemint-draft" || file.fileVersion !== 2 || !file.archive) throw new Error("Unsupported draft format.");
      const actual = file.archive.fonts.filter(face => face.family === "Helvetica");
      file.archive.fonts = file.archive.fonts.map(face => {
        const replacement = face.family === "Arial" && actual.find(font => font.weight === face.weight && font.style === face.style);
        return replacement ? { ...replacement, family: "Arial" } : face;
      });
      const { documentSha256, manifestSha256, ...manifest } = file.archive;
      const json = JSON.stringify(manifest, (_key, value) => value && typeof value === "object" && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : value);
      file.archive.manifestSha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(json))), byte => byte.toString(16).padStart(2, "0")).join("");
      const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: "application/vnd.pagemint.draft+json" }));
      const link = document.createElement("a"); link.href = url; link.download = filename; document.body.appendChild(link);
      try { nativeClick.call(link); } finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
    })().catch(error => { window.alert("Your newspaper is still open. Do not refresh: " + (error instanceof Error ? error.message : "Please retry saving.")); });
  };
  form.addEventListener("submit", async event => {
    if (prepared) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (preparing) return;
    preparing = true;
    try {
      if (!window.queryLocalFonts) throw new Error("Local font access is unavailable in this browser.");
      const installed = await window.queryLocalFonts();
      const rules = [], variants = new Set();
      for (const font of installed.filter(face => face.family.toLowerCase() === "arial" && !/narrow|black/i.test(face.fullName + " " + face.postscriptName))) {
        const blob = await font.blob(), bytes = await blob.arrayBuffer(), view = new DataView(bytes);
        for (let i = 0; i < view.getUint16(4); i++) {
          const entry = 12 + i * 16;
          if (view.getUint32(entry) !== 0x4f532f32) continue;
          const table = view.getUint32(entry + 8), weight = view.getUint16(table + 4);
          if (weight !== 400 && weight !== 700) break;
          const style = view.getUint16(table + 62) & 1 ? "italic" : "normal";
          const data = await new Promise((resolve, reject) => {
            const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject;
            reader.readAsDataURL(new Blob([bytes], { type: "font/ttf" }));
          });
          rules.push(`@font-face{font-family:"Helvetica";font-weight:${weight};font-style:${style};src:url("${data}")}`);
          variants.add(weight + style); break;
        }
      }
      if (!["400normal", "400italic", "700normal", "700italic"].every(key => variants.has(key))) {
        throw new Error("Unable to read all Arial styles. Keep this tab open and allow local font access before retrying.");
      }
      // The header already selects Arial before Helvetica. This in-memory alias
      // lets the old draft validator package its exact bytes without replacing
      // any document field or fetching/uploading newspaper content.
      const sheet = document.createElement("style"); sheet.dataset.pagemintSaveRecovery = "fonts";
      sheet.textContent = rules.join("\n"); document.head.appendChild(sheet);
      prepared = true;
      form.dataset.pagemintSaveRecovery = "saving";
      if (form.isConnected) form.requestSubmit();
    } catch (error) {
      preparing = false;
      const message = document.createElement("p"); message.setAttribute("role", "alert");
      message.textContent = "The draft has not been replaced. " + (error instanceof Error ? error.message : "Please try again.");
      form.appendChild(message);
    }
  }, true);
})();
