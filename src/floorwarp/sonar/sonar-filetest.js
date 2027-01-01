// 文件树系统的示例项目生成与自检：全部走真实的桌面文件系统桥接（fwFiles），
// 不依赖浏览器假数据。Sonar 工作区面板与自动化测试脚本共用这里的逻辑。

import {fwFiles} from '../system-bridge.js';

const DEMO_DIR = '文件树测试';

const DEMO_FILES = [
    ['project.godot', '[application]\nconfig/name="FloorWarp 文件树测试"\nrun/main_scene="res://src/main.tscn"\n'],
    ['README.md', '# 文件树测试项目\n\n这个项目树由 FloorWarp 自动生成，用来验证项目树扩展、Sonar 文件工作区和终端的读写操作。\n\n- src/：脚本目录\n- data/：数据目录\n- docs/：文档目录\n- assets/：资源说明\n'],
    ['src/main.gd', 'extends Node2D\n\nfunc _ready():\n\tprint("FloorWarp 文件树测试启动")\n'],
    ['src/player.gd', 'extends CharacterBody2D\n\nvar speed = 300.0\n\nfunc _physics_process(delta):\n\tvar dir = Input.get_vector("left", "right", "up", "down")\n\tvelocity = dir * speed\n\tmove_and_slide()\n'],
    ['src/utils/math_utils.gd', 'class_name MathUtils\n\nstatic func clamp_value(value, low, high):\n\treturn max(low, min(high, value))\n'],
    ['data/config.json', '{\n  "title": "文件树测试",\n  "version": "1.0",\n  "debug": true\n}\n'],
    ['data/items.csv', 'id,name,price\n1,木剑,10\n2,铁剑,35\n3,星辉法杖,120\n'],
    ['docs/说明.md', '# 使用说明\n\n在 Sonar 的「文件」页可以展开、新建、读取和删除这里的文件；\n在终端里输入 help 可以查看 ls / tree / cat / find / grep 等内置命令。\n'],
    ['assets/notes.txt', '资源说明：\n把图片、音频等素材放在 assets 目录。\n']
];

export const demoProjectName = DEMO_DIR;

/** 生成一套可直接浏览和测试的示例项目树（已存在同名文件时覆盖） */
export const createDemoProject = async () => {
    if (!fwFiles.available()) {
        return {ok: false, error: '该功能需要 FloorWarp 桌面版（本地文件权限）'};
    }
    const errors = [];
    let created = 0;
    for (const [rel, content] of DEMO_FILES) {
        const res = await fwFiles.writeFile(`${DEMO_DIR}/${rel}`, content);
        if (res && res.ok) created += 1;
        else errors.push(`${rel}: ${(res && res.error) || '写入失败'}`);
    }
    const emptyDir = await fwFiles.mkdir(`${DEMO_DIR}/assets/images`);
    if (!emptyDir || !emptyDir.ok) errors.push(`assets/images: ${(emptyDir && emptyDir.error) || '创建失败'}`);
    const resInfo = await fwFiles.info();
    return {
        ok: errors.length === 0,
        dir: DEMO_DIR,
        root: resInfo && resInfo.root ? resInfo.root : '',
        created,
        errors
    };
};

const expect = (cond, msg) => {
    if (!cond) throw new Error(msg || '断言失败');
};

