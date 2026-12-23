import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
import {BLOG_ARTICLES} from '../src/data/blogArticles.ts';
import {PRIVATE_NOINDEX_PREFIXES, PUBLIC_SEO_ROUTES, SITE_DEFAULT_ORIGIN} from '../src/data/seoRoutes.ts';
import {generateRobotsTxt, generateSitemapXml} from '../server/seo.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

function resolveOrigin(): string {
  const originArg = process.argv.find((arg) => arg.startsWith('--origin='));
  if (originArg) {
    return originArg.slice('--origin='.length).trim().replace(/\/+$/, '');
  }
  const envOrigin = process.env.VITE_APP_URL || process.env.APP_URL;
  if (envOrigin && envOrigin.trim()) {
    const cleaned = envOrigin.trim().replace(/\/+$/, '');
    const isPreviewHost =
      cleaned.includes('MY_APP_URL') ||
      cleaned.includes('localhost') ||
      cleaned.includes('127.0.0.1') ||
      cleaned.includes('.run.app');
    if (!isPreviewHost) {
      return cleaned;
    }
  }
  return SITE_DEFAULT_ORIGIN;
}

function main() {
  const origin = resolveOrigin();
  const xml = generateSitemapXml(origin);
  const robotsTxt = generateRobotsTxt(origin);

  // Validate generated sitemap integrity before writing
  if (!xml.includes('<urlset') || !xml.includes('</urlset>')) {
    throw new Error('Generated sitemap XML is malformed.');
  }
  for (const prefix of PRIVATE_NOINDEX_PREFIXES) {
    if (xml.includes(`${prefix}/`) || xml.includes(`${prefix}<`)) {
      throw new Error(`Private noindex route (${prefix}) leaked into sitemap.xml.`);
    }
  }
  if (xml.includes('/api/')) {
    throw new Error('API path leaked into sitemap.xml.');
  }

  const indexableRoutes = PUBLIC_SEO_ROUTES.filter((r) => r.robots === 'index, follow');
  const expectedUrlCount = (indexableRoutes.length + BLOG_ARTICLES.length) * 2;
  const actualUrlCount = (xml.match(/<url>/g) || []).length;
  if (actualUrlCount !== expectedUrlCount) {
    throw new Error(`Expected ${expectedUrlCount} <url> entries, generated ${actualUrlCount}.`);
  }

  const publicDir = path.join(ROOT_DIR, 'public');
  fs.mkdirSync(publicDir, {recursive: true});
  fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), `${xml}\n`, 'utf-8');
  fs.writeFileSync(path.join(publicDir, 'robots.txt'), robotsTxt, 'utf-8');

  const distDir = path.join(ROOT_DIR, 'dist');
  if (fs.existsSync(distDir)) {
    fs.writeFileSync(path.join(distDir, 'sitemap.xml'), `${xml}\n`, 'utf-8');
    fs.writeFileSync(path.join(distDir, 'robots.txt'), robotsTxt, 'utf-8');
  }

  console.log(
    `Generated public/sitemap.xml (${actualUrlCount} localized URLs from ${indexableRoutes.length} public routes and ${BLOG_ARTICLES.length} blog articles) and public/robots.txt for ${origin}`
  );
}

main();
