(function () {
  const headerTarget = document.getElementById("site-header");
  const footerTarget = document.getElementById("site-footer");
  const currentPage = document.body.dataset.page || "";

  const ADS_API_URL = "https://platform-control-kobara-fe1c9e302fdc.herokuapp.com/public/site-ads/";

  function navLink(href, label) {
    const isActive = currentPage === href ? ' style="background:#eef4fb;"' : "";
    return `<a href="${href}"${isActive}>${label}</a>`;
  }

  function inSitePage(value) {
    if (!value) return null;
    try {
      const url = new URL(value);
      const knownPage = /^\/(?:index|guide-portal|schedule|contact|privacy|terms|tokushoho)(?:\.html)?\/?$/.test(url.pathname);
      const knownArticle = /^\/blog(?:\/(?:index|ensemble-portal|kobara-arrange)(?:\.html)?)?\/?$/.test(url.pathname);
      return url.origin === location.origin && (url.pathname === "/" || knownPage || knownArticle) ? url : null;
    } catch {
      return null;
    }
  }

  if (headerTarget) {
    headerTarget.innerHTML = `
      <header class="site-header">
        <div class="container">
          <div class="topbar">
            <a href="index.html" class="brand-wrap">
              <div class="brand">Kobara Apps</div>
              <div class="brand-sub">日常でちょっと便利なWebアプリの入口サイト</div>
            </a>
            <nav class="site-nav">
              ${currentPage && currentPage !== "index.html"
                ? '<a href="/" data-site-back><span aria-hidden="true">←</span> 戻る</a>'
                : navLink("index.html", "Home")}
              ${navLink("contact.html", "お問い合わせ")}
            </nav>
          </div>
        </div>
      </header>
    `;
  }

  const backLink = headerTarget?.querySelector("[data-site-back]");
  if (backLink) {
    const from = inSitePage(document.referrer);
    if (from && from.pathname !== location.pathname) {
      backLink.href = from.href;
    }
    backLink.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
          event.ctrlKey || event.shiftKey || event.altKey) return;
      const nav = window.navigation;
      const current = nav?.currentEntry;
      const previous = current && nav.entries()[current.index - 1];
      const destination = inSitePage(previous?.url);
      if (!nav?.canGoBack || !destination || destination.href === location.href) return;
      event.preventDefault();
      nav.back().finished.catch(() => location.assign(backLink.href));
    });
  }

  if (footerTarget) {
    footerTarget.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-links">
            <a href="terms.html">利用規約</a>
            <a href="privacy.html">プライバシーポリシー</a>
            <a href="tokushoho.html">特定商取引法に基づく表記</a>
            <a href="contact.html">お問い合わせ</a>
          </div>
          <div class="footer-author-row">
            <div class="footer-credit">© Kobara Apps｜Developed by K. Miyabara</div>
            <img class="footer-signature" src="/assets/k-miyabara-wordmark.webp" width="540" height="270" alt="" loading="lazy" decoding="async">
          </div>
        </div>
      </footer>
    `;
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function buildAdCard(ad, sizeClass) {
    const title = escapeHtml(ad.title || "おすすめサービス");
    const body = escapeHtml(ad.body || "");
    const linkUrl = escapeHtml(ad.click_url || ad.link_url || "#");
    const imageHtml = ad.image_url
      ? `<img src="${escapeHtml(ad.image_url)}" alt="${title}">`
      : `<div class="site-ad-placeholder">広告</div>`;

    return `
      <a data-ad-view="${escapeHtml(ad.impression_url || "")}" href="${linkUrl}" target="_blank" rel="noopener noreferrer" class="site-ad-card ${sizeClass}">
        <div class="site-ad-card__media">
          ${imageHtml}
        </div>
        <div class="site-ad-card__body">
          <div class="site-ad-card__title">${title}</div>
          ${body ? `<div class="site-ad-card__text">${body}</div>` : ""}
        </div>
      </a>
    `;
  }

  function renderSideAds(ads) {
    const target = document.getElementById("site-side-ads");
    if (!target) return;
    if (!ads.length) return;

    target.innerHTML = ads.map((ad) => buildAdCard(ad, "is-side")).join("");
  }

  function renderFooter100(ads) {
    const target = document.getElementById("site-footer-100");
    if (!target) return;
    if (!ads.length) return;

    target.innerHTML = ads.map((ad) => buildAdCard(ad, "is-footer-100")).join("");
  }

  function renderFooter50(ads) {
    const target = document.getElementById("site-footer-50");
    if (!target) return;
    if (!ads.length) return;

    target.innerHTML = ads.map((ad) => buildAdCard(ad, "is-footer-50")).join("");
  }

  async function loadSiteAds() {
    if (currentPage !== "index.html") {
      return;
    }

    try {
      const response = await fetch(ADS_API_URL, {
        method: "GET",
        cache: "no-store"
      });

      if (!response.ok) {
        return;
      }

      const data = await response.json();
      if (!data || !data.ok || !data.ads_by_slot) {
        return;
      }

      const sideAds = data.ads_by_slot["SITE_DESKTOP_SIDE_30"] || [];
      const footer50Ads = data.ads_by_slot["SITE_FOOTER_50"] || [];
      const footer100Ads = data.ads_by_slot["SITE_FOOTER_100"] || [];

      renderSideAds(sideAds);
      renderFooter50(footer50Ads);
      renderFooter100(footer100Ads);
      (() => {
        if (!("IntersectionObserver" in window) || navigator.globalPrivacyControl || navigator.doNotTrack === "1") return;
        const timers = new Map();
        const observer = new IntersectionObserver(entries => {
          for (const {target, intersectionRatio} of entries) {
            clearTimeout(timers.get(target));
            timers.delete(target);
            if (intersectionRatio < 0.5 || document.hidden) continue;
            timers.set(target, setTimeout(() => {
              if (!document.hidden && target.isConnected) {
                observer.unobserve(target);
                fetch(target.dataset.adView, {method: "POST", mode: "no-cors", credentials: "omit",
                  referrerPolicy: "no-referrer", keepalive: true}).catch(() => {});
                target.removeAttribute("data-ad-view");
              }
              timers.delete(target);
            }, 1000));
          }
        }, {threshold: 0.5});
        function observe() {
          timers.forEach(clearTimeout);
          timers.clear();
          observer.disconnect();
          if (!document.hidden) {
            document.querySelectorAll("a[data-ad-view]").forEach(el => {
              if (el.dataset.adView) observer.observe(el);
            });
          }
        }
        document.addEventListener("visibilitychange", observe);
        observe();
      })();

    } catch (error) {
      console.error("site ads load failed", error);
    }
  }

  // The browser ID stays on this site and is never put in outbound links.
  function countVisit() {
    if (!currentPage || navigator.globalPrivacyControl || navigator.doNotTrack === "1"
        || /bot|crawler|spider/i.test(navigator.userAgent)) return;

    const key = "kobara.site.visit";
    function sourceGroup() {
      if (!document.referrer) return "direct";
      try {
        const host = new URL(document.referrer).hostname;
        if (host === "apps.kobaracreative.com") return "internal";
        const groups = {
          google: ["google.com", "google.co.jp"], yahoo: ["yahoo.co.jp", "yahoo.com"],
          bing: ["bing.com"], x: ["t.co", "x.com", "twitter.com"],
          instagram: ["instagram.com"], facebook: ["facebook.com", "fb.com"]
        };
        for (const [name, domains] of Object.entries(groups)) {
          if (domains.some(domain => host === domain || host.endsWith("." + domain))) return name;
        }
        return "other";
      } catch { return "direct"; }
    }

    function deviceGroup() {
      const ua = navigator.userAgent || "";
      if (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)
          || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "tablet";
      return /Mobile|iPhone|Android/i.test(ua) ? "phone" : "desktop";
    }

    function send(event) {
      try {
        let saved;
        try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* recreate */ }
        const now = Date.now();
        const lifetime = 30 * 86400000;
        if (!saved || !(saved.expires > now && saved.expires <= now + lifetime)
            || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(saved.id)) {
          saved = { id: crypto.randomUUID(), expires: now + lifetime };
          localStorage.setItem(key, JSON.stringify(saved));
        }
        // Keep the event body compatible with the previous collector during rollout.
        const endpoint = new URL("/public/site-visits/", ADS_API_URL);
        if (event.startsWith("view")) {
          endpoint.searchParams.set("source", sourceGroup());
          endpoint.searchParams.set("device", deviceGroup());
        }
        fetch(endpoint, {
          method: "POST", keepalive: true, credentials: "omit", referrerPolicy: "no-referrer",
          headers: { "Content-Type": "text/plain" },
          body: JSON.stringify({ visitor: saved.id, page: currentPage, event })
        }).catch(() => {});
      } catch { /* Storage or reporting unavailable; navigation still works. */ }
    }

    // Before Life is listed there is no denominator for its click-through rate.
    const isLife = link => link?.origin === "https://kobara-life-c296cae35f1f.herokuapp.com"
      && !/^\/guide(?:\/|$)/.test(link.pathname) && !link.closest?.("[hidden]");
    send(Array.from(document.links || []).some(isLife) ? "view_life" : "view");
    document.addEventListener("click", (e) => {
      const link = e.target.closest?.("a[href]");
      if (isLife(link)) send("life");
      if (link?.origin === "https://music.kobaracreative.com") send("portal");
      if (link?.origin === "https://schedule-engine-kobarabara-412f5655eb4f.herokuapp.com" && link.pathname !== "/guide/") send("scheduler");
    }, true);
  }

  if (document.prerendering) {
    document.addEventListener("prerenderingchange", countVisit, { once: true });
  } else {
    countVisit();
  }

  loadSiteAds();
})();
