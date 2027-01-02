/**
 * Ztodo 单块转码检查：把一块积木（inspectBlock 的结果）编译成各目标语言的小片段。
 * 复用完整项目的编译器，再按「角色：单块」这一节截取，保证和整项目导出的写法一致。
 */
import {generateZtodo, ZTODO_LANGUAGES} from './compilers.js';

const SNIPPET_NAME = '单块';
const STOP_LINES = {
    gdscript: /^\tfunc _ready\(\) -> void:$/,
    pygame: /^def build_sprites\(app\):$/,
    unreal: /^\};$/,
    javascript: /^const app = new FwApp/,
    lua: /^local app$/
};

const extractSection = (full, langId) => {
    const lines = String(full || '').split('\n');
    const start = lines.findIndex(line => line.indexOf(`角色：${SNIPPET_NAME}`) !== -1);
    if (start < 0) return '';
    const stop = STOP_LINES[langId];
    let end = lines.length;
    if (stop) {
        for (let i = start + 1; i < lines.length; i++) {
            if (stop.test(lines[i])) {
                end = i;
                break;
            }
        }
    }
    const body = lines.slice(start + 1, end);
    if (langId === 'unreal') body.push('};');
    return body.join('\n').trim();
};

export const blockSnippets = inspection => {
    if (!inspection) return [];
    const text = inspection.text || '';
    const gfl = inspection.gfl || '';
    const project = [{
        id: 'fw-block-snippet',
        name: SNIPPET_NAME,
        isStage: false,
        code: text,
        gfl,
        tree: inspection.node ? [[inspection.node]] : []
    }];
    return ZTODO_LANGUAGES.map(lang => {
        if (lang.id === 'dofloor') return {...lang, code: text};
        if (lang.id === 'gfl') return {...lang, code: gfl};
        let code = '';
        try {
            code = extractSection(generateZtodo(lang.id, project), lang.id);
        } catch (e) {
            code = `（转换失败：${(e && e.message) || e}）`;
        }
        return {...lang, code: code || '（这种语言暂时无法转换这一块积木）'};
    });
};

export const BLOCK_LANGUAGE_TABS = ZTODO_LANGUAGES.map(({id, name}) => ({id, name}));
