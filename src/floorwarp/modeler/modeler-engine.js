import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {TransformControls} from 'three/examples/jsm/controls/TransformControls.js';

import {buildGeometry, buildMaterial, updateGeometryFromObject} from '../three-runtime.js';
import {
    edgeKey,
    getEdges,
    parseEdgeKey,
    selectionCentroid,
    selectionVertexIndices
} from './mesh-ops.js';

const degToRad = deg => (deg * Math.PI) / 180;
const radToDeg = rad => (rad * 180) / Math.PI;

const disposeObject = root => {
    root.traverse(child => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
            if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
            else child.material.dispose();
        }
    });
};

export default class ModelerEngine {
    constructor (container, callbacks = {}) {
        this.container = container;
        this.callbacks = callbacks;
        this.model = null;
        this.activeObjectId = null;
        this.mode = 'object';
        this.selectMode = 'face';
        this.shading = 'material';
        this.selection = {vertices: [], edges: [], faces: []};
        this.objectRoots = new Map();
        this.objectMeshes = new Map();
        this.triToFace = [];
        this.helperGroup = null;
        this.wireLines = null;
        this.pointsObj = null;
        this.faceHighlight = null;
        this.edgeList = [];
        this.dragStartVertices = null;
        this.dragPivotStart = null;
        this.pointerDownPos = null;
        this.disposed = false;

        this.renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.domElement.style.display = 'block';
        this.renderer.domElement.style.width = '100%';
        this.renderer.domElement.style.height = '100%';
        this.renderer.domElement.style.outline = 'none';
        container.appendChild(this.renderer.domElement);
        this.canvas = this.renderer.domElement;

        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.Fog(0x1c2029, 28, 70);
        this.camera = new THREE.PerspectiveCamera(45, 1, 0.05, 500);
        this.camera.position.set(4.6, 3.6, 6.2);

        this.controls = new OrbitControls(this.camera, this.canvas);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.12;
        this.controls.rotateSpeed = 0.9;
        this.controls.zoomToCursor = true;
        this.controls.target.set(0, 0, 0);
        // Blender / three.js editor style: left or middle drag orbits, right drag pans,
        // Shift + drag pans, wheel zooms toward the cursor.
        this.controls.mouseButtons = {
            LEFT: THREE.MOUSE.ROTATE,
            MIDDLE: THREE.MOUSE.ROTATE,
            RIGHT: THREE.MOUSE.PAN
        };
        this.controls.minDistance = 0.25;
        this.controls.maxDistance = 120;
        this.cameraTween = null;
        this.handleModifierKey = event => {
            const pan = Boolean(event.shiftKey);
            const orbitButton = pan ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
            if (this.controls.mouseButtons.LEFT !== orbitButton) {
                this.controls.mouseButtons.LEFT = orbitButton;
                this.controls.mouseButtons.MIDDLE = orbitButton;
            }
        };
        window.addEventListener('keydown', this.handleModifierKey);
        window.addEventListener('keyup', this.handleModifierKey);
        this.canvas.addEventListener('wheel', () => {
            this.cameraTween = null;
        }, {passive: true});

        this.hemiLight = new THREE.HemisphereLight(0xf2f6ff, 0x2a3142, 1.15);
        this.scene.add(this.hemiLight);
        this.sunLight = new THREE.DirectionalLight(0xffffff, 2.4);
        this.sunLight.position.set(4.5, 8, 5.5);
        this.scene.add(this.sunLight);
        const fillLight = new THREE.DirectionalLight(0x88aaff, 0.55);
        fillLight.position.set(-6, 3, -5);
        this.scene.add(fillLight);

        this.grid = new THREE.GridHelper(24, 24, 0x8d99b3, 0xc3cbd9);
        this.grid.material.transparent = true;
        this.grid.material.opacity = 0.8;
        this.grid.position.y = -1;
        this.scene.add(this.grid);
        this.axes = new THREE.AxesHelper(1.4);
        this.axes.position.y = -0.997;
        this.scene.add(this.axes);

        this.worldGroup = new THREE.Group();
        this.scene.add(this.worldGroup);

        this.gizmoHelper = new THREE.Group();
        this.scene.add(this.gizmoHelper);
        this.pivot = new THREE.Object3D();
        this.pivot.name = 'floorwarp_pivot';
        this.pivot.visible = false;
        this.scene.add(this.pivot);

        this.transform = new TransformControls(this.camera, this.canvas);
        this.transform.setSize(0.9);
        this.transform.addEventListener('dragging-changed', e => {
            this.controls.enabled = !e.value;
            if (e.value) {
                if (this.callbacks.onDragStart) this.callbacks.onDragStart();
            } else if (this._dragging) {
                this._dragging = false;
                this.resetPivotAfterDrag();
                if (this.callbacks.onDragEnd) this.callbacks.onDragEnd();
            }
            if (e.value) this._dragging = true;
        });
        this.transform.addEventListener('mouseDown', () => {
            if (this.mode === 'edit') {
                const object = this.getActiveObject();
                if (object) {
                    const centroid = selectionCentroid(object, this.selection);
                    this.dragPivotStart = {
                        centroid: new THREE.Vector3(centroid[0], centroid[1], centroid[2]),
                        vertices: object.vertices.map(v => v.slice())
                    };
                }
            }
        });
        this.transform.addEventListener('objectChange', () => this.handleGizmoChange());
        this.scene.add(this.transform.getHelper());

        this.loop = this.loop.bind(this);
        this.raf = requestAnimationFrame(this.loop);

        this.canvas.addEventListener('pointerdown', this.onPointerDown);
        this.canvas.addEventListener('pointerup', this.onPointerUp);
        this.canvas.addEventListener('contextmenu', e => e.preventDefault());
        this.handleResize();
        if (typeof ResizeObserver !== 'undefined') {
            this.resizeObserver = new ResizeObserver(() => this.handleResize());
            this.resizeObserver.observe(container);
        }
        window.addEventListener('resize', this.handleResize);
    }

