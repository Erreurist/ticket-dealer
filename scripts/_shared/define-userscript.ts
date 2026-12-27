import { defineConfig } from 'vite';
import monkey from 'vite-plugin-monkey';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const GITHUB_PAGES_BASE = 'https://erreurist.github.io/ticket-dealer';
const NAMESPACE = 'https://github.com/erreurist/ticket-dealer';

export interface UserscriptSiteOptions {
    name: string;
    match: string[];
    /** 相对 site 目录的入口文件；不传则自动找 site 目录下唯一的 .ts */
    entry?: string;
    /** 默认 ['none']，需要 GM_* 的脚本自己传 */
    grant?: string[];
    /** 固定传 import.meta.url，用于推导当前站点目录 */
    callerUrl: string;
}

export function defineUserscript(opts: UserscriptSiteOptions) {
    const configFile = fileURLToPath(opts.callerUrl);
    const siteDir = path.dirname(configFile);        // scripts/<country>/<site>
    const site = path.basename(siteDir);             // <site>
    const countryDir = path.dirname(siteDir);        // scripts/<country>
    const country = path.basename(countryDir);       // <country>

    if (!site || !country || country === 'scripts') {
        throw new Error(`无法从 ${configFile} 推导 country/site，请检查目录结构 scripts/<country>/<site>/vite.config.ts`);
    }

    const entry = opts.entry ?? findEntry(siteDir);
    const slug = `${country}-${site}`;               // usa-amnh / norway-cable ...
    const url = `${GITHUB_PAGES_BASE}/${country}/${slug}.user.js`;

    return defineConfig({
        plugins: [
            monkey({
                entry,
                userscript: {
                    name: opts.name,
                    namespace: NAMESPACE,
                    match: opts.match,
                    grant: opts.grant ?? ['none'],
                    updateURL: url,
                    downloadURL: url,
                },
                build: {
                    fileName: `${slug}.user.js`,
                },
            }),
        ],
    });
}

function findEntry(siteDir: string): string {
    const files = fs.readdirSync(siteDir).filter(
        f => f.endsWith('.ts') && f !== 'vite.config.ts' && !f.startsWith('.')
    );
    if (files.length === 1) return files[0];
    throw new Error(
        `在 ${siteDir} 中找到 ${files.length} 个入口 .ts: ${files.join(', ')}，请在 defineUserscript 里显式传 entry`
    );
}