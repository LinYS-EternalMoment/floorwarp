/* eslint-disable */
// 移植自 PenguinMod（jw_encrypt），仅改写 require 头与少量兼容补丁，逻辑保持原样。
const {BlockType, ArgumentType, BlockShape, TargetType, Cast, formatMessage, createTranslate, fwRuntimeProxy} = require('../_pmcompat');
const vm = fwRuntimeProxy();


/**
 * Class for Proto blocks
 * @constructor
 */
class jwEncrypt {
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
            autoLoad: true,
            id: 'jwEncrypt',
            name: 'Encrypt',
            // blockIconURI: blockIconURI,
            color1: '#ffdc7a',
            color2: '#ffd45e',
            blocks: [
                {
                    opcode: 'encrypt',
                    text: formatMessage({
                        id: 'jwEncrypt.blocks.encrypt',
                        default: 'encrypt [MENU] [VALUE]',
                        description: 'Encrypt a string'
                    }),
                    disableMonitor: true,
                    blockType: BlockType.COMMAND,
                    arguments: {
                        VALUE: {
                            type: ArgumentType.STRING,
                            defaultValue: "string"
                        },
                        MENU: {
                            type: ArgumentType.STRING,
                            defaultValue: 'base64',
                            menu: 'encrypt'
                        }
                    }
                }
            ],
            menus: {
                encrypt: [
                    'base64'
                ]
            }
        };
    }

    encrypt() {
        return "test";
    }
}

module.exports = jwEncrypt;