    handleResize () {
        // 卸载/重建瞬间 ResizeObserver 或 window resize 仍可能触发，容器缺失时直接跳过
        if (!this.container || !this.renderer) return;
        const width = this.container.clientWidth || 1;
        const height = this.container.clientHeight || 1;
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
    }

    loop () {
        if (this.disposed) return;
        requestAnimationFrame(this.loop);
        if (this.cameraTween) {
            const tween = this.cameraTween;
            const raw = Math.min(1, (performance.now() - tween.start) / tween.duration);
            const k = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
            this.camera.position.lerpVectors(tween.fromPos, tween.toPos, k);
            this.controls.target.lerpVectors(tween.fromTarget, tween.toTarget, k);
            if (raw >= 1) this.cameraTween = null;
        }
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }

    dispose () {
        this.disposed = true;
        cancelAnimationFrame(this.raf);
        if (this.resizeObserver) this.resizeObserver.disconnect();
        window.removeEventListener('resize', this.handleResize);
        window.removeEventListener('keydown', this.handleModifierKey);
        window.removeEventListener('keyup', this.handleModifierKey);
        this.canvas.removeEventListener('pointerdown', this.onPointerDown);
        this.canvas.removeEventListener('pointerup', this.onPointerUp);
        this.transform.detach();
        this.transform.dispose();
        this.controls.dispose();
        this.clearRoots();
        this.clearHelpers();
        this.renderer.dispose();
        if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
    }

    clearRoots () {
        this.objectRoots.forEach(root => {
            this.scene.remove(root);
            disposeObject(root);
        });
        this.objectRoots.clear();
        this.objectMeshes.clear();
    }

    clearHelpers () {
        if (this.helperGroup) {
            this.helperGroup.remove(this.pivot);
            this.scene.remove(this.helperGroup);
            disposeObject(this.helperGroup);
            this.helperGroup = null;
        }
        if (this.pivot.parent !== this.scene) this.scene.add(this.pivot);
        this.wireLines = null;
        this.pointsObj = null;
        this.faceHighlight = null;
    }

    getActiveObject () {
        if (!this.model) return null;
        return this.model.objects.find(item => item.id === this.activeObjectId) || null;
    }

    setModel (model, options = {}) {
        this.model = model;
        if (Object.prototype.hasOwnProperty.call(options, 'activeObjectId')) {
            this.activeObjectId = options.activeObjectId;
        }
        if (this.activeObjectId && !this.getActiveObject()) {
            this.activeObjectId = this.model && this.model.objects.length ?
                this.model.objects[0].id : null;
        }
        if (Object.prototype.hasOwnProperty.call(options, 'mode')) this.mode = options.mode;
        if (Object.prototype.hasOwnProperty.call(options, 'selectMode')) this.selectMode = options.selectMode;
        if (Object.prototype.hasOwnProperty.call(options, 'shading')) this.shading = options.shading;
        this.rebuildRoots();
        this.refreshEditHelpers();
        this.updateGizmo();
    }

