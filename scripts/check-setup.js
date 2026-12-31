// 安装自检：先看仓库能不能装得上，再谈构建
// 1. package.json 写 file:vendor/scratch-vm 时，vendor/scratch-vm 必须真的在仓库里
// 2. package-lock.json 里 scratch-vm 的来源要和 package.json 对得上，否则 npm ci 直接报错
// 3. lock 里的 resolved 不能是 git+ssh，否则 CI 没有密钥克隆不下来
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const lockPath = path.join(root, 'package-lock.json');
const vendorPkg = path.join(root, 'vendor', 'scratch-vm', 'package.json');
const spec = String((pkg.dependencies || {})['scratch-vm'] || '');
const useVendor = spec.startsWith('file:');
const bad = [];
const tips = [];

if (useVendor && !fs.existsSync(vendorPkg)) {
    bad.push(`package.json 依赖 ${spec}，但 vendor/scratch-vm/package.json 不存在`);
    tips.push('把本机可用的 vendor/scratch-vm 提交进仓库（.gitignore 已放开），或改回锁定 commit 的 git 依赖');
}

if (fs.existsSync(lockPath)) {
    const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    const entry = (lock.packages || {})['node_modules/scratch-vm'];
    if (!entry) {
        bad.push('package-lock.json 里没有 node_modules/scratch-vm 记录');
        tips.push('在装得上的机器上跑 npm install，把新 lock 一起提交');
    } else {
        const resolved = String(entry.resolved || '');
        if (useVendor && resolved.includes('github')) {
            bad.push(`package.json 是 file: 依赖，package-lock.json 却指向 ${resolved}`);
            tips.push('两者必须一致：npm ci 会以此报错，先 npm install 重新生成 lock 再提交');
        }
        if (resolved.startsWith('git+ssh')) {
            bad.push(`resolved 用了 git+ssh，CI 没有 SSH 密钥：${resolved}`);
            tips.push('换成 git+https 形式的 resolved，或改成 registry 上的固定版本');
        }
    }
} else {
    bad.push('缺少 package-lock.json');
    tips.push('提交 lock，保证别的机器装出同一套依赖');
}

if (bad.length === 0) {
    console.log(`[check-setup] OK：scratch-vm 来源 ${spec || '(未声明)'}，vendor 就位`);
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
