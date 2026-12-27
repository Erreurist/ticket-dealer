import { build } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDir = path.dirname(fileURLToPath(import.meta.url));
const scriptsDir = path.join(projectDir, 'scripts');
const distDir = path.join(projectDir, 'dist');

// npm run build
// npm run build -- norway
// npm run build -- norway/cable
// npm run build -- usa/amnh && pbcopy < dist/amnh.user.js
const filter = process.argv.slice(2).join('/');

function directories(dir) {
    return fs.readdirSync(dir, { withFileTypes: true })
        .filter(item =>
            item.isDirectory() &&
            !item.name.startsWith('.') &&
            !item.name.startsWith('_')          // ← 跳过 _shared
        )
        .map(item => item.name)
        .filter(name => name !== 'node_modules' && name !== 'dist')
        .sort();
}

function findSites() {
    const sites = [];
    for (const country of directories(scriptsDir)) {
        const countryDir = path.join(scriptsDir, country);
        if (fs.existsSync(path.join(countryDir, 'vite.config.ts'))) {
            throw new Error(`scripts/${country} 仍是旧结构，请将配置和入口移到对应的网站子目录。`);
        }
        for (const site of directories(countryDir)) {
            const id = `${country}/${site}`;
            if (filter && filter !== country && filter !== id) continue;

            const root = path.join(countryDir, site);
            const configFile = path.join(root, 'vite.config.ts');
            if (!fs.existsSync(configFile)) {
                throw new Error(`缺少 scripts/${id}/vite.config.ts，请检查目录和文件名。`);
            }
            sites.push({ id, country, site, root, configFile });
        }
    }
    if (!sites.length) throw new Error(`没有匹配的站点，请检查 scripts 目录或参数 ${filter}`);
    return sites;
}

async function buildAll() {
    const sites = findSites();
    const outputs = new Map();

    for (const { id, country, root, configFile } of sites) {
        console.log(`\n正在构建 ${id}`);
        const result = await build({
            root,
            configFile,
            build: { outDir: distDir, emptyOutDir: false, write: false },
        });

        for (const bundle of [result].flat()) {
            for (const file of bundle.output) {
                const name = file.fileName;
                if (path.basename(name) !== name || name === '..' || name === '.') {
                    throw new Error(`${id} 的产物 ${name} 必须是纯文件名，不能带目录。`);
                }
                const relativePath = `${country}/${name}`;   // ← 关键：按 country 分子目录
                const key = relativePath.toLowerCase();
                if (outputs.has(key)) {
                    throw new Error(`${outputs.get(key).id} 和 ${id} 输出同名文件 ${relativePath}，请修改 fileName。`);
                }
                const content = file.type === 'chunk' ? file.code : file.source;
                outputs.set(key, { id, relativePath, content });
            }
        }
    }

    fs.mkdirSync(distDir, { recursive: true });
    for (const { id, relativePath, content } of outputs.values()) {
        const outFile = path.join(distDir, relativePath);
        fs.mkdirSync(path.dirname(outFile), { recursive: true });   // ← 建子目录
        fs.writeFileSync(outFile, content);
        console.log(`${id} → dist/${relativePath}`);
    }
    console.log(`完成，共构建 ${sites.length} 个站点。`);
}

buildAll().catch(error => {
    console.error('构建失败', error);
    process.exitCode = 1;
});