    setSelection (selection) {
        this.selection = {
            vertices: selection.vertices || [],
            edges: selection.edges || [],
            faces: selection.faces || []
        };
        this.refreshEditHelpers();
        this.positionPivot();
    }

    setActiveObject (objectId) {
        this.activeObjectId = objectId;
        this.selection = {vertices: [], edges: [], faces: []};
        this.rebuildRoots();
        this.refreshEditHelpers();
        this.updateGizmo();
    }

    updateShading () {
        this.rebuildRoots();
        this.refreshEditHelpers();
    }

    rebuildRoots () {
        this.clearRoots();
        if (!this.model) return;
        const activeObject = this.getActiveObject();
        this.model.objects.forEach(object => {
            const root = new THREE.Group();
            root.position.set(object.position[0], object.position[1], object.position[2]);
            root.rotation.set(
                degToRad(object.rotation[0]),
                degToRad(object.rotation[1]),
                degToRad(object.rotation[2]),
                'XYZ'
            );
            root.scale.set(object.scale[0], object.scale[1], object.scale[2]);
            root.visible = object.visible !== false;
            root.userData.objectId = object.id;
            if (object.faces.length && object.vertices.length) {
                const geometry = buildGeometry(object);
                const material = buildMaterial(object, {opacity: 100});
                material.wireframe = this.shading === 'wireframe';
                material.side = THREE.DoubleSide;
                material.shadowSide = THREE.DoubleSide;
                const mesh = new THREE.Mesh(geometry, material);
                mesh.userData.objectId = object.id;
                root.add(mesh);
                this.objectMeshes.set(object.id, mesh);
                if (object.id === this.activeObjectId) {
                    const isEdit = this.mode === 'edit';
                    const edges = new THREE.EdgesGeometry(geometry, isEdit ? 1 : 30);
                    const edgeMat = new THREE.LineBasicMaterial({
                        color: isEdit ? 0x4c97ff : 0x855cd6,
                        transparent: true,
                        opacity: isEdit ? 0.45 : 0.9,
                        depthTest: true
                    });
                    const outline = new THREE.LineSegments(edges, edgeMat);
                    outline.name = 'fw_outline';
                    outline.renderOrder = 1;
                    root.add(outline);
                }
            }
            this.scene.add(root);
            this.objectRoots.set(object.id, root);
        });
        if (activeObject && this.objectMeshes.has(activeObject.id)) {
            // triangle -> polygon face map for picking
            const type = activeObject.primitive;
            const triToFace = [];
            activeObject.faces.forEach((face, faceIndex) => {
                for (let i = 2; i < face.length; i++) triToFace.push(faceIndex);
            });
            this.triToFace = type ? triToFace : triToFace;
        } else {
            this.triToFace = [];
        }
    }

