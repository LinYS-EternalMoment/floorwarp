/* eslint-disable */
// 移植自 PenguinMod（jg_shaders），仅改写 require 头与少量兼容补丁，逻辑保持原样。
const {BlockType, ArgumentType, BlockShape, TargetType, Cast, formatMessage, createTranslate, fwRuntimeProxy} = require('../_pmcompat');
const vm = fwRuntimeProxy();


/**
 * Class for Shaders blocks
 * @constructor
 */
class jgShadersBlocks {
    constructor(runtime) {
        /**
         * The runtime instantiating this block package.
         * @type {Runtime}
         */
        this.runtime = runtime;
    }

    /**
     * @returns {object} metadata for this extension and its blocks.
     */
    getInfo() {
        return {
            id: 'jgShaders',
            name: 'Shaders',
            blocks: [
                {
                    opcode: 'enableShader',
                    text: 'enable [SHADER]',
                    blockType: BlockType.COMMAND,
                    arguments: {
                        SHADER: {
                            menu: "shaders"
                        }
                    }
                },
                {
                    opcode: 'disableShader',
                    text: 'disable [SHADER]',
                    blockType: BlockType.COMMAND,
                    arguments: {
                        SHADER: {
                            menu: "shaders"
                        }
                    }
                },
            ],
            menus: {
                shaders: {
                    items: [
                        'bloom'
                    ]
                },
            }
        };
    }

    enableShader(args) {
        const shader = Cast.toString(args.SHADER).toLowerCase();
    }
    disableShader(args) {
        const shader = Cast.toString(args.SHADER).toLowerCase();
    }
}

module.exports = jgShadersBlocks;

