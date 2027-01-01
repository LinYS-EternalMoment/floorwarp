const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
];
const length = v => Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1;
const normalize = v => {
    const l = length(v);
    return [v[0] / l, v[1] / l, v[2] / l];
};
const faceNormal = (vertices, face) => {
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (let i = 0; i < face.length; i++) {
        const current = vertices[face[i]];
        const next = vertices[face[(i + 1) % face.length]];
        if (!current || !next) continue;
        nx += (current[1] - next[1]) * (current[2] + next[2]);
        ny += (current[2] - next[2]) * (current[0] + next[0]);
        nz += (current[0] - next[0]) * (current[1] + next[1]);
    }
    return normalize([nx, ny, nz]);
};

export const edgeKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
export const parseEdgeKey = key => key.split('_').map(Number);

export const getEdges = object => {
    const seen = new Set();
    const edges = [];
    object.faces.forEach(face => {
        for (let i = 0; i < face.length; i++) {
            const a = face[i];
            const b = face[(i + 1) % face.length];
            if (a === b) continue;
            const key = edgeKey(a, b);
            if (!seen.has(key)) {
                seen.add(key);
                edges.push({key, a, b});
            }
        }
    });
    return edges;
};

export const faceCentroid = (object, face) => {
    const c = [0, 0, 0];
    if (!face.length) return c;
    face.forEach(index => {
        const v = object.vertices[index] || [0, 0, 0];
        c[0] += v[0];
        c[1] += v[1];
        c[2] += v[2];
    });
    c[0] /= face.length;
    c[1] /= face.length;
    c[2] /= face.length;
    return c;
};

export const selectionCentroid = (object, selection) => {
    let indices;
    if (selection.vertices && selection.vertices.length) {
        indices = selection.vertices;
    } else if (selection.edges && selection.edges.length) {
        const set = new Set();
        selection.edges.forEach(key => parseEdgeKey(key).forEach(i => set.add(i)));
        indices = Array.from(set);
    } else if (selection.faces && selection.faces.length) {
        const set = new Set();
        selection.faces.forEach(faceIndex => {
            const face = object.faces[faceIndex];
            if (face) face.forEach(i => set.add(i));
        });
        indices = Array.from(set);
    } else {
        indices = object.vertices.map((_, i) => i);
    }
    const c = [0, 0, 0];
    let count = 0;
    indices.forEach(i => {
        const v = object.vertices[i];
        if (!v) return;
        c[0] += v[0];
        c[1] += v[1];
        c[2] += v[2];
        count++;
    });
    if (!count) return c;
    return [c[0] / count, c[1] / count, c[2] / count];
};

export const selectionVertexIndices = (object, selection) => {
    const set = new Set();
    if (selection.vertices && selection.vertices.length) {
        selection.vertices.forEach(i => set.add(i));
    } else if (selection.edges && selection.edges.length) {
        selection.edges.forEach(key => parseEdgeKey(key).forEach(i => set.add(i)));
    } else if (selection.faces && selection.faces.length) {
        selection.faces.forEach(faceIndex => {
            const face = object.faces[faceIndex];
            if (face) face.forEach(i => set.add(i));
        });
    } else {
        object.vertices.forEach((_, i) => set.add(i));
    }
    return Array.from(set);
};

/**
 * Blender-style region extrude: duplicate selected faces, remove originals,
 * connect boundary edges with new side walls. Returns info about created geometry.
 */
