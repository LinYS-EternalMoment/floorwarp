export const FW3D_VERSION = 1;
export const UNIT_PIXELS = 60;
export const DEFAULT_GROUND_Y = -1.0;

let uidCounter = 0;
export const uid = prefix => `${prefix}_${Date.now().toString(36)}_${(uidCounter++).toString(36)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;

export const deepClone = value => JSON.parse(JSON.stringify(value));

const v3 = (x, y, z) => [x, y, z];

export const makeCube = () => ({
    vertices: [
        v3(-1, -1, -1), v3(1, -1, -1), v3(1, 1, -1), v3(-1, 1, -1),
        v3(-1, -1, 1), v3(1, -1, 1), v3(1, 1, 1), v3(-1, 1, 1)
    ],
    faces: [
        [4, 5, 6, 7],
        [1, 0, 3, 2],
        [5, 1, 2, 6],
        [0, 4, 7, 3],
        [7, 6, 2, 3],
        [0, 1, 5, 4]
    ],
    smooth: false
});

export const makePlane = () => {
    const n = 2;
    const vertices = [];
    const faces = [];
    for (let z = 0; z <= n; z++) {
        for (let x = 0; x <= n; x++) {
            vertices.push(v3((x / n) * 2 - 1, 0, (z / n) * 2 - 1));
        }
    }
    const idx = (x, z) => z * (n + 1) + x;
    for (let z = 0; z < n; z++) {
        for (let x = 0; x < n; x++) {
            // Counter-clockwise when viewed from +Y
            faces.push([idx(x, z), idx(x, z + 1), idx(x + 1, z + 1), idx(x + 1, z)]);
        }
    }
    return {vertices, faces, smooth: false};
};

export const makeSphere = (widthSegments = 24, heightSegments = 14) => {
    const vertices = [v3(0, 1, 0)];
    const faces = [];
    const ringStart = 1;
    for (let r = 1; r < heightSegments; r++) {
        const phi = (r / heightSegments) * Math.PI;
        const y = Math.cos(phi);
        const radius = Math.sin(phi);
        for (let s = 0; s < widthSegments; s++) {
            const theta = (s / widthSegments) * Math.PI * 2;
            vertices.push(v3(radius * Math.cos(theta), y, radius * Math.sin(theta)));
        }
    }
    const bottom = vertices.length;
    vertices.push(v3(0, -1, 0));
    const rv = (r, s) => ringStart + (r - 1) * widthSegments + (s % widthSegments);
    for (let s = 0; s < widthSegments; s++) {
        faces.push([0, rv(1, s + 1), rv(1, s)]);
    }
    for (let r = 1; r < heightSegments - 1; r++) {
        for (let s = 0; s < widthSegments; s++) {
            faces.push([rv(r, s), rv(r, s + 1), rv(r + 1, s + 1), rv(r + 1, s)]);
        }
    }
    for (let s = 0; s < widthSegments; s++) {
        faces.push([rv(heightSegments - 1, s), rv(heightSegments - 1, s + 1), bottom]);
    }
    return {vertices, faces, smooth: true};
};

export const makeCylinder = (segments = 24) => {
    const vertices = [];
    const faces = [];
    for (let i = 0; i < segments; i++) {
        const theta = (i / segments) * Math.PI * 2;
        vertices.push(v3(Math.cos(theta), -1, Math.sin(theta)));
        vertices.push(v3(Math.cos(theta), 1, Math.sin(theta)));
    }
    const topCenter = vertices.length;
    vertices.push(v3(0, 1, 0));
    const bottomCenter = vertices.length;
    vertices.push(v3(0, -1, 0));
    for (let i = 0; i < segments; i++) {
        const next = (i + 1) % segments;
        const b0 = i * 2;
        const t0 = i * 2 + 1;
        const b1 = next * 2;
        const t1 = next * 2 + 1;
        faces.push([b0, t0, t1, b1]);
        faces.push([topCenter, t1, t0]);
        faces.push([bottomCenter, b0, b1]);
    }
    return {vertices, faces, smooth: false};
};

export const makeCone = (segments = 24) => {
    const vertices = [];
    const faces = [];
    for (let i = 0; i < segments; i++) {
        const theta = (i / segments) * Math.PI * 2;
        vertices.push(v3(Math.cos(theta), -1, Math.sin(theta)));
    }
    const apex = vertices.length;
    vertices.push(v3(0, 1, 0));
    const bottomCenter = vertices.length;
    vertices.push(v3(0, -1, 0));
    for (let i = 0; i < segments; i++) {
        const next = (i + 1) % segments;
        faces.push([i, apex, next]);
        faces.push([bottomCenter, i, next]);
    }
    return {vertices, faces, smooth: false};
};

export const makeTorus = (majorSegments = 28, minorSegments = 14, majorRadius = 0.78, minorRadius = 0.34) => {
    const vertices = [];
    const faces = [];
    for (let i = 0; i < majorSegments; i++) {
        const theta = (i / majorSegments) * Math.PI * 2;
        for (let j = 0; j < minorSegments; j++) {
            const phi = (j / minorSegments) * Math.PI * 2;
            const radius = majorRadius + minorRadius * Math.cos(phi);
            vertices.push(v3(radius * Math.cos(theta), minorRadius * Math.sin(phi), radius * Math.sin(theta)));
        }
    }
    const idx = (i, j) => (i % majorSegments) * minorSegments + (j % minorSegments);
    for (let i = 0; i < majorSegments; i++) {
        for (let j = 0; j < minorSegments; j++) {
            faces.push([idx(i, j), idx(i, j + 1), idx(i + 1, j + 1), idx(i + 1, j)]);
        }
    }
    return {vertices, faces, smooth: true};
};

export const makeIcosphere = () => {
    const t = (1 + Math.sqrt(5)) / 2;
    let vertices = [
        v3(-1, t, 0), v3(1, t, 0), v3(-1, -t, 0), v3(1, -t, 0),
        v3(0, -1, t), v3(0, 1, t), v3(0, -1, -t), v3(0, 1, -t),
        v3(t, 0, -1), v3(t, 0, 1), v3(-t, 0, -1), v3(-t, 0, 1)
    ].map(([x, y, z]) => {
        const len = Math.sqrt(x * x + y * y + z * z);
        return v3(x / len, y / len, z / len);
    });
    let faces = [
        [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
        [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
        [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
        [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
    ];
    for (let iteration = 0; iteration < 2; iteration++) {
        const cache = {};
        const nextFaces = [];
        const midpoint = (a, b) => {
            const key = a < b ? `${a}_${b}` : `${b}_${a}`;
            if (cache[key] !== undefined) return cache[key];
            const [x1, y1, z1] = vertices[a];
            const [x2, y2, z2] = vertices[b];
            const len = Math.sqrt((x1 + x2) ** 2 + (y1 + y2) ** 2 + (z1 + z2) ** 2);
            vertices.push(v3((x1 + x2) / len, (y1 + y2) / len, (z1 + z2) / len));
            cache[key] = vertices.length - 1;
            return cache[key];
        };
        for (const [a, b, c] of faces) {
            const ab = midpoint(a, b);
            const bc = midpoint(b, c);
            const ca = midpoint(c, a);
            nextFaces.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
        }
        faces = nextFaces;
    }
    return {vertices, faces, smooth: true};
};

export const PRIMITIVE_DEFINITIONS = [
    {id: 'cube', label: '立方体', color: '#4c9aff'},
    {id: 'sphere', label: '球体', color: '#ff8a3d'},
    {id: 'cylinder', label: '圆柱', color: '#39d98a'},
    {id: 'cone', label: '圆锥', color: '#ffcc4d'},
    {id: 'torus', label: '圆环', color: '#c77dff'},
    {id: 'plane', label: '平面', color: '#8fa3bf'},
    {id: 'icosphere', label: '二十面球', color: '#ff6b8b'},
    {id: 'empty', label: '空模型', color: '#9aa7b8'}
];

const builders = {
    cube: makeCube,
    plane: makePlane,
    sphere: makeSphere,
    cylinder: makeCylinder,
    cone: makeCone,
    torus: makeTorus,
    icosphere: makeIcosphere
};

const defaultColor = type => {
    const def = PRIMITIVE_DEFINITIONS.find(item => item.id === type);
    return def ? def.color : '#4c9aff';
};

export const createObject = (type = 'cube', options = {}) => {
    const builder = builders[type] || builders.cube;
    const base = builder();
    const def = PRIMITIVE_DEFINITIONS.find(item => item.id === type);
    return {
        id: uid('obj'),
        name: options.name || (def ? def.label : '网格'),
        primitive: type,
        vertices: base.vertices,
        faces: base.faces,
        color: options.color || defaultColor(type),
        metalness: typeof options.metalness === 'number' ? options.metalness : 0.12,
        roughness: typeof options.roughness === 'number' ? options.roughness : 0.48,
        opacity: 1,
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        visible: true,
        smooth: Boolean(base.smooth)
    };
};

export const createModel = (type = 'cube', name = '3D 造型 1') => ({
    id: uid('model'),
    name,
    objects: type === 'empty' ? [] : [createObject(type)]
});

export const cloneModel = (model, name) => {
    const copy = deepClone(model);
    copy.id = uid('model');
    copy.name = name || `${model.name} 副本`;
    copy.objects.forEach(object => {
        object.id = uid('obj');
    });
    return copy;
};

export const create3DData = (shape = 'cube', modelName = '3D 造型 1') => ({
    version: FW3D_VERSION,
    models: [createModel(shape, modelName)],
    currentModel: 0,
    transform: {z: 0, rx: 0, ry: 0, rz: 0}
});

export const createEmpty3DData = modelName => ({
    version: FW3D_VERSION,
    models: [createModel('empty', modelName)],
    currentModel: 0,
    transform: {z: 0, rx: 0, ry: 0, rz: 0}
});

export const normalize3DData = data => {
    if (!data || typeof data !== 'object') return null;
    const normalized = deepClone(data);
    normalized.version = FW3D_VERSION;
    if (!Array.isArray(normalized.models) || normalized.models.length === 0) {
        normalized.models = [createModel('cube', '3D 造型 1')];
    }
    normalized.models.forEach(model => {
        if (!model.id) model.id = uid('model');
        if (!model.name) model.name = '3D 造型';
        if (!Array.isArray(model.objects)) model.objects = [];
        model.objects.forEach(object => {
            if (!object.id) object.id = uid('obj');
            if (!Array.isArray(object.position)) object.position = [0, 0, 0];
            if (!Array.isArray(object.rotation)) object.rotation = [0, 0, 0];
            if (!Array.isArray(object.scale)) object.scale = [1, 1, 1];
            if (!Array.isArray(object.vertices)) object.vertices = [];
            if (!Array.isArray(object.faces)) object.faces = [];
            if (typeof object.opacity !== 'number') object.opacity = 1;
            if (typeof object.metalness !== 'number') object.metalness = 0.12;
            if (typeof object.roughness !== 'number') object.roughness = 0.48;
            if (typeof object.visible !== 'boolean') object.visible = true;
            if (typeof object.smooth !== 'boolean') object.smooth = false;
            if (!object.color) object.color = '#4c9aff';
            if (!object.name) object.name = '网格';
        });
    });
    if (typeof normalized.currentModel !== 'number' ||
        normalized.currentModel < 0 || normalized.currentModel >= normalized.models.length) {
        normalized.currentModel = 0;
    }
    const transform = normalized.transform || {};
    normalized.transform = {
        z: Number.isFinite(transform.z) ? transform.z : 0,
        rx: Number.isFinite(transform.rx) ? transform.rx : 0,
        ry: Number.isFinite(transform.ry) ? transform.ry : 0,
        rz: Number.isFinite(transform.rz) ? transform.rz : 0
    };
    return normalized;
};

export const getLocalBounds = object => {
    if (!object.vertices.length) {
        return {min: [0, 0, 0], max: [0, 0, 0]};
    }
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const vertex of object.vertices) {
        for (let axis = 0; axis < 3; axis++) {
            if (vertex[axis] < min[axis]) min[axis] = vertex[axis];
            if (vertex[axis] > max[axis]) max[axis] = vertex[axis];
        }
    }
    return {min, max};
};

export const getModelBounds = model => {
    if (!model || !model.objects.length) {
        return {min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5]};
    }
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const object of model.objects) {
        if (!object.visible || !object.vertices.length) continue;
        const local = getLocalBounds(object);
        const sx = Math.abs(object.scale[0]);
        const sy = Math.abs(object.scale[1]);
        const sz = Math.abs(object.scale[2]);
        const rot = object.rotation.map(deg => (deg * Math.PI) / 180);
        const [cx, sxr] = [Math.cos(rot[0]), Math.sin(rot[0])];
        const [cy, syr] = [Math.cos(rot[1]), Math.sin(rot[1])];
        const [cz, szr] = [Math.cos(rot[2]), Math.sin(rot[2])];
        const corners = [];
        for (const x of [local.min[0], local.max[0]]) {
            for (const y of [local.min[1], local.max[1]]) {
                for (const z of [local.min[2], local.max[2]]) {
                    let px = x * sx;
                    let py = y * sy;
                    let pz = z * sz;
                    let temp = py * cx - pz * sxr;
                    pz = py * sxr + pz * cx;
                    py = temp;
                    temp = px * cy + pz * syr;
                    pz = -px * syr + pz * cy;
                    px = temp;
                    temp = px * cz - py * szr;
                    py = px * szr + py * cz;
                    px = temp;
                    corners.push([px + object.position[0], py + object.position[1], pz + object.position[2]]);
                }
            }
        }
        for (const corner of corners) {
            for (let axis = 0; axis < 3; axis++) {
                if (corner[axis] < min[axis]) min[axis] = corner[axis];
                if (corner[axis] > max[axis]) max[axis] = corner[axis];
            }
        }
    }
    if (!Number.isFinite(min[0])) {
        return {min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5]};
    }
    return {min, max};
};

export const triangleIndices = faces => {
    const triangles = [];
    for (const face of faces) {
        for (let i = 1; i < face.length - 1; i++) {
            triangles.push([face[0], face[i], face[i + 1]]);
        }
    }
    return triangles;
};
