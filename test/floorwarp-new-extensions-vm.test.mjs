import {test} from 'node:test';
import assert from 'node:assert/strict';
import VM from 'scratch-vm';
import dispatch from 'scratch-vm/src/dispatch/central-dispatch.js';
import {registerBuiltinExtensions} from '../src/floorwarp/extensions/register.js';

const IDS = ['jgPrism', 'jgJavascript', 'jgFiles', 'jwXml', 'jwUnite'];

test('1.1.7 五个新扩展在真实 Scratch VM 中注册并执行积木', () => {
    const vm = new VM();
    registerBuiltinExtensions(vm);
    const services = {};
    for (const id of IDS) {
        assert.equal(vm.extensionManager.isBuiltinExtension(id), true, `${id} 不是内置扩展`);
        vm.extensionManager.loadExtensionIdSync(id);
        assert.equal(vm.extensionManager.isExtensionLoaded(id), true, `${id} 加载失败`);
        const service = vm.extensionManager._loadedExtensions.get(id);
        assert.ok(service, `${id} 没有运行时服务`);
        const info = dispatch.callSync(service, 'getInfo');
        assert.equal(info.id, id);
        assert.ok(info.blocks.length > 0);
        services[id] = service;
    }
    const prism = services.jgPrism;
    const encoded = dispatch.callSync(prism, 'base64Encode', {TEXT: 'FloorWarp'});
    assert.equal(dispatch.callSync(prism, 'base64Decode', {TEXT: encoded}), 'FloorWarp');
    assert.equal(dispatch.callSync(services.jwUnite, 'trueBoolean'), true);
    assert.equal(dispatch.callSync(services.jgFiles, 'isFileReaderSupported'), false);
});