export const extrudeFaces = (object, selection, offset) => {
    let faceIndices = (selection.faces || []).filter(i => object.faces[i]);
    if (!faceIndices.length) {
        if (selection.edges && selection.edges.length) {
            const edgeSet = new Set(selection.edges);
            faceIndices = object.faces
                .map((face, index) => ({face, index}))
                .filter(({face}) => {
                    for (let i = 0; i < face.length; i++) {
                        if (edgeSet.has(edgeKey(face[i], face[(i + 1) % face.length]))) return true;
                    }
                    return false;
                })
                .map(item => item.index);
        } else {
            faceIndices = object.faces.map((_, i) => i);
        }
    }
    if (!faceIndices.length) return null;

    const averageNormal = [0, 0, 0];
    faceIndices.forEach(index => {
        const n = faceNormal(object.vertices, object.faces[index]);
        averageNormal[0] += n[0];
        averageNormal[1] += n[1];
        averageNormal[2] += n[2];
    });
    const normal = normalize(averageNormal);
    const amount = typeof offset === 'number' ? offset : 0.35;
    const delta = [normal[0] * amount, normal[1] * amount, normal[2] * amount];

    const vertexMap = new Map();
    const newVertices = [];
    const mappedFace = face => face.map(index => {
        if (!vertexMap.has(index)) {
            const source = object.vertices[index] || [0, 0, 0];
            vertexMap.set(index, object.vertices.length + newVertices.length);
            newVertices.push([source[0] + delta[0], source[1] + delta[1], source[2] + delta[2]]);
        }
        return vertexMap.get(index);
    });

    const directedEdges = new Map();
    faceIndices.forEach(index => {
        const face = object.faces[index];
        for (let i = 0; i < face.length; i++) {
            const a = face[i];
            const b = face[(i + 1) % face.length];
            const key = edgeKey(a, b);
            const record = directedEdges.get(key);
            if (record) {
                record.count++;
            } else {
                directedEdges.set(key, {a, b, count: 1});
            }
        }
    });

    const replaced = new Set(faceIndices);
    const nextFaces = [];
    object.faces.forEach((face, index) => {
        if (replaced.has(index)) return;
        nextFaces.push(face);
    });
    const capFaceIndices = [];
    faceIndices.forEach(index => {
        const cap = mappedFace(object.faces[index]);
        capFaceIndices.push(nextFaces.length);
        nextFaces.push(cap);
    });

    let sideCount = 0;
    directedEdges.forEach(record => {
        if (record.count !== 1) return;
        const newA = vertexMap.get(record.a);
        const newB = vertexMap.get(record.b);
        if (typeof newA === 'undefined' || typeof newB === 'undefined') return;
        nextFaces.push([record.a, record.b, newB, newA]);
        sideCount++;
    });

    object.vertices = object.vertices.concat(newVertices);
    object.faces = nextFaces;

    const createdEdges = new Set();
    const newVertexList = Array.from(vertexMap.values());
    for (let i = 0; i < newVertexList.length; i++) {
        for (let j = i + 1; j < newVertexList.length; j++) {
            const a = newVertexList[i];
            const b = newVertexList[j];
            const shared = nextFaces.some(face =>
                face.indexOf(a) !== -1 && face.indexOf(b) !== -1 &&
                face.some((v, idx) => v === a && face[(idx + 1) % face.length] === b));
            if (shared) createdEdges.add(edgeKey(a, b));
        }
    }
    return {
        capFaces: capFaceIndices,
        sideFaces: sideCount,
        vertices: newVertexList,
        edges: Array.from(createdEdges)
    };
};

/**
 * Catmull-Clark style topology refinement (no smoothing): every selected face
 * gets a center vertex and edge midpoints, then is split into quads.
 */
export const subdivideFaces = (object, selection) => {
    let faceIndices = (selection.faces || []).filter(i => object.faces[i]);
    if (!faceIndices.length) faceIndices = object.faces.map((_, i) => i);
    if (!faceIndices.length) return null;

    const midpointCache = new Map();
    const getMidpoint = (a, b) => {
        const key = edgeKey(a, b);
        if (midpointCache.has(key)) return midpointCache.get(key);
        const va = object.vertices[a];
        const vb = object.vertices[b];
        const index = object.vertices.length;
        object.vertices.push([
            (va[0] + vb[0]) / 2,
            (va[1] + vb[1]) / 2,
            (va[2] + vb[2]) / 2
        ]);
        midpointCache.set(key, index);
        return index;
    };

    const targetSet = new Set(faceIndices);
    const nextFaces = [];
    const createdFaces = [];
    object.faces.forEach((face, index) => {
        if (!targetSet.has(index)) {
            nextFaces.push(face);
            return;
        }
        const center = faceCentroid(object, face);
        const centerIndex = object.vertices.length;
        object.vertices.push(center);
        for (let i = 0; i < face.length; i++) {
            const prev = face[(i - 1 + face.length) % face.length];
            const current = face[i];
            const next = face[(i + 1) % face.length];
            const midPrev = getMidpoint(prev, current);
            const midNext = getMidpoint(current, next);
            createdFaces.push({
                face: [current, midNext, centerIndex, midPrev],
                index: nextFaces.length
            });
            nextFaces.push(createdFaces[createdFaces.length - 1].face);
        }
    });
    object.faces = nextFaces;
    const newFaceIndices = createdFaces.map(item => item.index);
    const newVertices = Array.from(midpointCache.values()).concat(
        createdFaces.map(item => item.face[2])
    );
    return {
        faces: newFaceIndices,
        vertices: Array.from(new Set(newVertices))
    };
};

export const flipFaces = (object, selection) => {
    let faceIndices = (selection.faces || []).filter(i => object.faces[i]);
    if (!faceIndices.length) faceIndices = object.faces.map((_, i) => i);
    faceIndices.forEach(index => {
        object.faces[index] = object.faces[index].slice().reverse();
    });
    return faceIndices;
};

