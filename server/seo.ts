import type {Request} from 'express';
import {BLOG_ARTICLES} from '../src/data/blogArticles.ts';
import {SEO_LANDING_PAGES, type LandingSlug} from '../src/data/landingPages.ts';
import {
  HOME_FAQS_EN,
  HOME_FAQS_HI,
  OG_IMAGE_ALT_EN,
  OG_IMAGE_ALT_HI,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_PATH,
  OG_IMAGE_WIDTH,
  PRIVATE_NOINDEX_PREFIXES,
  PUBLIC_SEO_ROUTES,
  SITE_DEFAULT_ORIGIN,
} from '../src/data/seoRoutes.ts';

export interface ResolvedSeoHead {
  statusCode: number;
  title: string;
  description: string;
  keywords: string;
  canonicalUrl: string;
  robots: 'index, follow' | 'noindex, nofollow';
  lang: 'en' | 'hi';
  enUrl: string;
  hiUrl: string;
  ogType: 'website' | 'article';
  ogImage: string;
  ogImageAlt: string;
  jsonLdScripts: string[];
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeJsonForScript(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

export function getSiteOrigin(req?: Request): string {
  const envUrl = process.env.APP_URL || process.env.VITE_APP_URL;
  if (envUrl && envUrl.trim() && !envUrl.includes('MY_APP_URL')) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  if (req) {
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host');
    if (host) {
      return `${proto}://${host}`;
    }
  }
  return SITE_DEFAULT_ORIGIN;
}

export function normalizePathname(rawPath: string): string {
  const clean = rawPath.split('?')[0].split('#')[0];
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return clean || '/';
}

function isPrivatePath(basePath: string): boolean {
  return PRIVATE_NOINDEX_PREFIXES.some(
    (prefix) => basePath === prefix || basePath.startsWith(`${prefix}/`)
  );
}

export function resolveSeoForPath(rawPath: string, origin: string): ResolvedSeoHead {
  const pathname = normalizePathname(rawPath);
  const isHindi = pathname === '/hi' || pathname.startsWith('/hi/');
  const basePath = isHindi ? normalizePathname(pathname.slice(3) || '/') : pathname;
  const lang: 'en' | 'hi' = isHindi ? 'hi' : 'en';

  const enUrl = `${origin}${basePath}`;
  const hiUrl = `${origin}${basePath === '/' ? '/hi' : `/hi${basePath}`}`;
  const canonicalUrl = isHindi ? hiUrl : enUrl;
  const ogImage = `${origin}${OG_IMAGE_PATH}`;
  const ogImageAlt = lang === 'hi' ? OG_IMAGE_ALT_HI : OG_IMAGE_ALT_EN;

  // Utility offline screen (HTTP 200, noindex, excluded from sitemap)
  if (basePath === '/offline') {
    return {
      statusCode: 200,
      title: lang === 'hi' ? 'ऑफ़लाइन स्थिति — DropX' : 'Offline Status — DropX',
      description:
        lang === 'hi'
          ? 'अभी इंटरनेट उपलब्ध नहीं है। PDF टूल्स आपके डिवाइस पर लोकल चलते हैं।'
          : 'Offline status screen showing which DropX tools work without internet.',
      keywords: '',
      canonicalUrl,
      robots: 'noindex, nofollow',
      lang,
      enUrl,
      hiUrl,
      ogType: 'website',
      ogImage,
      ogImageAlt,
      jsonLdScripts: [],
    };
  }

  // Private non-indexable routes
  if (isPrivatePath(basePath)) {
    return {
      statusCode: 200,
      title:
        basePath === '/history'
          ? 'Transfer History — DropX'
          : basePath.startsWith('/operator')
            ? 'CSC Operator Dashboard — DropX'
            : basePath.startsWith('/customer')
              ? 'Customer Dashboard — DropX'
              : basePath.startsWith('/upi/admin')
                ? 'DropX UPI Super-Admin Console — DropX'
                : basePath.startsWith('/upi/dashboard')
                  ? 'DropX UPI CSC Dashboard — DropX'
                  : basePath.startsWith('/upi')
                    ? 'DropX UPI Payments — DropX'
                    : 'Active P2P Session — DropX',
      description: 'Private workspace on DropX.',
      keywords: '',
      canonicalUrl,
      robots: 'noindex, nofollow',
      lang,
      enUrl,
      hiUrl,
      ogType: 'website',
      ogImage,
      ogImageAlt,
      jsonLdScripts: [],
    };
  }

  const orgSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'DropX',
    alternateName: 'DROPX',
    url: origin,
    logo: {
      '@type': 'ImageObject',
      url: `${origin}/pwa-512x512.png`,
      width: 512,
      height: 512,
    },
    founder: {
      '@type': 'Person',
      name: 'Saurabh Kumar',
    },
  };

  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'DropX',
    alternateName: 'DropX File Transfer',
    url: origin,
    inLanguage: ['en', 'hi'],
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
        keywords: article.keywords.join(', '),
        author: {
          '@type': 'Person',
          name: 'Saurabh Kumar',
        },
        publisher: {
          '@type': 'Organization',
          name: 'DropX',
          logo: {
            '@type': 'ImageObject',
            url: `${origin}/pwa-512x512.png`,
            width: 512,
            height: 512,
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
            name: lang === 'hi' ? 'होम' : 'Home',
            item: isHindi ? `${origin}/hi` : `${origin}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: lang === 'hi' ? 'ब्लॉग' : 'Blog',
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

      const scripts: unknown[] = [orgSchema, articleSchema, breadcrumbSchema];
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
        });
      }

      return {
        statusCode: 200,
        title: article.metaTitle,
        description: article.metaDescription,
        keywords: article.keywords.join(', '),
        canonicalUrl,
        robots: 'index, follow',
        lang,
        enUrl,
        hiUrl,
        ogType: 'article',
        ogImage,
        ogImageAlt: article.title,
        jsonLdScripts: scripts.map(escapeJsonForScript),
      };
    }
  }

  // Standard public routes
  const matched = PUBLIC_SEO_ROUTES.find((r) => r.path === basePath);
  if (matched) {
    const title = lang === 'hi' ? matched.hiTitle : matched.title;
    const description = lang === 'hi' ? matched.hiDescription : matched.description;
    const keywords = lang === 'hi' ? matched.hiKeywords : matched.keywords;

    const webPageSchema = {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description,
      url: canonicalUrl,
      inLanguage: lang,
      isPartOf: {
        '@type': 'WebSite',
        name: 'DropX',
        url: origin,
      },
    };

    const scripts: unknown[] = [orgSchema, websiteSchema, webPageSchema];

    if (basePath === '/') {
      const homeFaqs = lang === 'hi' ? HOME_FAQS_HI : HOME_FAQS_EN;
      scripts.push(
        {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: 'DropX',
          alternateName: 'DropX File Transfer',
          applicationCategory: 'UtilitiesApplication',
          browserRequirements: 'Requires a modern web browser with WebRTC support.',
          operatingSystem: 'Android, iOS, Windows, macOS, Linux',
          url: canonicalUrl,
          description,
          image: ogImage,
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'DropX',
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'Android, iOS, Windows, macOS, Linux',
          description,
          url: origin,
          image: ogImage,
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: homeFaqs.map((faq) => ({
            '@type': 'Question',
            name: faq.q,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.a,
            },
          })),
        }
      );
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

      const landingSlug = basePath.slice(1) as LandingSlug;
      const landing = SEO_LANDING_PAGES[landingSlug];
      if (landing) {
        const landingFaqs = lang === 'hi' ? landing.hi.faqs : landing.en.faqs;
        if (landingFaqs.length > 0) {
          scripts.push({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: landingFaqs.map((faq) => ({
              '@type': 'Question',
              name: faq.q,
              acceptedAnswer: {
                '@type': 'Answer',
                text: faq.a,
              },
            })),
          });
        }
      }
    }

    return {
      statusCode: 200,
      title,
      description,
      keywords,
      canonicalUrl,
      robots: matched.robots,
      lang,
      enUrl,
      hiUrl,
      ogType: matched.ogType || 'website',
      ogImage,
      ogImageAlt,
      jsonLdScripts: scripts.map(escapeJsonForScript),
    };
  }

  // 404 Unknown Route
  return {
    statusCode: 404,
    title: 'Page Not Found (404) — DropX',
    description: 'The page you requested could not be found on DropX.',
    keywords: '',
    canonicalUrl,
    robots: 'noindex, nofollow',
    lang,
    enUrl,
    hiUrl,
    ogType: 'website',
    ogImage,
    ogImageAlt,
    jsonLdScripts: [],
  };
}

export function injectSeoIntoHtml(html: string, seo: ResolvedSeoHead): string {
  const gscCode = (process.env.GSC_SITE_VERIFICATION || process.env.VITE_GSC_SITE_VERIFICATION)?.trim();
  const bingCode = process.env.BING_SITE_VERIFICATION?.trim();

  const ogLocale = seo.lang === 'hi' ? 'hi_IN' : 'en_US';
  const ogLocaleAlt = seo.lang === 'hi' ? 'en_US' : 'hi_IN';

  // Strip static fallback tags that are dynamically replaced per route so we never emit duplicates
  let out = html
    .replace(/<html lang="[^"]*"/, `<html lang="${seo.lang}"`)
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(seo.title)}</title>`)
    .replace(/\s*<meta\s+name="description"\s+content="[^"]*"\s*\/?>/gi, '')
    .replace(/\s*<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/gi, '')
    .replace(/\s*<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/gi, '')
    .replace(/\s*<meta\s+name="googlebot"\s+content="[^"]*"\s*\/?>/gi, '')
    .replace(/\s*<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/gi, '')
    .replace(/\s*<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/?>/gi, '')
    .replace(/\s*<meta\s+property="og:(?:type|url|title|description|image|image:width|image:height|image:type|image:alt|locale|locale:alternate)"\s+content="[^"]*"\s*\/?>/gi, '')
    .replace(/\s*<meta\s+name="twitter:(?:title|description|image|image:alt)"\s+content="[^"]*"\s*\/?>/gi, '')
    .replace(/\s*<!-- Schema\.org Structured Data -->[\s\S]*?<\/script>/gi, '')
    .replace(/\s*<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, '');

  const extraHeadTags = [
    `<meta name="description" content="${escapeAttr(seo.description)}" />`,
    seo.keywords ? `<meta name="keywords" content="${escapeAttr(seo.keywords)}" />` : '',
    `<meta name="robots" content="${seo.robots}" />`,
    `<meta name="googlebot" content="${seo.robots}" />`,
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
    `<meta property="og:type" content="${seo.ogType}" />`,
    `<meta property="og:locale" content="${ogLocale}" />`,
    seo.robots === 'index, follow'
      ? `<meta property="og:locale:alternate" content="${ogLocaleAlt}" />`
      : '',
    `<meta property="og:url" content="${escapeAttr(seo.canonicalUrl)}" />`,
    `<meta property="og:title" content="${escapeAttr(seo.title)}" />`,
    `<meta property="og:description" content="${escapeAttr(seo.description)}" />`,
    `<meta property="og:image" content="${escapeAttr(seo.ogImage)}" />`,
    `<meta property="og:image:type" content="image/jpeg" />`,
    `<meta property="og:image:width" content="${OG_IMAGE_WIDTH}" />`,
    `<meta property="og:image:height" content="${OG_IMAGE_HEIGHT}" />`,
    `<meta property="og:image:alt" content="${escapeAttr(seo.ogImageAlt)}" />`,
    `<meta name="twitter:title" content="${escapeAttr(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(seo.description)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(seo.ogImage)}" />`,
    `<meta name="twitter:image:alt" content="${escapeAttr(seo.ogImageAlt)}" />`,
    gscCode ? `<meta name="google-site-verification" content="${escapeAttr(gscCode)}" />` : '',
    bingCode ? `<meta name="msvalidate.01" content="${escapeAttr(bingCode)}" />` : '',
    ...seo.jsonLdScripts.map((json) => `<script type="application/ld+json">${json}</script>`),
  ]
    .filter(Boolean)
    .join('\n    ');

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
    'Disallow: /operator',
    'Disallow: /hi/operator',
    'Disallow: /customer',
    'Disallow: /hi/customer',
    'Disallow: /upi/dashboard',
    'Disallow: /hi/upi/dashboard',
    'Disallow: /upi/admin',
    'Disallow: /hi/upi/admin',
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
    const priority =
      route.path === '/'
        ? '1.0'
        : route.path === '/send' || route.path === '/receive'
          ? '0.9'
          : route.path === '/csc' || route.path === '/documents' || route.path === '/print'
            ? '0.85'
            : '0.8';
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
