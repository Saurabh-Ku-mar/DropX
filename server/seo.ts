import type {Request} from 'express';
import {BLOG_ARTICLES, BLOG_HERO_IMAGE} from '../src/data/blogArticles.ts';
import {PUBLIC_SEO_ROUTES} from '../src/data/seoRoutes.ts';

export interface ResolvedSeoHead {
  statusCode: number;
  title: string;
  description: string;
  canonicalUrl: string;
  robots: 'index, follow' | 'noindex, nofollow';
  lang: 'en' | 'hi';
  enUrl: string;
  hiUrl: string;
  ogType: 'website' | 'article';
  ogImage: string;
  jsonLdScripts: string[];
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function getSiteOrigin(req?: Request): string {
  const envUrl = process.env.APP_URL || process.env.VITE_APP_URL;
  if (envUrl && envUrl.trim() && !envUrl.includes('MY_APP_URL')) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  if (req) {
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || 'localhost:3000';
    return `${proto}://${host}`;
  }
  return 'http://localhost:3000';
}

export function normalizePathname(rawPath: string): string {
  const clean = rawPath.split('?')[0].split('#')[0];
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return clean || '/';
}

export function resolveSeoForPath(rawPath: string, origin: string): ResolvedSeoHead {
  const pathname = normalizePathname(rawPath);
  const isHindi = pathname === '/hi' || pathname.startsWith('/hi/');
  const basePath = isHindi ? normalizePathname(pathname.slice(3) || '/') : pathname;
  const lang: 'en' | 'hi' = isHindi ? 'hi' : 'en';

  const enUrl = `${origin}${basePath}`;
  const hiUrl = `${origin}${basePath === '/' ? '/hi' : `/hi${basePath}`}`;
  const canonicalUrl = isHindi ? hiUrl : enUrl;
  const ogImage = `${origin}${BLOG_HERO_IMAGE}`;

  // Private non-indexable routes
  if (basePath.startsWith('/session/') || basePath === '/session' || basePath === '/history') {
    return {
      statusCode: 200,
      title: basePath === '/history' ? 'Transfer History — DROPX' : 'Active P2P Session — DROPX',
      description: 'Private peer-to-peer transfer session on DROPX.',
      canonicalUrl,
      robots: 'noindex, nofollow',
      lang,
      enUrl,
      hiUrl,
      ogType: 'website',
      ogImage,
      jsonLdScripts: [],
    };
  }

  const orgSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'DROPX',
    url: origin,
    logo: `${origin}/icon.svg`,
    founder: {
      '@type': 'Person',
      name: 'Saurabh Kumar',
    },
  };

  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'DROPX',
    url: origin,
    inLanguage: lang,
  };

  // Blog article route
  if (basePath.startsWith('/blog/')) {
    const slug = basePath.slice('/blog/'.length);
    const article = BLOG_ARTICLES.find((a) => a.slug === slug);
    if (article) {
      const articleSchema = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: article.title,
        description: article.metaDescription,
        image: [ogImage],
        datePublished: article.publishedAt,
        dateModified: article.updatedAt,
        inLanguage: lang,
        author: {
          '@type': 'Person',
          name: 'Saurabh Kumar',
        },
        publisher: {
          '@type': 'Organization',
          name: 'DROPX',
          logo: {
            '@type': 'ImageObject',
            url: `${origin}/icon.svg`,
          },
        },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonicalUrl,
        },
      };

      const breadcrumbSchema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: enUrl.replace(basePath, '/'),
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Blog',
            item: `${origin}${isHindi ? '/hi/blog' : '/blog'}`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: article.title,
            item: canonicalUrl,
          },
        ],
      };

      const scripts = [articleSchema, breadcrumbSchema];
      if (article.faqs && article.faqs.length > 0) {
        scripts.push({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: article.faqs.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.answer,
            },
          })),
        } as never);
      }

      return {
        statusCode: 200,
        title: article.metaTitle,
        description: article.metaDescription,
        canonicalUrl,
        robots: 'index, follow',
        lang,
        enUrl,
        hiUrl,
        ogType: 'article',
        ogImage,
        jsonLdScripts: scripts.map((s) => JSON.stringify(s)),
      };
    }
  }

  // Standard public routes
  const matched = PUBLIC_SEO_ROUTES.find((r) => r.path === basePath);
  if (matched) {
    const title = lang === 'hi' ? matched.hiTitle : matched.title;
    const description = lang === 'hi' ? matched.hiDescription : matched.description;

    const webPageSchema = {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description,
      url: canonicalUrl,
      inLanguage: lang,
    };

    const scripts: unknown[] = [orgSchema, websiteSchema, webPageSchema];

    if (basePath === '/') {
      scripts.push({
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'DROPX',
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Android, iOS, Windows, macOS, Linux',
        description,
        url: origin,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      });
    } else {
      scripts.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: lang === 'hi' ? 'होम' : 'Home',
            item: isHindi ? `${origin}/hi` : `${origin}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: lang === 'hi' ? matched.hiBreadcrumbLabel : matched.breadcrumbLabel,
            item: canonicalUrl,
          },
        ],
      });
    }

    return {
      statusCode: 200,
      title,
      description,
      canonicalUrl,
      robots: matched.robots,
      lang,
      enUrl,
      hiUrl,
      ogType: 'website',
      ogImage,
      jsonLdScripts: scripts.map((s) => JSON.stringify(s)),
    };
  }

  // 404 Unknown Route
  return {
    statusCode: 404,
    title: 'Page Not Found (404) — DROPX',
    description: 'The page you requested could not be found on DROPX.',
    canonicalUrl,
    robots: 'noindex, nofollow',
    lang,
    enUrl,
    hiUrl,
    ogType: 'website',
    ogImage,
    jsonLdScripts: [],
  };
}

export function injectSeoIntoHtml(html: string, seo: ResolvedSeoHead): string {
  const gscCode = process.env.GSC_SITE_VERIFICATION?.trim();
  const bingCode = process.env.BING_SITE_VERIFICATION?.trim();

  const extraHeadTags = [
    `<meta name="robots" content="${seo.robots}" />`,
    `<link rel="canonical" href="${escapeAttr(seo.canonicalUrl)}" />`,
    seo.robots === 'index, follow'
      ? `<link rel="alternate" hreflang="en" href="${escapeAttr(seo.enUrl)}" />`
      : '',
    seo.robots === 'index, follow'
      ? `<link rel="alternate" hreflang="hi" href="${escapeAttr(seo.hiUrl)}" />`
      : '',
    seo.robots === 'index, follow'
      ? `<link rel="alternate" hreflang="x-default" href="${escapeAttr(seo.enUrl)}" />`
      : '',
    `<meta property="og:url" content="${escapeAttr(seo.canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeAttr(seo.ogImage)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(seo.ogImage)}" />`,
    gscCode ? `<meta name="google-site-verification" content="${escapeAttr(gscCode)}" />` : '',
    bingCode ? `<meta name="msvalidate.01" content="${escapeAttr(bingCode)}" />` : '',
    ...seo.jsonLdScripts.map((json) => `<script type="application/ld+json">${json}</script>`),
  ]
    .filter(Boolean)
    .join('\n    ');

  let out = html
    .replace(/<html lang="[^"]*"/, `<html lang="${seo.lang}"`)
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(seo.title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${escapeAttr(seo.description)}" />`
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:type" content="${seo.ogType}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${escapeAttr(seo.title)}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${escapeAttr(seo.description)}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${escapeAttr(seo.title)}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${escapeAttr(seo.description)}" />`
    )
    // Remove static placeholder JSON-LD from index.html so route-specific JSON-LD replaces it cleanly
    .replace(/<!-- Schema\.org Structured Data -->[\s\S]*?<\/script>/i, '');

  out = out.replace('</head>', `    ${extraHeadTags}\n  </head>`);
  return out;
}

