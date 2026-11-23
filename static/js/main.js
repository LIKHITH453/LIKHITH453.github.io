/* Site behaviour, extracted from PaperMod's inline scripts so that the
 * Content-Security-Policy can use script-src 'self' with no inline code.
 * Every block is feature-detected: if the element is absent, it does nothing.
 */
(function () {
  "use strict";

  var script = document.currentScript;
  var opts = script ? script.dataset : {};
  var enabled = function (key) { return opts[key] !== "off"; };

  /* ---------------------------------------------------------------- menu ---
   * Remember the horizontal scroll position of the nav on narrow screens. */
  var menu = document.getElementById("menu");
  if (menu) {
    var savedPosition = null;
    try {
      savedPosition = localStorage.getItem("menu-scroll-position");
    } catch (e) { /* storage blocked */ }
    if (savedPosition) {
      menu.scrollLeft = parseInt(savedPosition, 10);
    }

    var menuScrollTimeout;
    menu.addEventListener("scroll", function () {
      clearTimeout(menuScrollTimeout);
      menuScrollTimeout = setTimeout(function () {
        try {
          localStorage.setItem("menu-scroll-position", menu.scrollLeft);
        } catch (e) { /* storage blocked */ }
      }, 150);
    }, { passive: true });
  }

  /* ------------------------------------------------------- anchor links ---
   * Smooth scrolling plus keeping keyboard focus and history in sync. */
  document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
    anchor.addEventListener("click", function (event) {
      var target;
      var id = anchor.getAttribute("href").substr(1);
      try {
        target = document.querySelector("[id='" + decodeURIComponent(id) + "']");
      } catch (e) {
        return; /* malformed selector: let the browser handle it */
      }
      if (!target) { return; }

      event.preventDefault();
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        target.scrollIntoView({ behavior: "smooth" });
      } else {
        target.scrollIntoView();
      }
      if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) {
        target.setAttribute("tabindex", "-1");
      }
      target.focus({ preventScroll: true });
      if (id === "top") {
        history.replaceState(null, null, " ");
      } else {
        history.pushState(null, null, "#" + id);
      }
    });
  });

  /* --------------------------------------------------------- back to top ---
   * Show the floating button once the user scrolls past one screen. */
  var toplink = document.getElementById("top-link");
  if (toplink && enabled("scrollTop")) {
    var scrollTicking = false;
    window.addEventListener("scroll", function () {
      if (scrollTicking) { return; }
      scrollTicking = true;
      requestAnimationFrame(function () {
        var threshold = window.innerHeight;
        var shown = document.body.scrollTop > threshold ||
          document.documentElement.scrollTop > threshold;
        toplink.classList.toggle("hidden", !shown);
        scrollTicking = false;
      });
    }, { passive: true });
  }

  /* ------------------------------------------------------ theme toggle --- */
  var toggle = document.getElementById("theme-toggle");
  if (toggle && enabled("themeToggle")) {
    toggle.addEventListener("click", function () {
      var html = document.querySelector("html");
      var next = html.dataset.theme === "dark" ? "light" : "dark";
      html.dataset.theme = next;
      try {
        localStorage.setItem("pref-theme", next);
      } catch (e) { /* storage blocked */ }
    });
  }

  /* ------------------------------------------------------- copy buttons --- */
  if (enabled("codeCopy")) {
    var copyLabel = opts.copyLabel || "copy";
    var copiedLabel = opts.copiedLabel || "copied!";

    document.querySelectorAll("pre > code").forEach(function (codeblock) {
      var container = codeblock.parentNode.parentNode;

      var button = document.createElement("button");
      button.className = "copy-code";
      button.type = "button";
      button.textContent = copyLabel;

      function done() {
        button.textContent = copiedLabel;
        setTimeout(function () { button.textContent = copyLabel; }, 2000);
      }

      button.addEventListener("click", function () {
        if ("clipboard" in navigator) {
          navigator.clipboard.writeText(codeblock.textContent);
          done();
          return;
        }
        var range = document.createRange();
        range.selectNodeContents(codeblock);
        var selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        try {
          document.execCommand("copy");
          done();
        } catch (e) { /* clipboard unavailable */ }
        selection.removeRange(range);
      });

      if (container.classList.contains("highlight")) {
        container.appendChild(button);
      } else if (container.parentNode.parentNode.parentNode &&
        container.parentNode.parentNode.parentNode.nodeName === "TABLE") {
        container.parentNode.parentNode.parentNode.appendChild(button);
      } else if (container.parentNode.firstChild !== container) {
        container.parentNode.appendChild(button);
      }
    });
  }
})();
