(function () {
  const cfg = window.AVC5_CONFIG || { contactEmail: "hello@avc5.com" };
  document.querySelectorAll("[data-contact-email]").forEach(function (el) {
    el.textContent = cfg.contactEmail;
    if (el.tagName === "A") el.setAttribute("href", "mailto:" + cfg.contactEmail);
  });
  document.querySelectorAll("[data-mailto]").forEach(function (el) {
    el.setAttribute("href", "mailto:" + cfg.contactEmail);
  });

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
  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const data = new FormData(form);
      const subject = encodeURIComponent("AVC5 consultation request from " + (data.get("name") || "website"));
      const body = encodeURIComponent(
        "Name: " + (data.get("name") || "") + "\n" +
        "Organisation: " + (data.get("org") || "") + "\n" +
        "Email: " + (data.get("email") || "") + "\n\n" +
        (data.get("message") || "")
      );
      window.location.href = "mailto:" + cfg.contactEmail + "?subject=" + subject + "&body=" + body;
    });
  }
})();
