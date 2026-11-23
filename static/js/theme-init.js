/* Sets the colour theme before first paint.
 * Replaces the inline script that ships with PaperMod, so the site can run
 * under a Content-Security-Policy without 'unsafe-inline' for scripts.
 *
 * <html data-theme="auto|light|dark"> is written by baseof.html from
 * params.defaultTheme. A saved choice in localStorage wins over "auto".
 */
(function () {
  var html = document.documentElement;
  var configured = html.dataset.theme || "auto";
  var pref = null;

  try {
    pref = localStorage.getItem("pref-theme");
  } catch (e) {
    /* storage blocked (private mode, strict settings) — fall through */
  }

  if (configured === "light" || configured === "dark") {
    if (pref === "light" || pref === "dark") {
      html.dataset.theme = pref;
    }
    return;
  }

  if (pref === "light" || pref === "dark") {
    html.dataset.theme = pref;
  } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
    html.dataset.theme = "dark";
  } else {
    html.dataset.theme = "light";
  }
})();