export const deleteSelection = (object, selection) => {
    const {vertices = [], edges = [], faces = []} = selection || {};
    const removeFaces = new Set(faces.filter(i => object.faces[i]));
    const edgeSet = new Set(edges);
    const vertexSet = new Set(vertices);

    if (!removeFaces.size && edgeSet.size) {
        object.faces.forEach((face, index) => {
            for (let i = 0; i < face.length; i++) {
                if (edgeSet.has(edgeKey(face[i], face[(i + 1) % face.length]))) {
                    removeFaces.add(index);
                    break;
                }
            }
        });
    }
    if (!removeFaces.size && vertexSet.size && !edgeSet.size) {
        object.faces.forEach((face, index) => {
            if (face.some(i => vertexSet.has(i))) removeFaces.add(index);
        });
        // Pure vertex delete (no faces touched): remove unused vertices
        if (!removeFaces.size) {
            const used = new Set();
            object.faces.forEach(face => face.forEach(i => used.add(i)));
            const remap = new Map();
            const nextVertices = [];
            object.vertices.forEach((v, i) => {
                if (vertexSet.has(i) || !used.has(i)) return;
                remap.set(i, nextVertices.length);
                nextVertices.push(v);
            });
            object.vertices = nextVertices;
            object.faces = object.faces.map(face => face.map(i => remap.get(i)));
            return {removedFaces: 0, removedVertices: vertexSet.size, compacted: true};
        }
    }
    if (!removeFaces.size) return null;
    const referenced = new Set();
    object.faces = object.faces.filter((face, index) => {
        if (removeFaces.has(index)) return false;
        face.forEach(i => referenced.add(i));
        return true;
    });
    const remap = new Map();
    const nextVertices = [];
    object.vertices.forEach((vertex, index) => {
        if (!referenced.has(index)) return;
        remap.set(index, nextVertices.length);
        nextVertices.push(vertex);
    });
    object.faces = object.faces.map(face => face.map(i => remap.get(i)));
    const removedVertices = object.vertices.length - nextVertices.length;
    object.vertices = nextVertices;
    return {removedFaces: removeFaces.size, removedVertices};
};

export const computeStats = object => {
    const edges = getEdges(object);
    const triangles = object.faces.reduce((sum, face) => sum + Math.max(0, face.length - 2), 0);
    return {
        vertices: object.vertices.length,
        edges: edges.length,
        faces: object.faces.length,
        triangles
    };
};

export const buildOBJ = (model, objects) => {
    const lines = ['# FloorWarp 3D OBJ export'];
    let vertexOffset = 1;
    const list = objects || model.objects;
    list.forEach(object => {
        if (!object.visible) return;
        lines.push(`o ${String(object.name || 'object').replace(/\s+/g, '_')}`);
        const pos = object.position || [0, 0, 0];
        const scale = object.scale || [1, 1, 1];
        object.vertices.forEach(v => {
            lines.push(`v ${(v[0] * scale[0] + pos[0]).toFixed(5)} ${(v[1] * scale[1] + pos[1]).toFixed(5)} ${(v[2] * scale[2] + pos[2]).toFixed(5)}`);
        });
        object.faces.forEach(face => {
            lines.push(`f ${face.map(i => i + vertexOffset).join(' ')}`);
        });
        vertexOffset += object.vertices.length;
    });
    return `${lines.join('\n')}\n`;
};

export const parseOBJ = (text, createObject) => {
    const objects = [];
    let current = null;
    const ensure = name => {
        if (!current) {
            current = {
                name: name || `导入网格 ${objects.length + 1}`,
                vertices: [],
                faces: []
            };
            objects.push(current);
        }
        return current;
    };
    text.split(/\r?\n/).forEach(rawLine => {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) return;
        const parts = line.split(/\s+/);
        const tag = parts[0];
        if (tag === 'o' || tag === 'g') {
            const name = parts.slice(1).join(' ') || `导入网格 ${objects.length + 1}`;
            current = {name, vertices: [], faces: []};
            objects.push(current);
        } else if (tag === 'v' && parts.length >= 4) {
            ensure().vertices.push([
                parseFloat(parts[1]) || 0,
                parseFloat(parts[2]) || 0,
                parseFloat(parts[3]) || 0
            ]);
        } else if (tag === 'f' && parts.length >= 4) {
            const face = [];
            for (let i = 1; i < parts.length; i++) {
                const token = parts[i].split('/')[0];
                const rawIndex = parseInt(token, 10);
                if (!Number.isFinite(rawIndex)) continue;
                face.push(rawIndex > 0 ? rawIndex - 1 : current.vertices.length + rawIndex);
            }
            if (face.length >= 3) ensure().faces.push(face);
        }
    });
    return objects
        .filter(item => item.vertices.length && item.faces.length)
        .map(item => {
            const object = createObject('imported');
            object.name = item.name;
            object.primitive = 'imported';
            object.vertices = item.vertices;
            object.faces = item.faces;
            object.position = [0, 0, 0];
            object.rotation = [0, 0, 0];
            object.scale = [1, 1, 1];
            return object;
        });
};

export const faceNormalOf = faceNormal;
export {sub, add, cross, normalize};
