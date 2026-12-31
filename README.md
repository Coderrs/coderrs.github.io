# AVC5 — avc5.com

Static GitHub Pages site for A. V. Consulting and Services Pty Ltd.

- Custom domain: `CNAME` contains `avc5.com`
- Enquiry form: Web3Forms. The public access key lives in `js/config.js` as `WEB3FORMS_ACCESS_KEY`. The contact form hidden field carries the same public key so submissions still work without JavaScript.
- No build step. GitHub Pages can publish from the repository root.

## Local preview

```bash
python3 -m http.server 8000
```

Then open `http://127.0.0.1:8000`.
