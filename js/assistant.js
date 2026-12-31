(function () {
  if (window.AVC5_ASSISTANT_READY) return;
  window.AVC5_ASSISTANT_READY = true;

  const cfg = window.AVC5_CONFIG || {};
  const ACCESS_KEY = cfg.WEB3FORMS_ACCESS_KEY || "";
  const SUBMIT_URL = "https://api.web3forms.com/submit";
  const SESSION_KEY = "avc5-assistant-auto";
  const NUDGE_KEY = "avc5-assistant-nudge";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SUCCESS = "Done. Your request is with our team; expect a reply within one business day.";
  const OPENING = "Let's get you to the right place. What do you need today?";
  const RIBBON = "M34 168 C 22 154, 28 136, 52 128 C 86 116, 108 108, 96 86 C 84 64, 42 70, 40 48 C 38 28, 70 22, 96 28 C 108 31, 114 26, 116 20";

  const PILLARS = {
    manufacturing: { href: "ai-for-manufacturing.html", label: "AI for Manufacturing" },
    vision: { href: "vision-ml.html", label: "Vision & ML" },
    devops: { href: "devops-platforms.html", label: "DevOps & Platforms" },
    cloud: { href: "hybrid-cloud.html", label: "Hybrid Cloud" },
    performance: { href: "performance-reliability.html", label: "Performance & Reliability" },
    support: { href: "tech-support.html", label: "Tech Support" }
  };

  const KEYWORDS = {
    support: ["printer", "printers", "laptop", "laptops", "pc", "mac", "wi-fi", "wifi", "router", "email setup", "backup", "virus", "scanner", "computer", "computers", "desktop", "outlook", "onedrive"],
    ai: ["ai", "ml", "vision", "defect", "llm", "chatbot", "mlops", "data", "manufacturing", "factory", "machine learning", "computer vision"],
    cloud: ["kubernetes", "argocd", "aws", "azure", "cloud", "terraform", "ci/cd", "cicd", "migration", "devops", "gitops"],
    performance: ["load test", "load testing", "performance", "monitoring", "observability", "sre", "reliability"]
  };

  const state = {
    open: false,
    heroMode: false,
    docked: false,
    branch: "",
    step: "route",
    answers: {},
    lastFocus: null,
    returnToSummary: false,
    route: null
  };

  function botFaceSvg(prefix, compact) {
    const teal = compact
      ? '<g class="avc5-bot-orbit" fill="#2EC4B6">' +
          '<circle cx="16" cy="30" r="1.1"/>' +
          '<circle cx="80" cy="28" r="1.05"/>' +
          '<circle cx="78" cy="70" r="1.1"/>' +
        "</g>"
      : '<g class="avc5-bot-orbit" fill="#2EC4B6">' +
          '<circle cx="18" cy="22" r="1.35"/>' +
          '<circle cx="12" cy="48" r="1.15"/>' +
          '<circle cx="22" cy="76" r="1.25"/>' +
          '<circle cx="50" cy="86" r="1.1"/>' +
          '<circle cx="80" cy="72" r="1.3"/>' +
          '<circle cx="86" cy="42" r="1.15"/>' +
          '<circle cx="74" cy="16" r="1.25"/>' +
        "</g>";
    const gold = compact
      ? '<g class="avc5-bot-gold">' +
          '<g class="avc5-gold-p"><circle cx="20" cy="20" r="2.4" fill="#D4A72C" opacity="0.22"/><circle cx="20" cy="20" r="1.15" fill="#D4A72C"/></g>' +
          '<g class="avc5-gold-p"><circle cx="78" cy="22" r="2.1" fill="#D4A72C" opacity="0.2"/><circle cx="78" cy="22" r="1.05" fill="#D4A72C"/></g>' +
          '<g class="avc5-gold-p"><circle cx="18" cy="72" r="2.2" fill="#D4A72C" opacity="0.2"/><circle cx="18" cy="72" r="1.1" fill="#D4A72C"/></g>' +
          '<g class="avc5-gold-p"><circle cx="80" cy="68" r="2.5" fill="#D4A72C" opacity="0.22"/><circle cx="80" cy="68" r="1.2" fill="#D4A72C"/></g>' +
        "</g>"
      : '<g class="avc5-bot-gold">' +
          '<g class="avc5-gold-p"><circle cx="24" cy="14" r="4.6" fill="#D4A72C" opacity="0.22"/><circle cx="24" cy="14" r="2.7" fill="#D4A72C"/></g>' +
          '<g class="avc5-gold-p"><circle cx="70" cy="12" r="3.8" fill="#D4A72C" opacity="0.2"/><circle cx="70" cy="12" r="2.2" fill="#D4A72C"/></g>' +
          '<g class="avc5-gold-p"><circle cx="86" cy="30" r="4.4" fill="#D4A72C" opacity="0.22"/><circle cx="86" cy="30" r="2.6" fill="#D4A72C"/></g>' +
          '<g class="avc5-gold-p"><circle cx="88" cy="58" r="3.6" fill="#D4A72C" opacity="0.18"/><circle cx="88" cy="58" r="2.0" fill="#D4A72C"/></g>' +
          '<g class="avc5-gold-p"><circle cx="74" cy="82" r="4.5" fill="#D4A72C" opacity="0.22"/><circle cx="74" cy="82" r="2.8" fill="#D4A72C"/></g>' +
          '<g class="avc5-gold-p"><circle cx="28" cy="84" r="3.7" fill="#D4A72C" opacity="0.2"/><circle cx="28" cy="84" r="2.1" fill="#D4A72C"/></g>' +
          '<g class="avc5-gold-p"><circle cx="10" cy="60" r="4.2" fill="#D4A72C" opacity="0.22"/><circle cx="10" cy="60" r="2.5" fill="#D4A72C"/></g>' +
          '<g class="avc5-gold-p"><circle cx="12" cy="34" r="3.5" fill="#D4A72C" opacity="0.18"/><circle cx="12" cy="34" r="1.9" fill="#D4A72C"/></g>' +
        "</g>";
    return (
      '<svg class="avc5-bot-svg" viewBox="0 0 96 96" aria-hidden="true" focusable="false">' +
        "<defs>" +
          '<linearGradient id="' + prefix + 'glass" x1="28" y1="22" x2="68" y2="74">' +
            '<stop offset="0" stop-color="#1B3E68"/>' +
            '<stop offset="0.42" stop-color="#0B1F3A"/>' +
            '<stop offset="1" stop-color="#061221"/>' +
          "</linearGradient>" +
          '<linearGradient id="' + prefix + 'hi" x1="30" y1="24" x2="52" y2="48">' +
            '<stop offset="0" stop-color="#ffffff" stop-opacity="0.32"/>' +
            '<stop offset="1" stop-color="#ffffff" stop-opacity="0"/>' +
          "</linearGradient>" +
          '<linearGradient id="' + prefix + 'rib" x1="30" y1="68" x2="66" y2="32">' +
            '<stop offset="0" stop-color="#1A4F86"/>' +
            '<stop offset="0.5" stop-color="#0F8B8D"/>' +
            '<stop offset="1" stop-color="#2EC4B6"/>' +
          "</linearGradient>" +
          '<radialGradient id="' + prefix + 'gold" cx="35%" cy="30%" r="70%">' +
            '<stop offset="0" stop-color="#F3D57E"/>' +
            '<stop offset="0.55" stop-color="#D4A72C"/>' +
            '<stop offset="1" stop-color="#B8861A"/>' +
          "</radialGradient>" +
          '<clipPath id="' + prefix + 'clip"><rect x="26.5" y="26.5" width="43" height="43" rx="14"/></clipPath>' +
        "</defs>" +
        teal +
        gold +
        '<g class="avc5-bot-face" transform="translate(0,5.7)">' +
          '<rect class="avc5-bot-head" x="24.5" y="24.5" width="47" height="47" rx="15.5" fill="url(#' + prefix + 'glass)" stroke="#0F8B8D" stroke-width="1.7"/>' +
          '<rect x="26.6" y="26.4" width="42.8" height="18" rx="11" fill="url(#' + prefix + 'hi)"/>' +
          '<g clip-path="url(#' + prefix + 'clip)">' +
            '<g transform="translate(48,53) scale(-0.25,0.25) translate(-70,-100)">' +
              '<path d="' + RIBBON + '" fill="none" stroke="url(#' + prefix + 'rib)" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>' +
            "</g>" +
          "</g>" +
          '<g class="avc5-bot-eyes">' +
            '<circle class="avc5-bot-eye" cx="38.2" cy="38.6" r="5.3" fill="#D4A72C" opacity="0.22"/>' +
            '<circle class="avc5-bot-eye" cx="57.6" cy="38.6" r="5.3" fill="#D4A72C" opacity="0.22"/>' +
            '<circle class="avc5-bot-eye" cx="38.2" cy="38.6" r="3.2" fill="url(#' + prefix + 'gold)"/>' +
            '<circle class="avc5-bot-eye" cx="57.6" cy="38.6" r="3.2" fill="url(#' + prefix + 'gold)"/>' +
          "</g>" +
          '<rect x="47.15" y="17.4" width="1.7" height="6.4" rx="0.85" fill="#0F8B8D"/>' +
          '<circle class="avc5-bot-antenna" cx="48" cy="15.2" r="2.15" fill="#2EC4B6"/>' +
        "</g>" +
        '<g class="avc5-bot-typing">' +
          '<circle cx="36" cy="48" r="3.3" fill="#D4A72C"/>' +
          '<circle cx="48" cy="48" r="3.3" fill="#D4A72C"/>' +
          '<circle cx="60" cy="48" r="3.3" fill="#D4A72C"/>' +
        "</g>" +
      "</svg>"
    );
  }

  const root = document.createElement("div");
  root.className = "avc5-assistant" + (reduce ? " is-reduced" : "");
  root.innerHTML =
    '<svg class="avc5-trail" aria-hidden="true"><path pathLength="1"></path></svg>' +
    '<button class="avc5-launcher" type="button" aria-label="Open AVC5 assistant" aria-expanded="false" aria-controls="avc5-panel">' +
      '<span class="avc5-bot" aria-hidden="true">' + botFaceSvg("avc5L", false) + "</span>" +
      '<span class="avc5-launcher-tip" role="tooltip">Need a hand? Ask AVC5</span>' +
    "</button>" +
    '<section class="avc5-panel" id="avc5-panel" role="dialog" aria-modal="true" aria-labelledby="avc5-assistant-title" hidden>' +
      '<header class="avc5-panel-head">' +
        '<span class="avc5-panel-mark" aria-hidden="true">' + botFaceSvg("avc5A", true) + "</span>" +
        '<div><h2 id="avc5-assistant-title">AVC5 assistant</h2><p>Direct routing. No waiting.</p></div>' +
        '<button class="avc5-close" type="button" aria-label="Close assistant">×</button>' +
      "</header>" +
      '<div class="avc5-route" id="avc5-route" hidden></div>' +
      '<div class="avc5-log" id="avc5-log" aria-live="polite" aria-relevant="additions"></div>' +
      '<div class="avc5-toolbar" id="avc5-toolbar" hidden><button class="avc5-back" type="button">Back</button></div>' +
      '<div class="avc5-replies" id="avc5-replies"></div>' +
      '<div class="avc5-fields" id="avc5-fields" hidden></div>' +
      '<div class="avc5-summary" id="avc5-summary" hidden></div>' +
      '<div class="avc5-summary-actions" id="avc5-summary-actions" hidden></div>' +
      '<p class="avc5-status" id="avc5-status" hidden></p>' +
      '<form class="avc5-composer" id="avc5-composer">' +
        '<label class="avc5-hp">Leave blank<input name="botcheck" type="checkbox" tabindex="-1" autocomplete="off"></label>' +
        '<input id="avc5-input" name="message" type="text" autocomplete="off" placeholder="Type your answer" aria-label="Type your answer">' +
        '<button type="submit">Send</button>' +
      "</form>" +
    "</section>";
  document.body.appendChild(root);

  const panel = root.querySelector(".avc5-panel");
  const launcher = root.querySelector(".avc5-launcher");
  const logEl = root.querySelector("#avc5-log");
  const repliesEl = root.querySelector("#avc5-replies");
  const fieldsEl = root.querySelector("#avc5-fields");
  const summaryEl = root.querySelector("#avc5-summary");
  const summaryActions = root.querySelector("#avc5-summary-actions");
  const statusEl = root.querySelector("#avc5-status");
  const composer = root.querySelector("#avc5-composer");
  const input = root.querySelector("#avc5-input");
  const closeBtn = root.querySelector(".avc5-close");
  const trail = root.querySelector(".avc5-trail path");
  const routeEl = root.querySelector("#avc5-route");
  const toolbar = root.querySelector("#avc5-toolbar");
  const backBtn = root.querySelector(".avc5-back");

  function isMobile() {
    return window.innerWidth < 760;
  }

  function isHome() {
    const path = location.pathname.split("/").pop();
    return !path || path === "index.html";
  }

  function pageHref(href) {
    if (location.pathname.indexOf("/404") !== -1 || document.querySelector('link[href="/css/site.css"]')) {
      return "/" + href;
    }
    return href;
  }

  function bot(text, html) {
    const el = document.createElement("div");
    el.className = "avc5-msg avc5-msg-bot";
    if (html) el.innerHTML = html;
    else el.textContent = text;
    logEl.appendChild(el);
    logEl.scrollTop = logEl.scrollHeight;
  }

  function user(text) {
    const el = document.createElement("div");
    el.className = "avc5-msg avc5-msg-user";
    el.textContent = text;
    logEl.appendChild(el);
    logEl.scrollTop = logEl.scrollHeight;
  }

  function setRoute(key) {
    const item = PILLARS[key];
    if (!item) return;
    state.route = key;
    routeEl.hidden = false;
    routeEl.innerHTML = '<a class="avc5-route-card" href="' + pageHref(item.href) + '"><span>Relevant page</span><strong>' + item.label + "</strong><em>Open page →</em></a>";
  }

  function clearUi() {
    repliesEl.innerHTML = "";
    fieldsEl.innerHTML = "";
    fieldsEl.hidden = true;
    summaryEl.hidden = true;
    summaryEl.innerHTML = "";
    summaryActions.hidden = true;
    summaryActions.innerHTML = "";
    statusEl.hidden = true;
    composer.hidden = false;
    input.value = "";
    logEl.style.maxHeight = "";
    logEl.style.minHeight = "";
    toolbar.hidden = state.step === "route" || state.step === "success";
  }

  function chips(options, multi) {
    repliesEl.innerHTML = "";
    options.forEach(function (opt) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "avc5-chip" + (opt.selected ? " is-selected" : "");
      btn.textContent = opt.label;
      btn.setAttribute("aria-pressed", opt.selected ? "true" : "false");
      btn.addEventListener("click", function () {
        if (multi) opt.onClick(opt.label, btn);
        else opt.onClick(opt.label);
      });
      repliesEl.appendChild(btn);
    });
  }

  function focusables() {
    const nodes = [launcher].concat(Array.prototype.slice.call(
      panel.querySelectorAll("button, [href], input, textarea, select")
    ));
    return nodes.filter(function (el) {
      return el && !el.disabled && el.offsetParent !== null && !el.closest(".avc5-hp") && getComputedStyle(el).display !== "none";
    });
  }

  function trap(event) {
    if (!state.open || event.key !== "Tab") return;
    const items = focusables();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function heroOrb() {
    return window.AVC5_HERO && window.AVC5_HERO.getOrb ? window.AVC5_HERO.getOrb() : null;
  }

  function heroOffscreen(orb) {
    if (!orb) return true;
    return orb.y < 88 || orb.y > window.innerHeight - 72;
  }

  function dockPanel() {
    state.docked = true;
    state.heroMode = false;
    root.classList.remove("is-hero-open");
    root.classList.add("is-launcher");
    panel.style.top = "";
    panel.style.left = "";
    panel.style.maxHeight = "";
    panel.style.right = isMobile() ? "8px" : "18px";
    panel.style.left = isMobile() ? "8px" : "";
    panel.style.bottom = isMobile() ? "80px" : "96px";
  }

  function placePanel() {
    root.classList.toggle("is-sheet", isMobile());
    if (isMobile() || !state.heroMode) {
      panel.style.top = "";
      panel.style.left = "";
      panel.style.maxHeight = "";
      panel.style.right = isMobile() ? "8px" : "18px";
      panel.style.left = isMobile() ? "8px" : "";
      panel.style.bottom = isMobile() ? "80px" : (root.classList.contains("is-launcher") ? "96px" : "18px");
      return;
    }
    const orb = heroOrb();
    if (heroOffscreen(orb)) {
      dockPanel();
      return;
    }
    const width = Math.min(380, window.innerWidth - 28);
    let left = window.innerWidth - width - 24;
    let top = 96;
    if (orb) {
      left = Math.min(window.innerWidth - width - 16, Math.max(window.innerWidth * 0.5, orb.x - width - 18));
      top = Math.min(window.innerHeight - 420, orb.y + (orb.radius || 20) + 46);
    }
    const headline = document.querySelector(".hero-copy");
    if (headline) {
      const box = headline.getBoundingClientRect();
      if (left < box.right + 12) left = Math.min(window.innerWidth - width - 16, box.right + 16);
    }
    panel.style.left = left + "px";
    panel.style.top = Math.max(12, top) + "px";
    panel.style.right = "auto";
    panel.style.bottom = "auto";
    panel.style.maxHeight = Math.max(320, window.innerHeight - Math.max(12, top) - 16) + "px";
    drawTrail(orb, left, top, width);
  }

  function drawTrail(orb, left, top, width) {
    if (!orb || isMobile() || reduce) return;
    const x1 = orb.x;
    const y1 = orb.y + (orb.radius || 20) * 0.4;
    const x2 = left + width - 42;
    const y2 = top + 2;
    trail.setAttribute("d", "M" + x1 + " " + y1 + " C " + (x1 + 8) + " " + (y1 + 28) + ", " + (x2 + 18) + " " + (y2 - 24) + ", " + x2 + " " + y2);
  }

  function setLauncherOpen(isOpen) {
    launcher.setAttribute("aria-expanded", isOpen ? "true" : "false");
    launcher.setAttribute("aria-label", isOpen ? "Close assistant" : "Open AVC5 assistant");
    launcher.classList.toggle("is-open", isOpen);
  }

  function showLauncher() {
    root.classList.add("is-launcher");
    root.classList.remove("is-hero-open");
  }

  function openAssistant(opts) {
    opts = opts || {};
    state.lastFocus = document.activeElement;
    state.open = true;
    state.heroMode = !!opts.hero && !isMobile();
    state.docked = false;
    panel.hidden = false;
    root.classList.add("is-open");
    root.classList.toggle("is-hero-open", state.heroMode);
    if (state.heroMode) root.classList.remove("is-launcher");
    else root.classList.add("is-launcher");
    setLauncherOpen(true);
    placePanel();
    if (!logEl.childNodes.length) startConversation(opts.branch);
    else if (opts.branch) startBranch(opts.branch, true);
    const first = repliesEl.querySelector("button") || input;
    window.setTimeout(function () { first.focus(); }, reduce ? 0 : 80);
  }

  function closeAssistant() {
    state.open = false;
    panel.hidden = true;
    root.classList.remove("is-hero-open");
    root.classList.remove("is-open");
    setLauncherOpen(false);
    showLauncher();
    try { sessionStorage.setItem(SESSION_KEY, "1"); } catch (e) {}
    if (state.lastFocus && state.lastFocus.focus && state.lastFocus !== document.body) state.lastFocus.focus();
    else launcher.focus();
  }

  function resetLog() {
    logEl.innerHTML = "";
    logEl.style.maxHeight = "";
    logEl.style.minHeight = "";
    state.answers = {};
    state.branch = "";
    state.step = "route";
    state.returnToSummary = false;
    state.route = null;
    routeEl.hidden = true;
    routeEl.innerHTML = "";
  }

  function afterAnswer(next) {
    if (state.returnToSummary) {
      state.returnToSummary = false;
      showSummary();
      return;
    }
    next();
  }

  function startConversation(branch) {
    resetLog();
    bot(OPENING);
    if (branch === "support") {
      startBranch("support");
      return;
    }
    if (branch === "ai") {
      startBranch("ai");
      return;
    }
    if (branch === "cloud") {
      startBranch("cloud");
      return;
    }
    renderRoute();
  }

  function renderRoute() {
    state.step = "route";
    clearUi();
    toolbar.hidden = true;
    chips([
      { label: "AI or automation project", onClick: function () { user("AI or automation project"); startBranch("ai"); } },
      { label: "Cloud & DevOps", onClick: function () { user("Cloud & DevOps"); startBranch("cloud"); } },
      { label: "Computer or printer help", onClick: function () { user("Computer or printer help"); startBranch("support"); } },
      { label: "Something else", onClick: function () { user("Something else"); startBranch("general"); } }
    ]);
    input.placeholder = "Or type what you need";
  }

  function hasTerm(text, term) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    return new RegExp("(^|[^a-z0-9])" + escaped + "([^a-z0-9]|$)", "i").test(text);
  }

  function classify(text) {
    const q = " " + String(text || "").toLowerCase() + " ";
    const hits = [];
    Object.keys(KEYWORDS).forEach(function (key) {
      KEYWORDS[key].forEach(function (word) {
        if (hasTerm(q, word) && hits.indexOf(key) === -1) hits.push(key);
      });
    });
    if (hits.indexOf("support") !== -1) return "support";
    const consulting = hits.filter(function (hit) { return hit !== "support"; });
    if (!consulting.length) return "";
    if (consulting.indexOf("ai") !== -1) return "ai";
    if (consulting.indexOf("cloud") !== -1 || consulting.indexOf("performance") !== -1) return "cloud";
    return "ai";
  }

  function startBranch(branch) {
    state.branch = branch;
    state.answers.branch = branch;
    if (branch === "support") {
      setRoute("support");
      renderSetting();
    } else if (branch === "ai" || branch === "cloud") {
      renderGoal();
    } else {
      renderMessage();
    }
  }

  function renderGoal() {
    state.step = "goal";
    clearUi();
    bot(state.branch === "ai"
      ? "What outcome are you after? Pick one, or type it."
      : "What platform outcome do you need? Pick one, or type it.");
    const options = state.branch === "ai"
      ? ["Factory quality or yield", "Vision or defect detection", "ML platform or MLOps", "Assistant or LLM", "Other AI goal"]
      : ["Kubernetes or GitOps", "Cloud migration", "Hybrid cloud", "CI/CD or Terraform", "Performance or reliability", "Other platform goal"];
    chips(options.map(function (label) {
      return { label: label, onClick: function () { user(label); saveGoal(label); } };
    }));
    input.placeholder = "Or type the goal";
  }

  function saveGoal(value) {
    state.answers.goal = value;
    state.answers.pillar = pickPillar(value, state.branch);
    setRoute(state.answers.pillar);
    afterAnswer(askCompany);
  }

  function pickPillar(goal, branch) {
    const q = (goal || "").toLowerCase();
    if (/vision|defect/.test(q)) return "vision";
    if (/factory|manufactur|yield|quality/.test(q)) return "manufacturing";
    if (/performance|load|monitor|reliab|sre/.test(q)) return "performance";
    if (/hybrid|aws|azure|migration/.test(q)) return "cloud";
    if (/kubernetes|gitops|terraform|ci\/cd|devops|platform/.test(q)) return "devops";
    if (/ml|llm|assistant|data/.test(q)) return branch === "ai" ? "vision" : "devops";
    return branch === "ai" ? "manufacturing" : "devops";
  }

  function askCompany() {
    state.step = "company";
    clearUi();
    bot("What's your company called?");
    input.placeholder = "Company name";
    input.focus();
  }

  function askTimeframe() {
    state.step = "timeframe";
    clearUi();
    bot("When are you looking to start?");
    chips([
      { label: "ASAP", onClick: function () { user("ASAP"); state.answers.timeframe = "ASAP"; afterAnswer(askConsultContact); } },
      { label: "1-3 months", onClick: function () { user("1-3 months"); state.answers.timeframe = "1-3 months"; afterAnswer(askConsultContact); } },
      { label: "Exploring", onClick: function () { user("Exploring"); state.answers.timeframe = "Exploring"; afterAnswer(askConsultContact); } }
    ]);
    composer.hidden = true;
  }

  function askConsultContact() {
    state.step = "contact";
    clearUi();
    composer.hidden = true;
    bot("What's your name and email? Phone is optional.");
    renderFields([
      { name: "name", label: "Name", type: "text", autocomplete: "name", required: true },
      { name: "email", label: "Email", type: "email", autocomplete: "email", required: true },
      { name: "phone", label: "Phone (optional)", type: "tel", autocomplete: "tel", required: false }
    ], function () { afterAnswer(showSummary); });
  }

  function renderSetting() {
    state.step = "setting";
    clearUi();
    bot("Is this for home or a small office?");
    chips([
      { label: "Home", onClick: function () { user("Home"); state.answers.setting = "Home"; afterAnswer(askProblem); } },
      { label: "Small office", onClick: function () { user("Small office"); state.answers.setting = "Small office"; afterAnswer(askProblem); } }
    ]);
    composer.hidden = true;
  }

  function askProblem() {
    state.step = "problem";
    clearUi();
    bot("What needs fixing? Pick all that apply, then tap Done.");
    const selected = {};
    (state.answers.problems || []).forEach(function (item) { selected[item] = true; });
    const labels = ["Computer setup", "Printer", "Wi-Fi/network", "Backup/data move", "Other"];
    function paint() {
      chips(labels.map(function (label) {
        return {
          label: label,
          selected: !!selected[label],
          onClick: function () {
            selected[label] = !selected[label];
            paint();
          }
        };
      }), true);
      const done = document.createElement("button");
      done.type = "button";
      done.className = "avc5-send";
      done.textContent = "Done";
      done.addEventListener("click", function () {
        const picked = labels.filter(function (label) { return selected[label]; });
        if (!picked.length) return;
        state.answers.problems = picked;
        state.answers.problem = picked.join(", ");
        user(state.answers.problem);
        afterAnswer(askSuburb);
      });
      repliesEl.appendChild(done);
    }
    paint();
    composer.hidden = true;
  }

  function askSuburb() {
    state.step = "suburb";
    clearUi();
    bot("Which Sydney suburb are you in?");
    input.placeholder = "Suburb";
    input.focus();
  }

  function askDetails() {
    state.step = "details";
    clearUi();
    bot("Anything else we should know? This is optional.");
    chips([
      { label: "Skip", onClick: function () { user("Skip"); state.answers.details = ""; afterAnswer(askWhen); } }
    ]);
    input.placeholder = "Optional details";
    input.focus();
  }

  function askWhen() {
    state.step = "when";
    clearUi();
    bot("When suits you?");
    chips([
      { label: "Weekday", onClick: function () { user("Weekday"); state.answers.when = "Weekday"; afterAnswer(askSupportContact); } },
      { label: "Weekend", onClick: function () { user("Weekend"); state.answers.when = "Weekend"; afterAnswer(askSupportContact); } },
      { label: "Any time", onClick: function () { user("Any time"); state.answers.when = "Any time"; afterAnswer(askSupportContact); } }
    ]);
    composer.hidden = true;
  }

  function askSupportContact() {
    state.step = "contact";
    clearUi();
    composer.hidden = true;
    bot("What's your name and email? Phone is optional.");
    renderFields([
      { name: "name", label: "Name", type: "text", autocomplete: "name", required: true },
      { name: "email", label: "Email", type: "email", autocomplete: "email", required: true },
      { name: "phone", label: "Phone (optional)", type: "tel", autocomplete: "tel", required: false }
    ], function () { afterAnswer(showSummary); });
  }

  function renderMessage() {
    state.step = "message";
    clearUi();
    bot("What would you like to tell us?");
    input.placeholder = "Your message";
    input.focus();
  }

  function askGeneralContact() {
    state.step = "contact";
    clearUi();
    composer.hidden = true;
    bot("What's your name and email?");
    renderFields([
      { name: "name", label: "Name", type: "text", autocomplete: "name", required: true },
      { name: "email", label: "Email", type: "email", autocomplete: "email", required: true }
    ], function () { afterAnswer(showSummary); });
  }

  function isEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }
  function isPhone(value) {
    return /^[+]?[\d\s().-]{7,20}$/.test(value);
  }

  function renderFields(fields, onDone) {
    fieldsEl.hidden = false;
    fieldsEl.innerHTML = "";
    fields.forEach(function (field) {
      const label = document.createElement("label");
      label.textContent = field.label;
      const el = document.createElement("input");
      el.name = field.name;
      el.type = field.type;
      el.autocomplete = field.autocomplete || "off";
      el.required = !!field.required;
      if (state.answers[field.name]) el.value = state.answers[field.name];
      label.appendChild(el);
      fieldsEl.appendChild(label);
    });
    const err = document.createElement("p");
    err.className = "avc5-error";
    err.hidden = true;
    fieldsEl.appendChild(err);
    const next = document.createElement("button");
    next.type = "button";
    next.className = "avc5-send";
    next.textContent = "Continue";
    next.addEventListener("click", function () {
      const values = {};
      for (let i = 0; i < fields.length; i++) {
        const field = fields[i];
        const value = fieldsEl.querySelector("[name='" + field.name + "']").value.trim();
        if (field.required && !value) {
          err.hidden = false;
          err.textContent = "Complete the required fields.";
          return;
        }
        if (field.type === "email" && value && !isEmail(value)) {
          err.hidden = false;
          err.textContent = "Enter a valid email.";
          return;
        }
        if (field.type === "tel" && value && !isPhone(value)) {
          err.hidden = false;
          err.textContent = "Enter a valid phone number.";
          return;
        }
        values[field.name] = value;
      }
      Object.keys(values).forEach(function (key) { state.answers[key] = values[key]; });
      user(values.name + " · " + values.email + (values.phone ? " · " + values.phone : ""));
      onDone();
    });
    fieldsEl.appendChild(next);
    const first = fieldsEl.querySelector("input");
    if (first) first.focus();
  }

  function summaryRows() {
    const a = state.answers;
    if (state.branch === "support") {
      return [
        ["Request", "Tech support", "setting"],
        ["Setting", a.setting, "setting"],
        ["Problem", a.problem, "problem"],
        ["Suburb", a.suburb, "suburb"],
        ["Details", a.details || "—", "details"],
        ["Preferred time", a.when, "when"],
        ["Name", a.name, "contact"],
        ["Email", a.email, "contact"],
        ["Phone", a.phone || "—", "contact"]
      ];
    }
    if (state.branch === "general") {
      return [
        ["Request", "General", "message"],
        ["Message", a.message, "message"],
        ["Name", a.name, "contact"],
        ["Email", a.email, "contact"]
      ];
    }
    return [
      ["Request", state.branch === "ai" ? "AI consult" : "Cloud & DevOps", "goal"],
      ["Goal", a.goal, "goal"],
      ["Company", a.company, "company"],
      ["Timeframe", a.timeframe, "timeframe"],
      ["Name", a.name, "contact"],
      ["Email", a.email, "contact"],
      ["Phone", a.phone || "—", "contact"]
    ];
  }

  function jumpToStep(step) {
    state.returnToSummary = true;
    if (step === "goal") renderGoal();
    else if (step === "company") askCompany();
    else if (step === "timeframe") askTimeframe();
    else if (step === "setting") renderSetting();
    else if (step === "problem") askProblem();
    else if (step === "suburb") askSuburb();
    else if (step === "details") askDetails();
    else if (step === "when") askWhen();
    else if (step === "message") renderMessage();
    else if (step === "contact") {
      if (state.branch === "support") askSupportContact();
      else if (state.branch === "general") askGeneralContact();
      else askConsultContact();
    }
  }

  function showSummary() {
    state.step = "summary";
    state.returnToSummary = false;
    clearUi();
    composer.hidden = true;
    toolbar.hidden = false;
    const pillar = PILLARS[state.answers.pillar] || (state.branch === "support" ? PILLARS.support : null);
    if (state.branch === "support") setRoute("support");
    else if (state.answers.pillar) setRoute(state.answers.pillar);
    if (state.branch === "support") {
      bot("Please review this, then send. You can edit any answer.");
    } else if (pillar) {
      bot("Please review this, then send. You can edit any answer.");
    } else {
      bot("Please review this, then send. You can edit any answer.");
    }
    summaryEl.hidden = false;
    logEl.style.minHeight = "72px";
    logEl.style.maxHeight = "88px";
    summaryEl.innerHTML = "<dl>" + summaryRows().map(function (row) {
      return "<div class=\"avc5-sum-row\"><dt>" + row[0] + "</dt><dd>" + escapeHtml(row[1] || "—") +
        '</dd><button type="button" class="avc5-edit-one" data-step="' + row[2] + '">Edit</button></div>';
    }).join("") + "</dl>";
    summaryEl.querySelectorAll(".avc5-edit-one").forEach(function (btn) {
      btn.addEventListener("click", function () { jumpToStep(btn.getAttribute("data-step")); });
    });
    summaryActions.hidden = false;
    const consent = document.createElement("label");
    consent.className = "avc5-consent";
    consent.innerHTML = '<input id="avc5-consent" type="checkbox"> <span>I agree that AVC5 may use these details to respond, as described in the <a href="' + pageHref("privacy.html") + '">Privacy notice</a>.</span>';
    summaryActions.appendChild(consent);
    const send = document.createElement("button");
    send.type = "button";
    send.className = "avc5-send";
    send.textContent = "Send";
    send.addEventListener("click", submitEnquiry);
    summaryActions.appendChild(send);
    send.focus();
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function subjectLine() {
    const name = state.answers.name || "visitor";
    if (state.branch === "support") return "[Tech support] " + name;
    if (state.branch === "general") return "[General] " + name;
    return "[AI consult] " + name;
  }

  function payload() {
    const a = state.answers;
    return {
      access_key: ACCESS_KEY,
      subject: subjectLine(),
      from_name: "avc5.com assistant",
      botcheck: false,
      name: a.name || "",
      email: a.email || "",
      phone: a.phone || "",
      company: a.company || "",
      branch: state.branch,
      goal: a.goal || "",
      timeframe: a.timeframe || "",
      setting: a.setting || "",
      problem: a.problem || "",
      suburb: a.suburb || "",
      details: a.details || "",
      preferred_time: a.when || "",
      message: a.message || a.details || a.goal || a.problem || "",
      page_url: location.href,
      replyto: a.email || ""
    };
  }

  function showError() {
    statusEl.hidden = false;
    statusEl.className = "avc5-status avc5-status-error";
    statusEl.innerHTML = 'We could not send that. Retry, or use the <a href="' + pageHref("contact.html") + '#enquiry">Contact form</a>.';
    summaryActions.hidden = false;
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "avc5-retry";
    retry.textContent = "Retry";
    retry.addEventListener("click", submitEnquiry);
    summaryActions.appendChild(retry);
  }

  function submitEnquiry() {
    const consent = document.querySelector("#avc5-consent");
    if (consent && !consent.checked) {
      statusEl.hidden = false;
      statusEl.className = "avc5-status avc5-status-error";
      statusEl.textContent = "Confirm the privacy consent before sending.";
      consent.focus();
      return;
    }
    const honeypot = composer.querySelector("[name='botcheck']");
    if (honeypot && honeypot.checked) {
      showSuccess();
      return;
    }
    const sendBtn = summaryActions.querySelector(".avc5-send");
    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.textContent = "Sending…";
    }

    const mock = window.AVC5_ASSISTANT_MOCK || /(?:\?|&)assistant_mock=1(?:&|$)/.test(location.search);
    const request = mock
      ? Promise.resolve({ ok: true, body: { success: true } })
      : fetch(SUBMIT_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload())
        }).then(function (response) {
          return response.json().then(function (body) {
            return { ok: response.ok, body: body };
          });
        });

    request.then(function (result) {
      if (result.ok && result.body && result.body.success) showSuccess();
      else {
        if (sendBtn) {
          sendBtn.disabled = false;
          sendBtn.textContent = "Send";
        }
        showError();
      }
    }).catch(function () {
      if (sendBtn) {
        sendBtn.disabled = false;
        sendBtn.textContent = "Send";
      }
      showError();
    });
  }

  function showSuccess() {
    state.step = "success";
    clearUi();
    composer.hidden = true;
    toolbar.hidden = true;
    statusEl.hidden = false;
    statusEl.className = "avc5-status avc5-status-success";
    statusEl.textContent = SUCCESS;
  }

  function goBack() {
    state.returnToSummary = false;
    if (state.step === "goal" || state.step === "setting" || state.step === "message") {
      renderRoute();
      bot(OPENING);
      return;
    }
    if (state.step === "company") renderGoal();
    else if (state.step === "timeframe") askCompany();
    else if (state.step === "contact" && (state.branch === "ai" || state.branch === "cloud")) askTimeframe();
    else if (state.step === "problem") renderSetting();
    else if (state.step === "suburb") askProblem();
    else if (state.step === "details") askSuburb();
    else if (state.step === "when") askDetails();
    else if (state.step === "contact" && state.branch === "support") askWhen();
    else if (state.step === "contact" && state.branch === "general") renderMessage();
    else if (state.step === "summary") {
      if (state.branch === "support") askSupportContact();
      else if (state.branch === "general") askGeneralContact();
      else askConsultContact();
    }
  }

  function handleTyped(text) {
    const value = (text || "").trim();
    if (!value) {
      if (state.step === "details") {
        state.answers.details = "";
        afterAnswer(askWhen);
      }
      return;
    }
    user(value);
    input.value = "";
    if (state.step === "route") {
      const hit = classify(value);
      if (hit === "support") startBranch("support");
      else if (hit === "ai") startBranch("ai");
      else if (hit === "cloud") startBranch("cloud");
      else {
        bot("I can help with a consulting project or tech support. Which is closer?");
        chips([
          { label: "AI or automation project", onClick: function () { user("AI or automation project"); startBranch("ai"); } },
          { label: "Cloud & DevOps", onClick: function () { user("Cloud & DevOps"); startBranch("cloud"); } },
          { label: "Computer or printer help", onClick: function () { user("Computer or printer help"); startBranch("support"); } },
          { label: "Something else", onClick: function () { user("Something else"); startBranch("general"); } }
        ]);
      }
      return;
    }
    if (state.step === "goal") {
      saveGoal(value);
      return;
    }
    if (state.step === "company") {
      state.answers.company = value;
      afterAnswer(askTimeframe);
      return;
    }
    if (state.step === "suburb") {
      state.answers.suburb = value;
      afterAnswer(askDetails);
      return;
    }
    if (state.step === "details") {
      state.answers.details = value;
      afterAnswer(askWhen);
      return;
    }
    if (state.step === "message") {
      state.answers.message = value;
      afterAnswer(askGeneralContact);
    }
  }

  composer.addEventListener("submit", function (event) {
    event.preventDefault();
    handleTyped(input.value);
  });
  closeBtn.addEventListener("click", closeAssistant);
  backBtn.addEventListener("click", goBack);
  launcher.addEventListener("click", function () {
    if (state.open) closeAssistant();
    else openAssistant({ hero: false });
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && state.open) closeAssistant();
    trap(event);
  });
  window.addEventListener("resize", function () {
    if (state.open) placePanel();
  });
  window.addEventListener("scroll", function () {
    if (state.open && (state.heroMode || state.docked)) placePanel();
  }, { passive: true });

  document.querySelectorAll("[data-assistant-open]").forEach(function (el) {
    el.addEventListener("click", function (event) {
      event.preventDefault();
      const branch = el.getAttribute("data-assistant-open") || "";
      if (!state.open) openAssistant({ hero: false, branch: branch === "support" ? "support" : branch });
      else startConversation(branch === "support" ? "support" : "");
    });
  });

  window.AVC5_ASSISTANT = {
    open: function (branch) { openAssistant({ hero: false, branch: branch }); },
    close: closeAssistant,
    classify: classify
  };

  function requestedBranch() {
    const params = new URLSearchParams(location.search);
    const open = params.get("assistant") || "";
    if (open === "support" || location.hash === "#assistant-support") return "support";
    if (open === "ai") return "ai";
    if (open === "cloud") return "cloud";
    return "";
  }

  function scheduleBlink() {
    if (reduce) return;
    const wait = 5000 + Math.random() * 2000;
    window.setTimeout(function () {
      if (!state.open) {
        launcher.classList.add("is-blink");
        window.setTimeout(function () { launcher.classList.remove("is-blink"); }, 140);
      }
      scheduleBlink();
    }, wait);
  }

  function scheduleNudge() {
    if (reduce || isHome()) return;
    let seen = false;
    try { seen = sessionStorage.getItem(NUDGE_KEY) === "1"; } catch (e) {}
    if (seen) return;
    window.setTimeout(function () {
      if (state.open) return;
      try { sessionStorage.setItem(NUDGE_KEY, "1"); } catch (e) {}
      launcher.classList.add("is-nudge");
      window.setTimeout(function () { launcher.classList.remove("is-nudge"); }, 1600);
    }, 8000);
  }

  scheduleBlink();
  scheduleNudge();

  let autoStarted = false;

  function autoOpenHome() {
    if (autoStarted || state.open) return;
    let seen = false;
    try { seen = sessionStorage.getItem(SESSION_KEY) === "1"; } catch (e) {}
    if (seen) {
      showLauncher();
      return;
    }
    autoStarted = true;
    try { sessionStorage.setItem(SESSION_KEY, "1"); } catch (e) {}
    if (window.AVC5_HERO && window.AVC5_HERO.pulse) window.AVC5_HERO.pulse();
    window.setTimeout(function () {
      openAssistant({ hero: true });
    }, reduce ? 0 : 700);
  }

  function boot() {
    const forced = requestedBranch();
    if (forced) {
      showLauncher();
      openAssistant({ hero: isHome() && !isMobile(), branch: forced });
      return;
    }
    if (isHome() && document.querySelector("[data-ribbon='hero']")) {
      const start = function () { autoOpenHome(); };
      if (window.AVC5_HERO && window.AVC5_HERO.ready) start();
      else {
        document.addEventListener("avc5:hero-ribbon-ready", start, { once: true });
        window.setTimeout(function () {
          if (!state.open) {
            let seen = false;
            try { seen = sessionStorage.getItem(SESSION_KEY) === "1"; } catch (e) {}
            if (!seen) start();
            else showLauncher();
          }
        }, 4200);
      }
      return;
    }
    showLauncher();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
