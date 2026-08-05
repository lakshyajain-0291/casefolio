import fs from 'node:fs';
import path from 'node:path';
import type { HtmlTagDescriptor, Plugin } from 'vite';
import { mergeContentFiles } from '../shared/content/mergeGithub';

const PROFILE_ID = 'virtual:casefolio-profile';

interface ContentForHead {
  profile: { name: string; role: string; institution: string; graduationYear: number; resume: string; summary: string };
  education?: { degree: string }[];
  meta?: { title?: string; description?: string; socialDescription?: string; url?: string; image?: string; imageAlt?: string };
}

/**
 * Personal content lives in content/ (or content/<VITE_CONTENT>, for example
 * the demo persona). This plugin:
 * - serves /data/portfolio.json from it in development and writes it into the
 *   build, so the site's runtime fetch is unchanged. When github.json (from
 *   scripts/sync-github.mjs) sits next to it, it is merged in first, under
 *   anything written by hand in portfolio.json's `github` block;
 * - provides `virtual:casefolio-profile`, the few profile fields painted
 *   before the JSON arrives;
 * - writes the <title>, description and link-preview tags into index.html;
 * - with no `profile.resume`, publishes content/resume.pdf (if present) as
 *   resume.pdf. With neither, the editions show no resume link.
 */
export function contentPlugin(root: string, which: string | undefined): Plugin {
  const dir = path.resolve(root, 'content', which && which !== 'default' ? which : '.');
  const file = path.join(dir, 'portfolio.json');
  const githubFile = path.join(dir, 'github.json');
  const resumeFile = path.join(dir, 'resume.pdf');
  let base = '/';
  const read = () => {
    if (!fs.existsSync(file)) throw new Error(`content: ${path.relative(root, file)} not found`);
    const synced = fs.existsSync(githubFile) ? fs.readFileSync(githubFile, 'utf8') : null;
    let text: string;
    try {
      text = mergeContentFiles(fs.readFileSync(file, 'utf8'), synced);
    } catch (e) {
      throw new Error(`content: could not read ${path.relative(root, synced ? githubFile : file)}: ${(e as Error).message}`);
    }
    // No resume named in the profile: use content/resume.pdf if there is one, else show none.
    const json = JSON.parse(text) as ContentForHead;
    if (!json.profile.resume && fs.existsSync(resumeFile)) {
      json.profile.resume = `${base}resume.pdf`;
      return JSON.stringify(json, null, 2);
    }
    return text;
  };
  const content = (): ContentForHead => JSON.parse(read());

  return {
    name: 'casefolio-content',
    configResolved(config) {
      base = config.base;
    },
    resolveId(id) {
      return id === PROFILE_ID ? '\0' + PROFILE_ID : undefined;
    },
    load(id) {
      if (id !== '\0' + PROFILE_ID) return undefined;
      this.addWatchFile(file);
      const { profile: p, meta, education } = content();
      // Still the demo persona? (content/example/ ships with the template.) Drives the development banner.
      const exampleFile = path.resolve(root, 'content', 'example', 'portfolio.json');
      const exampleName = fs.existsSync(exampleFile) ? (JSON.parse(fs.readFileSync(exampleFile, 'utf8')) as ContentForHead).profile.name : null;
      const profile = {
        name: p.name,
        role: p.role,
        institution: p.institution,
        graduationYear: p.graduationYear,
        resumeUrl: p.resume,
        title: meta?.title || `${p.name}: ${p.role}`,
        isExample: p.name === exampleName,
        // Short form for one-line spots: "B.Tech Computer Science and Engineering" -> "B.Tech CSE".
        degree: (education?.[0]?.degree ?? '').replace('Computer Science and Engineering', 'CSE'),
      };
      return `export const PROFILE = ${JSON.stringify(profile)};`;
    },
    transformIndexHtml() {
      const { profile: p, meta = {} } = content();
      const title = meta.title || `${p.name}: ${p.role}`;
      const description = meta.description || p.summary;
      const social = meta.socialDescription || description;
      const tag = (t: string, attrs: Record<string, string>): HtmlTagDescriptor => ({ tag: t, attrs, injectTo: 'head' });
      const tags: HtmlTagDescriptor[] = [
        { tag: 'title', children: title, injectTo: 'head' },
        tag('meta', { name: 'description', content: description }),
        tag('meta', { name: 'author', content: p.name }),
        tag('meta', { property: 'og:site_name', content: p.name }),
        tag('meta', { property: 'og:title', content: title }),
        tag('meta', { property: 'og:description', content: social }),
        tag('meta', { property: 'og:type', content: 'website' }),
      ];
      if (meta.url) {
        tags.push(tag('link', { rel: 'canonical', href: meta.url }), tag('meta', { property: 'og:url', content: meta.url }));
      }
      if (meta.image) {
        tags.push(
          tag('meta', { property: 'og:image', content: meta.image }),
          tag('meta', { property: 'og:image:width', content: '1200' }),
          tag('meta', { property: 'og:image:height', content: '630' }),
          tag('meta', { property: 'og:image:alt', content: meta.imageAlt || title }),
          tag('meta', { name: 'twitter:card', content: 'summary_large_image' }),
          tag('meta', { name: 'twitter:image', content: meta.image }),
        );
      }
      return tags;
    },
    configureServer(server) {
      server.watcher.add([file, githubFile, resumeFile]);
      // Matched with and without the base path, which these middlewares see unstripped.
      const at = (url: string | undefined, file: string) => {
        const p = (url ?? '').split('?')[0];
        return p === `/${file}` || p === `${base}${file}`;
      };
      server.middlewares.use((req, res, next) => {
        if (at(req.url, 'data/portfolio.json')) {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-cache');
          return res.end(read());
        }
        if (at(req.url, 'resume.pdf') && fs.existsSync(resumeFile)) {
          res.setHeader('Content-Type', 'application/pdf');
          return res.end(fs.readFileSync(resumeFile));
        }
        next();
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'data/portfolio.json', source: read() });
      if (fs.existsSync(resumeFile)) this.emitFile({ type: 'asset', fileName: 'resume.pdf', source: fs.readFileSync(resumeFile) });
    },
  };
}