    // In-place refresh used while dragging a gizmo in edit mode: only buffer
    // attributes are rewritten, nothing is allocated or rebuilt.
    updateLiveGeometry () {
        const object = this.getActiveObject();
        if (!object) return;
        const mesh = this.objectMeshes.get(object.id);
        if (mesh && mesh.geometry) updateGeometryFromObject(mesh.geometry, object);
        if (this.wireLines) {
            const attr = this.wireLines.geometry.getAttribute('position');
            if (attr) {
                const arr = attr.array;
                const edges = this.edgeList;
                for (let i = 0; i < edges.length; i++) {
                    const a = object.vertices[edges[i].a];
                    const b = object.vertices[edges[i].b];
                    if (!a || !b) continue;
                    const o = i * 6;
                    arr[o] = a[0];
                    arr[o + 1] = a[1];
                    arr[o + 2] = a[2];
                    arr[o + 3] = b[0];
                    arr[o + 4] = b[1];
                    arr[o + 5] = b[2];
                }
                attr.needsUpdate = true;
                this.wireLines.geometry.computeBoundingSphere();
            }
        }
        if (this.pointsObj) {
            const attr = this.pointsObj.geometry.getAttribute('position');
            if (attr) {
                const arr = attr.array;
                const count = Math.min(object.vertices.length, Math.floor(arr.length / 3));
                for (let i = 0; i < count; i++) {
                    const v = object.vertices[i];
                    arr[i * 3] = v[0];
                    arr[i * 3 + 1] = v[1];
                    arr[i * 3 + 2] = v[2];
                }
                attr.needsUpdate = true;
                this.pointsObj.geometry.computeBoundingSphere();
            }
        }
        if (this.faceHighlight && this._highlightFaces) {
            const attr = this.faceHighlight.geometry.getAttribute('position');
            if (attr) {
                const arr = attr.array;
                let o = 0;
                this._highlightFaces.forEach(faceIndex => {
                    const face = object.faces[faceIndex];
                    if (!face || face.length < 3) return;
                    for (let i = 1; i < face.length - 1; i++) {
                        const a = object.vertices[face[0]];
                        const b = object.vertices[face[i]];
                        const c = object.vertices[face[i + 1]];
                        if (!a || !b || !c || o + 8 >= arr.length) continue;
                        arr[o] = a[0];
                        arr[o + 1] = a[1];
                        arr[o + 2] = a[2];
                        arr[o + 3] = b[0];
                        arr[o + 4] = b[1];
                        arr[o + 5] = b[2];
                        arr[o + 6] = c[0];
                        arr[o + 7] = c[1];
                        arr[o + 8] = c[2];
                        o += 9;
                    }
                });
                attr.needsUpdate = true;
                this.faceHighlight.geometry.computeBoundingSphere();
            }
        }
    }

    refreshEditHelpers () {
        this.rebuildRootsForSelectionOutlines();
        this.rebuildEditOverlays();
        this.positionPivot();
    }

    rebuildRootsForSelectionOutlines () {
        const activeObject = this.getActiveObject();
        if (!activeObject) return;
        const root = this.objectRoots.get(activeObject.id);
        if (!root) return;
        const oldOutline = root.getObjectByName('fw_outline');
        if (oldOutline) {
            root.remove(oldOutline);
            disposeObject(oldOutline);
        }
        this.model.objects.forEach(other => {
            if (other.id === this.activeObjectId) return;
            const otherRoot = this.objectRoots.get(other.id);
            if (!otherRoot) return;
            const stale = otherRoot.getObjectByName('fw_outline');
            if (stale) {
                otherRoot.remove(stale);
                disposeObject(stale);
            }
        });
        // Edit mode draws its own wire/vertex/face overlays; an extra edge outline
        // would only add clutter and render cost.
        if (this.mode === 'edit') return;
        const mesh = this.objectMeshes.get(activeObject.id);
        if (!mesh) return;
        const edges = new THREE.EdgesGeometry(mesh.geometry, 30);
        const edgeMat = new THREE.LineBasicMaterial({
            color: 0x855cd6,
            transparent: true,
            opacity: 0.9
        });
        const outline = new THREE.LineSegments(edges, edgeMat);
        outline.name = 'fw_outline';
        outline.renderOrder = 1;
        root.add(outline);
    }

