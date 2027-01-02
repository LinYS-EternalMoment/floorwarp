import React from 'react';
import PropTypes from 'prop-types';
import VM from 'scratch-vm';

import ModelerEngine from './modeler-engine.js';
import {
    createObject,
    createModel,
    cloneModel,
    deepClone,
    PRIMITIVE_DEFINITIONS
} from '../model.js';
import {
    get3DData,
    getState,
    getWorld,
    setWorldValues,
    saveModelToTarget,
    notify
} from '../engine.js';
import {
    getEdges,
    extrudeFaces,
    subdivideFaces,
    flipFaces,
    deleteSelection,
    computeStats,
    buildOBJ,
    parseOBJ
} from './mesh-ops.js';
import {importGLTF, exportGLB} from './gltf-io.js';
import {extractSkeletonAsset} from './gltf-skin.js';
import downloadBlob from '../../lib/download-blob';
import styles from './modeler.css';

const EMPTY_SELECTION = {vertices: [], edges: [], faces: []};
const round = (value, digits = 3) => {
    const factor = 10 ** digits;
    return Math.round((Number(value) || 0) * factor) / factor;
};

class VecField extends React.Component {
    constructor (props) {
        super(props);
        this.state = {text: String(round(props.value))};
        this.focused = false;
        this.handleChange = this.handleChange.bind(this);
        this.handleBlur = this.handleBlur.bind(this);
        this.handleKeyDown = this.handleKeyDown.bind(this);
        this.handleFocus = this.handleFocus.bind(this);
    }
    componentDidUpdate (prevProps) {
        if (prevProps.value !== this.props.value && !this.focused) {
            this.setState({text: String(round(this.props.value))});
        }
    }
    handleFocus () {
        this.focused = true;
    }
    handleChange (event) {
        this.setState({text: event.target.value});
    }
    handleBlur () {
        this.focused = false;
        const parsed = parseFloat(this.state.text);
        if (Number.isFinite(parsed)) {
            this.props.onCommit(parsed);
            this.setState({text: String(round(parsed))});
        } else {
            this.setState({text: String(round(this.props.value))});
        }
    }
    handleKeyDown (event) {
        if (event.key === 'Enter') event.target.blur();
        if (event.key === 'Escape') {
            this.setState({text: String(round(this.props.value))}, () => event.target.blur());
        }
    }
    render () {
        const {label, axisClass, title} = this.props;
        return (
            <div className={styles.axisField} title={title}>
                <span className={`${styles.axisLabel} ${axisClass}`}>{label}</span>
                <input
                    className={styles.axisInput}
                    type="text"
                    value={this.state.text}
                    onBlur={this.handleBlur}
                    onChange={this.handleChange}
                    onFocus={this.handleFocus}
                    onKeyDown={this.handleKeyDown}
                />
            </div>
        );
    }
}
VecField.propTypes = {
    axisClass: PropTypes.string,
    label: PropTypes.string.isRequired,
    onCommit: PropTypes.func.isRequired,
    title: PropTypes.string,
    value: PropTypes.number.isRequired
};

