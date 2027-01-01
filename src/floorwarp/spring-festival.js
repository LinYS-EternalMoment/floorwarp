// 春节特别版 <TheSpring-Festival>：把编辑器所有界面文案自动换成有年味的说法。
// 只处理界面文字与提示属性，不碰积木/代码/用户输入的内容，重复扫描也不会反复替换。

const EXACT = {
    'FloorWarp': 'FloorWarp 新春版',
    '设置': '新春设置',
    '编辑': '年味编辑',
    '插件': '新春插件',
    '高级': '神通百宝',
    '作品': '贺岁作品',
    '代码': '春联代码',
    '资源管理器': '年货资源管理器',
    '标题': '名头',
    '运动': '蹦跳',
    '外观': '新装',
    '声音': '锣鼓声',
    '事件': '开场锣',
    '控制': '听指挥',
    '侦测': '探年味',
    '运算': '巧算',
    '自制积木': '自创年味积木',
    '大小': '尺寸',
    '旋转': '转圈',
    '缩放': '变大变小',
    '保存': '收福保存',
    '运行': '开演',
    '停止': '谢幕',
    '舞台': '戏台',
    '场景': '戏台布景',
    '检查器': '福气检查器',
    '积木': '年味积木',
    '变量': '年味变量',
    '列表': '年味清单',
    '名称': '名字',
    '方向': '朝向',
    '大小 %': '尺寸 %',
    '可见': '亮灯可见',
    '造型': '新衣裳',
    '特效': '新春特效',
    '颜色': '红火颜色',
    '鱼眼': '哈哈镜',
    '漩涡': '转花灯',
    '像素化': '窗花碎了',
    '马赛克': '小窗花',
    '亮度': '灯笼亮度',
    '幽灵': '隐身',
    '网格': '窗花格',
    '吸附': '贴福对齐',
    '适应': '刚刚好',
    '已停止': '静候开场',
    '运行中': '好戏开演',
    '立方体': '方灯笼',
    '球体': '圆灯笼',
    '圆柱': '炮仗筒',
    '圆锥': '小福帽',
    '圆环': '花环',
    '平面': '窗花纸',
    '二十面球': '绣球',
    '空模型': '空白花灯',
    '确定': '就这么办',
    '取消': '再想想',
    '关闭': '合上',
    '添加': '挂上',
    '删除': '撤掉',
    '重命名': '换个名',
    '导出': '送出去',
    '导入': '请进来',
    '复制': '拓一份',
    '粘贴': '贴上来',
    '全选': '全挑上',
    '搜索': '找一找',
    '刷新': '换换新',
    '下一步': '接着来',
    '完成': '大功告成',
    '开始': '开场',
    '重置': '归零',
    '默认': '原味',
    '应用': '照办',
    '新建': '新开',
    '打开': '推开',
    '另存为': '换个名收福',
    '下载': '请回家',
    '上传': '送上云',
    '分享': '晒一晒',
    '发布': '晒到社区',
    '登录': '进门',
    '退出': '告辞',
    '帮助': '找福气',
    '关于': '说说我们',
    '语言': '方言',
    '主题': '年味皮肤',
    '账号': '门牌号',
    '高清': '高清年味',
    '普通': '家常',
    '关': '歇着',
    '开': '亮灯',
    '内置': '自带的',
    '新增': '新到的',
    '已添加': '已挂上',
    '官方': '官方年味',
    '我的': '我的年货',
    '社区': '年味社区',
    '版本': '年味版本',
    '设置中心': '新春设置中心',
    '项目设置': '新春项目设置'
};