export function generateRobotsTxt(origin: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /session/',
    'Disallow: /hi/session/',
    'Disallow: /history',
    'Disallow: /hi/history',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

export function generateSitemapXml(origin: string): string {
  const today = new Date().toISOString().slice(0, 10);
  const urlEntries: string[] = [];

  for (const route of PUBLIC_SEO_ROUTES) {
    if (route.robots !== 'index, follow') continue;
    const enLoc = `${origin}${route.path}`;
    const hiLoc = `${origin}${route.path === '/' ? '/hi' : `/hi${route.path}`}`;
    const priority = route.path === '/' ? '1.0' : route.path === '/send' || route.path === '/receive' ? '0.9' : '0.8';
    const changefreq = route.path === '/' || route.path === '/blog' ? 'weekly' : 'monthly';

    for (const loc of [enLoc, hiLoc]) {
      urlEntries.push(`  <url>
    <loc>${escapeAttr(loc)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
    <xhtml:link rel="alternate" hreflang="en" href="${escapeAttr(enLoc)}" />
    <xhtml:link rel="alternate" hreflang="hi" href="${escapeAttr(hiLoc)}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeAttr(enLoc)}" />
  </url>`);
    }
  }

  for (const article of BLOG_ARTICLES) {
    const enLoc = `${origin}/blog/${article.slug}`;
    const hiLoc = `${origin}/hi/blog/${article.slug}`;
    for (const loc of [enLoc, hiLoc]) {
      urlEntries.push(`  <url>
    <loc>${escapeAttr(loc)}</loc>
    <lastmod>${article.updatedAt}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
    <xhtml:link rel="alternate" hreflang="en" href="${escapeAttr(enLoc)}" />
    <xhtml:link rel="alternate" hreflang="hi" href="${escapeAttr(hiLoc)}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeAttr(enLoc)}" />
  </url>`);
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urlEntries.join('\n')}
</urlset>`;
}