    rebuildEditOverlays () {
        const hadHelper = Boolean(this.helperGroup);
        const keepPivotPose = this._dragging && hadHelper;
        const savedPivot = keepPivotPose ? {
            position: this.pivot.position.clone(),
            quaternion: this.pivot.quaternion.clone(),
            scale: this.pivot.scale.clone()
        } : null;
        if (this.helperGroup) {
            this.helperGroup.remove(this.pivot);
            this.scene.remove(this.helperGroup);
            disposeObject(this.helperGroup);
            this.helperGroup = null;
            this.wireLines = null;
            this.pointsObj = null;
            this.faceHighlight = null;
        }
        if (this.pivot.parent !== this.scene) this.scene.add(this.pivot);
        if (this.mode !== 'edit') return;
        const object = this.getActiveObject();
        const root = object && this.objectRoots.get(object.id);
        if (!object || !root || !object.vertices.length) return;

        const group = new THREE.Group();
        group.position.copy(root.position);
        group.rotation.copy(root.rotation);
        group.scale.copy(root.scale);
        this.scene.add(group);
        this.helperGroup = group;
        group.add(this.pivot);
        if (savedPivot) {
            this.pivot.position.copy(savedPivot.position);
            this.pivot.quaternion.copy(savedPivot.quaternion);
            this.pivot.scale.copy(savedPivot.scale);
        }

        const selectedEdgeSet = new Set(this.selection.edges || []);
        const selectedVertexSet = new Set(this.selection.vertices || []);
        const selectedFaceSet = new Set(this.selection.faces || []);
        const selectedFaceVertexSet = new Set();
        selectedFaceSet.forEach(faceIndex => {
            const face = object.faces[faceIndex];
            if (face) face.forEach(index => selectedFaceVertexSet.add(index));
        });
        const vertexSelected = index => selectedVertexSet.has(index) ||
            selectedFaceVertexSet.has(index);

        const edges = getEdges(object);
        this.edgeList = edges;
        this._highlightFaces = Array.from(selectedFaceSet);
        if (edges.length) {
            const positions = new Float32Array(edges.length * 6);
            const colors = new Float32Array(edges.length * 6);
            edges.forEach((edge, i) => {
                const a = object.vertices[edge.a] || [0, 0, 0];
                const b = object.vertices[edge.b] || [0, 0, 0];
                positions.set(a, i * 6);
                positions.set(b, i * 6 + 3);
                const selected = selectedEdgeSet.has(edge.key) ||
                    (selectedVertexSet.size > 0 &&
                        selectedVertexSet.has(edge.a) && selectedVertexSet.has(edge.b));
                const c = selected ? [1.0, 0.68, 0.28] : [0.62, 0.74, 0.95];
                colors.set(c, i * 6);
                colors.set(c, i * 6 + 3);
            });
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
            const mat = new THREE.LineBasicMaterial({
                vertexColors: true,
                transparent: true,
                opacity: this.selectMode === 'face' ? 0.5 : 0.95,
                depthTest: true
            });
            this.wireLines = new THREE.LineSegments(geo, mat);
            this.wireLines.renderOrder = 3;
            group.add(this.wireLines);
        }

        if (object.vertices.length && this.selectMode === 'vertex') {
            const positions = new Float32Array(object.vertices.length * 3);
            const colors = new Float32Array(object.vertices.length * 3);
            object.vertices.forEach((v, i) => {
                positions.set(v, i * 3);
                const c = (selectedVertexSet.has(i) || vertexSelected(i)) ?
                    [1.0, 0.68, 0.28] : [0.92, 0.95, 1.0];
                colors.set(c, i * 3);
            });
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
            const mat = new THREE.PointsMaterial({
                size: 7,
                sizeAttenuation: false,
                vertexColors: true,
                depthTest: true,
                transparent: true
            });
            this.pointsObj = new THREE.Points(geo, mat);
            this.pointsObj.renderOrder = 4;
            group.add(this.pointsObj);
        }

        if (selectedFaceSet.size) {
            const positions = [];
            selectedFaceSet.forEach(faceIndex => {
                const face = object.faces[faceIndex];
                if (!face || face.length < 3) return;
                for (let i = 1; i < face.length - 1; i++) {
                    const a = object.vertices[face[0]];
                    const b = object.vertices[face[i]];
                    const c = object.vertices[face[i + 1]];
                    if (a && b && c) positions.push(...a, ...b, ...c);
                }
            });
            if (positions.length) {
                const geo = new THREE.BufferGeometry();
                geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
                const mat = new THREE.MeshBasicMaterial({
                    color: 0x855cd6,
                    transparent: true,
                    opacity: 0.45,
                    side: THREE.DoubleSide,
                    depthWrite: false,
                    depthTest: true,
                    polygonOffset: true,
                    polygonOffsetFactor: -2,
                    polygonOffsetUnits: -2
                });
                this.faceHighlight = new THREE.Mesh(geo, mat);
                this.faceHighlight.renderOrder = 2;
                group.add(this.faceHighlight);
            }
        }
    }

    positionPivot () {
        this.controls.enabled = true;
        if (!this.model) {
            this.transform.detach();
            return;
        }
        if (this.mode === 'object') {
            const root = this.objectRoots.get(this.activeObjectId);
            if (!root) {
                this.transform.detach();
                return;
            }
            this.transform.setMode(this.transformMode || 'translate');
            this.transform.attach(root);
            return;
        }
        const object = this.getActiveObject();
        const group = this.helperGroup;
        if (!object || !group) {
            this.transform.detach();
            return;
        }
        const centroid = selectionCentroid(object, this.selection);
        if (this.pivot.parent !== group) group.add(this.pivot);
        this.pivot.position.set(centroid[0], centroid[1], centroid[2]);
        this.pivot.quaternion.identity();
        this.pivot.scale.set(1, 1, 1);
        this.pivot.updateMatrixWorld(true);
        this.transform.setMode(this.transformMode || 'translate');
        this.transform.attach(this.pivot);
        this.dragPivotStart = null;
    }

