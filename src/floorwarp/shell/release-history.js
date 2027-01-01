/**
 * 版本历史记录：从 1.1.3 开始维护，之后每次发布新版本都在这里追加一条。
 * 运行时还会合并 GitHub Releases 的在线记录；这里作为离线兜底和已知版本的下载入口。
 */
export const HISTORY_START = '1.1.4';

const GH_RELEASES = 'https://github.com/LinYS-EternalMoment/floorwarp/releases';

export const releaseAssetUrl = (version, fileName) => (
    `${GH_RELEASES}/download/v${version}/${fileName}`
);

export const RELEASE_HISTORY = [
    {
        version: '1.1.4',
        title: '1.1.4 开发版',
        date: '2027-01-01',
        notes: [
            '内嵌社区改造：登录状态持久化，发布作品自动读取当前项目，点击别人作品可选在线试玩或下载到编辑器。',
            '论坛 / 教程 / 百科的代码框支持点击复制，可选择整到编辑器或纯复制文本。',
            '项目库存储位置可更改，现有项目与工程路径一起迁移。',
            '版本更新页新增历史版本列表，可展开下载便携版 / 安装版。',
            '2D 场景树支持从系统拖入文件夹，自动把图片导入成角色并按文件夹分组。',
            '修复积木右上角 Z 图标悬停 / 点击时乱闪乱晃的问题。',
            '加入超级右键菜单：绿旗菜单支持编译、运行、重新编译、切换版本等操作，扩展菜单支持卸载、查看源代码、查看示例与问 Sonar。'
        ].join('\n'),
        assets: [
            {
                name: 'FloorWarp-1.1.4.exe',
                label: '便携版 exe',
                url: releaseAssetUrl('1.1.4', 'FloorWarp-1.1.4.exe')
            },
            {
                name: 'FloorWarp-Setup-1.1.4.exe',
                label: '安装版 exe',
                url: releaseAssetUrl('1.1.4', 'FloorWarp-Setup-1.1.4.exe')
            }
        ],
        htmlUrl: `${GH_RELEASES}/tag/v1.1.4`
    }
];

const parseVersion = text => String(text || '')
    .replace(/^v/i, '')
    .split(/[.\-+]/)
    .map(part => parseInt(part, 10) || 0);

export const compareVersion = (a, b) => {
    const va = parseVersion(a);
    const vb = parseVersion(b);
    for (let i = 0; i < 4; i++) {
        const diff = (va[i] || 0) - (vb[i] || 0);
        if (diff !== 0) return diff;
    }
    return 0;
};

const assetLabel = name => {
    if (/setup/i.test(name)) return '安装版 exe';
    if (/^FloorWarp-.*\.exe$/i.test(name)) return '便携版 exe';
    return name;
};

const normalizeRelease = entry => {
    const version = String(entry.version || '').replace(/^v/i, '').trim();
    if (!version) return null;
    const assets = Array.isArray(entry.assets) ? entry.assets.filter(a => a && a.url).map(asset => ({
        name: asset.name || '',
        label: asset.label || assetLabel(asset.name || ''),
        url: asset.url
    })) : [];
    if (!assets.length && version) {
        assets.push(
            {
                name: `FloorWarp-${version}.exe`,
                label: '便携版 exe',
                url: releaseAssetUrl(version, `FloorWarp-${version}.exe`)
            },
            {
                name: `FloorWarp-Setup-${version}.exe`,
                label: '安装版 exe',
                url: releaseAssetUrl(version, `FloorWarp-Setup-${version}.exe`)
            }
        );
    }
    return {
        version,
        title: entry.title || `FloorWarp ${version}`,
        date: entry.date || '',
        notes: entry.notes || '',
        htmlUrl: entry.htmlUrl || `${GH_RELEASES}/tag/v${version}`,
        assets
    };
};

/** 合并本地历史与 GitHub Releases，只保留 HISTORY_START 及之后的版本，按版本从新到旧排列 */
export const buildReleaseList = (remoteReleases, currentVersion) => {
    const map = new Map();
    RELEASE_HISTORY.forEach(item => {
        const rel = normalizeRelease(item);
        if (rel && compareVersion(rel.version, HISTORY_START) >= 0) map.set(rel.version, rel);
    });
    (Array.isArray(remoteReleases) ? remoteReleases : []).forEach(item => {
        if (!item || item.draft) return;
        const rel = normalizeRelease(item);
        if (!rel || compareVersion(rel.version, HISTORY_START) < 0) return;
        const prev = map.get(rel.version) || {};
        map.set(rel.version, Object.assign({}, prev, rel, {
            notes: rel.notes || prev.notes || '',
            date: rel.date || prev.date || '',
            assets: rel.assets && rel.assets.length ? rel.assets : (prev.assets || [])
        }));
    });
    const current = String(currentVersion || '').replace(/^v/i, '').trim();
    if (current && compareVersion(current, HISTORY_START) >= 0 && !map.has(current)) {
        const rel = normalizeRelease({
            version: current,
            title: `FloorWarp ${current}`,
            date: '',
            notes: '当前本地版本。'
        });
        if (rel) map.set(current, rel);
    }
    return Array.from(map.values()).sort((a, b) => compareVersion(b.version, a.version));
};
