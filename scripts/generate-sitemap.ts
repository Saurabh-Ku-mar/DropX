import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
import {BLOG_ARTICLES} from '../src/data/blogArticles.ts';
import {PUBLIC_SEO_ROUTES} from '../src/data/seoRoutes.ts';
import {generateSitemapXml} from '../server/seo.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

function resolveOrigin(): string {
  const originArg = process.argv.find((arg) => arg.startsWith('--origin='));
  if (originArg) {
    return originArg.slice('--origin='.length).trim().replace(/\/+$/, '');
  }
  const envOrigin = process.env.APP_URL || process.env.VITE_APP_URL;
  if (envOrigin && envOrigin.trim() && !envOrigin.includes('MY_APP_URL')) {
    return envOrigin.trim().replace(/\/+$/, '');
  }
  return 'https://dropx.app';
}

function main() {
  const origin = resolveOrigin();
  const xml = generateSitemapXml(origin);

  // Validate generated sitemap integrity before writing
  if (!xml.includes('<urlset') || !xml.includes('</urlset>')) {
    throw new Error('Generated sitemap XML is malformed.');
  }
  if (xml.includes('/session/') || xml.includes('/history')) {
    throw new Error('Private noindex routes leaked into sitemap.xml.');
  }

  const indexableRoutes = PUBLIC_SEO_ROUTES.filter((r) => r.robots === 'index, follow');
  const expectedUrlCount = (indexableRoutes.length + BLOG_ARTICLES.length) * 2;
  const actualUrlCount = (xml.match(/<url>/g) || []).length;
  if (actualUrlCount !== expectedUrlCount) {
    throw new Error(`Expected ${expectedUrlCount} <url> entries, generated ${actualUrlCount}.`);
  }

  const publicOut = path.join(ROOT_DIR, 'public', 'sitemap.xml');
  fs.mkdirSync(path.dirname(publicOut), {recursive: true});
  fs.writeFileSync(publicOut, `${xml}\n`, 'utf-8');

  const distDir = path.join(ROOT_DIR, 'dist');
  if (fs.existsSync(distDir)) {
    fs.writeFileSync(path.join(distDir, 'sitemap.xml'), `${xml}\n`, 'utf-8');
  }

  console.log(
    `Generated public/sitemap.xml (${actualUrlCount} localized URLs from ${indexableRoutes.length} public routes and ${BLOG_ARTICLES.length} blog articles) for ${origin}`
  );
}

main();
