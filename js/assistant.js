(function () {
  if (window.AVC5_ASSISTANT_READY) return;
  window.AVC5_ASSISTANT_READY = true;

  const cfg = window.AVC5_CONFIG || {};
  const ACCESS_KEY = cfg.WEB3FORMS_ACCESS_KEY || "";
  const SUBMIT_URL = "https://api.web3forms.com/submit";
  const SESSION_KEY = "avc5-assistant-auto";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SUCCESS = "Done. Your request is with our team; expect a reply within one business day.";
  const OPENING = "Let's get you to the right place. What do you need today?";

  const PILLARS = {
    manufacturing: { href: "ai-for-manufacturing.html", label: "AI for Manufacturing" },
    vision: { href: "vision-ml.html", label: "Vision & ML" },
    devops: { href: "devops-platforms.html", label: "DevOps & Platforms" },
    cloud: { href: "hybrid-cloud.html", label: "Hybrid Cloud" },
    performance: { href: "performance-reliability.html", label: "Performance & Reliability" }
  };

  const KEYWORDS = {
    support: ["printer", "laptop", "pc", "mac", "wi-fi", "wifi", "router", "email setup", "backup", "virus", "scanner", "computer", "desktop", "outlook", "onedrive"],
    ai: ["ai", "ml", "vision", "defect", "llm", "chatbot", "mlops", "data", "manufacturing", "factory", "machine learning", "computer vision"],
    cloud: ["kubernetes", "argocd", "aws", "azure", "cloud", "terraform", "ci/cd", "cicd", "migration", "devops", "gitops"],
    performance: ["load test", "load testing", "performance", "monitoring", "observability", "sre", "reliability"]
  };

  const state = {
    open: false,
    heroMode: false,
    branch: "",
    step: "route",
    answers: {},
    lastFocus: null
  };

  const root = document.createElement("div");
  root.className = "avc5-assistant" + (reduce ? " is-reduced" : "");
  root.innerHTML =
    '<svg class="avc5-trail" aria-hidden="true"><path pathLength="1"></path></svg>' +
    '<button class="avc5-launcher" type="button" aria-label="Open AVC5 assistant"><span class="avc5-launcher-orb" aria-hidden="true"></span></button>' +
    '<section class="avc5-panel" role="dialog" aria-modal="true" aria-labelledby="avc5-assistant-title" hidden>' +
      '<header class="avc5-panel-head">' +
        '<span class="avc5-panel-mark" aria-hidden="true"></span>' +
        '<div><h2 id="avc5-assistant-title">AVC5 assistant</h2><p>Direct routing. No waiting.</p></div>' +
        '<button class="avc5-close" type="button" aria-label="Close assistant">×</button>' +
      "</header>" +
      '<div class="avc5-log" id="avc5-log" aria-live="polite" aria-relevant="additions"></div>' +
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

  function isMobile() {
    return window.innerWidth < 760;
  }

  function isHome() {
    const path = location.pathname.split("/").pop();
    return !path || path === "index.html";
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
  }

  function chips(options) {
    repliesEl.innerHTML = "";
    options.forEach(function (opt) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "avc5-chip";
      btn.textContent = opt.label;
      btn.addEventListener("click", function () { opt.onClick(opt.label); });
      repliesEl.appendChild(btn);
    });
  }

  function focusables() {
    return Array.prototype.filter.call(
      panel.querySelectorAll("button, [href], input, textarea, select"),
      function (el) { return !el.disabled && el.offsetParent !== null && !el.closest(".avc5-hp"); }
    );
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

  function placePanel() {
    root.classList.toggle("is-sheet", isMobile());
    if (isMobile() || !state.heroMode) {
      panel.style.top = "";
      panel.style.left = "";
      panel.style.maxHeight = "";
      panel.style.right = isMobile() ? "0" : "18px";
      panel.style.bottom = isMobile() ? "0" : "18px";
      return;
    }
    const orb = window.AVC5_HERO && window.AVC5_HERO.getOrb ? window.AVC5_HERO.getOrb() : null;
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
    panel.style.top = top + "px";
    panel.style.right = "auto";
    panel.style.bottom = "auto";
    panel.style.maxHeight = Math.max(320, window.innerHeight - top - 16) + "px";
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

  function showLauncher() {
    root.classList.add("is-launcher");
    root.classList.remove("is-hero-open");
  }

  function openAssistant(opts) {
    opts = opts || {};
    state.lastFocus = document.activeElement;
    state.open = true;
    state.heroMode = !!opts.hero && !isMobile();
    panel.hidden = false;
    root.classList.add("is-open");
    root.classList.toggle("is-hero-open", state.heroMode);
    root.classList.remove("is-launcher");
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
    showLauncher();
    try { sessionStorage.setItem(SESSION_KEY, "1"); } catch (e) {}
    if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus();
    else launcher.focus();
  }

  function resetLog() {
    logEl.innerHTML = "";
    logEl.style.maxHeight = "";
    state.answers = {};
    state.branch = "";
    state.step = "route";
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
    state.step = "route";
    chips([
      { label: "AI or automation project", onClick: function () { user("AI or automation project"); startBranch("ai"); } },
      { label: "Cloud & DevOps", onClick: function () { user("Cloud & DevOps"); startBranch("cloud"); } },
      { label: "Computer or printer help", onClick: function () { user("Computer or printer help"); startBranch("support"); } },
      { label: "Something else", onClick: function () { user("Something else"); startBranch("general"); } }
    ]);
    input.placeholder = "Or type what you need";
  }

  function classify(text) {
    const q = " " + text.toLowerCase() + " ";
    const hits = [];
    Object.keys(KEYWORDS).forEach(function (key) {
      KEYWORDS[key].forEach(function (word) {
        if (q.indexOf(word) !== -1 && hits.indexOf(key) === -1) hits.push(key);
      });
    });
    if (hits.length === 1) return hits[0] === "performance" ? "cloud" : hits[0];
    if (hits.length > 1) return "clarify";
    return "";
  }

  function askClarify() {
    state.step = "clarify";
    bot("I need a clearer split. Is this a consulting project, or hands-on tech support?");
    chips([
      { label: "AI or automation project", onClick: function () { user("AI or automation project"); startBranch("ai"); } },
      { label: "Cloud & DevOps", onClick: function () { user("Cloud & DevOps"); startBranch("cloud"); } },
      { label: "Computer or printer help", onClick: function () { user("Computer or printer help"); startBranch("support"); } },
      { label: "Something else", onClick: function () { user("Something else"); startBranch("general"); } }
    ]);
  }

  function startBranch(branch, keepLog) {
    if (!keepLog) {
      /* keep previous routing messages */
    }
    state.branch = branch;
    state.answers.branch = branch;
    clearUi();
    if (branch === "ai" || branch === "cloud") startConsult(branch);
    else if (branch === "support") startSupport();
    else startGeneral();
  }

  function startConsult(branch) {
    state.step = "goal";
    bot(branch === "ai"
      ? "State the outcome you need. Pick one, or type it."
      : "State the platform outcome you need. Pick one, or type it.");
    const options = branch === "ai"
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
    askCompany();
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
    bot("Company name.");
    input.placeholder = "Company name";
    input.focus();
  }

  function askTimeframe() {
    state.step = "timeframe";
    clearUi();
    bot("Timeframe.");
    chips([
      { label: "ASAP", onClick: function () { user("ASAP"); state.answers.timeframe = "ASAP"; askConsultContact(); } },
      { label: "1-3 months", onClick: function () { user("1-3 months"); state.answers.timeframe = "1-3 months"; askConsultContact(); } },
      { label: "Exploring", onClick: function () { user("Exploring"); state.answers.timeframe = "Exploring"; askConsultContact(); } }
    ]);
    composer.hidden = true;
  }

  function askConsultContact() {
    state.step = "contact";
    clearUi();
    composer.hidden = true;
    bot("Name and work email. Phone is optional.");
    renderFields([
      { name: "name", label: "Name", type: "text", autocomplete: "name", required: true },
      { name: "email", label: "Work email", type: "email", autocomplete: "email", required: true },
      { name: "phone", label: "Phone (optional)", type: "tel", autocomplete: "tel", required: false }
    ], showSummary);
  }

  function startSupport() {
    state.step = "setting";
    bot("Home or small office. Choose one.");
    chips([
      { label: "Home", onClick: function () { user("Home"); state.answers.setting = "Home"; askProblem(); } },
      { label: "Small office", onClick: function () { user("Small office"); state.answers.setting = "Small office"; askProblem(); } }
    ]);
    composer.hidden = true;
  }

  function askProblem() {
    state.step = "problem";
    clearUi();
    bot("What needs fixing?");
    chips(["Computer setup", "Printer", "Wi-Fi/network", "Backup/data move", "Other"].map(function (label) {
      return {
        label: label,
        onClick: function () { user(label); state.answers.problem = label; askSuburb(); }
      };
    }));
    composer.hidden = true;
  }

  function askSuburb() {
    state.step = "suburb";
    clearUi();
    bot("Suburb in Sydney.");
    input.placeholder = "Suburb";
    input.focus();
  }

  function askWhen() {
    state.step = "when";
    clearUi();
    bot("Preferred time.");
    chips([
      { label: "Weekday", onClick: function () { user("Weekday"); state.answers.when = "Weekday"; askSupportContact(); } },
      { label: "Weekend", onClick: function () { user("Weekend"); state.answers.when = "Weekend"; askSupportContact(); } }
    ]);
    composer.hidden = true;
  }

  function askSupportContact() {
    state.step = "contact";
    clearUi();
    composer.hidden = true;
    bot("Name, email and phone. Phone is required for support.");
    renderFields([
      { name: "name", label: "Name", type: "text", autocomplete: "name", required: true },
      { name: "email", label: "Email", type: "email", autocomplete: "email", required: true },
      { name: "phone", label: "Phone", type: "tel", autocomplete: "tel", required: true }
    ], showSummary);
  }

  function startGeneral() {
    state.step = "message";
    bot("Write the message.");
    input.placeholder = "Your message";
    input.focus();
  }

  function askGeneralContact() {
    state.step = "contact";
    clearUi();
    composer.hidden = true;
    bot("Name and email.");
    renderFields([
      { name: "name", label: "Name", type: "text", autocomplete: "name", required: true },
      { name: "email", label: "Email", type: "email", autocomplete: "email", required: true }
    ], showSummary);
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
        ["Request", "Tech support"],
        ["Setting", a.setting],
        ["Problem", a.problem],
        ["Suburb", a.suburb],
        ["Preferred time", a.when],
        ["Name", a.name],
        ["Email", a.email],
        ["Phone", a.phone]
      ];
    }
    if (state.branch === "general") {
      return [
        ["Request", "General"],
        ["Message", a.message],
        ["Name", a.name],
        ["Email", a.email]
      ];
    }
    return [
      ["Request", state.branch === "ai" ? "AI consult" : "Cloud & DevOps"],
      ["Goal", a.goal],
      ["Company", a.company],
      ["Timeframe", a.timeframe],
      ["Name", a.name],
      ["Email", a.email],
      ["Phone", a.phone || "—"]
    ];
  }

  function showSummary() {
    state.step = "summary";
    clearUi();
    composer.hidden = true;
    const pillar = PILLARS[state.answers.pillar];
    if (state.branch === "support") {
      bot("Review this, then send.", 'Review this, then send. Service details: <a href="tech-support.html">Tech Support for homes and small offices</a>.');
    } else if (pillar) {
      bot("Review this, then send.", 'Review this, then send. Relevant page: <a href="' + pillar.href + '">' + pillar.label + "</a>.");
    } else {
      bot("Review this, then send.");
    }
    logEl.style.maxHeight = "132px";
    summaryEl.hidden = false;
    summaryEl.innerHTML = "<dl>" + summaryRows().map(function (row) {
      return "<dt>" + row[0] + "</dt><dd>" + escapeHtml(row[1] || "—") + "</dd>";
    }).join("") + "</dl>";
    summaryActions.hidden = false;
    const consent = document.createElement("label");
    consent.className = "avc5-consent";
    consent.innerHTML = '<input id="avc5-consent" type="checkbox"> <span>I agree that AVC5 may use these details to respond, as described in the <a href="privacy.html">Privacy notice</a>.</span>';
    summaryActions.appendChild(consent);
    const send = document.createElement("button");
    send.type = "button";
    send.className = "avc5-send";
    send.textContent = "Send";
    send.addEventListener("click", submitEnquiry);
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "avc5-edit";
    edit.textContent = "Edit";
    edit.addEventListener("click", function () {
      const branch = state.branch;
      resetLog();
      bot(OPENING);
      startBranch(branch);
    });
    summaryActions.appendChild(send);
    summaryActions.appendChild(edit);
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
    const body = {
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
      preferred_time: a.when || "",
      message: a.message || a.goal || a.problem || "",
      page_url: location.href,
      replyto: a.email || ""
    };
    return body;
  }

  function showError() {
    statusEl.hidden = false;
    statusEl.className = "avc5-status avc5-status-error";
    statusEl.innerHTML = 'We could not send that. Retry, or use the <a href="contact.html#enquiry">Contact form</a>.';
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
    statusEl.hidden = false;
    statusEl.className = "avc5-status avc5-status-success";
    statusEl.textContent = SUCCESS;
  }

  function handleTyped(text) {
    const value = (text || "").trim();
    if (!value) return;
    user(value);
    input.value = "";
    if (state.step === "route" || state.step === "clarify") {
      const hit = classify(value);
      if (hit === "support") startBranch("support");
      else if (hit === "ai") startBranch("ai");
      else if (hit === "cloud") startBranch("cloud");
      else if (hit === "performance") startBranch("cloud");
      else askClarify();
      return;
    }
    if (state.step === "goal") {
      saveGoal(value);
      return;
    }
    if (state.step === "company") {
      state.answers.company = value;
      askTimeframe();
      return;
    }
    if (state.step === "suburb") {
      state.answers.suburb = value;
      askWhen();
      return;
    }
    if (state.step === "message") {
      state.answers.message = value;
      askGeneralContact();
    }
  }

  composer.addEventListener("submit", function (event) {
    event.preventDefault();
    handleTyped(input.value);
  });
  closeBtn.addEventListener("click", closeAssistant);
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
    if (state.open && state.heroMode) placePanel();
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
    close: closeAssistant
  };

  function requestedBranch() {
    const params = new URLSearchParams(location.search);
    const open = params.get("assistant") || "";
    if (open === "support" || location.hash === "#assistant-support") return "support";
    if (open === "ai") return "ai";
    if (open === "cloud") return "cloud";
    return "";
  }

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
