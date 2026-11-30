# DROPX — SEO Audit Report & Search Engine Setup Guide

## 1. Automated SEO Validation Summary

Verified against the compiled production server (`NODE_ENV=production node server.ts`):

- **Unique Titles & Meta Descriptions**: 21 public English pages (`/` through `/blog` and all 10 `/blog/<slug>` guides) verified with unique `<title>` and `<meta name="description">` values and zero duplicates.
- **Bilingual International SEO (`en` + `hi`)**: `/hi` and `/hi/*` localized routes verified with `<html lang="hi">`, localized metadata, self-referencing `<link rel="canonical">`, and `hreflang="en"`, `hreflang="hi"`, and `hreflang="x-default"` link alternates.
- **Structured Data (JSON-LD)**: Verified valid parseable JSON-LD (`Organization`, `WebSite`, `WebPage`, `SoftwareApplication`, `BreadcrumbList`, `Article`, and `FAQPage`) with accurate pricing (`$0`) and zero fabricated ratings, reviews, or user counts.
- **Private Route Protection (`noindex`)**: Verified `/session/*` and `/history` return both `<meta name="robots" content="noindex, nofollow" />` and `X-Robots-Tag: noindex, nofollow` HTTP headers, and are excluded from `/sitemap.xml` and disallowed in `/robots.txt`.
- **HTTP Status & Redirect Hygiene**: Verified unknown routes return true HTTP `404` with `noindex, nofollow`, and trailing-slash URLs (`/send/`) issue `301` redirects to canonical paths (`/send`).
- **XML Sitemap & Robots.txt**: Verified `/sitemap.xml` outputs 42 bilingual `<url>` entries with `xhtml:link` alternates and `/robots.txt` allows public crawling while blocking `/session/`, `/history`, and `/api/`.
- **Contact Form & Core Web Vitals**: Verified `POST /api/contact` enforces honeypot, timing, input validation, and IP rate limiting; secondary routes are code-split via `React.lazy`, below-the-fold blog visuals use `loading="lazy"`, and optional analytics load during idle time without touching file metadata.

---

## 2. Google Search Console Setup (`https://search.google.com/search-console`)

> **Status**: Prepared for verification (not yet verified on your live domain).

1. Deploy DROPX to your custom HTTPS domain and set `APP_URL="https://your-domain.com"` in environment secrets.
2. In **Google Search Console**, add your property:
   - **Option A — DNS Verification (Recommended for Domain Properties)**: Add the TXT record provided by Google to your domain DNS settings.
   - **Option B — HTML Meta Tag Verification (URL Prefix Properties)**: Copy the `content="..."` token from Google's HTML tag option, set `GSC_SITE_VERIFICATION="<your-token>"` in your server environment, and restart the server. `server/seo.ts` automatically injects `<meta name="google-site-verification" content="..." />` into `<head>`.
3. Once verified, open **Sitemaps** in Google Search Console and submit:
   `https://your-domain.com/sitemap.xml`
4. Use **URL Inspection** to confirm `/`, `/send`, `/receive`, `/blog`, and `/hi` render cleanly, and verify `/session/TEST` shows `noindex` if inspected.
5. Validate structured data after deployment using Google's [Rich Results Test](https://search.google.com/test/rich-results) and [Schema Markup Validator](https://validator.schema.org/).

---

## 3. Bing Webmaster Tools & IndexNow (`https://www.bing.com/webmasters/` & `https://www.indexnow.org/`)

1. In **Bing Webmaster Tools**, add your site (you can import directly from Google Search Console once verified, or verify via HTML meta tag / DNS).
   - For HTML meta verification, set `BING_SITE_VERIFICATION="<your-msvalidate-code>"` in server environment variables; `server/seo.ts` automatically injects `<meta name="msvalidate.01" content="..." />`.
2. Submit `https://your-domain.com/sitemap.xml` under **Sitemaps**.
3. **IndexNow Setup**:
   - Generate an alphanumeric key (8–128 characters, e.g., via `openssl rand -hex 16`).
   - Set `INDEXNOW_KEY="<your-key>"` in server environment variables.
   - DROPX automatically serves `https://your-domain.com/<your-key>.txt` returning your key so you can notify IndexNow whenever you publish or update public guides.

---

## 4. Optional Privacy-Friendly Analytics

- To enable Google Analytics 4 without impacting transfer performance or privacy, set `VITE_GA_MEASUREMENT_ID="G-XXXXXXXXXX"`.
- Analytics initializes via `requestIdleCallback`, enforces `anonymize_ip: true`, never loads on `/session/*` routes, and never collects filenames, file sizes, passwords, or transfer codes.
