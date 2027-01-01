import twTranslations from './generated-translations.json';

// FloorWarp 补充：上游中文包里仍是英文的菜单项，以及混排的反馈按钮文案
const FW_LOCALE_OVERRIDES = {
    'zh-cn': {
        'gui.menuBar.settings': '设置',
        'tw.feedbackButton': '问题反馈'
    },
    'zh-tw': {
        'gui.menuBar.settings': '設定',
        'tw.feedbackButton': '問題回報'
    }
};

const addAdditionalTranslations = editorMessages => {
    for (const locale of Object.keys(editorMessages)) {
        const toMixIn = twTranslations[locale.toLowerCase()];
        if (toMixIn) {
            Object.assign(editorMessages[locale], toMixIn);
        }
        const patch = FW_LOCALE_OVERRIDES[locale.toLowerCase()];
        if (patch) {
            Object.assign(editorMessages[locale], patch);
        }
    }

    // We reuse our `es` translations for `es-419` instead of maintaining separate translations.
    Object.assign(editorMessages['es-419'], twTranslations.es);
};

export default addAdditionalTranslations;
