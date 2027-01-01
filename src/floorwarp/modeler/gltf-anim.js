import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';

const SUPPORTED_TRACK = /^(.*)\.(position|quaternion|scale)$/;
const RAD_TO_DEG = 180 / Math.PI;
const roundTo = (value, digits = 4) => {
    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
};
const clean = (value, digits = 3) => {
    const rounded = roundTo(Number(value) || 0, digits);
    return Object.is(rounded, -0) ? 0 : rounded;
};

const toArray = values => (values ? Array.from(values) : []);

/** 把动画轨道的每个关键时间点采样成 [时间, 值数组]，兼容 STEP / CUBICSPLINE 插值 */
export const readTrackSamples = (track, stride) => {
    const samples = [];
    const times = track && track.times ? Array.from(track.times) : [];
    if (!times.length) return samples;
    let interpolant = null;
    if (typeof track.createInterpolant === 'function') {
        try {
            interpolant = track.createInterpolant();
        } catch (e) {
            interpolant = null;
        }
    }
    const raw = toArray(track.values);
    times.forEach((time, index) => {
        const t = Number(time);
        if (!Number.isFinite(t)) return;
        let row = null;
        if (interpolant) {
            try {
                row = Array.from(interpolant.evaluate(t)).slice(0, stride);
            } catch (e) {
                row = null;
            }
        }
        if (!row || row.some(value => !Number.isFinite(value))) {
            row = raw.slice(index * stride, index * stride + stride);
        }
        if (row.length < stride || row.some(value => !Number.isFinite(value))) return;
        samples.push({t, row});
    });
    return samples;
};

/** 按「节点名 → 通道」分组可映射到 3D 角色姿态的轨道 */
export const groupTracksByNode = tracks => {
    const groups = new Map();
    (Array.isArray(tracks) ? tracks : []).forEach(track => {
        const match = SUPPORTED_TRACK.exec((track && track.name) || '');
        if (!match) return;
        const nodeName = match[1];
        const kind = match[2];
        if (!groups.has(nodeName)) groups.set(nodeName, {});
        groups.get(nodeName)[kind] = track;
    });
    return groups;
};

/** 选出承载整体姿态的节点：排除骨骼节点，取通道最多的那个 */
export const pickPrimaryNode = (groups, boneNames) => {
    const bones = boneNames instanceof Set ? boneNames : new Set(boneNames || []);
    const entries = [];
    groups.forEach((channels, node) => {
        if (!channels || typeof channels !== 'object') return;
        const count = Object.keys(channels).length;
        if (count > 0) entries.push({node, channels, count});
    });
    const preferred = entries.filter(entry => !bones.has(entry.node));
    if (!preferred.length) return null;
    preferred.sort((a, b) => b.count - a.count);
    return preferred[0];
};

const wrapNear = (value, center) => {
    let v = value;
    while (v - center > 180) v -= 360;
    while (v - center < -180) v += 360;
    return v;
};

const squaredDistance = (a, b) => (
    ((a[0] - b[0]) ** 2) + ((a[1] - b[1]) ** 2) + ((a[2] - b[2]) ** 2)
);

/**
 * 四元数 → XYZ 欧拉角（度）。
 * 同一旋转有两组等价 XYZ 欧拉角 (x, y, z) 与 (x+180, 180-y, z+180)，
 * 逐帧挑选离上一帧最近的一组并做 ±360° 展开，避免纯 Y 轴旋转 0→170° 时
 * 被折成 (180, 10, 180) 导致插值时翻转。
 */
const quatToEulerDegrees = (row, previous) => {
    let quat = new THREE.Quaternion(row[0], row[1], row[2], row[3]);
    if (!Number.isFinite(quat.x) || !Number.isFinite(quat.y) ||
        !Number.isFinite(quat.z) || !Number.isFinite(quat.w) || quat.lengthSq() < 1e-12) {
        quat = new THREE.Quaternion();
    } else {
        quat.normalize();
    }
    const euler = new THREE.Euler().setFromQuaternion(quat, 'XYZ');
    const base = [euler.x * RAD_TO_DEG, euler.y * RAD_TO_DEG, euler.z * RAD_TO_DEG];
    const candidates = [
        base,
        [base[0] + 180, 180 - base[1], base[2] + 180]
    ];
    let best = null;
    candidates.forEach(candidate => {
        const adjusted = previous ?
            candidate.map((value, axis) => previous[axis] + wrapNear(value - previous[axis], 0)) :
            candidate.map(value => wrapNear(value, 0));
        if (!best || squaredDistance(adjusted, previous || [0, 0, 0]) <
            squaredDistance(best, previous || [0, 0, 0])) {
            best = adjusted;
        }
    });
    return best;
};

const pushKey = (keys, time, value, duration) => {
    const t = roundTo(Math.min(Math.max(time, 0), duration), 3);
    const v = clean(value, 3);
    const last = keys[keys.length - 1];
    if (last && Math.abs(last.t - t) < 0.0005) {
        last.v = v;
    } else {
        keys.push({t, v, easing: 'linear'});
    }
};