    updateGizmo () {
        this.positionPivot();
        // 有对象被手柄接管时，把地面坐标轴压淡，避免和移动轴/旋转环糊在一起
        const attached = !!this.transform.object;
        if (this.axes) {
            this.axes.traverse(node => {
                if (node.material) {
                    node.material.transparent = true;
                    node.material.opacity = attached ? 0.22 : 1;
                }
            });
        }
    }

    setTransformMode (mode) {
        this.transformMode = mode;
        this.transform.setMode(mode);
    }

    handleGizmoChange () {
        if (this.mode === 'object') {
            const root = this.objectRoots.get(this.activeObjectId);
            const object = this.getActiveObject();
            if (!root || !object) return;
            object.position = [root.position.x, root.position.y, root.position.z];
            const euler = new THREE.Euler().setFromQuaternion(root.quaternion, 'XYZ');
            object.rotation = [radToDeg(euler.x), radToDeg(euler.y), radToDeg(euler.z)];
            object.scale = [root.scale.x, root.scale.y, root.scale.z];
            if (this.callbacks.onLiveChange) this.callbacks.onLiveChange();
            return;
        }
        const object = this.getActiveObject();
        const group = this.helperGroup;
        if (!object || !group) return;
        if (!this.dragPivotStart) {
            const centroid = selectionCentroid(object, this.selection);
            this.dragPivotStart = {
                centroid: new THREE.Vector3(centroid[0], centroid[1], centroid[2]),
                vertices: object.vertices.map(v => v.slice())
            };
        }
        const start = this.dragPivotStart;
        const indices = selectionVertexIndices(object, this.selection);
        const q = this.pivot.quaternion;
        const s = this.pivot.scale;
        const p = this.pivot.position;
        const c0 = start.centroid;
        indices.forEach(index => {
            const v0 = start.vertices[index];
            if (!v0) return;
            const vec = new THREE.Vector3(v0[0] - c0.x, v0[1] - c0.y, v0[2] - c0.z);
            vec.multiply(s).applyQuaternion(q);
            object.vertices[index] = [vec.x + p.x, vec.y + p.y, vec.z + p.z];
        });
        this.updateLiveGeometry();
        if (this.callbacks.onLiveChange) this.callbacks.onLiveChange();
    }

    resetPivotAfterDrag () {
        this.dragPivotStart = null;
        this.dragStartVertices = null;
        if (this.mode === 'edit') {
            this.positionPivot();
        } else {
            const root = this.objectRoots.get(this.activeObjectId);
            if (root) {
                root.updateMatrixWorld(true);
            }
        }
    }

    onPointerDown = event => {
        this.cameraTween = null;
        if (event.button === 0) {
            this.pointerDownPos = {x: event.clientX, y: event.clientY};
        }
    };

    onPointerUp = event => {
        if (event.button !== 0 || !this.pointerDownPos) return;
        const dx = event.clientX - this.pointerDownPos.x;
        const dy = event.clientY - this.pointerDownPos.y;
        this.pointerDownPos = null;
        if (dx * dx + dy * dy > 16) return;
        if (this.transform.dragging) return;
        this.pick(event);
    };

    getNDC (event) {
        const rect = this.canvas.getBoundingClientRect();
        return new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
    }