/** 针对真实文件系统执行一轮完整的增删改查自检，返回逐步结果 */
export const runFileTreeSelfTest = async () => {
    if (!fwFiles.available()) {
        return {ok: false, error: '该功能需要 FloorWarp 桌面版（本地文件权限）', steps: []};
    }
    const steps = [];
    const stamp = Date.now().toString(36);
    const base = `文件树测试/_自检_${stamp}`;
    const add = (name, ok, detail) => steps.push({name, ok, detail: detail || ''});
    const run = async (name, fn) => {
        try {
            const detail = await fn();
            add(name, true, typeof detail === 'string' ? detail : '');
            return true;
        } catch (e) {
            add(name, false, String((e && e.message) || e));
            return false;
        }
    };

    try {
        await run('创建多级目录', async () => {
            const res = await fwFiles.mkdir(`${base}/src/utils`);
            expect(res && res.ok, (res && res.error) || 'mkdir 失败');
            const chk = await fwFiles.stat(`${base}/src/utils`);
            expect(chk && chk.ok && chk.isDir, '目录不存在');
            return `${base}/src/utils`;
        });

        await run('写入文本文件', async () => {
            const res = await fwFiles.writeFile(`${base}/src/main.gd`, 'extends Node\nprint("hello")\n');
            expect(res && res.ok, (res && res.error) || 'writeFile 失败');
            return 'src/main.gd';
        });

        await run('追加内容', async () => {
            const res = await fwFiles.appendFile(`${base}/src/main.gd`, '# appended\n');
            expect(res && res.ok, (res && res.error) || 'appendFile 失败');
            const read = await fwFiles.readFile(`${base}/src/main.gd`);
            expect(read && read.ok && read.content.includes('# appended'), '追加内容未生效');
            return '已追加并读回';
        });

        await run('读取与大小统计', async () => {
            const read = await fwFiles.readFile(`${base}/src/main.gd`);
            expect(read && read.ok, (read && read.error) || 'readFile 失败');
            const st = await fwFiles.stat(`${base}/src/main.gd`);
            expect(st && st.ok && st.isFile && st.size === read.bytes, 'stat 大小不一致');
            return `${read.bytes} 字节`;
        });

        await run('复制文件到子目录', async () => {
            const res = await fwFiles.copy(`${base}/src/main.gd`, `${base}/src/utils/copy.gd`);
            expect(res && res.ok, (res && res.error) || 'copy 失败');
            const ex = await fwFiles.exists(`${base}/src/utils/copy.gd`);
            expect(ex && ex.ok && ex.exists, '复制目标不存在');
            return 'src/utils/copy.gd';
        });

        await run('移动 / 重命名', async () => {
            const res = await fwFiles.move(`${base}/src/utils/copy.gd`, `${base}/src/utils/moved.gd`);
            expect(res && res.ok, (res && res.error) || 'move 失败');
            const old = await fwFiles.exists(`${base}/src/utils/copy.gd`);
            const now = await fwFiles.exists(`${base}/src/utils/moved.gd`);
            expect(old && old.ok && !old.exists && now && now.ok && now.exists, '移动结果不符');
            return 'copy.gd -> moved.gd';
        });

        await run('按文件名搜索', async () => {
            const res = await fwFiles.search(base, 'moved', false);
            expect(res && res.ok, (res && res.error) || 'search 失败');
            expect((res.results || []).some(r => r.path.includes('moved.gd')), '未搜到 moved.gd');
            return `${res.results.length} 条`;
        });

        await run('按内容搜索', async () => {
            const res = await fwFiles.search(base, '# appended', true);
            expect(res && res.ok, (res && res.error) || 'search 失败');
            expect((res.results || []).some(r => r.path.includes('main.gd')), '未搜到追加内容');
            return `${res.results.length} 条`;
        });

        await run('列目录与目录树', async () => {
            const dir = await fwFiles.readDir(`${base}/src`);
            expect(dir && dir.ok && (dir.entries || []).some(e => e.name === 'utils'), '列目录失败');
            const tree = await fwFiles.tree(base, 4);
            expect(tree && tree.ok && tree.text.includes('moved.gd'), '目录树未包含 moved.gd');
            return `${dir.entries.length} 项`;
        });

        await run('删除目录并确认', async () => {
            const res = await fwFiles.remove(base);
            expect(res && res.ok, (res && res.error) || 'remove 失败');
            const ex = await fwFiles.exists(base);
            expect(ex && ex.ok && !ex.exists, '删除后仍然存在');
            return '已清理自检目录';
        });
    } catch (e) {
        add('自检异常', false, String((e && e.message) || e));
    }

    const passed = steps.filter(s => s.ok).length;
    return {
        ok: steps.length > 0 && passed === steps.length,
        passed,
        total: steps.length,
        steps,
        base
    };
};

/** 把自检结果格式化成终端 / 对话里可读的文本 */
export const formatSelfTest = result => {
    if (!result) return '';
    if (!result.steps || !result.steps.length) return result.error || '自检没有执行';
    const lines = [`文件树自检：${result.passed}/${result.total} 通过`];
    result.steps.forEach((step, index) => {
        lines.push(`${step.ok ? '✓' : '✗'} ${index + 1}. ${step.name}${step.detail ? ` — ${step.detail}` : ''}`);
    });
    return lines.join('\n');
};