export default class FloorWarpModeler extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            modelIndex: 0,
            model: null,
            modelCount: 1,
            activeObjectId: null,
            mode: 'object',
            selectMode: 'face',
            shading: 'material',
            transformMode: 'translate',
            selection: EMPTY_SELECTION,
            panelTab: 'object',
            world: null,
            canUndo: false,
            canRedo: false,
            savedFlash: false,
            importMessage: ''
        };
        this.engine = null;
        this.viewport = null;
        this.fileInput = null;
        this.importTimer = null;
        this.history = [];
        this.historyIndex = -1;
        this.savedTimer = null;
        this.setViewport = this.setViewport.bind(this);
        this.setFileInput = this.setFileInput.bind(this);
        this.setEngine = this.setEngine.bind(this);

        this.handleEnginePickObject = this.handleEnginePickObject.bind(this);
        this.handleEngineSelection = this.handleEngineSelection.bind(this);
        this.handleLiveChange = this.handleLiveChange.bind(this);
        this.handleDragEnd = this.handleDragEnd.bind(this);
        this.handleKeyDown = this.handleKeyDown.bind(this);
        this.handleFileChange = this.handleFileChange.bind(this);
    }
    componentDidMount () {
        this.loadFromTarget();
        window.addEventListener('keydown', this.handleKeyDown);
    }
    componentDidUpdate (prevProps) {
        if (prevProps.targetId !== this.props.targetId) {
            this.loadFromTarget();
        }
    }
    componentWillUnmount () {
        window.removeEventListener('keydown', this.handleKeyDown);
        if (this.savedTimer) clearTimeout(this.savedTimer);
        if (this.importTimer) clearTimeout(this.importTimer);
        if (this.liveRaf) {
            cancelAnimationFrame(this.liveRaf);
            this.liveRaf = 0;
        }
        if (this.engine) {
            this.engine.dispose();
            this.engine = null;
        }
    }
    setViewport (node) {
        this.viewport = node;
        this.setEngine(node);
    }
    setFileInput (input) {
        this.fileInput = input;
    }
    getTarget () {
        const vm = this.props.vm;
        return vm.runtime && vm.runtime.getTargetById ?
            vm.runtime.getTargetById(this.props.targetId) : vm.editingTarget;
    }
    loadFromTarget () {
        const vm = this.props.vm;
        const target = this.getTarget();
        const data = get3DData(target);
        if (!data) return;
        const state = getState(target);
        const modelIndex = Math.max(0, Math.min(data.models.length - 1,
            typeof state.modelIndex === 'number' ? state.modelIndex : (data.currentModel || 0)));
        const model = deepClone(data.models[modelIndex]);
        this.history = [JSON.stringify(model)];
        this.historyIndex = 0;
        const world = deepClone(getWorld(vm));
        this.setState({
            modelIndex,
            model,
            modelCount: data.models.length,
            activeObjectId: model.objects.length ? model.objects[0].id : null,
            mode: 'object',
            selectMode: 'face',
            shading: 'material',
            transformMode: 'translate',
            selection: EMPTY_SELECTION,
            panelTab: 'object',
            world,
            canUndo: false,
            canRedo: false,
            savedFlash: false
        }, () => {
            if (this.engine) {
                this.engine.setGridGround(world.groundY);
                this.engine.setModel(model, {
                    activeObjectId: this.state.activeObjectId,
                    mode: 'object',
                    selectMode: 'face',
                    shading: 'material'
                });
                this.engine.setSelection(EMPTY_SELECTION);
            }
        });
    }
    setEngine (container) {
        if (this.engine) {
            this.engine.dispose();
            this.engine = null;
        }
        if (!container) return;
        this.engine = new ModelerEngine(container, {
            onPickObject: this.handleEnginePickObject,
            onSelectionChange: this.handleEngineSelection,
            onLiveChange: this.handleLiveChange,
            onDragEnd: this.handleDragEnd
        });
        this.engine.setGridGround(this.state.world ? this.state.world.groundY : -1);
        if (this.state.model) {
            this.engine.setModel(this.state.model, {
                activeObjectId: this.state.activeObjectId,
                mode: this.state.mode,
                selectMode: this.state.selectMode,
                shading: this.state.shading
            });
            this.engine.setSelection(this.state.selection);
            this.engine.setTransformMode(this.state.transformMode);
        }
    }
    flashSaved () {
        if (this.savedTimer) clearTimeout(this.savedTimer);
        this.setState({savedFlash: true});
        this.savedTimer = setTimeout(() => {
            if (this.engine || this.viewport) this.setState({savedFlash: false});
        }, 1400);
    }
    activeObject () {
        const {model, activeObjectId} = this.state;
        if (!model) return null;
        return model.objects.find(item => item.id === activeObjectId) || null;
    }
    syncEngine (extra = {}) {
        if (!this.engine || !this.state.model) return;
        this.engine.setModel(this.state.model, {
            activeObjectId: Object.prototype.hasOwnProperty.call(extra, 'activeObjectId') ?
                extra.activeObjectId : this.state.activeObjectId,
            mode: this.state.mode,
            selectMode: this.state.selectMode,
            shading: this.state.shading
        });
        this.engine.setSelection(extra.selection || this.state.selection);
    }
    commitModel (nextModel, options = {}) {
        const vm = this.props.vm;
        const target = this.getTarget();
        const wantedActive = Object.prototype.hasOwnProperty.call(options, 'activeObjectId') ?
            options.activeObjectId : this.state.activeObjectId;
        const activeObjectId = wantedActive && nextModel.objects.some(o => o.id === wantedActive) ?
            wantedActive : (nextModel.objects[0] ? nextModel.objects[0].id : null);
        const selection = options.selection || EMPTY_SELECTION;
        this.history = this.history.slice(0, this.historyIndex + 1);
        this.history.push(JSON.stringify(nextModel));
        if (this.history.length > 80) this.history.shift();
        this.historyIndex = this.history.length - 1;
        this.setState({
            model: nextModel,
            activeObjectId,
            selection,
            canUndo: this.historyIndex > 0,
            canRedo: false
        });
        saveModelToTarget(vm, target, nextModel);
        if (this.engine) {
            this.engine.setModel(nextModel, {
                activeObjectId,
                mode: this.state.mode,
                selectMode: this.state.selectMode,
                shading: this.state.shading
            });
            this.engine.setSelection(selection);
        }
        this.flashSaved();
    }
    restoreHistory (index) {
        if (index < 0 || index >= this.history.length) return;
        const model = JSON.parse(this.history[index]);
        this.historyIndex = index;
        const activeObjectId = model.objects.some(o => o.id === this.state.activeObjectId) ?
            this.state.activeObjectId : (model.objects[0] ? model.objects[0].id : null);
        this.setState({
            model,
            activeObjectId,
            selection: EMPTY_SELECTION,
            canUndo: index > 0,
            canRedo: index < this.history.length - 1
        });
        saveModelToTarget(this.props.vm, this.getTarget(), model);
        if (this.engine) {
            this.engine.setModel(model, {
                activeObjectId,
                mode: this.state.mode,
                selectMode: this.state.selectMode,
                shading: this.state.shading
            });
            this.engine.setSelection(EMPTY_SELECTION);
        }
        this.flashSaved();
    }
    undo () {
        this.restoreHistory(this.historyIndex - 1);
    }
    redo () {
        this.restoreHistory(this.historyIndex + 1);
    }

    // ---------- engine callbacks ----------
    handleEnginePickObject (id) {
        if (id === this.state.activeObjectId) return;
        this.setState({activeObjectId: id, selection: EMPTY_SELECTION});
        if (this.engine) this.engine.setActiveObject(id);
    }
    handleEngineSelection (selection) {
        this.setState({
            selection: {
                vertices: selection.vertices || [],
                edges: selection.edges || [],
                faces: selection.faces || []
            }
        });
    }
    handleLiveChange () {
        if (this.liveRaf) return;
        this.liveRaf = requestAnimationFrame(() => {
            this.liveRaf = 0;
            if (this.engine) this.forceUpdate();
        });
    }
    handleDragEnd () {
        if (!this.state.model) return;
        this.commitModel(deepClone(this.state.model), {selection: this.state.selection});
    }

    // ---------- modes ----------
    setMode (mode) {
        if (mode === this.state.mode) return;
        if (mode === 'edit' && !this.activeObject()) return;
        this.setState({mode, selection: EMPTY_SELECTION});
        if (this.engine) {
            this.engine.setModel(this.state.model, {
                activeObjectId: this.state.activeObjectId,
                mode,
                selectMode: this.state.selectMode,
                shading: this.state.shading
            });
            this.engine.setSelection(EMPTY_SELECTION);
            this.engine.setTransformMode(this.state.transformMode);
        }
    }
    setSelectMode (selectMode) {
        if (this.state.mode !== 'edit') return;
        this.setState({selectMode, selection: EMPTY_SELECTION});
        if (this.engine) {
            this.engine.setModel(this.state.model, {
                activeObjectId: this.state.activeObjectId,
                mode: 'edit',
                selectMode,
                shading: this.state.shading
            });
            this.engine.setSelection(EMPTY_SELECTION);
        }
    }
    setShading (shading) {
        if (shading === this.state.shading) return;
        this.setState({shading});
        if (this.engine) {
            this.engine.setModel(this.state.model, {
                activeObjectId: this.state.activeObjectId,
                mode: this.state.mode,
                selectMode: this.state.selectMode,
                shading
            });
            this.engine.setSelection(this.state.selection);
        }
    }
    setTransformMode (transformMode) {
        this.setState({transformMode});
        if (this.engine) this.engine.setTransformMode(transformMode);
    }

    // ---------- object operations ----------
    addPrimitive (type) {
        if (!this.state.model) return;
        const next = deepClone(this.state.model);
        const object = createObject(type);
        if (next.objects.length && type !== 'empty') {
            const offset = next.objects.length * 0.35;
            object.position = [offset, 0, 0];
        }
        next.objects.push(object);
        this.commitModel(next, {activeObjectId: object.id});
        if (this.state.mode === 'edit' && this.engine) {
            this.engine.focusActive();
        }
    }
    duplicateActiveObject () {
        const current = this.activeObject();
        if (!current) return;
        const next = deepClone(this.state.model);
        const copy = deepClone(current);
        copy.id = `obj_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
        copy.name = `${current.name} 副本`;
        copy.position = [copy.position[0] + 0.5, copy.position[1], copy.position[2]];
        next.objects.push(copy);
        this.commitModel(next, {activeObjectId: copy.id, selection: EMPTY_SELECTION});
    }
    deleteActiveObject () {
        const current = this.activeObject();
        if (!current) return;
        const next = deepClone(this.state.model);
        next.objects = next.objects.filter(item => item.id !== current.id);
        const nextActive = next.objects[0] ? next.objects[0].id : null;
        this.commitModel(next, {activeObjectId: nextActive, selection: EMPTY_SELECTION});
    }
    patchActiveObject (patch) {
        const current = this.activeObject();
        if (!current) return;
        const next = deepClone(this.state.model);
        const object = next.objects.find(item => item.id === current.id);
        if (!object) return;
        Object.assign(object, patch);
        this.commitModel(next, {selection: this.state.selection});
    }
    updateVecField (key, axis, value) {
        const current = this.activeObject();
        if (!current) return;
        const vector = (current[key] || [0, 0, 0]).slice();
        vector[axis] = value;
        this.patchActiveObject({[key]: vector});
    }

    // ---------- edit-mode operations ----------
    extrude () {
        const current = this.activeObject();
        if (!current || this.state.mode !== 'edit') return;
        const next = deepClone(this.state.model);
        const object = next.objects.find(item => item.id === current.id);
        const result = extrudeFaces(object, this.state.selection, 0.35);
        if (!result) return;
        this.commitModel(next, {
            selection: {vertices: result.vertices, edges: [], faces: result.capFaces}
        });
    }
    subdivide () {
        const current = this.activeObject();
        if (!current || this.state.mode !== 'edit') return;
        const next = deepClone(this.state.model);
        const object = next.objects.find(item => item.id === current.id);
        const result = subdivideFaces(object, this.state.selection);
        if (!result) return;
        this.commitModel(next, {
            selection: {vertices: [], edges: [], faces: result.faces}
        });
    }
    flipNormals () {
        const current = this.activeObject();
        if (!current || this.state.mode !== 'edit') return;
        const next = deepClone(this.state.model);
        const object = next.objects.find(item => item.id === current.id);
        flipFaces(object, this.state.selection);
        this.commitModel(next, {selection: this.state.selection});
    }
    deleteSelectedElements () {
        const current = this.activeObject();
        if (!current || this.state.mode !== 'edit') return;
        const selection = this.state.selection;
        if (!selection.vertices.length && !selection.edges.length && !selection.faces.length) return;
        const next = deepClone(this.state.model);
        const object = next.objects.find(item => item.id === current.id);
        const result = deleteSelection(object, selection);
        if (!result) return;
        this.commitModel(next, {selection: EMPTY_SELECTION});
    }
    selectAll () {
        const current = this.activeObject();
        if (!current || this.state.mode !== 'edit') return;
        const selection = {vertices: [], edges: [], faces: []};
        if (this.state.selectMode === 'vertex') {
            selection.vertices = current.vertices.map((_, index) => index);
        } else if (this.state.selectMode === 'edge') {
            selection.edges = getEdges(current).map(edge => edge.key);
        } else {
            selection.faces = current.faces.map((_, index) => index);
        }
        this.setState({selection});
        if (this.engine) this.engine.setSelection(selection);
    }
    clearSelection () {
        if (this.state.mode !== 'edit') return;
        this.setState({selection: EMPTY_SELECTION});
        if (this.engine) this.engine.setSelection(EMPTY_SELECTION);
    }

    // ---------- model management ----------
    switchModel (index) {
        const vm = this.props.vm;
        const target = this.getTarget();
        const data = get3DData(target);
        if (!data) return;
        const clamped = Math.max(0, Math.min(data.models.length - 1, index));
        const state = getState(target);
        state.modelIndex = clamped;
        data.currentModel = clamped;
        const model = deepClone(data.models[clamped]);
        this.history = [JSON.stringify(model)];
        this.historyIndex = 0;
        this.setState({
            modelIndex: clamped,
            model,
            modelCount: data.models.length,
            activeObjectId: model.objects.length ? model.objects[0].id : null,
            mode: 'object',
            selection: EMPTY_SELECTION,
            canUndo: false,
            canRedo: false
        });
        if (this.engine) {
            this.engine.setModel(model, {
                activeObjectId: model.objects.length ? model.objects[0].id : null,
                mode: 'object',
                selectMode: this.state.selectMode,
                shading: this.state.shading
            });
            this.engine.setSelection(EMPTY_SELECTION);
            this.engine.focusActive();
        }
        notify(vm, {projectChanged: true});
        this.flashSaved();
    }
    addModel () {
        const data = get3DData(this.getTarget());
        if (!data) return;
        const names = new Set(data.models.map(model => model.name));
        let index = data.models.length + 1;
        while (names.has(`3D 造型 ${index}`)) index++;
        data.models.push(createModel('cube', `3D 造型 ${index}`));
        this.switchModel(data.models.length - 1);
    }
    duplicateModel () {
        const data = get3DData(this.getTarget());
        if (!data || !this.state.model) return;
        const names = new Set(data.models.map(model => model.name));
        let name = `${this.state.model.name} 副本`;
        let suffix = 2;
        while (names.has(name)) name = `${this.state.model.name} 副本 ${suffix++}`;
        const copy = cloneModel(deepClone(this.state.model), name);
        data.models.splice(this.state.modelIndex + 1, 0, copy);
        this.switchModel(this.state.modelIndex + 1);
    }
    deleteModel () {
        const data = get3DData(this.getTarget());
        if (!data || data.models.length <= 1) return;
        data.models.splice(this.state.modelIndex, 1);
        const nextIndex = Math.min(this.state.modelIndex, data.models.length - 1);
        this.setState({modelCount: data.models.length});
        this.switchModel(nextIndex);
    }
    renameModel (name) {
        const trimmed = (name || '').trim();
        if (!trimmed || trimmed === this.state.model.name) return;
        const next = deepClone(this.state.model);
        next.name = trimmed;
        this.commitModel(next, {selection: this.state.selection});
    }

    // ---------- world ----------
    updateWorld (patch) {
        const world = {...this.state.world, ...patch};
        this.setState({world});
        setWorldValues(this.props.vm, patch);
        if (this.engine && typeof patch.groundY === 'number') {
            this.engine.setGridGround(patch.groundY);
        }
        this.flashSaved();
    }
    updateSunDirection (axis, value) {
        const direction = (this.state.world.sunDirection || [-0.45, 1, 0.65]).slice();
        direction[axis] = value;
        const length = Math.sqrt(direction[0] ** 2 + direction[1] ** 2 + direction[2] ** 2) || 1;
        this.updateWorld({sunDirection: [
            direction[0] / length, direction[1] / length, direction[2] / length
        ]});
    }

    // ---------- model import / export ----------
    exportOBJ () {
        if (!this.state.model) return;
        const text = buildOBJ(this.state.model);
        const blob = new Blob([text], {type: 'text/plain'});
        downloadBlob(`${this.state.model.name || 'model'}.obj`, blob);
    }
    exportModelGLB () {
        if (!this.state.model) return;
        exportGLB(this.state.model).then(buffer => {
            const blob = new Blob([buffer], {type: 'model/gltf-binary'});
            downloadBlob(`${this.state.model.name || 'model'}.glb`, blob);
        }).catch(() => {});
    }
    importOBJClick () {
        if (this.fileInput) this.fileInput.click();
    }
    appendImportedObjects (objects, label) {
        if (!objects.length) return;
        const next = deepClone(this.state.model);
        const offset = next.objects.length;
        objects.forEach((object, index) => {
            object.position = [((offset + index) % 3 - 1) * 0.5, 0, -Math.floor((offset + index) / 3) * 0.5];
            next.objects.push(object);
        });
        this.commitModel(next, {activeObjectId: objects[0].id});
        if (this.engine) this.engine.focusActive();
        this.setState({importMessage: label});
        if (this.importTimer) clearTimeout(this.importTimer);
        this.importTimer = setTimeout(() => this.setState({importMessage: ''}), 2600);
    }
    handleFileChange (event) {
        const file = event.target.files && event.target.files[0];
        event.target.value = '';
        if (!file || !this.state.model) return;
        const lower = (file.name || '').toLowerCase();
        if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
            const reader = new FileReader();
            reader.onload = () => {
                Promise.all([
                    importGLTF(reader.result, file.name.replace(/\.[^.]+$/, '')),
                    extractSkeletonAsset(reader.result).catch(() => null)
                ]).then(([objects, skeletonData]) => {
                    const suffix = skeletonData ? '，含骨骼动画' : '';
                    this.appendImportedObjects(objects, `已导入 ${file.name}（${objects.length} 个部件）${suffix}`);
                    if (skeletonData) {
                        const next = deepClone(this.state.model);
                        next.skeletonData = skeletonData;
                        this.commitModel(next, {});
                    }
                }).catch(error => {
                    this.setState({importMessage: `导入失败：${error && error.message ? error.message : '无法解析'}`});
                });
            };
            reader.readAsArrayBuffer(file);
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const objects = parseOBJ(String(reader.result || ''), createObject);
            this.appendImportedObjects(objects, `已导入 ${file.name}（${objects.length} 个部件）`);
        };
        reader.readAsText(file);
    }

    // ---------- keyboard ----------
    handleKeyDown (event) {
        const target = event.target;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' || target.isContentEditable)) {
            return;
        }
        const ctrl = event.ctrlKey || event.metaKey;
        const key = event.key;
        if (ctrl && (key === 'z' || key === 'Z')) {
            event.preventDefault();
            if (event.shiftKey) this.redo();
            else this.undo();
            return;
        }
        if (ctrl && (key === 'y' || key === 'Y')) {
            event.preventDefault();
            this.redo();
            return;
        }
        if (ctrl && (key === 'd' || key === 'D')) {
            event.preventDefault();
            this.duplicateActiveObject();
            return;
        }
        if (ctrl || event.altKey) return;
        switch (key) {
        case 'Tab':
            event.preventDefault();
            this.setMode(this.state.mode === 'object' ? 'edit' : 'object');
            break;
        case '1':
            this.setSelectMode('vertex');
            break;
        case '2':
            this.setSelectMode('edge');
            break;
        case '3':
            this.setSelectMode('face');
            break;
        case 'g':
        case 'G':
            this.setTransformMode('translate');
            break;
        case 'r':
        case 'R':
            this.setTransformMode('rotate');
            break;
        case 's':
        case 'S':
            this.setTransformMode('scale');
            break;
        case 'e':
        case 'E':
            this.extrude();
            break;
        case 'a':
        case 'A':
            this.selectAll();
            break;
        case 'f':
        case 'F':
            if (this.engine) this.engine.focusActive();
            break;
        case 'x':
        case 'X':
        case 'Delete':
        case 'Backspace':
            event.preventDefault();
            if (this.state.mode === 'edit') this.deleteSelectedElements();
            else this.deleteActiveObject();
            break;
        case 'Escape':
            this.clearSelection();
            break;
        default:
            break;
        }
    }

    // ---------- panels ----------
    renderWorldPanel () {
        const world = this.state.world;
        if (!world) return null;
        const slider = (label, key, min, max, step, digits = 2) => (
            <div className={styles.sliderRow} key={key}>
                <span className={styles.sliderLabel}>{label}</span>
                <input
                    className={styles.slider}
                    max={max}
                    min={min}
                    step={step}
                    type="range"
                    value={world[key]}
                    onChange={e => this.updateWorld({[key]: parseFloat(e.target.value)})}
                />
                <input
                    className={styles.numberMini}
                    step={step}
                    type="number"
                    value={round(world[key], digits)}
                    onChange={e => {
                        const n = parseFloat(e.target.value);
                        if (Number.isFinite(n)) this.updateWorld({[key]: n});
                    }}
                />
            </div>
        );
        const direction = world.sunDirection || [-0.45, 1, 0.65];
        return (
            <React.Fragment>
                <div className={styles.section}>
                    <h4 className={styles.sectionTitle}>3D 相机（舞台）</h4>
                    {slider('视野 FOV', 'cameraFov', 10, 120, 1, 0)}
                    {slider('距离', 'cameraDistance', 1.5, 40, 0.1, 1)}
                    {slider('水平环绕', 'cameraYaw', -180, 180, 1, 0)}
                    {slider('俯仰', 'cameraPitch', -85, 85, 1, 0)}
                    <div className={styles.row}>
                        <span className={styles.rowLabel}>重置相机</span>
                        <button
                            className={styles.btn}
                            type="button"
                            onClick={() => this.updateWorld({
                                cameraFov: 40,
                                cameraDistance: 8.2,
                                cameraYaw: 0,
                                cameraPitch: 0,
                                cameraFree: false,
                                cameraPos: [0, 0, 8.2],
                                cameraTarget: [0, 0, 0]
                            })}
                        >恢复默认</button>
                    </div>
                </div>
                <div className={styles.section}>
                    <h4 className={styles.sectionTitle}>光照与环境</h4>
                    {slider('环境光', 'ambient', 0, 4, 0.05, 2)}
                    {slider('太阳强度', 'sunIntensity', 0, 10, 0.05, 2)}
                    <div className={styles.row}>
                        <span className={styles.rowLabel}>太阳颜色</span>
                        <div className={styles.colorRow}>
                            <input
                                className={styles.colorInput}
                                type="color"
                                value={/^#[0-9a-fA-F]{6}$/.test(world.sunColor) ? world.sunColor : '#ffffff'}
                                onChange={e => this.updateWorld({sunColor: e.target.value})}
                            />
                        </div>
                    </div>
                    <div className={styles.row}>
                        <span className={styles.rowLabel}>太阳方向</span>
                        <div className={styles.vecRow}>
                            <VecField
                                axisClass={styles.axisX}
                                label="X"
                                value={direction[0]}
                                onCommit={value => this.updateSunDirection(0, value)}
                            />
                            <VecField
                                axisClass={styles.axisY}
                                label="Y"
                                value={direction[1]}
                                onCommit={value => this.updateSunDirection(1, value)}
                            />
                            <VecField
                                axisClass={styles.axisZ}
                                label="Z"
                                value={direction[2]}
                                onCommit={value => this.updateSunDirection(2, value)}
                            />
                        </div>
                    </div>
                </div>
                <div className={styles.section}>
                    <h4 className={styles.sectionTitle}>地面与阴影</h4>
                    {slider('地面高度', 'groundY', -6, 4, 0.05, 2)}
                    <label className={styles.checkboxRow}>
                        <input
                            checked={Boolean(world.groundVisible)}
                            type="checkbox"
                            onChange={e => this.updateWorld({groundVisible: e.target.checked})}
                        />
                        显示地面网格
                    </label>
                    <label className={styles.checkboxRow}>
                        <input
                            checked={world.showShadow !== false}
                            type="checkbox"
                            onChange={e => this.updateWorld({showShadow: e.target.checked})}
                        />
                        启用实时阴影
                    </label>
                    <div className={styles.emptyHint}>
                        这些设置会立即应用到舞台上的 3D 场景，并随项目自动保存。积木中的「3D 相机 / 光照」积木也可以在运行时修改它们。
                    </div>
                </div>
            </React.Fragment>
        );
    }
    renderObjectPanel () {
        const {model, modelIndex, modelCount, mode, activeObjectId, selection} = this.state;
        const object = this.activeObject();
        const stats = object ? computeStats(object) : null;
        const selectionCount = selection.vertices.length + selection.edges.length + selection.faces.length;
        const data = get3DData(this.getTarget());
        const modelNames = data ? data.models.map(item => item.name) : [model.name];
        return (
            <React.Fragment>
                <div className={styles.section}>
                    <h4 className={styles.sectionTitle}>3D 模型（相当于造型）</h4>
                    <div className={styles.row}>
                        <span className={styles.rowLabel}>模型</span>
                        <select
                            className={`${styles.select} ${styles.rowWide}`}
                            value={modelIndex}
                            onChange={e => this.switchModel(parseInt(e.target.value, 10))}
                        >
                            {modelNames.map((name, index) => (
                                <option key={index} value={index}>{index + 1}. {name}</option>
                            ))}
                        </select>
                    </div>
                    <div className={styles.row}>
                        <span className={styles.rowLabel}>名称</span>
                        <input
                            className={`${styles.textInput} ${styles.rowWide}`}
                            defaultValue={model.name}
                            key={`mname-${model.id}`}
                            onBlur={e => this.renameModel(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === 'Enter') e.target.blur();
                            }}
                        />
                    </div>
                    <div className={styles.row}>
                        <button className={styles.btn} type="button" onClick={() => this.addModel()}>＋ 新建模型</button>
                        <button className={styles.btn} type="button" onClick={() => this.duplicateModel()}>复制</button>
                        <button
                            className={`${styles.btn} ${styles.btnDanger}`}
                            disabled={modelCount <= 1}
                            type="button"
                            onClick={() => this.deleteModel()}
                        >删除</button>
                    </div>
                </div>
                {!object ? (
                    <div className={styles.emptyHint}>
                        当前模型为空。请在顶部「添加」菜单中选择一个几何体，或切换到编辑模式后使用左侧工具。
                    </div>
                ) : (
                    <React.Fragment>
                        <div className={styles.section}>
                            <h4 className={styles.sectionTitle}>
                                当前物体
                                <span className={styles.selectedChip}>{object.primitive || 'mesh'}</span>
                            </h4>
                            <div className={styles.row}>
                                <span className={styles.rowLabel}>名称</span>
                                <input
                                    className={`${styles.textInput} ${styles.rowWide}`}
                                    defaultValue={object.name}
                                    key={`oname-${object.id}-${activeObjectId}`}
                                    onBlur={e => {
                                        const value = e.target.value.trim();
                                        if (value && value !== object.name) this.patchActiveObject({name: value});
                                    }}
                                    onKeyDown={e => {
                                        if (e.key === 'Enter') e.target.blur();
                                    }}
                                />
                            </div>
                            <label className={styles.checkboxRow}>
                                <input
                                    checked={object.visible !== false}
                                    type="checkbox"
                                    onChange={e => this.patchActiveObject({visible: e.target.checked})}
                                />
                                在舞台与视口中可见
                            </label>
                        </div>
                        <div className={styles.section}>
                            <h4 className={styles.sectionTitle}>变换</h4>
                            <div className={styles.row}>
                                <span className={styles.rowLabel}>位置</span>
                                <div className={styles.vecRow}>
                                    <VecField axisClass={styles.axisX} label="X" value={object.position[0]} onCommit={v => this.updateVecField('position', 0, v)} />
                                    <VecField axisClass={styles.axisY} label="Y" value={object.position[1]} onCommit={v => this.updateVecField('position', 1, v)} />
                                    <VecField axisClass={styles.axisZ} label="Z" value={object.position[2]} onCommit={v => this.updateVecField('position', 2, v)} />
                                </div>
                            </div>
                            <div className={styles.row}>
                                <span className={styles.rowLabel}>旋转 °</span>
                                <div className={styles.vecRow}>
                                    <VecField axisClass={styles.axisX} label="X" value={object.rotation[0]} onCommit={v => this.updateVecField('rotation', 0, v)} />
                                    <VecField axisClass={styles.axisY} label="Y" value={object.rotation[1]} onCommit={v => this.updateVecField('rotation', 1, v)} />
                                    <VecField axisClass={styles.axisZ} label="Z" value={object.rotation[2]} onCommit={v => this.updateVecField('rotation', 2, v)} />
                                </div>
                            </div>
                            <div className={styles.row}>
                                <span className={styles.rowLabel}>缩放</span>
                                <div className={styles.vecRow}>
                                    <VecField axisClass={styles.axisX} label="X" value={object.scale[0]} onCommit={v => this.updateVecField('scale', 0, v)} />
                                    <VecField axisClass={styles.axisY} label="Y" value={object.scale[1]} onCommit={v => this.updateVecField('scale', 1, v)} />
                                    <VecField axisClass={styles.axisZ} label="Z" value={object.scale[2]} onCommit={v => this.updateVecField('scale', 2, v)} />
                                </div>
                            </div>
                        </div>
                        <div className={styles.section}>
                            <h4 className={styles.sectionTitle}>材质</h4>
                            <div className={styles.row}>
                                <span className={styles.rowLabel}>颜色</span>
                                <div className={styles.colorRow}>
                                    <input
                                        className={styles.colorInput}
                                        type="color"
                                        value={/^#[0-9a-fA-F]{6}$/.test(object.color) ? object.color : '#4c9aff'}
                                        onChange={e => this.patchActiveObject({color: e.target.value})}
                                    />
                                    <span className={styles.rowWide}>{object.color}</span>
                                </div>
                            </div>
                            <div className={styles.sliderRow}>
                                <span className={styles.sliderLabel}>金属度</span>
                                <input
                                    className={styles.slider}
                                    max={1}
                                    min={0}
                                    step={0.01}
                                    type="range"
                                    value={object.metalness == null ? 0.12 : object.metalness}
                                    onChange={e => this.patchActiveObject({metalness: parseFloat(e.target.value)})}
                                />
                                <span className={styles.numberMini}>{round(object.metalness == null ? 0.12 : object.metalness, 2)}</span>
                            </div>
                            <div className={styles.sliderRow}>
                                <span className={styles.sliderLabel}>粗糙度</span>
                                <input
                                    className={styles.slider}
                                    max={1}
                                    min={0}
                                    step={0.01}
                                    type="range"
                                    value={object.roughness == null ? 0.48 : object.roughness}
                                    onChange={e => this.patchActiveObject({roughness: parseFloat(e.target.value)})}
                                />
                                <span className={styles.numberMini}>{round(object.roughness == null ? 0.48 : object.roughness, 2)}</span>
                            </div>
                            <div className={styles.sliderRow}>
                                <span className={styles.sliderLabel}>不透明度</span>
                                <input
                                    className={styles.slider}
                                    max={1}
                                    min={0.05}
                                    step={0.01}
                                    type="range"
                                    value={object.opacity == null ? 1 : object.opacity}
                                    onChange={e => this.patchActiveObject({opacity: parseFloat(e.target.value)})}
                                />
                                <span className={styles.numberMini}>{round(object.opacity == null ? 1 : object.opacity, 2)}</span>
                            </div>
                            <label className={styles.checkboxRow}>
                                <input
                                    checked={Boolean(object.smooth)}
                                    type="checkbox"
                                    onChange={e => this.patchActiveObject({smooth: e.target.checked})}
                                />
                                平滑着色
                            </label>
                        </div>
                        <div className={styles.section}>
                            <h4 className={styles.sectionTitle}>几何统计</h4>
                            <div className={styles.statsGrid}>
                                <div className={styles.statCard}>
                                    <div className={styles.statValue}>{stats.vertices}</div>
                                    <div className={styles.statLabel}>顶点</div>
                                </div>
                                <div className={styles.statCard}>
                                    <div className={styles.statValue}>{stats.edges}</div>
                                    <div className={styles.statLabel}>边</div>
                                </div>
                                <div className={styles.statCard}>
                                    <div className={styles.statValue}>{stats.faces}</div>
                                    <div className={styles.statLabel}>面</div>
                                </div>
                                <div className={styles.statCard}>
                                    <div className={styles.statValue}>{stats.triangles}</div>
                                    <div className={styles.statLabel}>三角面</div>
                                </div>
                            </div>
                        </div>
                    </React.Fragment>
                )}
                {mode === 'edit' ? (
                    <div className={styles.section}>
                        <h4 className={styles.sectionTitle}>编辑模式</h4>
                        <div className={styles.emptyHint}>
                            已选择 {selectionCount} 个元素（顶点 {selection.vertices.length} / 边 {selection.edges.length} / 面 {selection.faces.length}）。
                            使用左侧工具或快捷键：E 挤出、X 删除、A 全选、Tab 返回物体模式。
                        </div>
                        <button className={styles.btn} type="button" onClick={() => this.clearSelection()}>清除选择</button>
                    </div>
                ) : null}
            </React.Fragment>
        );
    }

    render () {
        const {
            model, modelCount, modelIndex, mode, selectMode, shading,
            selection, panelTab, canUndo, canRedo, savedFlash, transformMode
        } = this.state;
        if (!model) {
            return (
                <div className={styles.modeler} data-fw-surface="modeler">
                    <div className={styles.emptyHint} style={{padding: 24}}>
                        无法读取 3D 数据。
                    </div>
                </div>
            );
        }
        const object = this.activeObject();
        const stats = object ? computeStats(object) : null;
        const selectionCount = selection.vertices.length + selection.edges.length + selection.faces.length;
        const editMode = mode === 'edit';
        const hasFace = selection.faces.length > 0;
        const hasAnySelection = selectionCount > 0;

        return (
            <div className={styles.modeler} data-fw-surface="modeler">
                <div className={styles.topbar}>
                    <div className={styles.brand}>
                        <svg className={styles.brandCube} viewBox="0 0 24 24">
                            <path d="M12 2 21 7.5v9L12 22 3 16.5v-9z" fill="#855cd6" />
                            <path d="M12 2 21 7.5 12 13 3 7.5z" fill="#b39ded" />
                            <path d="M12 13v9L3 16.5v-9z" fill="#6a42b8" />
                        </svg>
                        FloorWarp 3D 建模
                    </div>
                    <div className={styles.group}>
                        <button
                            className={`${styles.btn} ${!editMode ? styles.btnActive : ''}`}
                            type="button"
                            onClick={() => this.setMode('object')}
                        >物体模式</button>
                        <button
                            className={`${styles.btn} ${editMode ? styles.btnActive : ''}`}
                            disabled={!object}
                            type="button"
                            onClick={() => this.setMode('edit')}
                        >编辑模式</button>
                    </div>
                    {editMode ? (
                        <div className={styles.group}>
                            <button
                                className={`${styles.btn} ${selectMode === 'vertex' ? styles.btnActive : ''}`}
                                type="button"
                                onClick={() => this.setSelectMode('vertex')}
                            >顶点 1</button>
                            <button
                                className={`${styles.btn} ${selectMode === 'edge' ? styles.btnActive : ''}`}
                                type="button"
                                onClick={() => this.setSelectMode('edge')}
                            >边 2</button>
                            <button
                                className={`${styles.btn} ${selectMode === 'face' ? styles.btnActive : ''}`}
                                type="button"
                                onClick={() => this.setSelectMode('face')}
                            >面 3</button>
                        </div>
                    ) : null}
                    <div className={styles.group}>
                        <button
                            className={`${styles.btn} ${shading === 'material' ? styles.btnActive : ''}`}
                            type="button"
                            onClick={() => this.setShading('material')}
                        >材质</button>
                        <button
                            className={`${styles.btn} ${shading === 'wireframe' ? styles.btnActive : ''}`}
                            type="button"
                            onClick={() => this.setShading('wireframe')}
                        >线框</button>
                    </div>
                    <select
                        className={styles.select}
                        title="添加几何体"
                        value=""
                        onChange={e => {
                            if (e.target.value) this.addPrimitive(e.target.value);
                        }}
                    >
                        <option value="">＋ 添加几何体…</option>
                        {PRIMITIVE_DEFINITIONS.map(def => (
                            <option key={def.id} value={def.id}>{def.label}</option>
                        ))}
                    </select>
                    <div className={styles.group}>
                        <button
                            className={styles.btn}
                            disabled={!canUndo}
                            title="撤销 (Ctrl+Z)"
                            type="button"
                            onClick={() => this.undo()}
                        >撤销</button>
                        <button
                            className={styles.btn}
                            disabled={!canRedo}
                            title="重做 (Ctrl+Y)"
                            type="button"
                            onClick={() => this.redo()}
                        >重做</button>
                    </div>
                    <div className={styles.group}>
                        <button
                            className={styles.btn}
                            title="导入 Blender / Godot 模型（.glb .gltf）或 .obj"
                            type="button"
                            onClick={() => this.importOBJClick()}
                        >导入模型</button>
                        <button className={styles.btn} title="导出 OBJ" type="button" onClick={() => this.exportOBJ()}>导出 OBJ</button>
                        <button className={styles.btn} title="导出为 glTF 二进制 (.glb)，可用于 Blender / Godot" type="button" onClick={() => this.exportModelGLB()}>导出 GLB</button>
                    </div>
                    <div className={styles.spacer} />
                    <span className={styles.savedBadge} style={{opacity: (savedFlash || this.state.importMessage) ? 1 : 0}}>
                        {this.state.importMessage || '已自动保存到项目'}
                    </span>
                </div>

                <div className={styles.main}>
                    <div className={styles.toolbar}>
                        <button
                            className={`${styles.toolBtn} ${this.state.transformMode === 'translate' ? styles.toolBtnActive : ''}`}
                            title="移动 (G)"
                            type="button"
                            onClick={() => this.setTransformMode('translate')}
                        ><span className={styles.toolBtnLabel}>移动</span></button>
                        <button
                            className={`${styles.toolBtn} ${this.state.transformMode === 'rotate' ? styles.toolBtnActive : ''}`}
                            title="旋转 (R)"
                            type="button"
                            onClick={() => this.setTransformMode('rotate')}
                        ><span className={styles.toolBtnLabel}>旋转</span></button>
                        <button
                            className={`${styles.toolBtn} ${this.state.transformMode === 'scale' ? styles.toolBtnActive : ''}`}
                            title="缩放 (S)"
                            type="button"
                            onClick={() => this.setTransformMode('scale')}
                        ><span className={styles.toolBtnLabel}>缩放</span></button>
                        <div className={styles.toolDivider} />
                        <button
                            className={styles.toolBtn}
                            disabled={!editMode || !hasFace}
                            title={hasFace ? '挤出所选面 (E)' : '挤出需要先选中至少一个面'}
                            type="button"
                            onClick={() => this.extrude()}
                        ><span className={styles.toolBtnLabel}>挤出</span></button>
                        <button
                            className={styles.toolBtn}
                            disabled={!editMode || !hasFace}
                            title={hasFace ? '细分所选面' : '细分需要先选中至少一个面'}
                            type="button"
                            onClick={() => this.subdivide()}
                        ><span className={styles.toolBtnLabel}>细分</span></button>
                        <button
                            className={styles.toolBtn}
                            disabled={!editMode || !hasFace}
                            title={hasFace ? '翻转所选面的法线' : '翻转需要先选中至少一个面'}
                            type="button"
                            onClick={() => this.flipNormals()}
                        ><span className={styles.toolBtnLabel}>翻转</span></button>
                        <button
                            className={styles.toolBtn}
                            disabled={!editMode || !hasAnySelection}
                            title={hasAnySelection ? '删除所选 (X)' : '删除需要先选中顶点 / 边 / 面'}
                            type="button"
                            onClick={() => this.deleteSelectedElements()}
                        ><span className={styles.toolBtnLabel}>删除</span></button>
                        <button
                            className={styles.toolBtn}
                            disabled={!editMode}
                            title="全选当前物体的所有元素 (A)"
                            type="button"
                            onClick={() => this.selectAll()}
                        ><span className={styles.toolBtnLabel}>全选</span></button>
                        <div className={styles.toolDivider} />
                        <button
                            className={styles.toolBtn}
                            disabled={!object}
                            title="复制物体 (Ctrl+D)"
                            type="button"
                            onClick={() => this.duplicateActiveObject()}
                        ><span className={styles.toolBtnLabel}>复制</span></button>
                        <button
                            className={styles.toolBtn}
                            disabled={!object}
                            title="聚焦所选 (F)"
                            type="button"
                            onClick={() => this.engine && this.engine.focusActive()}
                        ><span className={styles.toolBtnLabel}>聚焦</span></button>
                        <button
                            className={styles.toolBtn}
                            title="复位视角"
                            type="button"
                            onClick={() => this.engine && this.engine.resetView()}
                        ><span className={styles.toolBtnLabel}>视角</span></button>
                    </div>

                    <div className={styles.viewport} ref={this.setViewport}>
                        <div className={styles.viewportBadge}>
                            <span className={styles.badge}>{editMode ? '编辑模式' : '物体模式'}</span>
                            {editMode ? (
                                <span className={`${styles.badge} ${styles.badgeAccent}`}>
                                    {selectMode === 'vertex' ? '顶点选择' : (selectMode === 'edge' ? '边选择' : '面选择')}
                                    {selectionCount ? ` · ${selectionCount}` : ''}
                                </span>
                            ) : (object ? <span className={styles.badge}>{object.name}</span> : null)}
                            <span className={styles.badge}>模型 {modelIndex + 1}/{modelCount}</span>
                        </div>
                        <div className={styles.statusbar}>
                            <div className={styles.helpKeys}>
                                <span className={styles.toolBadge}>
                                    {transformMode === 'rotate' ? '旋转' : (transformMode === 'scale' ? '缩放' : '移动')}
                                </span>
                                <span><b>左键拖动</b> 旋转视角</span>
                                <span><b>右键</b> 平移</span>
                                <span><b>滚轮</b> 缩放</span>
                                <span><b>Tab</b> 模式</span>
                                <span><b>G/R/S</b> 工具</span>
                            </div>
                            <div>
                                {stats ? `顶点 ${stats.vertices} · 边 ${stats.edges} · 面 ${stats.faces}` : '空模型'}
                            </div>
                        </div>
                    </div>

                    <div className={styles.sidebar}>
                        <div className={styles.panelTabs}>
                            <button
                                className={`${styles.panelTab} ${panelTab === 'object' ? styles.panelTabActive : ''}`}
                                type="button"
                                onClick={() => this.setState({panelTab: 'object'})}
                            >物体</button>
                            <button
                                className={`${styles.panelTab} ${panelTab === 'world' ? styles.panelTabActive : ''}`}
                                type="button"
                                onClick={() => this.setState({panelTab: 'world'})}
                            >世界</button>
                        </div>
                        <div className={styles.panelBody}>
                            {panelTab === 'object' ? this.renderObjectPanel() : this.renderWorldPanel()}
                        </div>
                    </div>
                </div>
                <input
                    accept=".obj,.glb,.gltf"
                    ref={this.setFileInput}
                    style={{display: 'none'}}
                    type="file"
                    onChange={this.handleFileChange}
                />
            </div>
        );
    }
}

FloorWarpModeler.propTypes = {
    targetId: PropTypes.string.isRequired,
    vm: PropTypes.instanceOf(VM).isRequired
};