    pick (event) {
        if (!this.model) return;
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(this.getNDC(event), this.camera);

        if (this.mode === 'edit') {
            const object = this.getActiveObject();
            const group = this.helperGroup;
            if (!object || !group) return;
            const modifiers = {
                shift: event.shiftKey,
                alt: event.altKey
            };
            if (this.selectMode === 'vertex' && this.pointsObj) {
                raycaster.params.Points.threshold = 0.16;
                const hits = raycaster.intersectObject(this.pointsObj, false);
                if (hits.length) {
                    const index = hits[0].index;
                    const next = new Set(this.selection.vertices || []);
                    if (next.has(index)) {
                        if (modifiers.shift) next.delete(index);
                    } else if (modifiers.shift) {
                        next.add(index);
                    } else {
                        next.clear();
                        next.add(index);
                    }
                    this.setSelection({vertices: Array.from(next), edges: [], faces: []});
                    if (this.callbacks.onSelectionChange) this.callbacks.onSelectionChange(this.selection);
                }
                return;
            }
            if (this.selectMode === 'edge' && this.wireLines) {
                raycaster.params.Line.threshold = 0.1;
                const hits = raycaster.intersectObject(this.wireLines, false);
                if (hits.length) {
                    const edgeIndex = Math.floor(hits[0].index / 2);
                    const edge = this.edgeList[edgeIndex];
                    if (edge) {
                        const next = new Set(this.selection.edges || []);
                        if (next.has(edge.key)) {
                            if (modifiers.shift) next.delete(edge.key);
                        } else if (modifiers.shift) {
                            next.add(edge.key);
                        } else {
                            next.clear();
                            next.add(edge.key);
                        }
                        this.setSelection({vertices: [], edges: Array.from(next), faces: []});
                        if (this.callbacks.onSelectionChange) this.callbacks.onSelectionChange(this.selection);
                    }
                }
                return;
            }
            if (this.selectMode === 'face') {
                const mesh = this.objectMeshes.get(object.id);
                if (!mesh) return;
                const hits = raycaster.intersectObject(mesh, false);
                if (hits.length) {
                    const triIndex = hits[0].faceIndex;
                    const faceIndex = this.triToFace[triIndex];
                    if (typeof faceIndex === 'number') {
                        const next = new Set(this.selection.faces || []);
                        if (next.has(faceIndex)) {
                            if (modifiers.shift) next.delete(faceIndex);
                        } else if (modifiers.shift) {
                            next.add(faceIndex);
                        } else {
                            next.clear();
                            next.add(faceIndex);
                        }
                        this.setSelection({vertices: [], edges: [], faces: Array.from(next)});
                        if (this.callbacks.onSelectionChange) this.callbacks.onSelectionChange(this.selection);
                    }
                }
            }
            return;
        }

        // Object mode
        const meshes = Array.from(this.objectMeshes.values());
        let hits = raycaster.intersectObjects(meshes, false);
        hits = hits.filter(hit => {
            const root = this.objectRoots.get(hit.object.userData.objectId);
            return root && root.visible;
        });
        if (hits.length) {
            const objectId = hits[0].object.userData.objectId;
            if (this.callbacks.onPickObject) this.callbacks.onPickObject(objectId);
        } else if (this.callbacks.onPickObject) {
            this.callbacks.onPickObject(null);
        }
    }

    // ---- helpers used by the React layer ----

    getVertexWorld (object, vertexIndex) {
        const root = this.objectRoots.get(object.id);
        const v = object.vertices[vertexIndex];
        if (!root || !v) return null;
        root.updateMatrixWorld(true);
        return new THREE.Vector3(v[0], v[1], v[2]).applyMatrix4(root.matrixWorld);
    }

    animateCamera (position, target, duration = 260) {
        this.cameraTween = {
            fromPos: this.camera.position.clone(),
            toPos: position.clone(),
            fromTarget: this.controls.target.clone(),
            toTarget: target.clone(),
            start: performance.now(),
            duration
        };
    }

    resetView () {
        this.animateCamera(
            new THREE.Vector3(4.6, 3.6, 6.2),
            new THREE.Vector3(0, 0, 0)
        );
    }

    focusActive () {
        const object = this.getActiveObject();
        if (!object) {
            this.resetView();
            return;
        }
        const bounds = new THREE.Box3();
        const root = this.objectRoots.get(object.id);
        if (root) bounds.setFromObject(root);
        if (bounds.isEmpty()) {
            this.resetView();
            return;
        }
        const center = bounds.getCenter(new THREE.Vector3());
        const size = bounds.getSize(new THREE.Vector3());
        const radius = Math.max(0.5, size.length() * 0.5);
        const distance = radius / Math.sin((this.camera.fov * Math.PI / 360)) * 1.4;
        const dir = this.camera.position.clone().sub(this.controls.target).normalize();
        const targetPos = center.clone().addScaledVector(dir, distance);
        this.animateCamera(targetPos, center);
    }

    setGridGround (y) {
        this.grid.position.y = y;
        this.axes.position.y = y + 0.003;
    }
}

export {THREE, edgeKey, parseEdgeKey};