const RULES = [
    // 顶部工具栏 / 菜单 / 快捷键提示
    [/保存到电脑/g, '把年味存到电脑'],
    [/在此填写作品标题/g, '在这里写下贺岁作品名'],
    [/左侧代码/g, '左边春联'],
    [/代码与舞台/g, '春联与戏台'],
    [/代码区/g, '春联区'],
    [/资源管理器/g, '年货资源管理器'],
    [/保存机器码（新建舞台版本标签）/g, '收下机器码（开一个戏台版本签）'],
    [/关闭代码区（可随时再打开）/g, '收起春联区（随时能再展开）'],
    [/关闭代码区（之后可从顶部「代码」重新打开）/g, '收起春联区（之后可点顶部「代码 春联」再展开）'],
    [/打开代码区/g, '展开春联区'],
    [/命令面板（Ctrl\+K）/g, '百宝命令（Ctrl+K）'],
    [/键盘快捷键速查（F1）/g, '新春快捷键速查（F1）'],
    [/设置中心（Ctrl\+Shift\+P）/g, '新春设置中心（Ctrl+Shift+P）'],
    [/扩展中心（Ctrl\+E）/g, '百宝箱中心（Ctrl+E）'],
    [/终端（F2）/g, '花灯终端（F2）'],
    [/返回模式选择/g, '回新春工坊选模式'],
    [/切换界面模式（返回选择页）/g, '换一种新春界面（回选择页）'],
    [/切换界面模式/g, '换一种新春界面'],
    [/查看作品页面/g, '去逛作品庙会'],
    [/问题反馈/g, '新春留言板'],
    [/拖动移动窗口，双击最大化 \/ 还原/g, '拖着挪窗，双击放大 / 还原'],
    [/撤销（Ctrl\+Z）/g, '撤一步（Ctrl+Z）'],
    [/重做（Ctrl\+Shift\+Z）/g, '再写一遍（Ctrl+Shift+Z）'],
    [/放大舞台（占满整个界面）/g, '放大戏台（铺满整个界面）'],
    [/双击放大舞台/g, '双击放大戏台'],
    [/放大舞台/g, '放大戏台'],
    [/返回模式选择/g, '回新春工坊选模式'],

    // 页签 / 工作台 / 视图标题
    [/2D 画布/g, '2D 花灯画布'],
    [/3D 建模/g, '3D 庙会建模'],
    [/版本舞台/g, '年味版本舞台'],
    [/工作台：2D 画布/g, '工作台：2D 花灯画布'],
    [/工作台：3D 建模/g, '工作台：3D 庙会建模'],
    [/工作台：3D 动画时间轴/g, '工作台：贺岁年戏时间轴'],
    [/工作台：版本舞台（机器码版本）/g, '工作台：年味版本舞台（机器码版本）'],
    [/工作台：版本控制/g, '工作台：年味版本柜'],
    [/工作台：扩展与资源/g, '工作台：百宝箱与年货'],
    [/工作台：文件项目管理/g, '工作台：年货工程管理'],
    [/文件项目管理/g, '年货工程管理'],
    [/切换到 2D 工作区/g, '切到 2D 花灯工坊'],
    [/切换到 3D 工作区/g, '切到 3D 庙会工坊'],
    [/切换到代码工作区/g, '切到春联区'],
    [/切换到版本控制/g, '切到年味版本柜'],
    [/切换到舞台/g, '切到戏台'],
    [/切换到扩展与资源/g, '切到百宝箱与年货'],
    [/切换到动画时间轴/g, '切到贺岁年戏时间轴'],
    [/打开版本控制面板/g, '打开年味版本柜'],
    [/返回 2D 画布/g, '回到 2D 花灯画布'],

    // 运行、角色、节点
    [/运行项目/g, '开演作品'],
    [/停止项目/g, '谢幕收场'],
    [/新建 3D 角色（立方体）/g, '新建 3D 福娃（方灯笼）'],
    [/新建 2D 角色/g, '新建 2D 福娃'],
    [/新建 3D 角色/g, '新建 3D 福娃'],
    [/添加节点…（打开节点面板）/g, '挂花灯…（打开花灯面板）'],
    [/添加节点/g, '挂花灯'],
    [/新建子节点/g, '挂一盏小花灯'],
    [/取消选择 \/ 退出放大舞台/g, '取消选择 / 退出放大戏台'],
    [/导出单文件 HTML 作品（可分享）/g, '导出单文件 HTML 贺岁作品（可分享）'],
    [/导出单文件 HTML 作品/g, '导出单文件 HTML 贺岁作品'],

    // 场景树 / 检查器 / 舞台 HUD
    [/场景树/g, '花灯树'],
    [/搜索角色或节点/g, '找找福娃或花灯'],
    [/未选中节点/g, '还没挑花灯'],
    [/节点 (\d+)/g, '花灯 $1'],
    [/ · 积木 /g, ' · 年味积木 '],
    [/ · 版本 /g, ' · 年味版本 '],
    [/当前版本/g, '此刻年味版本'],
    [/回到中心/g, '回到戏台中央'],
    [/面向右方/g, '朝东拜年'],
    [/大小 100%/g, '尺寸 100%'],
    [/图层顺序/g, '花灯次序'],
    [/移到最前/g, '排到最前'],
    [/上移一层/g, '往前一步'],
    [/下移一层/g, '往后一步'],
    [/移到最后/g, '排到最后'],
    [/清除所有特效/g, '扫掉所有年味特效'],
    [/旋转方式/g, '转圈方式'],
    [/任意旋转/g, '随心转圈'],
    [/左右翻转/g, '左右翻花'],
    [/不可旋转/g, '定住不动'],
    [/可拖动/g, '能拖着逛'],
    [/舞台尺寸/g, '戏台尺寸'],
    [/舞台显示/g, '戏台显示'],
    [/舞台左上角 HUD 读数/g, '戏台左上角 HUD 读数'],
    [/舞台左上角/g, '戏台左上角'],
    [/舞台预览/g, '戏台预览'],
    [/舞台区域/g, '戏台区域'],
    [/舞台边缘/g, '戏台边缘'],
    [/舞台边界/g, '戏台边界'],

    // 3D 庙会工坊
    [/3D 工作区/g, '3D 庙会工坊'],
    [/当前为 2D 角色，新建或选择 3D 角色进入建模。/g, '当前是 2D 福娃，新建或挑一个 3D 福娃就能逛庙会建模。'],
    [/新建 3D 角色（基础几何体）/g, '捏一个 3D 福娃（基础几何体）'],
    [/已有的 3D 角色/g, '已经捏好的 3D 福娃'],
    [/还没有 3D 角色，点击上方任意几何体创建第一个吧。/g, '还没捏 3D 福娃，点上面的任意几何体开个张吧。'],
    [/还没有 3D 角色/g, '还没捏 3D 福娃'],
    [/先切到「3D」页新建一个 3D 角色，或从左侧场景树选择一个 3D 角色，再回来做关键帧动画。/g, '先切到「3D 庙会」页捏一个 3D 福娃，或从左侧花灯树挑一个 3D 福娃，再回来排关键帧年戏。'],
    [/关键帧动画/g, '关键帧年戏'],
    [/导入 \/ 导出模型/g, '请进 / 送出模型'],
    [/支持 \.glb \/ \.gltf \/ \.obj，可导出为 GLB \/ OBJ。/g, '认得 .glb / .gltf / .obj，也能打包成 GLB / OBJ。'],
    [/3D 场景、模型、物理、灯光、粒子与相机积木/g, '3D 戏台、模型、物理、灯光、粒子与相机积木'],
    [/3D 积木编辑器/g, '3D 积木新春工坊'],
    [/3D 场景/g, '3D 戏台'],

    // 扩展百宝箱
    [/共 (\d+) 个离线扩展，按分组排列，点「添加到项目」即可使用。/g, '共 $1 件新春离线百宝，按类别摆好，点「挂进作品」就能用。'],
    [/3D 主题扩展 · FloorWarp 专属（(\d+)）/g, '3D 庙会百宝 · FloorWarp 专属（$1）'],
    [/3D 主题扩展 · FloorWarp 专属/g, '3D 庙会百宝 · FloorWarp 专属'],
    [/扩展与资源/g, '百宝箱与年货'],
    [/频繁添加扩展/g, '频繁挂百宝'],
    [/添加到项目/g, '挂进作品'],
    [/打开统一扩展库/g, '打开统一百宝库'],
    [/统一扩展库/g, '统一百宝库'],
    [/本地扩展、3D 主题与 TurboWarp 在线库已完全合并：搜索即可连续批量添加，不关闭弹窗、不跳转网页。/g, '本地百宝、3D 庙会与 TurboWarp 在线宝库全合在一起：搜到就能连着挂进作品，不用关窗、不跳网页。'],
    [/示例项目放在 FloorWarp 目录的 projects 文件夹里，也可以在「3D 模板库」扩展里一键载入平台跳跃、第一人称、物理弹球等 3D 场景。/g, '示例作品放在 FloorWarp 目录的 projects 文件夹，也能在「3D 模板库」百宝里一键搬来平台跳跃、第一人称、物理弹球等 3D 戏台。'],
    [/3D 主题/g, '3D 庙会'],
    [/积木扩展/g, '积木百宝'],
    [/常用内置/g, '常用自带'],
    [/硬件与实验/g, '硬件小玩意'],
    [/计算与工具箱/g, '算术百宝箱'],
    [/系统与项目/g, '系统与年货'],
    [/数据与文本扩充/g, '数据与春联'],
    [/数据结构扩充/g, '数据结构百宝'],
    [/时间与缓动/g, '时辰与慢动作'],
    [/运算与逻辑/g, '运算与巧思'],
    [/控制与克隆/g, '指挥与分身'],
    [/运动与外观/g, '奔跑与换新装'],
    [/图形与声音/g, '年画与锣鼓'],
    [/扩展库/g, '百宝库'],
    [/扩展中心/g, '百宝箱中心'],
    [/扩展/g, '百宝'],

    // 项目设置
    [/改完立即生效，随项目一起保存在本机/g, '改完马上生效，跟着作品一起留在本机'],
    [/修改会立刻生效并保存在本机，发布时不会带上你的 API 密钥。/g, '修改立即生效并留在本机，发布时不会带走你的 API 密钥。'],
    [/项目信息/g, '作品年货信息'],
    [/名称、作者、标签与项目统计/g, '名字、作者、标签与作品盘点'],
    [/积木按钮、删除确认等偏好/g, '积木按钮、删除确认等小习惯'],
    [/运行与性能/g, '开演与顺畅'],
    [/帧率、插值与编译器/g, '帧率、补间与编译器'],
    [/关于与重置/g, '关于与归零'],
    [/版本信息与恢复默认/g, '版本信息与恢复默认年味'],
    [/用于项目管理、导出的作品信息和后续社区发布。/g, '用于作品管理、导出的贺岁作品信息和之后晒到社区。'],
    [/作者 \/ 团队/g, '作者 / 手艺班子'],
    [/用逗号分隔，井号可写可不写，例如：#冒险, #3D, #校园/g, '用逗号分隔，井号可写可不写，比如：#庙会, #3D, #校园'],
    [/作品简介/g, '贺岁作品简介'],
    [/项目备注/g, '年味备注'],
    [/写给自己或协作者的开发备忘。/g, '写给自己或搭伙伙伴的过年备忘。'],
    [/作品版本/g, '贺岁作品版本'],
    [/积木右上角显示 F \/ Z 按钮/g, '年味积木右上角挂 F / Z 小圆牌'],
    [/F 解释当前积木，Z 查看 Ztodo 把这块积木转成其它语言的结果。/g, 'F 讲讲这块年味积木，Z 看看 Ztodo 把它翻成其它语言的样子。'],
    [/保存并行版本后自动切换到该版本页。/g, '收下并行版本后自动跳到那个版本签。'],
    [/浅色 \/ 深色随操作系统外观自动切换。/g, '浅色 / 深色跟着系统年味自动换。'],
    [/项目名称/g, '作品名字'],
    [/项目统计/g, '作品盘点'],
    [/项目管理/g, '作品管理'],
    [/项目树/g, '年货项目树'],
    [/项目/g, '作品'],

    // 设置中心 / 性能
    [/设置中心/g, '新春设置中心'],
    [/监视/g, '盯场'],
    [/还原点/g, '年味存档点'],
    [/实验性/g, '尝鲜'],
    [/运行速度/g, '开演速度'],
    [/运行帧率/g, '开演帧率'],
    [/15–250 之间随意填，默认 30/g, '15–250 随你填，默认 30 帧'],
    [/常用档位/g, '常用档'],
    [/启用脚本编译器/g, '开启脚本编译器'],
    [/关掉只用于排查问题，正常项目务必开着/g, '只有查毛病时才关，平时一定开着'],
    [/插值渲染/g, '顺滑补间'],
    [/角色移动更顺滑，3D \/ 画笔项目会变慢/g, '福娃走得更顺，3D / 画笔作品会慢一点'],
    [/运行限制/g, '开演规矩'],
    [/无限克隆体/g, '无限分身'],
    [/关掉后最多同时存在 300 个克隆体/g, '关掉后最多同时有 300 个分身'],
    [/允许移出舞台边界/g, '允许跑出戏台边'],
    [/关掉后角色可以完全移出舞台边缘/g, '关掉后福娃能完全跑出戏台边缘'],
    [/移除杂项限制/g, '松开零碎限制'],
    [/放开音量、画笔粗细等上限/g, '松开音量、画笔粗细等上限'],
    [/3D 与画面/g, '3D 与年画'],
    [/阴影质量/g, '花灯阴影'],
    [/角色多时关阴影提升最明显/g, '福娃多时关阴影最顶用'],
    [/渲染分辨率/g, '年画分辨率'],
    [/高 DPI 屏降到 1 能省一半像素/g, '高分屏降到 1 能省一半像素'],
    [/时间流速/g, '时辰快慢'],
    [/0 暂停，0\.5 慢动作，2 快进/g, '0 定格，0.5 慢放，2 快进'],
    [/把脚本按间隔放慢播放，便于观察流程/g, '把脚本按间隔慢慢放，方便看清门道'],
    [/点亮当前正在执行的积木（配合慢放观察）/g, '点亮正在跑的那块积木（配慢放一起看）'],
    [/一键性能模式/g, '一键顺畅模式'],
    [/60 FPS · 关插值 · 关阴影 · 1x/g, '60 帧 · 关补间 · 关阴影 · 1x'],

    // 常见按钮、弹窗、面板文字
    [/新建项目/g, '新开贺岁作品'],
    [/打开项目/g, '推开贺岁作品'],
    [/保存项目/g, '收福保存作品'],
    [/导出作品/g, '送出贺岁作品'],
    [/作品列表/g, '贺岁作品清单'],
    [/角色列表/g, '福娃清单'],
    [/当前角色/g, '当前福娃'],
    [/角色与节点/g, '福娃与花灯'],
    [/角色名/g, '福娃名'],
    [/角色(?!\s*\d)/g, '福娃'],
    [/克隆体/g, '分身'],
    [/克隆/g, '分身'],
    [/舞台/g, '戏台'],
    [/检查器/g, '福气检查器'],
    [/场景树/g, '花灯树'],
    [/场景/g, '戏台布景'],
    [/节点/g, '花灯'],
    [/积木/g, '年味积木'],
    [/动画/g, '年戏'],
    [/音效/g, '锣鼓音效'],
    [/音乐/g, '锣鼓音乐'],
    [/保存/g, '收福保存'],
    [/新建/g, '新开'],
    [/创建/g, '捏出'],
    [/删除/g, '撤掉'],
    [/打开/g, '推开'],
    [/关闭/g, '合上'],
    [/文件管理/g, '年货管理'],
    [/文件夹/g, '年货文件夹'],
    [/文件/g, '年货文件'],
    [/颜色/g, '年味颜色'],
    [/形状/g, '花样'],
    [/尺寸/g, '尺码'],
    [/版本控制/g, '年味版本柜'],
    [/版本/g, '年味版本'],

    // 纯英文/TurboWarp 字样
    [/^FPS (\d+)$/g, '开演帧率 $1']
];

const SKIP_SELECTOR = [
    'script', 'style', 'noscript', 'textarea', 'input', 'code', 'pre',
    '.fw-intro', '.blocklySvg', '.blocklyFlyout', '.blocklyToolboxDiv',
    '.blocklyWidgetDiv', '.injectionDiv', '.blocklyTooltipDiv',
    '[contenteditable="true"]', '.monaco-editor', '.cm-editor', '[class*="CodeMirror"]'
].join(',');
const SKIP_ATTR_SELECTOR = [
    'script', 'style', 'noscript', 'code', 'pre',
    '.fw-intro', '.blocklySvg', '.blocklyFlyout', '.blocklyToolboxDiv',
    '.blocklyWidgetDiv', '.injectionDiv', '.blocklyTooltipDiv',
    '[contenteditable="true"]', '.monaco-editor', '.cm-editor', '[class*="CodeMirror"]'
].join(',');

const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
const textMemo = new WeakMap();
const attrMemo = new WeakMap();

const RULE_LIST = RULES.map(item => ({
    re: new RegExp(item[0].source, item[0].flags.replace('g', '')),
    rep: item[1]
}));
const MASTER = new RegExp(RULES.map(item => `(?:${item[0].source})`).join('|'), 'g');

const translateByRules = raw => raw.replace(MASTER, match => {
    for (let i = 0; i < RULE_LIST.length; i++) {
        const found = RULE_LIST[i].re.exec(match);
        if (found && found[0] === match) {
            return RULE_LIST[i].rep.replace(/\$(\d+)/g, (all, index) => (
                found[Number(index)] === undefined ? all : found[Number(index)]
            ));
        }
    }
    return match;
});

const translateText = raw => {
    if (typeof raw !== 'string' || !raw) return raw;
    const lead = (raw.match(/^\s*/) || [''])[0];
    const trail = (raw.match(/\s*$/) || [''])[0];
    const core = raw.trim();
    if (!core) return raw;
    if (Object.prototype.hasOwnProperty.call(EXACT, core)) {
        return lead + EXACT[core] + trail;
    }
    if (!/[\u4e00-\u9fff]|FloorWarp|TurboWarp|Scratch|FPS/.test(core)) return raw;
    return lead + translateByRules(core) + trail;
};

const applyTextNode = node => {
    if (!node || node.nodeType !== 3) return;
    const parent = node.parentElement;
    if (parent && parent.closest(SKIP_SELECTOR)) return;
    const value = node.nodeValue;
    if (textMemo.get(node) === value) return;
    const next = translateText(value);
    if (next !== value) {
        textMemo.set(node, next);
        node.nodeValue = next;
    } else {
        textMemo.set(node, value);
    }
};

const applyAttr = (el, name) => {
    if (!el || el.nodeType !== 1 || !el.hasAttribute(name)) return;
    if (el.closest(SKIP_ATTR_SELECTOR)) return;
    const value = el.getAttribute(name);
    if (!value) return;
    let memo = attrMemo.get(el);
    if (!memo) {
        memo = new Map();
        attrMemo.set(el, memo);
    }
    if (memo.get(name) === value) return;
    const next = translateText(value);
    if (next !== value) {
        memo.set(name, next);
        el.setAttribute(name, next);
    } else {
        memo.set(name, value);
    }
};

const scanNode = root => {
    if (!root) return;
    if (root.nodeType === 3) {
        applyTextNode(root);
        return;
    }
    if (root.nodeType !== 1) return;
    if (root.closest && root.closest(SKIP_ATTR_SELECTOR)) return;
    for (let i = 0; i < ATTRS.length; i++) {
        if (root.hasAttribute(ATTRS[i])) applyAttr(root, ATTRS[i]);
    }
    if (root.matches && root.matches(SKIP_SELECTOR)) return;
    const children = root.childNodes;
    for (let i = 0; i < children.length; i++) {
        scanNode(children[i]);
    }
};

let started = false;
export const startSpringFestival = () => {
    if (started || typeof document === 'undefined') return;
    started = true;
    document.documentElement.classList.add('fw-spring-festival');
    document.documentElement.setAttribute('lang', 'zh-CN');
    scanNode(document.body || document.documentElement);
    const observer = new MutationObserver(records => {
        for (let i = 0; i < records.length; i++) {
            const record = records[i];
            if (record.type === 'characterData') {
                applyTextNode(record.target);
            } else if (record.type === 'childList') {
                for (let j = 0; j < record.addedNodes.length; j++) {
                    scanNode(record.addedNodes[j]);
                }
            } else if (record.type === 'attributes') {
                applyAttr(record.target, record.attributeName);
            }
        }
    });
    observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ATTRS
    });
    // 懒加载的外壳 / 弹窗稍后才出现，补扫几次，确保首屏就有年味
    [300, 900, 1800].forEach(delay => {
        window.setTimeout(() => {
            if (document.body) scanNode(document.body);
        }, delay);
    });
};

if (typeof window !== 'undefined') {
    if (document.readyState === 'loading') {
        window.addEventListener('DOMContentLoaded', startSpringFestival, {once: true});
    } else {
        startSpringFestival();
    }
    window.__FLOORWARP_SPRING_FESTIVAL__ = true;
}

export default startSpringFestival;
