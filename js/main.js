// Theme — the initial theme is set by the inline script in <head>
// (saved preference, otherwise the system setting).
const root = document.documentElement;
const themeToggle = document.getElementById("theme-toggle");

function getSavedTheme() {
  try {
    return localStorage.getItem("theme");
  } catch (e) {
    return null;
  }
}

// Labels come from data-* attributes so they follow the page's language
function applyTheme(theme) {
  root.setAttribute("data-theme", theme);
  if (themeToggle) {
    const label = theme === "dark"
      ? themeToggle.dataset.labelLight
      : themeToggle.dataset.labelDark;
    if (label) themeToggle.setAttribute("aria-label", label);
  }
}

applyTheme(root.getAttribute("data-theme") || "light");

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    const newTheme = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(newTheme);
    try {
      localStorage.setItem("theme", newTheme);
    } catch (e) {}
  });
}

// Follow the system setting until the user picks a theme explicitly
if (window.matchMedia) {
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
  const onSystemChange = (e) => {
    if (!getSavedTheme()) applyTheme(e.matches ? "dark" : "light");
  };
  if (systemDark.addEventListener) {
    systemDark.addEventListener("change", onSystemChange);
  } else if (systemDark.addListener) {
    systemDark.addListener(onSystemChange);
  }
}

// Mobile menu
const mobileMenuBtn = document.querySelector(".mobile-menu-btn");
const navLinks = document.querySelector(".nav-links");

function setMenuOpen(open) {
  if (!mobileMenuBtn || !navLinks) return;
  navLinks.classList.toggle("active", open);
  mobileMenuBtn.setAttribute("aria-expanded", String(open));
  const label = open
    ? mobileMenuBtn.dataset.labelClose
    : mobileMenuBtn.dataset.labelOpen;
  if (label) mobileMenuBtn.setAttribute("aria-label", label);
}

if (mobileMenuBtn && navLinks) {
  mobileMenuBtn.addEventListener("click", () => {
    setMenuOpen(!navLinks.classList.contains("active"));
  });

  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setMenuOpen(false));
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && navLinks.classList.contains("active")) {
      setMenuOpen(false);
      mobileMenuBtn.focus();
    }
  });

  document.addEventListener("click", (e) => {
    if (
      navLinks.classList.contains("active") &&
      !navLinks.contains(e.target) &&
      !mobileMenuBtn.contains(e.target)
    ) {
      setMenuOpen(false);
    }
  });
}

// Smooth scrolling for in-page links
document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener("click", function (e) {
    const id = this.getAttribute("href");
    if (id.length < 2) return;
    const target = document.querySelector(id);
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      history.pushState(null, "", id);
    }
  });
});

// Elevate the floating navigation once the page is scrolled
const nav = document.querySelector(".nav");
if (nav) {
  const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
}

// Reveal elements on scroll
const revealEls = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("animate-in");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -50px 0px" }
  );
  revealEls.forEach((el) => observer.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("animate-in"));
}

// FAQ accordion (faq page) — one answer open at a time
const faqItems = document.querySelectorAll(".faq-item");
faqItems.forEach((item) => {
  const button = item.querySelector(".faq-question button");
  if (!button) return;
  button.addEventListener("click", () => {
    const isActive = item.classList.contains("active");
    faqItems.forEach((other) => {
      other.classList.remove("active");
      const otherButton = other.querySelector(".faq-question button");
      if (otherButton) otherButton.setAttribute("aria-expanded", "false");
    });
    if (!isActive) {
      item.classList.add("active");
      button.setAttribute("aria-expanded", "true");
    }
  });
});

// Languages ------------------------------------------------------------------
// Every other language version of this page, from the JSON the layout writes:
// { "pl": { "html": "pl", "url": "/pl/faq", "text", "action", "close" }, … }
const pageLang = root.dataset.lang || "en";
let alternates = {};
try {
  const data = document.getElementById("lang-alternates");
  if (data) alternates = JSON.parse(data.textContent);
} catch (e) {}

function getSavedLang() {
  try {
    return localStorage.getItem("lang");
  } catch (e) {
    return null;
  }
}

function saveLang(code) {
  try {
    localStorage.setItem("lang", code);
  } catch (e) {}
}

// GitHub Pages serves the root 404 for every missing path: hand a missing
// /pl/… page over to the Polish 404.
if (root.dataset.ref === "404") {
  const segment = location.pathname.split("/")[1];
  if (segment && segment !== pageLang && alternates[segment]) {
    location.replace(alternates[segment].url);
  }
}

// Picking a language — in the switcher or the footer — is remembered, so the
// suggestion banner stops appearing.
document.querySelectorAll("a[data-lang]").forEach((link) => {
  link.addEventListener("click", () => saveLang(link.dataset.lang));
});

// Language switcher: close on outside click and on Escape
const langSwitcher = document.querySelector(".lang-switcher");
if (langSwitcher) {
  document.addEventListener("click", (e) => {
    if (langSwitcher.open && !langSwitcher.contains(e.target)) {
      langSwitcher.open = false;
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && langSwitcher.open) {
      langSwitcher.open = false;
      langSwitcher.querySelector("summary").focus();
    }
  });
}

// Suggest the visitor's language once: the first browser language the site
// has (pt-PT → pt, zh-TW → zh), if it is not the page's. Never redirects.
function preferredLang() {
  const prefs = navigator.languages && navigator.languages.length
    ? navigator.languages
    : [navigator.language || ""];
  for (const pref of prefs) {
    const code = pref.toLowerCase().split("-")[0];
    if (code === pageLang || alternates[code]) return code;
  }
  return null;
}

const banner = document.getElementById("lang-banner");
if (banner && root.dataset.ref !== "404" && !getSavedLang()) {
  const code = preferredLang();
  const target = code && code !== pageLang ? alternates[code] : null;
  if (target) {
    banner.setAttribute("lang", target.html);
    banner.setAttribute("aria-label", target.text);
    banner.querySelector(".lang-banner-text").textContent = target.text;
    const action = banner.querySelector(".lang-banner-action");
    action.textContent = target.action;
    action.href = target.url;
    action.addEventListener("click", () => saveLang(code));
    const close = banner.querySelector(".lang-banner-close");
    close.setAttribute("aria-label", target.close);
    close.addEventListener("click", () => {
      saveLang(pageLang);
      banner.hidden = true;
    });
    banner.hidden = false;
  }
}
