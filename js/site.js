(function () {
  const cfg = window.AVC5_CONFIG || {};
  const ACCESS_KEY = cfg.WEB3FORMS_ACCESS_KEY || "";
  const SUBMIT_URL = "https://api.web3forms.com/submit";
  const SUCCESS_MESSAGE = "Thanks, we'll be in touch within one business day";
  const ERROR_MESSAGE = "We could not send your enquiry. Please try again.";

  function loadAssistant() {
    if (document.querySelector("script[data-avc5-assistant]")) return;
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "css/assistant.css";
    document.head.appendChild(css);
    const script = document.createElement("script");
    script.src = "js/assistant.js";
    script.defer = true;
    script.setAttribute("data-avc5-assistant", "1");
    document.body.appendChild(script);
  }

  loadAssistant();

  const toggle = document.querySelector(".nav-toggle");
  const panel = document.querySelector(".mobile-panel");
  if (toggle && panel) {
    toggle.addEventListener("click", function () {
      const open = panel.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    panel.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        panel.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  const form = document.querySelector("#contact-form");
  if (!form) return;

  const accessField = form.querySelector("[name='access_key']");
  const subjectField = form.querySelector("[name='subject']");
  const nameField = form.querySelector("#full-name");
  const interestField = form.querySelector("#interest");
  const statusEl = document.querySelector("#form-status");
  const submitBtn = form.querySelector("[type='submit']");
  const submitLabel = submitBtn ? submitBtn.textContent : "Send enquiry";

  if (accessField && ACCESS_KEY) {
    accessField.value = ACCESS_KEY;
  }

  function interestTag(interest) {
    const value = (interest || "").toLowerCase();
    if (!value || value === "other") return "[General]";
    if (/tech support|computer|laptop|printer|scanner|wi-fi|wifi|network|backup|email|account/.test(value)) {
      return "[Tech support]";
    }
    return "[AI consult]";
  }

  function enquirySubject(name, interest) {
    const who = (name || "").trim() || "website visitor";
    return interestTag(interest) + " New avc5.com enquiry from " + who;
  }

  function syncSubject() {
    if (subjectField) subjectField.value = enquirySubject(nameField ? nameField.value : "", interestField ? interestField.value : "");
  }

  if (nameField) {
    nameField.addEventListener("input", syncSubject);
  }
  if (interestField) {
    interestField.addEventListener("change", syncSubject);
  }
  syncSubject();

  function fieldWrap(input) {
    return input.closest(".field") || input.parentElement;
  }

  function setFieldError(input, message) {
    const wrap = fieldWrap(input);
    const errorId = input.id + "-error";
    let errorEl = document.getElementById(errorId);
    if (!errorEl && wrap) {
      errorEl = document.createElement("p");
      errorEl.id = errorId;
      errorEl.className = "field-error";
      errorEl.setAttribute("role", "alert");
      wrap.appendChild(errorEl);
    }
    if (message) {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", errorId);
      if (errorEl) errorEl.textContent = message;
      if (wrap) wrap.classList.add("is-invalid");
    } else {
      input.removeAttribute("aria-invalid");
      if (input.getAttribute("aria-describedby") === errorId) {
        input.removeAttribute("aria-describedby");
      }
      if (errorEl) errorEl.textContent = "";
      if (wrap) wrap.classList.remove("is-invalid");
    }
  }

  function isEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function isPhone(value) {
    return /^[+]?[\d\s().-]{7,20}$/.test(value);
  }

  function validate() {
    const errors = [];
    const name = form.querySelector("#full-name");
    const email = form.querySelector("#email");
    const phone = form.querySelector("#phone");
    const interest = form.querySelector("#interest");
    const message = form.querySelector("#message");
    const consent = form.querySelector("#consent");

    const nameValue = name.value.trim();
    if (!nameValue) {
      setFieldError(name, "Enter your full name.");
      errors.push(name);
    } else {
      setFieldError(name, "");
    }

    const emailValue = email.value.trim();
    if (!emailValue) {
      setFieldError(email, "Enter your email.");
      errors.push(email);
    } else if (!isEmail(emailValue)) {
      setFieldError(email, "Enter a valid email.");
      errors.push(email);
    } else {
      setFieldError(email, "");
    }

    const phoneValue = phone.value.trim();
    if (phoneValue && !isPhone(phoneValue)) {
      setFieldError(phone, "Enter a valid phone number, or leave this blank.");
      errors.push(phone);
    } else {
      setFieldError(phone, "");
    }

    if (!interest.value) {
      setFieldError(interest, "Select an area of interest.");
      errors.push(interest);
    } else {
      setFieldError(interest, "");
    }

    if (!message.value.trim()) {
      setFieldError(message, "Enter a message.");
      errors.push(message);
    } else {
      setFieldError(message, "");
    }

    if (!consent.checked) {
      setFieldError(consent, "Please confirm you have read the privacy notice.");
      errors.push(consent);
    } else {
      setFieldError(consent, "");
    }

    return errors;
  }

  function showStatus(kind, message) {
    if (!statusEl) return;
    statusEl.hidden = false;
    statusEl.className = "form-status form-status-" + kind;
    statusEl.textContent = message;
    statusEl.setAttribute("role", kind === "error" ? "alert" : "status");
    statusEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function hideStatus() {
    if (!statusEl) return;
    statusEl.hidden = true;
    statusEl.textContent = "";
    statusEl.className = "form-status";
  }

  function setLoading(isLoading) {
    form.classList.toggle("is-loading", isLoading);
    form.setAttribute("aria-busy", isLoading ? "true" : "false");
    if (!submitBtn) return;
    submitBtn.disabled = isLoading;
    submitBtn.textContent = isLoading ? "Sending…" : submitLabel;
  }

  const interestParam = new URLSearchParams(location.search).get("interest");
  if (interestParam && interestField) {
    const match = Array.prototype.find.call(interestField.options, function (opt) {
      return opt.value === interestParam || opt.text === interestParam;
    });
    if (match) interestField.value = match.value || match.text;
    syncSubject();
  }

  ["#full-name", "#email", "#phone", "#interest", "#message", "#consent"].forEach(function (selector) {
    const input = form.querySelector(selector);
    if (!input) return;
    const eventName = input.tagName === "SELECT" || input.type === "checkbox" ? "change" : "input";
    input.addEventListener(eventName, function () {
      if (form.classList.contains("was-validated")) validate();
    });
  });

  form.setAttribute("novalidate", "novalidate");

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    form.classList.add("was-validated");
    hideStatus();
    syncSubject();

    const errors = validate();
    if (errors.length) {
      errors[0].focus();
      return;
    }

    const honeypot = form.querySelector("[name='botcheck']");
    if (honeypot && honeypot.checked) {
      form.reset();
      syncSubject();
      showStatus("success", SUCCESS_MESSAGE);
      return;
    }

    if (!ACCESS_KEY) {
      showStatus("error", ERROR_MESSAGE);
      if (submitBtn) submitBtn.textContent = "Try again";
      return;
    }

    const payload = {
      access_key: ACCESS_KEY,
      subject: enquirySubject(nameField.value, interestField ? interestField.value : ""),
      from_name: "avc5.com website",
      botcheck: false,
      name: form.querySelector("#full-name").value.trim(),
      email: form.querySelector("#email").value.trim(),
      company: form.querySelector("#company").value.trim(),
      phone: form.querySelector("#phone").value.trim(),
      interest: form.querySelector("#interest").value,
      message: form.querySelector("#message").value.trim()
    };

    setLoading(true);

    fetch(SUBMIT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify(payload)
    })
      .then(function (response) {
        return response.json().then(function (body) {
          return { ok: response.ok, body: body };
        });
      })
      .then(function (result) {
        setLoading(false);
        if (result.ok && result.body && result.body.success) {
          form.reset();
          if (accessField && ACCESS_KEY) accessField.value = ACCESS_KEY;
          syncSubject();
          form.classList.remove("was-validated");
          showStatus("success", SUCCESS_MESSAGE);
          if (submitBtn) submitBtn.textContent = submitLabel;
        } else {
          showStatus("error", ERROR_MESSAGE);
          if (submitBtn) submitBtn.textContent = "Try again";
        }
      })
      .catch(function () {
        setLoading(false);
        showStatus("error", ERROR_MESSAGE);
        if (submitBtn) submitBtn.textContent = "Try again";
      });
  });
})();