/** 把单个节点的通道换算成 FloorWarp 的 7 条属性轨道（位置/旋转度数/缩放百分比） */
export const convertChannelsToTracks = (channels, duration) => {
    const tracks = {};
    if (!channels || typeof channels !== 'object') return tracks;
    if (channels.position) {
        const keys = {x: [], y: [], z: []};
        readTrackSamples(channels.position, 3).forEach(sample => {
            pushKey(keys.x, sample.t, sample.row[0], duration);
            pushKey(keys.y, sample.t, sample.row[1], duration);
            pushKey(keys.z, sample.t, sample.row[2], duration);
        });
        ['x', 'y', 'z'].forEach(axis => {
            if (keys[axis].length) tracks[axis] = keys[axis];
        });
    }
    if (channels.quaternion) {
        const keys = {rx: [], ry: [], rz: []};
        let previous = null;
        readTrackSamples(channels.quaternion, 4).forEach(sample => {
            const euler = quatToEulerDegrees(sample.row, previous);
            previous = euler;
            pushKey(keys.rx, sample.t, euler[0], duration);
            pushKey(keys.ry, sample.t, euler[1], duration);
            pushKey(keys.rz, sample.t, euler[2], duration);
        });
        ['rx', 'ry', 'rz'].forEach(axis => {
            if (keys[axis].length) tracks[axis] = keys[axis];
        });
    }
    if (channels.scale) {
        const keys = [];
        readTrackSamples(channels.scale, 3).forEach(sample => {
            const average = (sample.row[0] + sample.row[1] + sample.row[2]) / 3;
            pushKey(keys, sample.t, average * 100, duration);
        });
        if (keys.length) tracks.scale = keys;
    }
    return tracks;
};

/** 由节点通道与时长组装一段时间轴片段数据（形状与 engine.normalizeAnimationClip 一致） */
export const buildClipFromChannels = (channels, name, rawDuration) => {
    const parsed = Number(rawDuration);
    const duration = Math.min(600, Math.max(0.1, Number.isFinite(parsed) ? parsed : 0.1));
    const tracks = convertChannelsToTracks(channels, duration);
    if (!Object.keys(tracks).length) return null;
    return {
        name: String(name || '').trim().slice(0, 40) || 'glTF 动画',
        duration: roundTo(duration, 3),
        loop: true,
        tracks
    };
};

/** 从已解析的 GLTFLoader 结果中提取可用的动画片段（纯函数，便于单测） */
export const extractGLTFAnimations = gltf => {
    const animations = gltf && Array.isArray(gltf.animations) ? gltf.animations : [];
    const boneNames = new Set();
    if (gltf && gltf.scene && typeof gltf.scene.traverse === 'function') {
        gltf.scene.traverse(node => {
            if (node && node.isBone && node.name) boneNames.add(node.name);
        });
    }
    const clips = [];
    const skeletalClips = [];
    const skipped = [];
    const hasBoneChannels = (animationTracks, node) => {
        const group = animationTracks.get(node);
        return Boolean(group && Object.keys(group).length);
    };
    animations.forEach((animation, index) => {
        const name = String((animation && animation.name) || '').trim() || `glTF 动画 ${index + 1}`;
        const groups = groupTracksByNode(animation && animation.tracks);
        const picked = pickPrimaryNode(groups, boneNames);
        if (!picked) {
            // 只有骨骼轨道 → 蒙皮动画：保留为骨骼片段（运行时由 AnimationMixer 驱动）
            const boneChannel = [...boneNames].find(node => hasBoneChannels(groups, node));
            const parsed = Number(animation && animation.duration);
            if (boneChannel !== undefined) {
                skeletalClips.push({
                    name: name.slice(0, 40),
                    duration: roundTo(
                        Math.min(600, Math.max(0.1, Number.isFinite(parsed) ? parsed : 0.1)),
                        3
                    ),
                    loop: true,
                    skeletal: true,
                    tracks: {}
                });
            } else {
                skipped.push({name, reason: '没有位移/旋转/缩放轨道'});
            }
            return;
        }
        const built = buildClipFromChannels(picked.channels, name, animation.duration);
        if (!built) {
            skipped.push({name, reason: '轨道数据为空'});
            return;
        }
        clips.push(built);
    });
    return {clips, skeletalClips, skipped};
};

/**
 * 解析 .glb / .gltf 文件中的动画，换算成 FloorWarp 时间轴片段。
 * 解析失败时 reject；没有动画时 resolve 空 clips。
 */
export const parseGLTFAnimations = buffer => new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.parse(buffer, '', gltf => {
        try {
            resolve(extractGLTFAnimations(gltf));
        } catch (error) {
            reject(error);
        }
    }, error => reject(error));
});
