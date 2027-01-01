// 安装自检：先看仓库能不能装得上，再谈构建
// 1. git 依赖必须钉到具体 commit，不能是 #develop 这种浮动分支
// 2. package-lock.json 根部的 spec 要和 package.json 完全一致，否则 npm ci 直接报错
// 3. lock 里的 resolved 不能是 git+ssh，否则 CI 没有 SSH 密钥克隆不下来
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const lockPath = path.join(root, 'package-lock.json');
const deps = pkg.dependencies || {};
const spec = String(deps['scratch-vm'] || '');
const bad = [];
const tips = [];
const gitDeps = Object.keys(deps).filter(k => String(deps[k]).startsWith('github:') || String(deps[k]).startsWith('git+'));

for (const name of gitDeps) {
    const value = String(deps[name]);
    if (!/#[0-9a-f]{7,40}$/i.test(value)) {
        bad.push(`${name} 指向浮动引用 ${value}，每次安装结果可能不同`);
        tips.push(`${name} 改成 #<commit>，再把 package-lock.json 一并更新`);
    }
}

if (!fs.existsSync(lockPath)) {
    bad.push('缺少 package-lock.json');
    tips.push('提交 lock，保证别的机器装出同一套依赖');
} else {
    const raw = fs.readFileSync(lockPath, 'utf8');
    const lock = JSON.parse(raw);
    const lockRootSpec = String((((lock.packages || {})[''] || {}).dependencies || {})['scratch-vm'] || '');
    if (lockRootSpec !== spec) {
        bad.push(`package.json 的 scratch-vm 是 ${spec}，lock 根部却是 ${lockRootSpec || '(空)'}`);
        tips.push('两处必须逐字一致：npm ci 以此校验，改完跑一次 npm install 让 lock 跟上');
    }
    const ssh = (raw.match(/git\+ssh:\/\//g) || []).length;
    if (ssh > 0) {
        bad.push(`package-lock.json 里还有 ${ssh} 处 git+ssh 地址，CI 没有 SSH 密钥`);
        tips.push('把 git+ssh://git@github.com/ 换成 git+https://github.com/');
    }
    const entry = ((lock.packages || {})['node_modules/scratch-vm']) || {};
    if (entry.version && spec.includes('#') && !String(entry.resolved || '').includes(spec.split('#')[1])) {
        bad.push(`lock 里 scratch-vm 解析到 ${entry.resolved || '(空)'}，和 package.json 钉的 commit 不一致`);
    }
}

if (bad.length === 0) {
    console.log(`[check-setup] OK：git 依赖 ${gitDeps.length} 个均已钉住，lock 与 package.json 一致`);
    process.exit(0);
}

console.error('[check-setup] 装不上，先修这几处：');
bad.forEach((line, i) => console.error(`  ${i + 1}. ${line}`));
if (tips.length) {
    console.error('怎么修：');
    tips.forEach((line, i) => console.error(`  ${i + 1}. ${line}`));
}
console.error('说明见 docs/SETUP.md');
process.exit(1);
