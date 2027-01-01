"use strict";
(Array.isArray(self["webpackChunkfloorwarp_gui"]) ? self["webpackChunkfloorwarp_gui"] : (self["webpackChunkfloorwarp_gui"] = [])).push([["src_floorwarp_export-standalone_js-src_floorwarp_shell_animation-timeline_jsx-src_floorwarp_s-88846d"],{

/***/ "./src/floorwarp/export-standalone.js"
/*!********************************************!*\
  !*** ./src/floorwarp/export-standalone.js ***!
  \********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   buildStandaloneHtml: () => (/* binding */ buildStandaloneHtml),
/* harmony export */   downloadStandaloneHtml: () => (/* binding */ downloadStandaloneHtml),
/* harmony export */   exportStandaloneHtml: () => (/* binding */ exportStandaloneHtml)
/* harmony export */ });
/* harmony import */ var _lib_log__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ../lib/log */ "./src/lib/log.js");
/**
 * FloorWarp 单文件 HTML 作品导出。
 *
 * 把当前项目连同播放器（index.html 播放页）打包成一个可双击打开的 .html 文件：
 * - 项目 .sb3 以 base64 内嵌，加载时通过 window.FW_STANDALONE_PROJECT 注入
 *   （project-fetcher-hoc 会优先使用它，绕开远端项目仓库）；
 * - player 页引用的 js 全部转成 data: URL（保留 defer 语义，避免 file:// 下
 *   跨域拦截），css 内联为 <style>；
 * - 移除依赖 http 服务的内联缓存刷新脚本与 manifest，避免双击打开时刷新循环。
 */


const sb3ToBase64 = buffer => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
};
const fetchText = async url => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`获取 ${url} 失败：HTTP ${response.status}`);
  }
  return response.text();
};

/** 把 JS 分块里引用的 static/assets 资源（字体、光标、图片）转成 data: URL */
const inlineJsAssets = async (code, origin) => {
  const pattern = /static\/assets\/[\w.-]+\.(?:woff2|woff|ttf|otf|png|gif|jpe?g|webp|svg|cur)/g;
  const found = Array.from(new Set(code.match(pattern) || []));
  let result = code;
  for (const rel of found) {
    const ext = rel.slice(rel.lastIndexOf('.')).toLowerCase();
    const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
    try {
      const response = await fetch(`${origin}/${rel}`);
      if (!response.ok) continue;
      const buffer = await response.arrayBuffer();
      result = result.split(rel).join(`data:${mime};base64,${sb3ToBase64(buffer)}`);
    } catch (e) {
      _lib_log__WEBPACK_IMPORTED_MODULE_0__["default"].warn(`FloorWarp 导出：内联资源失败 ${rel}`);
    }
  }
  return result;
};

/** 把 <script src="js/xxx.js"> 替换成 data: URL，保持 defer 与执行顺序 */
// 页面入口与 Worker 脚本不参与单文件内联
const ENTRY_SKIP = new Set(['js/editor.js', 'js/player.js', 'js/fullscreen.js', 'js/embed.js', 'js/addon-settings.js', 'js/credits.js', 'js/iframe-extension-worker.js']);
let staticScriptRels = [];
const inlineScriptTags = async (doc, origin) => {
  const scripts = Array.from(doc.querySelectorAll('script[src]'));
  const codes = [];
  staticScriptRels = [];
  for (const script of scripts) {
    const src = script.getAttribute('src');
    if (!/^(https?:)?\//.test(src) && !src.startsWith('js/')) continue;
    const rel = src.replace(/^\//, '');
    staticScriptRels.push(rel);
    const url = src.startsWith('http') ? src : `${origin}/${rel}`;
    const code = await inlineJsAssets(await fetchText(url), origin);
    codes.push(code);
    script.setAttribute('src', `data:text/javascript;base64,${btoa(unescape(encodeURIComponent(code)))}`);
  }
  return codes;
};

/** 把 <link rel="stylesheet"> 替换成内联 <style> */
const MIME_BY_EXT = {
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.cur': 'image/x-icon',
  '.ico': 'image/x-icon'
};

/** 把 CSS 里的相对 url() 资源转成 data: URL（file:// 下字体/图片会被 CORS 拦截） */
const inlineCssUrls = async (css, baseUrl) => {
  const pattern = /url\((['"]?)([^'")]+)\1\)/g;
  const replacements = [];
  let match;
  while ((match = pattern.exec(css)) !== null) {
    const target = match[2];
    if (!target || target.startsWith('data:') || target.startsWith('http')) continue;
    const ext = target.slice(target.lastIndexOf('.')).toLowerCase();
    if (!MIME_BY_EXT[ext]) continue;
    const url = `${baseUrl.replace(/\/[^/]*$/, '')}/${target.replace(/^\.\//, '')}`;
    replacements.push([match[0], target, url, MIME_BY_EXT[ext]]);
  }
  let result = css;
  for (const [whole, target, url, mime] of replacements) {
    try {
      const response = await fetch(url);
      if (!response.ok) continue;
      const buffer = await response.arrayBuffer();
      const dataUrl = `url("data:${mime};base64,${sb3ToBase64(buffer)}")`;
      result = result.split(whole).join(dataUrl);
    } catch (e) {
      _lib_log__WEBPACK_IMPORTED_MODULE_0__["default"].warn(`FloorWarp 导出：内联资源失败 ${target}`);
    }
  }
  return result;
};
const inlineStyleTags = async (doc, origin) => {
  const links = Array.from(doc.querySelectorAll('link[rel="stylesheet"][href]'));
  for (const link of links) {
    const href = link.getAttribute('href');
    const url = href.startsWith('http') ? href : `${origin}/${href.replace(/^\//, '')}`;
    const css = await inlineCssUrls(await fetchText(url), url);
    const style = doc.createElement('style');
    style.textContent = css;
    link.parentNode.replaceChild(style, link);
  }
};

/**
 * 收集运行时会动态 import 的分块（webpack __webpack_require__.e）。
 * 播放器运行时映射为 js/<chunkId>.js（无内容哈希）；把这些分块的代码也一并内联，
 * 它们会通过 webpackChunk 数组自注册，file:// 下的动态加载就不会失败。
 */
const collectDynamicChunks = async (codeTexts, origin) => {
  const seenIds = new Set();
  const results = [];
  const queue = [];
  const idPattern = /\.e\(\s*(\d+|"[^"]+"|'[^']+')\s*\)/g;
  const scan = code => {
    let match;
    idPattern.lastIndex = 0;
    while ((match = idPattern.exec(code)) !== null) {
      const id = match[1].replace(/["']/g, '');
      if (!seenIds.has(id)) {
        seenIds.add(id);
        queue.push(id);
      }
    }
  };
  codeTexts.forEach(scan);
  while (queue.length > 0) {
    const chunkId = queue.shift();
    const rel = `js/${chunkId}.js`;
    if (results.some(item => item.rel === rel)) continue;
    let code;
    try {
      code = await fetchText(`${origin}/${rel}`);
    } catch (e) {
      continue;
    }
    results.push({
      rel,
      code
    });
    scan(code);
  }
  return results;
};

/** 去掉依赖 http 服务的标签与内联脚本 */
const stripNetworkBits = doc => {
  doc.querySelectorAll('link[rel="manifest"]').forEach(node => node.remove());
  doc.querySelectorAll('script:not([src])').forEach(node => {
    const text = node.textContent || '';
    if (text.includes('tw_clear_cache_once') || text.includes('serviceWorker')) {
      node.remove();
    }
  });
};

/**
 * 导出当前项目为单文件 HTML。
 * @param {VirtualMachine} vm
 * @param {object} options - {projectName?: string}
 * @returns {Promise<{html: string, name: string, size: number}>}
 */
const buildStandaloneHtml = async (vm, options = {}) => {
  if (!vm || typeof vm.saveProjectSb3 !== 'function') {
    throw new Error('虚拟机未就绪，无法导出');
  }
  const origin = typeof location !== 'undefined' ? location.origin : '';
  const sb3 = await vm.saveProjectSb3('arraybuffer');
  const projectBase64 = sb3ToBase64(sb3);
  const html = await fetchText(`${origin}/index.html`);
  const doc = new DOMParser().parseFromString(html, 'text/html');
  stripNetworkBits(doc);
  await inlineStyleTags(doc, origin);
  const staticCodes = await inlineScriptTags(doc, origin);
  const inlined = new Set(staticScriptRels);
  const dynamicChunks = await collectDynamicChunks(staticCodes, origin);
  const head0 = doc.head || doc.documentElement;
  const appendChunk = async (rel, code) => {
    if (inlined.has(rel)) return;
    inlined.add(rel);
    const withAssets = await inlineJsAssets(code, origin);
    const extra = doc.createElement('script');
    extra.setAttribute('defer', '');
    extra.setAttribute('src', `data:text/javascript;base64,${btoa(unescape(encodeURIComponent(withAssets)))}`);
    extra.setAttribute('data-fw-chunk', rel);
    head0.appendChild(extra);
  };
  for (const {
    rel,
    code
  } of dynamicChunks) {
    await appendChunk(rel, code);
  }
  // 兜底：按构建清单把其余可能被运行时拼接 id 动态加载的分块一并内联
  // （如 addon-l10n-<语言>；editor 入口只服务于编辑页，跳过）
  try {
    const manifest = JSON.parse(await fetchText(`${origin}/js/chunks.json`));
    for (const file of manifest.chunks || []) {
      const rel = file.startsWith('js/') ? file : `js/${file}`;
      // 各页面入口文件会在加载时渲染自己的 React 应用，内联会互相覆盖；
      // iframe-extension-worker 只能以真实文件跑 Worker，二者都不内联。
      if (inlined.has(rel) || ENTRY_SKIP.has(rel)) continue;
      try {
        const code = await fetchText(`${origin}/${rel}`);
        await appendChunk(rel, code);
      } catch (e) {
        // 单个分块缺失不影响导出
      }
    }
  } catch (e) {
    // 没有清单（如旧构建）时退回仅静态 + 动态收集
    _lib_log__WEBPACK_IMPORTED_MODULE_0__["default"].warn('FloorWarp 导出：读取分块清单失败，动态分块可能不完整');
  }
  const bootstrap = doc.createElement('script');
  bootstrap.textContent = `// FloorWarp 单文件作品（由 FloorWarp 导出）\n` + `window.FW_STANDALONE_PROJECT = Uint8Array.from(atob("${projectBase64}"), c => c.charCodeAt(0));`;
  const head = doc.head || doc.documentElement;
  head.insertBefore(bootstrap, head.firstChild);
  if (options.projectName) {
    if (doc.title) doc.title = `${options.projectName} - FloorWarp 作品`;
  }
  const result = `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
  const name = `${(options.projectName || 'FloorWarp 作品').replace(/[\\/:*?"<>|]/g, '_')}.html`;
  return {
    html: result,
    name,
    size: result.length
  };
};

/** 触发浏览器下载 */
const downloadStandaloneHtml = (html, name) => {
  const blob = new Blob([html], {
    type: 'text/html; charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
};

/** 供外壳命令调用：导出并下载，出错时返回错误信息 */
const exportStandaloneHtml = async (vm, projectName) => {
  try {
    const {
      html,
      name,
      size
    } = await buildStandaloneHtml(vm, {
      projectName
    });
    downloadStandaloneHtml(html, name);
    _lib_log__WEBPACK_IMPORTED_MODULE_0__["default"].info(`FloorWarp 导出单文件作品 ${name}（${Math.round(size / 1024 / 1024 * 10) / 10} MB）`);
    return {
      ok: true,
      name,
      size
    };
  } catch (error) {
    _lib_log__WEBPACK_IMPORTED_MODULE_0__["default"].error('FloorWarp 导出单文件作品失败', error);
    return {
      ok: false,
      error: error && error.message || String(error)
    };
  }
};
if (typeof window !== "undefined") {
  // 供控制台调试与无头测试使用
  window.FW_exportStandaloneHtml = exportStandaloneHtml;
}

/***/ },

/***/ "./src/floorwarp/modeler/gltf-anim.js"
/*!********************************************!*\
  !*** ./src/floorwarp/modeler/gltf-anim.js ***!
  \********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   buildClipFromChannels: () => (/* binding */ buildClipFromChannels),
/* harmony export */   convertChannelsToTracks: () => (/* binding */ convertChannelsToTracks),
/* harmony export */   extractGLTFAnimations: () => (/* binding */ extractGLTFAnimations),
/* harmony export */   groupTracksByNode: () => (/* binding */ groupTracksByNode),
/* harmony export */   parseGLTFAnimations: () => (/* binding */ parseGLTFAnimations),
/* harmony export */   pickPrimaryNode: () => (/* binding */ pickPrimaryNode),
/* harmony export */   readTrackSamples: () => (/* binding */ readTrackSamples)
/* harmony export */ });
/* harmony import */ var three__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! three */ "./node_modules/three/build/three.core.js");
/* harmony import */ var three_examples_jsm_loaders_GLTFLoader_js__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! three/examples/jsm/loaders/GLTFLoader.js */ "./node_modules/three/examples/jsm/loaders/GLTFLoader.js");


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
const toArray = values => values ? Array.from(values) : [];

/** 把动画轨道的每个关键时间点采样成 [时间, 值数组]，兼容 STEP / CUBICSPLINE 插值 */
const readTrackSamples = (track, stride) => {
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
    samples.push({
      t,
      row
    });
  });
  return samples;
};

/** 按「节点名 → 通道」分组可映射到 3D 角色姿态的轨道 */
const groupTracksByNode = tracks => {
  const groups = new Map();
  (Array.isArray(tracks) ? tracks : []).forEach(track => {
    const match = SUPPORTED_TRACK.exec(track && track.name || '');
    if (!match) return;
    const nodeName = match[1];
    const kind = match[2];
    if (!groups.has(nodeName)) groups.set(nodeName, {});
    groups.get(nodeName)[kind] = track;
  });
  return groups;
};

/** 选出承载整体姿态的节点：排除骨骼节点，取通道最多的那个 */
const pickPrimaryNode = (groups, boneNames) => {
  const bones = boneNames instanceof Set ? boneNames : new Set(boneNames || []);
  const entries = [];
  groups.forEach((channels, node) => {
    if (!channels || typeof channels !== 'object') return;
    const count = Object.keys(channels).length;
    if (count > 0) entries.push({
      node,
      channels,
      count
    });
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
const squaredDistance = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/**
 * 四元数 → XYZ 欧拉角（度）。
 * 同一旋转有两组等价 XYZ 欧拉角 (x, y, z) 与 (x+180, 180-y, z+180)，
 * 逐帧挑选离上一帧最近的一组并做 ±360° 展开，避免纯 Y 轴旋转 0→170° 时
 * 被折成 (180, 10, 180) 导致插值时翻转。
 */
const quatToEulerDegrees = (row, previous) => {
  let quat = new three__WEBPACK_IMPORTED_MODULE_0__.Quaternion(row[0], row[1], row[2], row[3]);
  if (!Number.isFinite(quat.x) || !Number.isFinite(quat.y) || !Number.isFinite(quat.z) || !Number.isFinite(quat.w) || quat.lengthSq() < 1e-12) {
    quat = new three__WEBPACK_IMPORTED_MODULE_0__.Quaternion();
  } else {
    quat.normalize();
  }
  const euler = new three__WEBPACK_IMPORTED_MODULE_0__.Euler().setFromQuaternion(quat, 'XYZ');
  const base = [euler.x * RAD_TO_DEG, euler.y * RAD_TO_DEG, euler.z * RAD_TO_DEG];
  const candidates = [base, [base[0] + 180, 180 - base[1], base[2] + 180]];
  let best = null;
  candidates.forEach(candidate => {
    const adjusted = previous ? candidate.map((value, axis) => previous[axis] + wrapNear(value - previous[axis], 0)) : candidate.map(value => wrapNear(value, 0));
    if (!best || squaredDistance(adjusted, previous || [0, 0, 0]) < squaredDistance(best, previous || [0, 0, 0])) {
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
    keys.push({
      t,
      v,
      easing: 'linear'
    });
  }
};

/** 把单个节点的通道换算成 FloorWarp 的 7 条属性轨道（位置/旋转度数/缩放百分比） */
const convertChannelsToTracks = (channels, duration) => {
  const tracks = {};
  if (!channels || typeof channels !== 'object') return tracks;
  if (channels.position) {
    const keys = {
      x: [],
      y: [],
      z: []
    };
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
    const keys = {
      rx: [],
      ry: [],
      rz: []
    };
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
const buildClipFromChannels = (channels, name, rawDuration) => {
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
const extractGLTFAnimations = gltf => {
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
    const name = String(animation && animation.name || '').trim() || `glTF 动画 ${index + 1}`;
    const groups = groupTracksByNode(animation && animation.tracks);
    const picked = pickPrimaryNode(groups, boneNames);
    if (!picked) {
      // 只有骨骼轨道 → 蒙皮动画：保留为骨骼片段（运行时由 AnimationMixer 驱动）
      const boneChannel = [...boneNames].find(node => hasBoneChannels(groups, node));
      const parsed = Number(animation && animation.duration);
      if (boneChannel !== undefined) {
        skeletalClips.push({
          name: name.slice(0, 40),
          duration: roundTo(Math.min(600, Math.max(0.1, Number.isFinite(parsed) ? parsed : 0.1)), 3),
          loop: true,
          skeletal: true,
          tracks: {}
        });
      } else {
        skipped.push({
          name,
          reason: '没有位移/旋转/缩放轨道'
        });
      }
      return;
    }
    const built = buildClipFromChannels(picked.channels, name, animation.duration);
    if (!built) {
      skipped.push({
        name,
        reason: '轨道数据为空'
      });
      return;
    }
    clips.push(built);
  });
  return {
    clips,
    skeletalClips,
    skipped
  };
};

/**
 * 解析 .glb / .gltf 文件中的动画，换算成 FloorWarp 时间轴片段。
 * 解析失败时 reject；没有动画时 resolve 空 clips。
 */
const parseGLTFAnimations = buffer => new Promise((resolve, reject) => {
  const loader = new three_examples_jsm_loaders_GLTFLoader_js__WEBPACK_IMPORTED_MODULE_1__.GLTFLoader();
  loader.parse(buffer, '', gltf => {
    try {
      resolve(extractGLTFAnimations(gltf));
    } catch (error) {
      reject(error);
    }
  }, error => reject(error));
});

/***/ },

/***/ "./src/floorwarp/restore-points.js"
/*!*****************************************!*\
  !*** ./src/floorwarp/restore-points.js ***!
  \*****************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   RESTORE_MAX: () => (/* binding */ RESTORE_MAX),
/* harmony export */   clearRestorePoints: () => (/* binding */ clearRestorePoints),
/* harmony export */   createRestorePoint: () => (/* binding */ createRestorePoint),
/* harmony export */   deleteRestorePoint: () => (/* binding */ deleteRestorePoint),
/* harmony export */   ensureProjectUid: () => (/* binding */ ensureProjectUid),
/* harmony export */   listRestorePoints: () => (/* binding */ listRestorePoints),
/* harmony export */   restorePoint: () => (/* binding */ restorePoint)
/* harmony export */ });
/* ------------------------------------------------------------------ */
/* FloorWarp 还原点（A9）：项目快照与回滚                               */
/* ------------------------------------------------------------------ */
/* 存 IndexedDB（不依赖桌面版，网页版也能用）。                          */
/* 快照 = vm.saveProjectSb3() 的完整 .sb3 数据，按项目 uid 分组。        */
/* 项目 uid 存在 stage.sprite.fwProjectUid（随项目保存，跨会话稳定）。   */
/* 上限 RESTORE_MAX 个，超出按时间淘汰最旧（仅淘汰同一项目内的）。       */
/* 恢复前自动打一个「恢复前」还原点，防止误恢复丢工作。                  */
/* ------------------------------------------------------------------ */

const DB_NAME = 'floorwarp-restore';
const STORE = 'points';
const DB_VERSION = 1;
const RESTORE_MAX = 20;
let dbPromise = null;
const openDb = () => {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前环境不支持 IndexedDB'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, {
          keyPath: 'id'
        });
        store.createIndex('uid', 'uid', {
          unique: false
        });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('打开 IndexedDB 失败'));
  });
  return dbPromise;
};
const txDone = tx => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = () => reject(tx.error || new Error('IndexedDB 事务失败'));
  tx.onabort = () => reject(tx.error || new Error('IndexedDB 事务中止'));
});

/** 项目稳定 uid：首次生成写入 stage.sprite.fwProjectUid，随 sb3 保存 */
const ensureProjectUid = vm => {
  try {
    const stage = vm && vm.runtime && vm.runtime.getTargetForStage ? vm.runtime.getTargetForStage() : null;
    if (!stage || !stage.sprite) return null;
    if (typeof stage.sprite.fwProjectUid === 'string' && stage.sprite.fwProjectUid) {
      return stage.sprite.fwProjectUid;
    }
    const uid = `fwu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    stage.sprite.fwProjectUid = uid;
    try {
      if (vm.runtime && typeof vm.runtime.emitProjectChanged === 'function') {
        vm.runtime.emitProjectChanged();
      }
    } catch (e) {
      // ignore
    }
    return uid;
  } catch (e) {
    return null;
  }
};

/** 创建还原点。label 为空时按时间自动命名。返回 {id, ts, label, size} */
const createRestorePoint = async (vm, label) => {
  const uid = ensureProjectUid(vm);
  if (!uid) throw new Error('无法确定项目身份（舞台缺失）');
  const data = await vm.saveProjectSb3();
  const now = Date.now();
  const d = new Date(now);
  const pad = n => String(n).padStart(2, '0');
  const autoLabel = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const record = {
    id: `rp-${now}-${Math.random().toString(36).slice(2, 8)}`,
    uid,
    ts: now,
    label: String(label || '').trim() || autoLabel,
    auto: !label,
    size: data.byteLength || data.size || 0,
    data
  };
  const db = await openDb();
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).put(record);
  await txDone(tx);
  await trimOldPoints(db, uid);
  return {
    id: record.id,
    ts: record.ts,
    label: record.label,
    size: record.size
  };
};

/** 同一项目最多保留 RESTORE_MAX 个，超出按时间淘汰最旧（自动打点优先淘汰） */
const trimOldPoints = async (db, uid) => {
  const tx = db.transaction(STORE, 'readwrite');
  const store = tx.objectStore(STORE);
  const req = store.index('uid').getAll(uid);
  const points = await new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  if (points.length <= RESTORE_MAX) return;
  points.sort((a, b) => a.ts - b.ts);
  const excess = points.slice(0, points.length - RESTORE_MAX);
  // 尽量先淘汰自动打点
  excess.sort((a, b) => Number(a.auto === 1) - Number(b.auto === 1) || a.ts - b.ts);
  excess.slice(0, points.length - RESTORE_MAX).forEach(point => store.delete(point.id));
  await txDone(tx);
};

/** 列出当前项目的还原点（新→旧）。不含快照数据本身；存储不可用时返回空列表。 */
const listRestorePoints = async vm => {
  try {
    const uid = ensureProjectUid(vm);
    if (!uid) return [];
    const db = await openDb();
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).index('uid').getAll(uid);
    const points = await new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    return points.sort((a, b) => b.ts - a.ts).map(point => ({
      id: point.id,
      ts: point.ts,
      label: point.label,
      auto: point.auto,
      size: point.size
    }));
  } catch (e) {
    return [];
  }
};
const getPoint = async (db, id) => {
  const tx = db.transaction(STORE, 'readonly');
  const req = tx.objectStore(STORE).get(id);
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
};

/** 恢复还原点：恢复前自动打一个「恢复前」还原点，然后 vm.loadProject。
 *  返回 {restored: true, label} 或 {error}；任何失败都不抛错，方便 UI 直接消费。 */
const restorePoint = async (vm, id) => {
  try {
    const uid = ensureProjectUid(vm);
    if (!uid) return {
      error: '无法确定项目身份'
    };
    const db = await openDb();
    const point = await getPoint(db, id);
    if (!point || point.uid !== uid) return {
      error: '还原点不存在或属于其它项目'
    };
    // 恢复前先快照当前状态（防止误恢复丢工作）；当前项目打点失败不阻止恢复
    try {
      await createRestorePoint(vm, `恢复前 · ${new Date().toLocaleTimeString('zh-CN', {
        hour12: false
      })}`);
    } catch (e) {
      // ignore
    }
    const fresh = await getPoint(db, id); // 打点后重新拿
    const target = fresh || point;
    if (!target || !target.data) return {
      error: '快照数据缺失'
    };
    await vm.loadProject(target.data);
    return {
      restored: true,
      label: target.label
    };
  } catch (e) {
    return {
      error: e.message || '恢复失败'
    };
  }
};

/** 删除还原点；存储不可用时静默 */
const deleteRestorePoint = async (vm, id) => {
  try {
    const uid = ensureProjectUid(vm);
    if (!uid) return;
    const db = await openDb();
    const point = await getPoint(db, id);
    if (!point || point.uid !== uid) return;
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    await txDone(tx);
  } catch (e) {
    // ignore
  }
};

/** 清空当前项目的还原点；存储不可用时静默 */
const clearRestorePoints = async vm => {
  try {
    const uid = ensureProjectUid(vm);
    if (!uid) return;
    const db = await openDb();
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const req = store.index('uid').getAllKeys(uid);
    const ids = await new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    ids.forEach(id => store.delete(id));
    await txDone(tx);
  } catch (e) {
    // ignore
  }
};

/***/ },

/***/ "./src/floorwarp/shell/animation-timeline.jsx"
/*!****************************************************!*\
  !*** ./src/floorwarp/shell/animation-timeline.jsx ***!
  \****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! classnames */ "./node_modules/classnames/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(classnames__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var scratch_vm__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! scratch-vm */ "./node_modules/scratch-vm/src/index.js");
/* harmony import */ var scratch_vm__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(scratch_vm__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _engine_js__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../engine.js */ "./src/floorwarp/engine.js");
/* harmony import */ var _modeler_gltf_anim_js__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../modeler/gltf-anim.js */ "./src/floorwarp/modeler/gltf-anim.js");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");







const EASING_OPTIONS = [['linear', '匀速'], ['easeInQuad', '缓入（二次）'], ['easeOutQuad', '缓出（二次）'], ['easeInOutQuad', '缓入缓出（二次）'], ['easeInCubic', '缓入（三次）'], ['easeOutCubic', '缓出（三次）'], ['easeInOutCubic', '缓入缓出（三次）'], ['easeInQuart', '缓入（四次）'], ['easeOutQuart', '缓出（四次）'], ['easeInOutSine', '正弦缓入缓出'], ['easeOutBack', '回弹'], ['easeOutBounce', '弹跳'], ['easeOutElastic', '弹性']].filter(item => Object.prototype.hasOwnProperty.call(_engine_js__WEBPACK_IMPORTED_MODULE_4__.TWEEN_EASINGS, item[0]));
const getTargetName = target => target && typeof target.getName === 'function' ? target.getName() : target && target.sprite && target.sprite.name || '3D 角色';
const uniqueClipName = (existingNames, base) => {
  const used = new Set(existingNames);
  const candidate = String(base || '').trim().slice(0, 40) || 'glTF 动画';
  if (!used.has(candidate)) return candidate;
  for (let n = 2; n < 1000; n++) {
    const suffix = ` (${n})`;
    const next = `${candidate.slice(0, 40 - suffix.length)}${suffix}`;
    if (!used.has(next)) return next;
  }
  return candidate;
};
const round3 = value => Math.round((Number(value) || 0) * 1000) / 1000;
const formatNumber = value => {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0';
  return String(Math.round(n * 1000) / 1000);
};

/** 带回车 / 失焦提交的输入框：避免受控输入在播放刷新时打断用户输入 */
const DraftInput = props => {
  const {
    value,
    onCommit,
    className,
    type,
    min,
    max,
    step,
    title
  } = props;
  const [draft, setDraft] = react__WEBPACK_IMPORTED_MODULE_2__.useState(String(value));
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    setDraft(String(value));
  }, [value]);
  const commit = () => {
    if (draft === String(value)) return;
    onCommit(draft);
  };
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    className: className,
    max: max,
    min: min,
    step: step,
    title: title,
    type: type,
    value: draft,
    onBlur: commit,
    onChange: event => setDraft(event.target.value),
    onKeyDown: event => {
      if (event.key === 'Enter') {
        event.currentTarget.blur();
      } else if (event.key === 'Escape') {
        setDraft(String(value));
        event.currentTarget.blur();
      }
    }
  });
};
DraftInput.propTypes = {
  className: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  max: prop_types__WEBPACK_IMPORTED_MODULE_1___default().oneOfType([(prop_types__WEBPACK_IMPORTED_MODULE_1___default().number), (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string)]),
  min: prop_types__WEBPACK_IMPORTED_MODULE_1___default().oneOfType([(prop_types__WEBPACK_IMPORTED_MODULE_1___default().number), (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string)]),
  onCommit: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func).isRequired,
  step: prop_types__WEBPACK_IMPORTED_MODULE_1___default().oneOfType([(prop_types__WEBPACK_IMPORTED_MODULE_1___default().number), (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string)]),
  title: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  type: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  value: prop_types__WEBPACK_IMPORTED_MODULE_1___default().oneOfType([(prop_types__WEBPACK_IMPORTED_MODULE_1___default().string), (prop_types__WEBPACK_IMPORTED_MODULE_1___default().number)])
};
DraftInput.defaultProps = {
  className: '',
  type: 'text'
};

/**
 * 3D 关键帧动画时间轴。
 * 数据保存在 target.sprite.fw3d.animations，随项目 sb3 一起读写；
 * 运行时由 engine.stepAnimations 驱动，积木「3D 播放动画 [名称]」触发。
 */
const AnimationTimeline = props => {
  const {
    vm,
    targetId
  } = props;
  const [, forceUpdate] = react__WEBPACK_IMPORTED_MODULE_2__.useReducer(n => n + 1, 0);
  const [pickedTargetId, setPickedTargetId] = react__WEBPACK_IMPORTED_MODULE_2__.useState('');
  const [clipId, setClipId] = react__WEBPACK_IMPORTED_MODULE_2__.useState('');
  const [time, setTime] = react__WEBPACK_IMPORTED_MODULE_2__.useState(0);
  const [playing, setPlaying] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [selectedKey, setSelectedKey] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
  const [confirmDelete, setConfirmDelete] = react__WEBPACK_IMPORTED_MODULE_2__.useState('');
  const [notice, setNotice] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
  const [importing, setImporting] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const playingRef = react__WEBPACK_IMPORTED_MODULE_2__.useRef(false);
  const dragRef = react__WEBPACK_IMPORTED_MODULE_2__.useRef(false);
  const targetRef = react__WEBPACK_IMPORTED_MODULE_2__.useRef(null);
  const fileInputRef = react__WEBPACK_IMPORTED_MODULE_2__.useRef(null);
  const noticeTimerRef = react__WEBPACK_IMPORTED_MODULE_2__.useRef(0);
  const allTargets = vm && vm.runtime && Array.isArray(vm.runtime.targets) ? vm.runtime.targets : [];
  const targets3D = allTargets.filter(target => target && !target.isStage && (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.is3DTarget)(target));
  const wantedId = pickedTargetId || targetId || '';
  const target = targets3D.find(item => item.id === wantedId) || targets3D.find(item => item.id === targetId) || targets3D[0] || null;
  const targetKey = target ? target.id : '';
  const clips = target ? (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.getAnimations)(target) : [];
  const clip = clips.find(item => item.id === clipId) || clips[0] || null;
  const clipKey = clip ? clip.id : '';
  const duration = clip ? Math.max(0.001, clip.duration) : 1;
  const ratio = Math.max(0, Math.min(1, time / duration));
  const clipDurationRef = react__WEBPACK_IMPORTED_MODULE_2__.useRef(duration);
  clipDurationRef.current = duration;
  const commit = react__WEBPACK_IMPORTED_MODULE_2__.useCallback(() => {
    (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.notify)(vm, {
      projectChanged: true
    });
    forceUpdate();
  }, [vm]);
  const showNotice = react__WEBPACK_IMPORTED_MODULE_2__.useCallback((text, isError) => {
    setNotice({
      text,
      isError: Boolean(isError)
    });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = 0;
      setNotice(null);
    }, 6000);
  }, []);
  const stopPreview = react__WEBPACK_IMPORTED_MODULE_2__.useCallback(() => {
    const active = targetRef.current;
    if (active && active.fwAnim) {
      _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.stopAnimation(vm, active);
    }
    playingRef.current = false;
    setPlaying(false);
  }, [vm]);

  // 外壳把选中角色同步成 targetId 后，清掉组件内部的临时选择
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    setPickedTargetId('');
  }, [targetId]);

  // 切换角色 / 切换动画片段：停止预览、播放头归零
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    const previous = targetRef.current;
    if (previous && previous !== target && previous.fwAnim) {
      _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.stopAnimation(vm, previous);
    }
    targetRef.current = target || null;
    playingRef.current = false;
    setPlaying(false);
    setTime(0);
    setSelectedKey(null);
    setConfirmDelete('');
  }, [targetKey, clipKey, target, vm]);

  // 卸载时只停掉由时间轴发起的预览，不影响积木播放中的动画
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => () => {
    const active = targetRef.current;
    if (playingRef.current && active && active.fwAnim) {
      _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.stopAnimation(vm, active);
    }
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
  }, [vm]);

  // 预览播放中每 50ms 同步播放头，播完自动收尾
  const clipLoop = Boolean(clip && clip.loop);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => {
      const active = targetRef.current;
      if (!active || !active.fwAnim) {
        if (!clipLoop) setTime(clipDurationRef.current);
        playingRef.current = false;
        setPlaying(false);
        return;
      }
      const elapsed = _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.getAnimationTime(active);
      const total = clipDurationRef.current;
      setTime(clipLoop ? elapsed % total : Math.min(elapsed, total));
    }, 50);
    return () => window.clearInterval(timer);
  }, [playing, clipLoop]);
  const seekTo = nextTime => {
    if (!target || !clip) return;
    if (playingRef.current || target.fwAnim) {
      _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.stopAnimation(vm, target);
      playingRef.current = false;
      setPlaying(false);
    }
    const t = Math.max(0, Math.min(clip.duration, nextTime));
    setTime(t);
    (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.applyAnimationPose)(target, (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.sampleAnimationClip)(clip, t));
    (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.notify)(vm);
  };
  const startPreview = () => {
    if (!target || !clip) return;
    setSelectedKey(null);
    const ok = _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.playAnimation(vm, target, clip.id);
    if (!ok) return;
    playingRef.current = true;
    setPlaying(true);
    setTime(0);
  };
  const handleCreateClip = () => {
    if (!target) return;
    const created = (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.createAnimationClip)(target);
    if (!created) return;
    setClipId(created.id);
    setTime(0);
    setSelectedKey(null);
    commit();
  };
  const handleImportFile = async event => {
    const input = event.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file || !target) return;
    const activeTarget = target;
    setImporting(true);
    try {
      const buffer = await file.arrayBuffer();
      const result = await (0,_modeler_gltf_anim_js__WEBPACK_IMPORTED_MODULE_5__.parseGLTFAnimations)(buffer);
      const allClips = [...(result.clips || []), ...(result.skeletalClips || [])];
      if (!allClips.length) {
        const detail = result.skipped.length ? `（${result.skipped[0].reason}）` : '';
        showNotice(`${file.name} 里没有可导入的动画${detail}`, true);
        return;
      }
      let lastId = '';
      allClips.forEach((data, index) => {
        const existing = (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.getAnimations)(activeTarget).map(item => item.name);
        const name = uniqueClipName(existing, data.name || `glTF 动画 ${index + 1}`);
        const created = (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.createAnimationClip)(activeTarget, name);
        if (!created) return;
        (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.updateAnimationClip)(activeTarget, created.id, {
          duration: data.duration,
          loop: data.loop,
          skeletal: data.skeletal === true,
          tracks: data.tracks || {}
        });
        lastId = created.id;
      });
      if (lastId) {
        setClipId(lastId);
        setTime(0);
        setSelectedKey(null);
        commit();
      }
      const skeletalCount = (result.skeletalClips || []).length;
      const skipText = result.skipped.length ? `，跳过 ${result.skipped.length} 段（${result.skipped[0].reason}）` : '';
      const skeletalText = skeletalCount ? `（含 ${skeletalCount} 段骨骼动画）` : '';
      showNotice(`已从 ${file.name} 导入 ${allClips.length} 段动画${skeletalText}${skipText}`, false);
    } catch (error) {
      showNotice(`导入失败：${error && error.message || error}`, true);
    } finally {
      setImporting(false);
    }
  };
  const patchClip = patch => {
    if (!target || !clip) return;
    (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.updateAnimationClip)(target, clip.id, patch);
    commit();
  };
  const handleDurationCommit = raw => {
    const next = Number(raw);
    if (!Number.isFinite(next)) return;
    const clamped = Math.max(0.1, Math.min(600, next));
    patchClip({
      duration: clamped
    });
    setTime(prev => Math.min(prev, clamped));
    if (selectedKey && selectedKey.t > clamped) setSelectedKey(null);
  };
  const handleDeleteClip = () => {
    if (!target || !clip) return;
    if (confirmDelete !== clip.id) {
      setConfirmDelete(clip.id);
      window.setTimeout(() => {
        setConfirmDelete(current => current === clip.id ? '' : current);
      }, 3000);
      return;
    }
    if (playingRef.current || target.fwAnim) stopPreview();
    (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.removeAnimationClip)(target, clip.id);
    setConfirmDelete('');
    setClipId('');
    setSelectedKey(null);
    setTime(0);
    commit();
  };
  const recordKey = prop => {
    if (!target || !clip) return;
    if (playingRef.current) stopPreview();
    const pose = (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.capturePose)(target);
    if (!pose) return;
    const t = round3(Math.max(0, Math.min(clip.duration, time)));
    (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.setAnimationKeyframe)(target, clip.id, prop, t, pose[prop]);
    setSelectedKey({
      prop,
      t
    });
    commit();
  };
  const recordAllKeys = () => {
    if (!target || !clip) return;
    if (playingRef.current) stopPreview();
    const pose = (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.capturePose)(target);
    if (!pose) return;
    const t = round3(Math.max(0, Math.min(clip.duration, time)));
    _engine_js__WEBPACK_IMPORTED_MODULE_4__.ANIMATION_PROPERTIES.forEach(prop => {
      (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.setAnimationKeyframe)(target, clip.id, prop, t, pose[prop]);
    });
    setSelectedKey(null);
    commit();
  };
  const selectedTrack = selectedKey && clip ? clip.tracks[selectedKey.prop] || [] : [];
  const liveKey = selectedKey ? selectedTrack.find(key => Math.abs(key.t - selectedKey.t) < 0.001) || null : null;
  const deleteSelectedKey = () => {
    if (!target || !clip || !selectedKey || !liveKey) return;
    (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.removeAnimationKeyframe)(target, clip.id, selectedKey.prop, liveKey.t);
    setSelectedKey(null);
    commit();
  };
  const updateKey = (nextTime, nextValue, nextEasing) => {
    if (!target || !clip || !selectedKey || !liveKey) return;
    const t = round3(Math.max(0, Math.min(clip.duration, nextTime)));
    const easing = nextEasing || liveKey.easing;
    const moved = Math.abs(t - liveKey.t) >= 0.0005;
    if (moved) (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.removeAnimationKeyframe)(target, clip.id, selectedKey.prop, liveKey.t);
    const updated = (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.setAnimationKeyframe)(target, clip.id, selectedKey.prop, t, nextValue, easing);
    setSelectedKey({
      prop: selectedKey.prop,
      t
    });
    if (moved) {
      setTime(t);
      if (updated) (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.applyAnimationPose)(target, (0,_engine_js__WEBPACK_IMPORTED_MODULE_4__.sampleAnimationClip)(updated, t));
    }
    commit();
  };
  const ratioFromEvent = (event, element) => {
    const rect = element.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  };
  const handleScrubDown = event => {
    if (!clip) return;
    if (typeof event.button === 'number' && event.button !== 0) return;
    const element = event.currentTarget;
    if (typeof element.setPointerCapture === 'function') {
      try {
        element.setPointerCapture(event.pointerId);
      } catch (e) {
        // ignore
      }
    }
    dragRef.current = true;
    seekTo(ratioFromEvent(event, element) * clip.duration);
  };
  const handleScrubMove = event => {
    if (!dragRef.current || !clip) return;
    seekTo(ratioFromEvent(event, event.currentTarget) * clip.duration);
  };
  const handleScrubUp = event => {
    dragRef.current = false;
    const element = event.currentTarget;
    if (typeof element.releasePointerCapture === 'function') {
      try {
        element.releasePointerCapture(event.pointerId);
      } catch (e) {
        // ignore
      }
    }
  };
  const handleTargetChange = event => {
    const nextId = event.target.value;
    setPickedTargetId(nextId);
    if (vm && typeof vm.setEditingTarget === 'function') {
      vm.setEditingTarget(nextId);
      if (typeof vm.emitTargetsUpdate === 'function') vm.emitTargetsUpdate();
    }
  };
  if (!targets3D.length) {
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animRoot
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animEmpty
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animEmptyTitle
    }, "还没有 3D 角色"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animEmptyText
    }, "先切到「3D」页新建一个 3D 角色，或从左侧场景树选择一个 3D 角色，再回来做关键帧动画。")));
  }
  const tickStep = duration <= 2 ? 0.25 : duration <= 6 ? 0.5 : duration <= 15 ? 1 : Math.max(1, Math.ceil(duration / 12));
  const ticks = [];
  for (let t = 0; t <= duration + 1e-6 && ticks.length < 64; t += tickStep) {
    ticks.push(round3(t));
  }
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animRoot
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animHead
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animTitleRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animTitle
  }, "动画时间轴"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animSub
  }, "关键帧随项目保存；运行时用积木「3D 播放动画 [名称]」触发"), notice ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animNotice, notice.isError && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animNoticeError),
    "data-anim-notice": notice.isError ? 'error' : 'ok'
  }, notice.text) : null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animControls
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("label", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animField
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "3D 角色"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("select", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animSelect,
    value: target ? target.id : '',
    onChange: handleTargetChange
  }, targets3D.map(item => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("option", {
    key: item.id,
    value: item.id
  }, getTargetName(item))))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("label", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animField
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "动画"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("select", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animSelect,
    value: clip ? clip.id : '',
    onChange: event => setClipId(event.target.value)
  }, clips.length ? clips.map(item => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("option", {
    key: item.id,
    value: item.id
  }, item.name)) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("option", {
    value: ""
  }, "（还没有动画）"))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animBtn,
    title: "新建一段关键帧动画",
    type: "button",
    onClick: handleCreateClip
  }, "＋ 新建动画"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    ref: fileInputRef,
    accept: ".glb,.gltf,model/gltf-binary,model/gltf+json",
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animFileInput,
    "data-anim-file": "1",
    type: "file",
    onChange: handleImportFile
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animBtn,
    disabled: importing,
    title: "从 .glb / .gltf 文件导入动画（取主节点的位置 / 旋转 / 缩放轨道）",
    type: "button",
    onClick: () => {
      if (fileInputRef.current) fileInputRef.current.click();
    }
  }, importing ? '导入中…' : '导入 glTF 动画'), clip ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(react__WEBPACK_IMPORTED_MODULE_2__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("label", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animField
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "名称"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(DraftInput, {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animInput,
    title: "动画名称，积木「3D 播放动画」按这个名字播放",
    value: clip.name,
    onCommit: raw => {
      const name = String(raw).trim().slice(0, 40);
      if (name) patchClip({
        name
      });
    }
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("label", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animField
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "时长 (秒)"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(DraftInput, {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animNum,
    max: 600,
    min: 0.1,
    step: 0.1,
    title: "动画总时长",
    type: "number",
    value: formatNumber(clip.duration),
    onCommit: handleDurationCommit
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("label", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animCheck,
    title: "循环播放（关闭则播一次停在末帧）"
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    checked: clip.loop,
    type: "checkbox",
    onChange: event => patchClip({
      loop: event.target.checked
    })
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "循环")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animBtn, _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animBtnDanger),
    title: "删除当前动画片段",
    type: "button",
    onClick: handleDeleteClip
  }, confirmDelete === clip.id ? '再点一次确认删除' : '删除动画')) : null)), clip ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(react__WEBPACK_IMPORTED_MODULE_2__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animTransport
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animBtn, _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animBtnPrimary),
    title: "在编辑器里预览播放这段动画",
    type: "button",
    onClick: startPreview
  }, "▶ 播放预览"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animBtn,
    disabled: !playing && !(target && target.fwAnim),
    title: "停止预览",
    type: "button",
    onClick: stopPreview
  }, "■ 停止"), clip.skeletal ? null : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animBtn,
    title: "把当前 3D 角色的姿态记为关键帧（位置 / 旋转 / 缩放共 7 项）",
    type: "button",
    onClick: recordAllKeys
  }, "◆ 记录当前姿态"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animTimeReadout,
    "data-playing": playing ? '1' : '0',
    "data-time": time.toFixed(2)
  }, time.toFixed(2), " / ", clip.duration.toFixed(2), " 秒"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animHint
  }, "在轨道上点击或拖动定位播放头；点属性右侧 ◆ 只记录该项")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animBody
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animLabelCol
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animColTitle
  }, "属性 / 时间")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animTrackArea, _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animRulerTrack),
    onPointerCancel: handleScrubUp,
    onPointerDown: handleScrubDown,
    onPointerMove: handleScrubMove,
    onPointerUp: handleScrubUp
  }, ticks.map(tick => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animTick,
    key: tick,
    style: {
      left: `${Math.min(100, tick / duration * 100)}%`
    }
  }, tick.toFixed(tickStep < 1 ? 2 : 0), "s")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animPlayhead, _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animPlayheadRuler),
    style: {
      left: `${ratio * 100}%`
    }
  }))), clip.skeletal ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animSkeletalHint,
    "data-anim-skeletal": "1"
  }, "骨骼动画片段：由导入的 glTF 骨架（SkinnedMesh + AnimationMixer）驱动， 不支持手动打帧。可修改名称 / 时长 / 循环；拖动播放头与播放预览可用。 运行时用「3D 播放动画 [名称]」触发。") : _engine_js__WEBPACK_IMPORTED_MODULE_4__.ANIMATION_PROPERTIES.map(prop => {
    const keys = clip.tracks[prop] || [];
    const label = _engine_js__WEBPACK_IMPORTED_MODULE_4__.ANIMATION_PROPERTY_LABELS[prop];
    const rowActive = selectedKey && selectedKey.prop === prop;
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animRow, rowActive && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animRowActive),
      key: prop
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animLabelCol
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animPropName
    }, label), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animKeyCount
    }, keys.length ? `${keys.length} 帧` : '—'), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animRecBtn,
      title: `在 ${time.toFixed(2)}s 记录「${label}」的当前值`,
      type: "button",
      onClick: () => recordKey(prop)
    }, "◆")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animTrackArea,
      onPointerCancel: handleScrubUp,
      onPointerDown: handleScrubDown,
      onPointerMove: handleScrubMove,
      onPointerUp: handleScrubUp
    }, keys.map(key => {
      const selected = Boolean(selectedKey) && selectedKey.prop === prop && Math.abs(key.t - selectedKey.t) < 0.001;
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
        className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animKey, selected && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animKeySelected),
        key: `${prop}_${key.t}`,
        style: {
          left: `${Math.min(100, key.t / duration * 100)}%`
        },
        title: `${label} @ ${key.t.toFixed(2)}s = ${formatNumber(key.v)}`,
        type: "button",
        onClick: () => {
          setSelectedKey({
            prop,
            t: key.t
          });
          seekTo(key.t);
        },
        onPointerDown: event => event.stopPropagation()
      }, "◆");
    }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animPlayhead,
      style: {
        left: `${ratio * 100}%`
      }
    })));
  })), liveKey ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animKeyEditor
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animKeyEditorTitle
  }, "关键帧：", _engine_js__WEBPACK_IMPORTED_MODULE_4__.ANIMATION_PROPERTY_LABELS[selectedKey.prop]), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("label", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animField
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "时间 (秒)"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(DraftInput, {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animNum,
    max: clip.duration,
    min: 0,
    step: 0.05,
    type: "number",
    value: formatNumber(liveKey.t),
    onCommit: raw => {
      const n = Number(raw);
      if (Number.isFinite(n)) updateKey(n, liveKey.v, liveKey.easing);
    }
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("label", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animField
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "数值"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(DraftInput, {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animNum,
    step: 0.1,
    type: "number",
    value: formatNumber(liveKey.v),
    onCommit: raw => {
      const n = Number(raw);
      if (Number.isFinite(n)) updateKey(liveKey.t, n, liveKey.easing);
    }
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("label", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animField
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "缓动"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("select", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animSelect,
    value: liveKey.easing,
    onChange: event => updateKey(liveKey.t, liveKey.v, event.target.value)
  }, EASING_OPTIONS.map(item => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("option", {
    key: item[0],
    value: item[0]
  }, item[1])))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animBtn, _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animBtnDanger),
    title: "删除选中的关键帧",
    type: "button",
    onClick: deleteSelectedKey
  }, "删除关键帧")) : null) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animEmpty
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animEmptyTitle
  }, "这个 3D 角色还没有动画"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animEmptyText
  }, "点右上角「＋ 新建动画」，然后移动 / 旋转 / 缩放角色，在时间轴上点「◆ 记录当前姿态」生成关键帧。"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animBtn, _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].animBtnPrimary),
    type: "button",
    onClick: handleCreateClip
  }, "＋ 新建动画")));
};
AnimationTimeline.propTypes = {
  targetId: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  vm: prop_types__WEBPACK_IMPORTED_MODULE_1___default().instanceOf((scratch_vm__WEBPACK_IMPORTED_MODULE_3___default())).isRequired
};
AnimationTimeline.defaultProps = {
  targetId: ''
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (AnimationTimeline);

/***/ },

/***/ "./src/floorwarp/shell/extension-hub.jsx"
/*!***********************************************!*\
  !*** ./src/floorwarp/shell/extension-hub.jsx ***!
  \***********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! classnames */ "./node_modules/classnames/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(classnames__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var scratch_vm__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! scratch-vm */ "./node_modules/scratch-vm/src/index.js");
/* harmony import */ var scratch_vm__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(scratch_vm__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");
/* harmony import */ var _overlays_jsx__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./overlays.jsx */ "./src/floorwarp/shell/overlays.jsx");
/* harmony import */ var _extensions_catalog_js__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../extensions/catalog.js */ "./src/floorwarp/extensions/catalog.js");







const FAV_KEY = 'fw.ext.favs.v1';
const CUSTOM_KEY = 'fw.ext.custom.v1';

/**
 * 扩展中心。
 * 只收录打包进 FloorWarp 的内置扩展，所以断网也能加载，不会像在线画廊那样一片空白。
 */
const readFavs = () => {
  try {
    const raw = window.localStorage.getItem(FAV_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
};
const writeFavs = list => {
  try {
    window.localStorage.setItem(FAV_KEY, JSON.stringify(list));
  } catch (e) {
    // 忽略
  }
};
const readCustom = () => {
  try {
    const raw = window.localStorage.getItem(CUSTOM_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter(item => typeof item === 'string' && item) : [];
  } catch (e) {
    return [];
  }
};
const writeCustom = list => {
  try {
    window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(list));
  } catch (e) {
    // 忽略
  }
};
const isHttpUrl = value => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (e) {
    return false;
  }
};
const isLoaded = (vm, id) => {
  try {
    return vm.extensionManager.isExtensionLoaded(id);
  } catch (e) {
    return false;
  }
};
const ExtensionHub = props => {
  const {
    vm,
    onClose
  } = props;
  const [query, setQuery] = react__WEBPACK_IMPORTED_MODULE_2__.useState('');
  const [favs, setFavs] = react__WEBPACK_IMPORTED_MODULE_2__.useState(readFavs);
  const [loaded, setLoaded] = react__WEBPACK_IMPORTED_MODULE_2__.useState(() => _extensions_catalog_js__WEBPACK_IMPORTED_MODULE_6__.FLOORWARP_CATALOG.filter(item => isLoaded(vm, item.id)).map(item => item.id));
  const [custom, setCustom] = react__WEBPACK_IMPORTED_MODULE_2__.useState(readCustom);
  const [customLoaded, setCustomLoaded] = react__WEBPACK_IMPORTED_MODULE_2__.useState(() => readCustom().filter(url => isLoaded(vm, url)));
  const [urlInput, setUrlInput] = react__WEBPACK_IMPORTED_MODULE_2__.useState('');
  const [busy, setBusy] = react__WEBPACK_IMPORTED_MODULE_2__.useState('');
  const [tip, setTip] = react__WEBPACK_IMPORTED_MODULE_2__.useState('');
  (0,_overlays_jsx__WEBPACK_IMPORTED_MODULE_5__.useEscapeClose)(onClose);
  const loadUrl = raw => {
    if (busy) return;
    const url = String(raw || '').trim();
    if (!url) {
      setTip('先粘贴扩展地址，例如 https://…/extension.js');
      return;
    }
    if (!isHttpUrl(url)) {
      setTip('扩展地址需以 http:// 或 https:// 开头');
      return;
    }
    if (customLoaded.indexOf(url) !== -1) {
      setTip('这个扩展已经加载过了');
      return;
    }
    setBusy(url);
    setTip('');
    Promise.resolve(vm.extensionManager.loadExtensionURL(url)).then(() => {
      setCustomLoaded(list => list.indexOf(url) === -1 ? list.concat(url) : list);
      setCustom(list => {
        if (list.indexOf(url) !== -1) return list;
        const next = list.concat(url);
        writeCustom(next);
        return next;
      });
      setUrlInput('');
      setTip('已加载自定义扩展，积木出现在左侧分类里');
    }).catch(() => setTip('加载失败：检查地址能否访问、是否为有效的 Scratch 扩展')).then(() => setBusy(''));
  };
  const removeCustom = url => {
    setCustom(list => {
      const next = list.filter(item => item !== url);
      writeCustom(next);
      return next;
    });
  };
  const toggleFav = id => {
    const next = favs.indexOf(id) === -1 ? favs.concat(id) : favs.filter(item => item !== id);
    setFavs(next);
    writeFavs(next);
  };
  const load = item => {
    if (busy) return;
    if (loaded.indexOf(item.id) !== -1) {
      setTip(`「${item.name}」已经加载过了`);
      return;
    }
    setBusy(item.id);
    setTip('');
    Promise.resolve(vm.extensionManager.loadExtensionURL(item.id)).then(() => {
      setLoaded(list => list.indexOf(item.id) === -1 ? list.concat(item.id) : list);
      setTip(`已加载「${item.name}」，积木出现在左侧分类里`);
    }).catch(() => setTip(`「${item.name}」加载失败，可换一个试试`)).then(() => setBusy(''));
  };
  const keyword = query.trim().toLowerCase();
  const match = item => !keyword || item.name.toLowerCase().indexOf(keyword) !== -1 || item.desc.toLowerCase().indexOf(keyword) !== -1 || item.id.toLowerCase().indexOf(keyword) !== -1;
  const favorites = _extensions_catalog_js__WEBPACK_IMPORTED_MODULE_6__.FLOORWARP_CATALOG.filter(item => favs.indexOf(item.id) !== -1 && match(item));
  const groups = [];
  _extensions_catalog_js__WEBPACK_IMPORTED_MODULE_6__.FLOORWARP_CATALOG.filter(match).forEach(item => {
    let group = groups.filter(entry => entry.name === item.group)[0];
    if (!group) {
      group = {
        name: item.group,
        items: []
      };
      groups.push(group);
    }
    group.items.push(item);
  });
  const renderItem = item => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extItem, loaded.indexOf(item.id) !== -1 && _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extItemLoaded),
    key: item.id
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extStar, favs.indexOf(item.id) !== -1 && _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extStarOn),
    title: favs.indexOf(item.id) !== -1 ? '取消收藏' : '收藏',
    type: "button",
    onClick: () => toggleFav(item.id)
  }, favs.indexOf(item.id) !== -1 ? '★' : '☆'), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extItemText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extItemName
  }, item.name), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extItemDesc
  }, item.desc)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extLoad, loaded.indexOf(item.id) !== -1 && _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extLoadDone),
    disabled: busy === item.id,
    type: "button",
    onClick: () => load(item)
  }, loaded.indexOf(item.id) !== -1 ? '已加载' : busy === item.id ? '加载中' : '加载'));
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extHub,
    role: "dialog"
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpHeader
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpTitle
  }, "扩展中心"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpSub
  }, "内置扩展断网可用，也可粘贴地址加载第三方扩展")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpClose,
    title: "关闭（Esc）",
    "aria-label": "关闭",
    type: "button",
    onClick: onClose
  }, "×")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extSearchRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    autoFocus: true,
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extSearch,
    placeholder: "搜索扩展名或用途",
    type: "text",
    value: query,
    onChange: event => setQuery(event.target.value)
  }), tip ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extTip
  }, tip) : null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extSearchRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extSearch,
    placeholder: "或粘贴扩展地址（https://…/extension.js）后回车",
    type: "url",
    value: urlInput,
    onChange: event => setUrlInput(event.target.value),
    onKeyDown: event => {
      if (event.key === 'Enter') loadUrl(urlInput);
    }
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].toolBtn,
    disabled: Boolean(busy),
    type: "button",
    onClick: () => loadUrl(urlInput)
  }, "加载地址")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extHubBody
  }, custom.length || customLoaded.length ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extGroup
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extGroupTitle
  }, "自定义扩展（URL）"), custom.concat(customLoaded.filter(url => custom.indexOf(url) === -1)).map(url => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extItem, customLoaded.indexOf(url) !== -1 && _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extItemLoaded),
    key: url
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extItemText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extItemName
  }, url), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extItemDesc
  }, "来自网络的扩展，需要联网才能加载")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extLoad, customLoaded.indexOf(url) !== -1 && _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extLoadDone),
    disabled: busy === url,
    type: "button",
    onClick: () => loadUrl(url)
  }, customLoaded.indexOf(url) !== -1 ? '已加载' : busy === url ? '加载中' : '加载'), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extStar,
    title: "从列表移除",
    type: "button",
    onClick: () => removeCustom(url)
  }, "×")))) : null, favorites.length ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extGroup
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extGroupTitle
  }, "收藏"), favorites.map(renderItem)) : null, groups.map(group => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extGroup,
    key: group.name
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extGroupTitle
  }, group.name), group.items.map(renderItem))), !groups.length && !favorites.length ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].extEmpty
  }, "没有匹配的扩展") : null));
};
ExtensionHub.propTypes = {
  vm: prop_types__WEBPACK_IMPORTED_MODULE_1___default().instanceOf((scratch_vm__WEBPACK_IMPORTED_MODULE_3___default())).isRequired,
  onClose: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func).isRequired
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (ExtensionHub);

/***/ },

/***/ "./src/floorwarp/shell/file-project-panel.jsx"
/*!****************************************************!*\
  !*** ./src/floorwarp/shell/file-project-panel.jsx ***!
  \****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! classnames */ "./node_modules/classnames/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(classnames__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _update_panel_jsx__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ./update-panel.jsx */ "./src/floorwarp/shell/update-panel.jsx");
/* harmony import */ var _shell_common_jsx__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./shell-common.jsx */ "./src/floorwarp/shell/shell-common.jsx");
/* harmony import */ var _project_library_js__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./project-library.js */ "./src/floorwarp/shell/project-library.js");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");







const SECTION_KEY = 'fw.pm.section.v1';
const openExternal = url => {
  try {
    window.open(url, '_blank', 'noopener');
  } catch (e) {
    // ignore
  }
};
const groupOrder = (mode, key) => {
  if (mode === 'time') {
    const order = ['今天', '昨天', '最近 7 天', '最近 30 天'];
    const idx = order.indexOf(key);
    return idx >= 0 ? idx : 99;
  }
  if (mode === 'size') {
    const order = ['小于 100 KB', '100 KB ~ 1 MB', '1 MB ~ 10 MB', '大于 10 MB'];
    return order.indexOf(key);
  }
  if (mode === 'tags' && key === '未分类') return 9999;
  return 0;
};
const FileProjectPanel = ({
  vm,
  onAskSonar
}) => {
  const [section, setSection] = react__WEBPACK_IMPORTED_MODULE_0__.useState(() => {
    try {
      const saved = localStorage.getItem(SECTION_KEY);
      return saved === 'versions' ? 'versions' : 'projects';
    } catch (e) {
      return 'projects';
    }
  });
  const [tab, setTab] = react__WEBPACK_IMPORTED_MODULE_0__.useState('mine');
  const [data, setData] = react__WEBPACK_IMPORTED_MODULE_0__.useState({
    desktop: true,
    dir: '',
    projects: []
  });
  const [loading, setLoading] = react__WEBPACK_IMPORTED_MODULE_0__.useState(false);
  const [query, setQuery] = react__WEBPACK_IMPORTED_MODULE_0__.useState('');
  const [groupBy, setGroupBy] = react__WEBPACK_IMPORTED_MODULE_0__.useState('time');
  const [tree, setTree] = react__WEBPACK_IMPORTED_MODULE_0__.useState(false);
  const [collapsed, setCollapsed] = react__WEBPACK_IMPORTED_MODULE_0__.useState({});
  const [selected, setSelected] = react__WEBPACK_IMPORTED_MODULE_0__.useState(() => new Set());
  const [dialog, setDialog] = react__WEBPACK_IMPORTED_MODULE_0__.useState(null);
  const [dialogValue, setDialogValue] = react__WEBPACK_IMPORTED_MODULE_0__.useState('');
  const [dialogValue2, setDialogValue2] = react__WEBPACK_IMPORTED_MODULE_0__.useState('1.0');
  const [dialogDesc, setDialogDesc] = react__WEBPACK_IMPORTED_MODULE_0__.useState('');
  const [dialogOpen, setDialogOpen] = react__WEBPACK_IMPORTED_MODULE_0__.useState(true);
  const [busy, setBusy] = react__WEBPACK_IMPORTED_MODULE_0__.useState(false);
  const [progress, setProgress] = react__WEBPACK_IMPORTED_MODULE_0__.useState(0);
  const [notice, setNotice] = react__WEBPACK_IMPORTED_MODULE_0__.useState(null);
  const [communityKey, setCommunityKey] = react__WEBPACK_IMPORTED_MODULE_0__.useState(0);
  const noticeTimer = react__WEBPACK_IMPORTED_MODULE_0__.useRef(0);
  const showNotice = react__WEBPACK_IMPORTED_MODULE_0__.useCallback((text, type = 'info') => {
    setNotice({
      text,
      type
    });
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3200);
  }, []);
  react__WEBPACK_IMPORTED_MODULE_0__.useEffect(() => () => window.clearTimeout(noticeTimer.current), []);
  const reload = react__WEBPACK_IMPORTED_MODULE_0__.useCallback(async () => {
    setLoading(true);
    try {
      const res = await (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.listProjects)();
      setData(res);
      if (res.error) showNotice(`读取项目库失败：${res.error}`, 'error');
      setSelected(prev => {
        const valid = new Set((res.projects || []).map(item => item.path));
        const next = new Set();
        prev.forEach(id => {
          if (valid.has(id)) next.add(id);
        });
        return next;
      });
    } finally {
      setLoading(false);
    }
  }, [showNotice]);
  react__WEBPACK_IMPORTED_MODULE_0__.useEffect(() => {
    reload();
    const onChanged = () => reload();
    window.addEventListener(_project_library_js__WEBPACK_IMPORTED_MODULE_5__.PROJECTS_CHANGED, onChanged);
    return () => window.removeEventListener(_project_library_js__WEBPACK_IMPORTED_MODULE_5__.PROJECTS_CHANGED, onChanged);
  }, [reload]);
  const pickSection = next => {
    setSection(next);
    try {
      localStorage.setItem(SECTION_KEY, next);
    } catch (e) {
      // ignore
    }
  };
  const projects = data.projects || [];
  const filtered = react__WEBPACK_IMPORTED_MODULE_0__.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(item => item.name.toLowerCase().includes(q) || String(item.version || '').toLowerCase().includes(q) || (item.tags || []).some(tag => tag.toLowerCase().includes(q)));
  }, [projects, query]);
  const groups = react__WEBPACK_IMPORTED_MODULE_0__.useMemo(() => {
    const buckets = new Map();
    const push = (key, item) => {
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(item);
    };
    filtered.forEach(item => {
      if (groupBy === 'time') push((0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.timeBucket)(item.updatedAt), item);else if (groupBy === 'size') push((0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.sizeBucket)(item.size), item);else if (groupBy === 'version') push(`版本 ${item.version || '1.0'}`, item);else {
        const tags = item.tags || [];
        if (!tags.length) push('未分类', item);else tags.forEach(tag => push(`#${tag}`, item));
      }
    });
    return Array.from(buckets.entries()).map(([key, items]) => ({
      key,
      items: items.slice().sort((a, b) => b.updatedAt - a.updatedAt),
      order: groupOrder(groupBy, groupBy === 'version' ? String(key).replace(/^版本\s*/, '') : key)
    })).sort((a, b) => {
      if (groupBy === 'version') return b.key.localeCompare(a.key, 'zh-CN', {
        numeric: true
      });
      if (groupBy === 'tags') return a.order - b.order || a.key.localeCompare(b.key, 'zh-CN');
      return a.order - b.order;
    });
  }, [filtered, groupBy]);
  const toggleCollapsed = key => setCollapsed(prev => Object.assign({}, prev, {
    [key]: !prev[key]
  }));
  const toggleSelect = id => setSelected(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);else next.add(id);
    return next;
  });
  const allSelected = filtered.length > 0 && filtered.every(item => selected.has(item.path));
  const toggleSelectAll = () => {
    setSelected(prev => {
      if (filtered.length > 0 && filtered.every(item => prev.has(item.path))) return new Set();
      const next = new Set(prev);
      filtered.forEach(item => next.add(item.path));
      return next;
    });
  };
  const runFileAction = key => {
    const actions = typeof window !== 'undefined' && window.__fwFileActions || null;
    const fn = actions && actions[key];
    if (typeof fn === 'function') {
      try {
        const res = fn();
        if (res && typeof res.catch === 'function') {
          res.catch(error => showNotice(String(error && error.message || error), 'error'));
        }
      } catch (e) {
        showNotice(String(e.message || e), 'error');
      }
    } else {
      showNotice('这个功能需要在桌面版 / 项目加载完成后才能使用', 'warn');
    }
  };
  const askSonar = project => {
    const target = `请帮我看看项目「${project.name}」（${(0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.formatSize)(project.size)}，版本 ${project.version || '1.0'}，位置：${project.path}）。先读一下项目内容，再告诉我有哪些可以改进的地方。`;
    window.__fwSonarPendingAsk = target;
    if (typeof onAskSonar === 'function') onAskSonar(target);else window.dispatchEvent(new CustomEvent('fw:ask-sonar', {
      detail: {
        text: target
      }
    }));
    showNotice('已把项目信息发给 Sonar，在 Sonar 页签里继续聊', 'ok');
  };
  const openDialog = (type, payload) => {
    setDialog({
      type,
      payload
    });
    setProgress(0);
    setBusy(false);
    if (type === 'edit' && payload.project) {
      setDialogValue((0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.formatTags)(payload.project.tags || []));
      setDialogValue2(payload.project.version || '1.0');
    } else if (type === 'batchTag') {
      setDialogValue('');
    } else if (type === 'batchVersion') {
      setDialogValue2('1.0');
    } else if (type === 'upload' && payload.project) {
      setDialogValue(payload.project.name);
      setDialogDesc('');
      setDialogOpen(true);
    }
  };
  const closeDialog = () => {
    if (busy) return;
    setDialog(null);
  };
  const finishDialogNotice = (text, type = 'ok') => {
    setDialog(null);
    setBusy(false);
    showNotice(text, type);
    reload();
  };
  const submitEdit = async () => {
    if (!dialog || !dialog.payload.project) return;
    setBusy(true);
    try {
      const res = await (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.updateProjectMeta)(dialog.payload.project.path, {
        tags: (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.parseTags)(dialogValue),
        version: dialogValue2.trim() || '1.0'
      });
      if (!res || !res.ok) throw new Error(res && res.error || '保存失败');
      finishDialogNotice('已更新项目标签和版本');
    } catch (e) {
      setBusy(false);
      showNotice(String(e.message || e), 'error');
    }
  };
  const submitBatchTag = async () => {
    const tags = (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.parseTags)(dialogValue);
    if (!tags.length) {
      showNotice('请至少输入一个标签，例如 #3D,#小游戏', 'warn');
      return;
    }
    setBusy(true);
    try {
      const targets = projects.filter(item => selected.has(item.path));
      for (const item of targets) {
        const merged = Array.from(new Set([...(item.tags || []), ...tags]));
        await (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.updateProjectMeta)(item.path, {
          tags: merged
        });
      }
      finishDialogNotice(`已给 ${targets.length} 个项目加上标签`);
    } catch (e) {
      setBusy(false);
      showNotice(String(e.message || e), 'error');
    }
  };
  const submitBatchVersion = async () => {
    const version = dialogValue2.trim() || '1.0';
    setBusy(true);
    try {
      const targets = projects.filter(item => selected.has(item.path));
      for (const item of targets) {
        await (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.updateProjectMeta)(item.path, {
          version
        });
      }
      finishDialogNotice(`已把 ${targets.length} 个项目的版本设为 ${version}`);
    } catch (e) {
      setBusy(false);
      showNotice(String(e.message || e), 'error');
    }
  };
  const submitDelete = async (paths, label) => {
    setBusy(true);
    try {
      const res = await (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.deleteProjects)(paths);
      if (!res || res.ok === false) throw new Error(res && res.error || '删除失败');
      setSelected(new Set());
      finishDialogNotice(label || '已移入回收站');
    } catch (e) {
      setBusy(false);
      showNotice(String(e.message || e), 'error');
    }
  };
  const submitUpload = async () => {
    if (!dialog || !dialog.payload.project) return;
    setBusy(true);
    setProgress(0);
    try {
      await (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.uploadProjectToCommunity)({
        path: dialog.payload.project.path,
        title: dialogValue.trim() || dialog.payload.project.name,
        desc: dialogDesc.trim(),
        tags: (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.parseTags)((0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.formatTags)(dialog.payload.project.tags || [])).join(','),
        open: dialogOpen,
        onProgress: ratio => setProgress(Math.round(ratio * 100))
      });
      finishDialogNotice('作品已发布到 FloorWarp 社区');
    } catch (e) {
      setBusy(false);
      if (e && e.needLogin) {
        setDialog(null);
        setTab('community');
        setCommunityKey(k => k + 1);
        showNotice(e.message, 'warn');
      } else {
        showNotice(`上传失败：${String(e.message || e)}`, 'error');
      }
    }
  };
  const handleImport = async () => {
    try {
      const res = await (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.importProjects)();
      if (!res || res.canceled) return;
      if (!res.ok) {
        showNotice(res.error || '导入失败', 'error');
        return;
      }
      setData(prev => Object.assign({}, prev, {
        projects: res.projects || []
      }));
      showNotice('已导入到项目库', 'ok');
    } catch (e) {
      showNotice(String(e.message || e), 'error');
    }
  };
  const renderProjectRow = (project, depth = 0) => {
    const checked = selected.has(project.path);
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      key: project.path,
      className: classnames__WEBPACK_IMPORTED_MODULE_1___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmRow, checked && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmRowSelected),
      style: depth ? {
        paddingLeft: 14 + depth * 18
      } : undefined,
      onDoubleClick: () => (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.openProject)(project.path).then(res => {
        if (res && res.ok === false) showNotice(res.error || '打开失败', 'error');
      })
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("input", {
      "aria-label": `选择 ${project.name}`,
      checked: checked,
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmCheck,
      type: "checkbox",
      onChange: () => toggleSelect(project.path)
    }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmRowMain
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmRowTitle
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmName
    }, project.name), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmVersion
    }, `v${project.version || '1.0'}`)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmMetaLine
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", null, (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.formatSize)(project.size)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", null, (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.formatTime)(project.updatedAt)), project.dir ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmPath,
      title: project.path
    }, project.dir) : null), (project.tags || []).length ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].tagChips
    }, project.tags.map(tag => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
      key: tag,
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].tagChip
    }, `#${tag}`))) : null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmRowActions
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmMiniBtn,
      title: "打开这个项目",
      type: "button",
      onClick: () => (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.openProject)(project.path).then(res => {
        if (res && res.ok === false) showNotice(res.error || '打开失败', 'error');
      })
    }, "打开"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmMiniBtn,
      title: "编辑标签和版本",
      type: "button",
      onClick: () => openDialog('edit', {
        project
      })
    }, "标签/版本"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmMiniBtn,
      title: "上传到 FloorWarp 社区",
      type: "button",
      onClick: () => openDialog('upload', {
        project
      })
    }, "上传社区"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmMiniBtn,
      title: "把项目信息发给 Sonar",
      type: "button",
      onClick: () => askSonar(project)
    }, "问 Sonar"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmMiniBtn,
      title: "在文件管理器中显示",
      type: "button",
      onClick: () => (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.revealProject)(project.path)
    }, "定位"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
      className: classnames__WEBPACK_IMPORTED_MODULE_1___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmMiniBtn, _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmDangerBtn),
      title: "移到回收站",
      type: "button",
      onClick: () => openDialog('confirmDelete', {
        paths: [project.path],
        name: project.name
      })
    }, "删除")));
  };
  const renderMine = () => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmPane
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmHeader
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmTitle
  }, "我的项目"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmSub
  }, data.desktop ? data.dir ? `项目库位置：${data.dir}` : '项目库' : '网页版只显示记录，安装桌面版可管理本地项目库')), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmHeaderActions
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: reload
  }, loading ? '刷新中…' : '刷新'), data.desktop ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: _project_library_js__WEBPACK_IMPORTED_MODULE_5__.openProjectDir
  }, "打开项目库文件夹") : null)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmActionBar
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmPrimaryBtn,
    type: "button",
    onClick: () => runFileAction('new')
  }, "新建项目"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: () => runFileAction('save')
  }, "保存"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: () => runFileAction('saveAs')
  }, "另存为"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: () => runFileAction('download')
  }, "保存到电脑"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: () => runFileAction('load')
  }, "从电脑加载"), data.desktop ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: handleImport
  }, "导入到项目库") : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: () => runFileAction('newWindow')
  }, "新建窗口"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: () => runFileAction('packager')
  }, "打包项目"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: () => runFileAction('restorePoints')
  }, "还原点")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmFilterBar
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("input", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmSearch,
    placeholder: "搜索项目名、标签或版本（如 1.0、#3D）",
    type: "search",
    value: query,
    onChange: event => setQuery(event.target.value)
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("label", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmFilterLabel
  }, "分类", /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("select", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmSelect,
    value: groupBy,
    onChange: event => setGroupBy(event.target.value)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("option", {
    value: "time"
  }, "按时间"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("option", {
    value: "size"
  }, "按大小"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("option", {
    value: "version"
  }, "按版本"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("option", {
    value: "tags"
  }, "按标签"))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_1___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn, tree && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmBtnActive),
    title: "切换项目树视图",
    type: "button",
    onClick: () => setTree(open => !open)
  }, tree ? '项目树 ✓' : '项目树'), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGrow
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("label", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmFilterLabel
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("input", {
    checked: allSelected,
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmCheck,
    disabled: !filtered.length,
    type: "checkbox",
    onChange: toggleSelectAll
  }), "全选")), selected.size > 0 ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmBatchBar
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", null, `已选 ${selected.size} 个项目`), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmMiniBtn,
    type: "button",
    onClick: () => openDialog('batchTag', {})
  }, "批量加标签"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmMiniBtn,
    type: "button",
    onClick: () => openDialog('batchVersion', {})
  }, "批量改版本"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_1___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmMiniBtn, _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmDangerBtn),
    type: "button",
    onClick: () => openDialog('confirmDelete', {
      paths: Array.from(selected),
      name: `${selected.size} 个项目`
    })
  }, "批量删除"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmMiniBtn,
    type: "button",
    onClick: () => setSelected(new Set())
  }, "取消选择")) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmListScroll
  }, tree ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmTreeRoot
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmTreeRootLabel
  }, `项目库（${filtered.length}）`)) : null, groups.length === 0 ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmEmpty
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmEmptyTitle
  }, loading ? '正在读取项目库…' : '项目库还是空的'), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmEmptyText
  }, "点击「保存」或「另存为」保存当前作品，或在桌面版里「导入到项目库」。保存后可以给项目加标签，按时间 / 大小 / 版本 / 标签分类查看。")) : groups.map(group => {
    const isCollapsed = Boolean(collapsed[`${groupBy}:${group.key}`]);
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      key: group.key,
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGroup
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGroupHead,
      type: "button",
      onClick: () => toggleCollapsed(`${groupBy}:${group.key}`)
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", null, isCollapsed ? '▸' : '▾'), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGroupName
    }, group.key), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGroupCount
    }, group.items.length)), isCollapsed ? null : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: tree ? _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmTreeChildren : undefined
    }, group.items.map(item => renderProjectRow(item, tree ? 1 : 0))));
  })));
  const renderCommunity = () => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmPane
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmHeader
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmTitle
  }, "FloorWarp 社区"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmSub
  }, "作品展示页直接内置在编辑器里，登录后可以上传作品、点赞、评论和下载别人的工程。")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmHeaderActions
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: () => setCommunityKey(k => k + 1)
  }, "刷新"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: () => openExternal(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_4__.FW_SITE_URLS.community)
  }, "在新窗口打开"))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("iframe", {
    key: communityKey,
    allow: "clipboard-write; clipboard-read",
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmCommunityFrame,
    src: "./community.html",
    title: "FloorWarp 社区"
  }));
  const renderDialog = () => {
    if (!dialog) return null;
    const type = dialog.type;
    let title = '';
    let body = null;
    let submitText = '确定';
    let onSubmit = null;
    if (type === 'edit') {
      title = `编辑「${dialog.payload.project.name}」`;
      submitText = '保存';
      onSubmit = submitEdit;
      body = /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement(react__WEBPACK_IMPORTED_MODULE_0__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmField
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("label", null, "标签"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("input", {
        autoFocus: true,
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmInput,
        placeholder: "#3D,#小游戏（用逗号隔开）",
        type: "text",
        value: dialogValue,
        onChange: event => setDialogValue(event.target.value)
      })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmField
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("label", null, "项目版本"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("input", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmInput,
        placeholder: "1.0",
        type: "text",
        value: dialogValue2,
        onChange: event => setDialogValue2(event.target.value)
      })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].tagChips
      }, (0,_project_library_js__WEBPACK_IMPORTED_MODULE_5__.parseTags)(dialogValue).map(tag => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
        key: tag,
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].tagChip
      }, `#${tag}`))));
    } else if (type === 'batchTag') {
      title = `给已选的 ${selected.size} 个项目加标签`;
      submitText = '添加';
      onSubmit = submitBatchTag;
      body = /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmField
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("label", null, "要追加的标签"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("input", {
        autoFocus: true,
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmInput,
        placeholder: "#3D,#实验",
        type: "text",
        value: dialogValue,
        onChange: event => setDialogValue(event.target.value)
      }));
    } else if (type === 'batchVersion') {
      title = `设置已选 ${selected.size} 个项目的版本`;
      submitText = '设置';
      onSubmit = submitBatchVersion;
      body = /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmField
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("label", null, "版本号"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("input", {
        autoFocus: true,
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmInput,
        placeholder: "1.0",
        type: "text",
        value: dialogValue2,
        onChange: event => setDialogValue2(event.target.value)
      }));
    } else if (type === 'confirmDelete') {
      title = `删除${dialog.payload.name}？`;
      submitText = '移到回收站';
      onSubmit = () => submitDelete(dialog.payload.paths, '已移到回收站');
      body = /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmDialogText
      }, "会把这些项目文件从项目库移到系统回收站（不是永久删除，可以在回收站里恢复）。确定继续吗？");
    } else if (type === 'upload') {
      title = `上传「${dialog.payload.project.name}」到社区`;
      submitText = busy ? `上传中 ${progress}%` : '发布作品';
      onSubmit = submitUpload;
      body = /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement(react__WEBPACK_IMPORTED_MODULE_0__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmField
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("label", null, "作品名"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("input", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmInput,
        type: "text",
        value: dialogValue,
        onChange: event => setDialogValue(event.target.value)
      })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmField
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("label", null, "简介"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("textarea", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmTextarea,
        placeholder: "它是什么、怎么玩、想让人注意哪里",
        value: dialogDesc,
        onChange: event => setDialogDesc(event.target.value)
      })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("label", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmCheckLine
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("input", {
        checked: dialogOpen,
        type: "checkbox",
        onChange: event => setDialogOpen(event.target.checked)
      }), "开源：别人可以拿走工程接着改"), busy ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmProgress
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("i", {
        style: {
          width: `${progress}%`
        }
      })) : null);
    }
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmDialogBackdrop,
      role: "dialog",
      "aria-modal": "true"
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmDialogCard
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmDialogTitle
    }, title), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmDialogBody
    }, body), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmDialogActions
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
      disabled: busy,
      type: "button",
      onClick: closeDialog
    }, "取消"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
      className: classnames__WEBPACK_IMPORTED_MODULE_1___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmPrimaryBtn, busy && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmBtnDisabled),
      disabled: busy,
      type: "button",
      onClick: onSubmit
    }, submitText))));
  };
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmShell
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("aside", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmSide
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmSideTitle
  }, "文件项目管理"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_1___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmSideBtn, section === 'versions' && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmSideBtnActive),
    type: "button",
    onClick: () => pickSection('versions')
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmSideIcon
  }, "↻"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("b", null, "版本更新与检测"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("em", null, "自动更新、检查新版本、下载页"))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_1___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmSideBtn, section === 'projects' && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmSideBtnActive),
    type: "button",
    onClick: () => pickSection('projects')
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmSideIcon
  }, "▤"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("b", null, "项目管理"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("em", null, "我的项目 / 社区作品"))), notice ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: classnames__WEBPACK_IMPORTED_MODULE_1___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmNotice, notice.type === 'ok' && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmNoticeOk, notice.type === 'warn' && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmNoticeWarn, notice.type === 'error' && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmNoticeError)
  }, notice.text) : null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmMain
  }, section === 'versions' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmVersions
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmVersionWrap
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement(_update_panel_jsx__WEBPACK_IMPORTED_MODULE_3__["default"], null)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmVersionExtra
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmVersionExtraTitle
  }, "更多版本入口"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmVersionExtraRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: () => openExternal(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_4__.FW_SITE_URLS.download)
  }, "打开官网下载页"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: () => openExternal(`${_shell_common_jsx__WEBPACK_IMPORTED_MODULE_4__.FW_SITE_URLS.github}/releases`)
  }, "查看 GitHub 全部版本"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmGhostBtn,
    type: "button",
    onClick: () => openExternal(`${_shell_common_jsx__WEBPACK_IMPORTED_MODULE_4__.FW_SITE_URLS.github}/releases/latest`)
  }, "查看最新 Release 说明")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].pmSub
  }, "热更新开启后，有新版本会自动下载并替换本体，不需要重新安装。当前安装目录和更新日志可在 GitHub Releases 查看。"))) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmProjects
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmTabs,
    role: "tablist"
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_1___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmTab, tab === 'mine' && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmTabActive),
    role: "tab",
    type: "button",
    "aria-selected": tab === 'mine',
    onClick: () => setTab('mine')
  }, "我的"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_1___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmTab, tab === 'community' && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].fpmTabActive),
    role: "tab",
    type: "button",
    "aria-selected": tab === 'community',
    onClick: () => setTab('community')
  }, "社区")), tab === 'mine' ? renderMine() : renderCommunity())), renderDialog());
};
FileProjectPanel.propTypes = {
  vm: prop_types__WEBPACK_IMPORTED_MODULE_2___default().shape({}),
  onAskSonar: (prop_types__WEBPACK_IMPORTED_MODULE_2___default().func)
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (FileProjectPanel);

/***/ },

/***/ "./src/floorwarp/shell/git-panel.jsx"
/*!*******************************************!*\
  !*** ./src/floorwarp/shell/git-panel.jsx ***!
  \*******************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   buildProjectJson: () => (/* binding */ buildProjectJson),
/* harmony export */   commitProject: () => (/* binding */ commitProject),
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! classnames */ "./node_modules/classnames/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(classnames__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var scratch_vm__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! scratch-vm */ "./node_modules/scratch-vm/src/index.js");
/* harmony import */ var scratch_vm__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(scratch_vm__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _desktop_js__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../desktop.js */ "./src/floorwarp/desktop.js");
/* harmony import */ var _engine_js__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../engine.js */ "./src/floorwarp/engine.js");
/* harmony import */ var _nodes_js__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../nodes.js */ "./src/floorwarp/nodes.js");
/* harmony import */ var _restore_panel_jsx__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ./restore-panel.jsx */ "./src/floorwarp/shell/restore-panel.jsx");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");










/**
 * 把当前项目序列化成 project.json 的内容。
 * 除了标准的项目数据，还额外保存 Godot 节点列表（fwNodes），保证版本可以完整还原。
 */
const buildProjectJson = vm => {
  let data;
  try {
    data = JSON.parse(vm.toJSON());
  } catch (e) {
    data = {};
  }
  data.fwNodes = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_6__.getNodes)(vm);
  return JSON.stringify(data);
};

/**
 * 提交一份完整项目快照。Ctrl+S 与版本控制面板共用这一入口，
 * 保证两条路径写出的版本完全一致。
 */
const commitProject = async (vm, message) => {
  const git = (0,_desktop_js__WEBPACK_IMPORTED_MODULE_4__.desktopGit)();
  if (!git) return {
    ok: false,
    message: '版本控制需要桌面版（FloorWarp.exe）'
  };
  const sb3 = await vm.saveProjectSb3('arraybuffer');
  return git.save({
    message: String(message || '').trim(),
    sb3,
    json: buildProjectJson(vm)
  });
};
const GitPanel = ({
  vm
}) => {
  const git = (0,_desktop_js__WEBPACK_IMPORTED_MODULE_4__.desktopGit)();
  const desktop = (0,_desktop_js__WEBPACK_IMPORTED_MODULE_4__.isDesktop)();
  const [state, setState] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
  const [message, setMessage] = react__WEBPACK_IMPORTED_MODULE_2__.useState('');
  const [branchName, setBranchName] = react__WEBPACK_IMPORTED_MODULE_2__.useState('');
  const [busy, setBusy] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [notice, setNotice] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
  const [diff, setDiff] = react__WEBPACK_IMPORTED_MODULE_2__.useState({
    file: '',
    text: ''
  });
  const [slow, setSlow] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const refresh = react__WEBPACK_IMPORTED_MODULE_2__.useCallback(async () => {
    if (!git) return;
    try {
      const next = await git.state();
      setState(next);
    } catch (e) {
      setNotice({
        type: 'error',
        text: `读取版本仓库失败：${e.message}`
      });
    }
  }, [git]);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    refresh();
    const timer = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(timer);
  }, [refresh]);
  const retryRead = () => {
    setSlow(false);
    setNotice(null);
    refresh();
    setTimeout(() => setSlow(true), 6000);
  };
  const applyState = res => {
    if (res && res.state) setState(res.state);
  };
  const run = async (task, successText) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await task();
      if (!res || res.ok === false) {
        setNotice({
          type: 'error',
          text: res && res.message || '操作失败'
        });
        return null;
      }
      applyState(res);
      if (successText) setNotice({
        type: 'ok',
        text: successText
      });
      return res;
    } catch (e) {
      setNotice({
        type: 'error',
        text: e.message || '操作失败'
      });
      return null;
    } finally {
      setBusy(false);
    }
  };
  const handleInit = async () => {
    if (!git) return;
    await run(() => git.init(), '已初始化版本仓库');
    await refresh();
  };
  const handleChoose = async () => {
    if (!git) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await git.chooseRepo();
      if (res && res.state) setState(res.state);
      if (res && res.ok) setNotice({
        type: 'ok',
        text: '已切换项目文件夹'
      });
    } catch (e) {
      setNotice({
        type: 'error',
        text: e.message
      });
    } finally {
      setBusy(false);
    }
  };
  const handleOpenFolder = async () => {
    if (!git) return;
    await git.openFolder();
  };
  const handleSave = async () => {
    if (!git) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await commitProject(vm, message);
      applyState(res);
      if (!res || res.ok === false) {
        setNotice({
          type: 'error',
          text: res && res.message || '提交失败'
        });
      } else {
        setNotice({
          type: res.skipped ? 'info' : 'ok',
          text: res.message || '已提交新版本'
        });
        if (!res.skipped) setMessage('');
      }
      await refresh();
    } catch (e) {
      setNotice({
        type: 'error',
        text: e.message || '提交失败'
      });
    } finally {
      setBusy(false);
    }
  };
  const handleRestore = async commit => {
    if (!git) return;
    const ok = window.confirm(`恢复到版本 ${commit.hash}「${commit.subject}」？\n当前未提交的改动会被覆盖。`);
    if (!ok) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await git.restore(commit.hash);
      if (!res || res.ok === false) {
        setNotice({
          type: 'error',
          text: res && res.message || '读取版本失败'
        });
        return;
      }
      try {
        vm.stopAll();
      } catch (e) {
        // ignore
      }
      await vm.loadProject(new Uint8Array(res.sb3));
      let restored = null;
      try {
        restored = JSON.parse(res.json || '{}');
      } catch (e) {
        restored = null;
      }
      if (restored && Array.isArray(restored.fwNodes)) {
        (0,_nodes_js__WEBPACK_IMPORTED_MODULE_6__.saveNodes)(vm, restored.fwNodes, {
          projectChanged: true
        });
      }
      ;(0,_engine_js__WEBPACK_IMPORTED_MODULE_5__.notify)(vm);
      vm.emit('targetsUpdate');
      setNotice({
        type: 'ok',
        text: `已恢复到版本 ${commit.hash}`
      });
    } catch (e) {
      setNotice({
        type: 'error',
        text: `恢复失败：${e.message}`
      });
    } finally {
      setBusy(false);
    }
  };
  const handleDiff = async file => {
    if (!git) return;
    try {
      const res = await git.diff(file);
      if (res && res.ok) {
        setDiff({
          file,
          text: res.diff || '（这个文件暂时没有文本差异）'
        });
      } else {
        setDiff({
          file,
          text: res && res.message || '无法读取差异'
        });
      }
    } catch (e) {
      setDiff({
        file,
        text: e.message
      });
    }
  };
  const handleCheckout = async value => {
    if (!git || !value || !state || value === state.branch) return;
    const ok = window.confirm(`切换到分支 ${value}？未提交的改动可能阻止切换。`);
    if (!ok) return;
    await run(() => git.checkout(value), `已切换到分支 ${value}`);
    await refresh();
  };
  const handleCreateBranch = async () => {
    if (!git || !branchName.trim()) return;
    const res = await run(() => git.createBranch(branchName.trim()), '已创建分支');
    if (res) setBranchName('');
    await refresh();
  };
  if (!desktop) {
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitPanel
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyState
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyTitle
    }, "Git 版本控制需要桌面版"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyText
    }, "FloorWarp 的 Git 版本控制运行在本机 Git 上，只在 EXE 桌面版中可用。 网页版无法访问本地文件和 git 命令。"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyText
    }, "双击项目目录里的 ", /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("code", null, "FloorWarp.exe"), " 启动桌面版后， 打开「版本控制」页面即可提交与恢复版本。")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_restore_panel_jsx__WEBPACK_IMPORTED_MODULE_7__["default"], {
      vm: vm
    }));
  }
  if (!state) {
    if (slow) {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitPanel
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyState
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyTitle
      }, "没读到版本仓库"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyText
      }, "桌面版的 Git 服务在规定时间内没有回应。可能是项目还没初始化仓库， 也可能是本机 Git 响应慢。可以先重试，或直接在这里初始化。"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitActions
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitPrimaryBtn,
        onClick: retryRead
      }, "重试读取"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitRestoreBtn,
        onClick: handleInit
      }, "初始化仓库"))));
    }
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitPanel
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyState
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyText
    }, "正在读取版本仓库…"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitHint
    }, "首次读取通常要一两秒。")));
  }
  if (!state.available) {
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitPanel
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyState
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyTitle
    }, "没有找到 Git"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyText
    }, "请先安装 Git for Windows（https://git-scm.com/download/win）， 安装后重新打开 FloorWarp 即可使用版本控制。")));
  }
  const header = /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitHeader
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitHeaderTitle
  }, "版本控制"), state.isRepo ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitBranchBadge
  }, "⎇ ", state.branch || 'main') : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitRepoPath,
    title: state.repo
  }, state.repo), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitHeaderSpacer
  }), state.isRepo ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("select", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitBranchSelect,
    title: "切换分支",
    value: state.branch,
    onChange: e => handleCheckout(e.target.value)
  }, state.branches.map(branch => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("option", {
    key: branch,
    value: branch
  }, branch))) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].dockBtn,
    type: "button",
    onClick: handleChoose
  }, "选择文件夹"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].dockBtn,
    type: "button",
    onClick: handleOpenFolder
  }, "打开文件夹"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].dockBtn,
    type: "button",
    onClick: refresh
  }, "刷新"));
  if (!state.isRepo) {
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitPanel
    }, header, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyState
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyTitle
    }, "这个文件夹还不是 Git 仓库"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmptyText
    }, "初始化后，每次「保存版本」都会把项目写成 project.sb3 / project.json， 并自动执行 git commit，形成可回溯的历史。"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitActions
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitPrimaryBtn,
      disabled: busy,
      type: "button",
      onClick: handleInit
    }, "初始化 Git 仓库"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].dockBtn,
      type: "button",
      onClick: handleChoose
    }, "换个文件夹"))));
  }
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitPanel
  }, header, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitBody
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("aside", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitCompose
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitSectionTitle
  }, "提交新版本"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("textarea", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitMessage,
    disabled: busy,
    placeholder: "描述这次改动，例如：加入跳跃与重力",
    value: message,
    onChange: e => setMessage(e.target.value)
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitPrimaryBtn,
    disabled: busy,
    type: "button",
    onClick: handleSave
  }, busy ? '处理中…' : '保存版本并提交'), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitHint
  }, "会导出当前项目（project.sb3 + project.json）并执行 git commit。"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitSectionTitle
  }, "新建分支"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitInlineRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitInput,
    disabled: busy,
    placeholder: "feature/jump",
    value: branchName,
    onChange: e => setBranchName(e.target.value),
    onKeyDown: e => {
      if (e.key === 'Enter') handleCreateBranch();
    }
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].dockBtn,
    disabled: busy || !branchName.trim(),
    type: "button",
    onClick: handleCreateBranch
  }, "创建")), notice ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitNotice, notice.type === 'error' && _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitNoticeError, notice.type === 'ok' && _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitNoticeOk)
  }, notice.text) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitHint
  }, "Git ", state.gitVersion || '', " · 也可以用命令行在仓库目录里执行 git 操作。")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitHistory
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitSectionTitle
  }, "历史版本（显示最近 ", state.commits.length, " 条）"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitHistoryScroll
  }, state.commits.length === 0 ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmpty
  }, "还没有提交记录") : state.commits.map(commit => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    key: commit.hash,
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitCommit
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitCommitMain
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitCommitSubject
  }, commit.subject), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitCommitMeta
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitCommitHash
  }, commit.hash), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, commit.date), commit.hash === state.head ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitHeadBadge
  }, "当前") : null)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitRestoreBtn,
    disabled: busy,
    type: "button",
    onClick: () => handleRestore(commit)
  }, "恢复"))))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitChanges
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitSectionTitle
  }, "工作区变更（", state.changes.length, "）"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitChangeList
  }, state.changes.length === 0 ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitEmpty
  }, "工作区没有未提交的改动") : state.changes.map(change => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    key: `${change.code}-${change.path}`,
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitChangeRow, diff.file === change.path && _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitChangeRowActive),
    title: "点击查看差异",
    type: "button",
    onClick: () => handleDiff(change.path)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitChangeCode
  }, change.code), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitChangePath
  }, change.path)))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitSectionTitle
  }, diff.file ? `差异 · ${diff.file}` : '差异'), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("pre", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].gitDiff
  }, diff.text || '点击上面的文件查看差异'))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_restore_panel_jsx__WEBPACK_IMPORTED_MODULE_7__["default"], {
    vm: vm
  }));
};
GitPanel.propTypes = {
  vm: prop_types__WEBPACK_IMPORTED_MODULE_1___default().instanceOf((scratch_vm__WEBPACK_IMPORTED_MODULE_3___default())).isRequired
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (GitPanel);

/***/ },

/***/ "./src/floorwarp/shell/history.js"
/*!****************************************!*\
  !*** ./src/floorwarp/shell/history.js ***!
  \****************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   createHistory: () => (/* binding */ createHistory)
/* harmony export */ });
/**
 * 节点编辑历史栈（撤销 / 重做）。
 *
 * 节点数据是一份纯 JSON 数组，快照开销很小，直接整份存即可。
 * coalesceKey 用来合并连续的同字段输入（例如在检查器里一路输入宽度），
 * 避免一次拖动或一次连续输入就塞满几十条历史。
 */
const createHistory = (limit = 120) => {
  const past = [];
  const future = [];
  let lastKey = null;
  let lastAt = 0;
  const clone = snapshot => JSON.parse(JSON.stringify(snapshot || []));
  return {
    record(snapshot, coalesceKey, windowMs = 700) {
      const now = Date.now();
      if (coalesceKey && coalesceKey === lastKey && now - lastAt < windowMs) {
        lastAt = now;
        return false;
      }
      lastKey = coalesceKey || null;
      lastAt = now;
      future.length = 0;
      past.push(clone(snapshot));
      if (past.length > limit) past.shift();
      return true;
    },
    undo(current) {
      if (!past.length) return null;
      lastKey = null;
      future.push(clone(current));
      return past.pop();
    },
    redo(current) {
      if (!future.length) return null;
      lastKey = null;
      past.push(clone(current));
      return future.pop();
    },
    get canUndo() {
      return past.length > 0;
    },
    get canRedo() {
      return future.length > 0;
    },
    get depth() {
      return past.length;
    },
    clear() {
      past.length = 0;
      future.length = 0;
      lastKey = null;
    }
  };
};

/***/ },

/***/ "./src/floorwarp/shell/overlays.jsx"
/*!******************************************!*\
  !*** ./src/floorwarp/shell/overlays.jsx ***!
  \******************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   CommandPalette: () => (/* binding */ CommandPalette),
/* harmony export */   ShortcutHelp: () => (/* binding */ ShortcutHelp),
/* harmony export */   Toast: () => (/* binding */ Toast),
/* harmony export */   useEscapeClose: () => (/* binding */ useEscapeClose)
/* harmony export */ });
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! classnames */ "./node_modules/classnames/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(classnames__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var _shortcuts_js__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ./shortcuts.js */ "./src/floorwarp/shell/shortcuts.js");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");






/** 浮层统一用 Esc 关闭，焦点在哪都能关掉 */
const useEscapeClose = onClose => {
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    const onKeyDown = event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);
};

/**
 * Ctrl+K 命令面板：搜索并执行任意命令。
 * 列表里的顺序来自命令表的分组，键盘上下选择、Enter 执行、Esc 关闭。
 */
const CommandPalette = ({
  commands,
  onClose
}) => {
  const [query, setQuery] = react__WEBPACK_IMPORTED_MODULE_2__.useState('');
  const [index, setIndex] = react__WEBPACK_IMPORTED_MODULE_2__.useState(0);
  const list = react__WEBPACK_IMPORTED_MODULE_2__.useMemo(() => (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_3__.searchCommands)(commands, query), [commands, query]);
  useEscapeClose(onClose);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    setIndex(0);
  }, [query]);
  const run = command => {
    if (!command) return;
    onClose();
    if (command.run) command.run();
  };
  const handleKeyDown = event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setIndex(prev => list.length ? (prev + 1) % list.length : 0);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setIndex(prev => list.length ? (prev - 1 + list.length) % list.length : 0);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      run(list[index]);
    }
  };
  let lastGroup = '';
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].cmdBackdrop,
    onPointerDown: onClose
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].cmdPanel,
    role: "dialog",
    onPointerDown: event => event.stopPropagation()
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    autoFocus: true,
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].cmdSearch,
    placeholder: "输入命令名称或快捷键，例如：新建节点 / Ctrl+Z",
    type: "text",
    value: query,
    onChange: event => setQuery(event.target.value),
    onKeyDown: handleKeyDown
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].cmdList,
    onWheel: event => event.stopPropagation()
  }, list.map((command, i) => {
    const header = command.group && command.group !== lastGroup ? command.group : '';
    lastGroup = command.group || '';
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(react__WEBPACK_IMPORTED_MODULE_2__.Fragment, {
      key: command.id
    }, header ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].cmdGroupTitle
    }, header) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
      className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].cmdItem, i === index && _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].cmdItemActive),
      type: "button",
      onMouseEnter: () => setIndex(i),
      onClick: () => run(command)
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].cmdItemTitle
    }, command.title), command.combo ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].cmdItemCombo
    }, (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_3__.formatCombo)(command.combo)) : null));
  }), !list.length ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].cmdEmpty
  }, "没有匹配的命令") : null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].cmdFooter
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "↑↓ 选择"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "Enter 执行"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "Esc 关闭"))));
};
CommandPalette.propTypes = {
  commands: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().array).isRequired,
  onClose: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func).isRequired
};

/** F1 快捷键速查表，内容与命令表同源 */
const ShortcutHelp = ({
  commands,
  onClose
}) => {
  const groups = react__WEBPACK_IMPORTED_MODULE_2__.useMemo(() => (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_3__.groupShortcuts)(commands), [commands]);
  useEscapeClose(onClose);
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].cmdBackdrop,
    onPointerDown: onClose
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpPanel,
    role: "dialog",
    onPointerDown: event => event.stopPropagation()
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpHeader
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpTitle
  }, "键盘快捷键"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpSub
  }, "按 Ctrl+K 可以搜索所有命令"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpClose,
    title: "关闭（Esc）",
    type: "button",
    onClick: onClose
  }, "×")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpBody
  }, groups.map(group => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    key: group.group,
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpGroup
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpGroupTitle
  }, group.group), group.items.map(command => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    key: command.id,
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpRowTitle
  }, command.title), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("kbd", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].helpCombo
  }, (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_3__.formatCombo)(command.combo)))))))));
};
ShortcutHelp.propTypes = {
  commands: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().array).isRequired,
  onClose: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func).isRequired
};

/** 轻量提示条：保存版本、撤销、误操作反馈都用它，避免弹窗打断操作 */
const Toast = ({
  toast
}) => {
  if (!toast) return null;
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].fwToast, toast.type === 'ok' && _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].fwToastOk, toast.type === 'warn' && _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].fwToastWarn)
  }, toast.text);
};
Toast.propTypes = {
  toast: prop_types__WEBPACK_IMPORTED_MODULE_1___default().shape({
    text: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
    type: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string)
  })
};
Toast.defaultProps = {
  toast: null
};

/***/ },

/***/ "./src/floorwarp/shell/performance.jsx"
/*!*********************************************!*\
  !*** ./src/floorwarp/shell/performance.jsx ***!
  \*********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! classnames */ "./node_modules/classnames/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(classnames__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var scratch_vm__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! scratch-vm */ "./node_modules/scratch-vm/src/index.js");
/* harmony import */ var scratch_vm__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(scratch_vm__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _engine_js__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../engine.js */ "./src/floorwarp/engine.js");
/* harmony import */ var _overlays_jsx__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./overlays.jsx */ "./src/floorwarp/shell/overlays.jsx");
/* harmony import */ var _recorder_js__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./recorder.js */ "./src/floorwarp/shell/recorder.js");
/* harmony import */ var _restore_panel_jsx__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ./restore-panel.jsx */ "./src/floorwarp/shell/restore-panel.jsx");
/* harmony import */ var _settings_js__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ./settings.js */ "./src/floorwarp/shell/settings.js");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");










const TABS = [{
  id: 'run',
  label: '运行'
}, {
  id: 'monitor',
  label: '监视'
}, {
  id: 'editor',
  label: '编辑器'
}, {
  id: 'restore',
  label: '还原点'
}, {
  id: 'lab',
  label: '实验性'
}];
const FPS_PRESETS = [30, 60, 120, 240];
const readState = vm => {
  const runtime = vm && vm.runtime ? vm.runtime : {};
  const runtimeOptions = runtime.runtimeOptions || {};
  const compilerOptions = runtime.compilerOptions || {};
  return {
    framerate: runtime.frameLoop && runtime.frameLoop.fps ? runtime.frameLoop.fps : 30,
    interpolation: Boolean(runtime.interpolationEnabled),
    infiniteClones: runtimeOptions.maxClones === Infinity,
    fencing: runtimeOptions.fencing !== false,
    miscLimits: runtimeOptions.miscLimits !== false,
    compiler: compilerOptions.enabled !== false,
    shadowQuality: _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.getShadowQuality(vm),
    pixelRatio: _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.getPixelRatio(vm),
    timeScale: _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.getTimeScale(vm),
    ..._engine_js__WEBPACK_IMPORTED_MODULE_4__.api.getPostSettings(vm),
    ..._engine_js__WEBPACK_IMPORTED_MODULE_4__.api.getDebugSettings(vm),
    stageWidth: runtime.stageWidth || 480,
    stageHeight: runtime.stageHeight || 360
  };
};
const Toggle = ({
  label,
  hint,
  value,
  onChange
}) => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("label", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
}, label), hint ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
}, hint) : null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
  checked: value,
  className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfCheck,
  type: "checkbox",
  onChange: event => onChange(event.target.checked)
}));
Toggle.propTypes = {
  label: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string).isRequired,
  hint: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  value: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().bool).isRequired,
  onChange: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func).isRequired
};
Toggle.defaultProps = {
  hint: ''
};
const formatSize = bytes => {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb >= 10 ? Math.round(mb) : mb.toFixed(1)} MB`;
};
const StatRow = ({
  label,
  hint,
  value
}) => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
}, label), hint ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
}, hint) : null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfValue
}, value));
StatRow.propTypes = {
  label: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string).isRequired,
  hint: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  value: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string).isRequired
};
StatRow.defaultProps = {
  hint: ''
};
const formatMs = (value, digits = 2) => `${(Number.isFinite(value) ? value : 0).toFixed(digits)} ms`;

/**
 * 设置中心。
 * 把原来的「性能设置」扩成四块：运行时、运行时监视器、编辑器偏好、实验性（录像）。
 */
const PerformancePanel = props => {
  const {
    vm,
    onClose
  } = props;
  const [tab, setTab] = react__WEBPACK_IMPORTED_MODULE_2__.useState('run');
  const [state, setState] = react__WEBPACK_IMPORTED_MODULE_2__.useState(() => readState(vm));
  const [monitor, setMonitor] = react__WEBPACK_IMPORTED_MODULE_2__.useState(() => _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.getMonitorStats(vm));
  const [conf, setConf] = react__WEBPACK_IMPORTED_MODULE_2__.useState(_settings_js__WEBPACK_IMPORTED_MODULE_8__.getSettings);
  const [record, setRecord] = react__WEBPACK_IMPORTED_MODULE_2__.useState({
    on: (0,_recorder_js__WEBPACK_IMPORTED_MODULE_6__.isRecording)(),
    seconds: (0,_recorder_js__WEBPACK_IMPORTED_MODULE_6__.recordingSeconds)(),
    last: (0,_recorder_js__WEBPACK_IMPORTED_MODULE_6__.lastRecording)()
  });
  (0,_overlays_jsx__WEBPACK_IMPORTED_MODULE_5__.useEscapeClose)(onClose);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => (0,_settings_js__WEBPACK_IMPORTED_MODULE_8__.subscribeSettings)(setConf), []);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (tab !== 'monitor') return undefined;
    setMonitor(_engine_js__WEBPACK_IMPORTED_MODULE_4__.api.getMonitorStats(vm));
    const timer = window.setInterval(() => {
      setMonitor(_engine_js__WEBPACK_IMPORTED_MODULE_4__.api.getMonitorStats(vm));
    }, 250);
    return () => window.clearInterval(timer);
  }, [tab, vm]);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (!record.on) return undefined;
    const timer = window.setInterval(() => {
      setRecord(current => Object.assign({}, current, {
        seconds: (0,_recorder_js__WEBPACK_IMPORTED_MODULE_6__.recordingSeconds)()
      }));
    }, 500);
    return () => window.clearInterval(timer);
  }, [record.on]);
  const update = patch => {
    const next = Object.assign({}, state, patch);
    setState(next);
    try {
      if (patch.framerate != null) vm.setFramerate(patch.framerate);
      if (patch.interpolation != null) vm.setInterpolation(patch.interpolation);
      if (patch.infiniteClones != null) {
        vm.setRuntimeOptions({
          maxClones: patch.infiniteClones ? Infinity : 300
        });
      }
      if (patch.fencing != null) vm.setRuntimeOptions({
        fencing: patch.fencing
      });
      if (patch.miscLimits != null) vm.setRuntimeOptions({
        miscLimits: patch.miscLimits
      });
      if (patch.compiler != null) vm.setCompilerOptions({
        enabled: patch.compiler
      });
    } catch (e) {
      // 旧版本 VM 可能缺少某些接口，忽略即可
    }
    if (patch.shadowQuality != null) _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.setShadowQuality(vm, patch.shadowQuality);
    if (patch.pixelRatio != null) _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.setPixelRatio(vm, patch.pixelRatio);
    if (patch.timeScale != null) _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.setTimeScale(vm, patch.timeScale);
    if (patch.postBloom != null || patch.postBloomStrength != null || patch.postSSAO != null || patch.postFXAA != null) {
      _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.setPostSettings(vm, patch);
    }
    if (patch.slowMotionMs != null || patch.stepHighlight != null) {
      _engine_js__WEBPACK_IMPORTED_MODULE_4__.api.setDebugSettings(vm, patch);
    }
  };
  const applyFps = value => {
    const fps = Math.max(15, Math.min(250, Math.round(Number(value) || 30)));
    update({
      framerate: fps
    });
  };
  const applyFastMode = () => {
    update({
      framerate: 60,
      interpolation: false,
      compiler: true,
      shadowQuality: 0,
      pixelRatio: 1
    });
  };
  const startRec = () => {
    const result = (0,_recorder_js__WEBPACK_IMPORTED_MODULE_6__.startRecording)(vm);
    if (!result.ok) {
      setRecord(current => Object.assign({}, current, {
        error: result.error
      }));
      return;
    }
    setRecord({
      on: true,
      seconds: 0,
      last: record.last,
      error: ''
    });
  };
  const stopRec = () => {
    (0,_recorder_js__WEBPACK_IMPORTED_MODULE_6__.stopRecording)().then(result => {
      setRecord({
        on: false,
        seconds: 0,
        last: result,
        error: ''
      });
    });
  };
  const downloadRec = () => {
    const last = record.last;
    if (!last || !last.url) return;
    const link = document.createElement('a');
    link.href = last.url;
    link.download = `FloorWarp-录像-${Date.now()}.webm`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  const toggleSetting = key => (0,_settings_js__WEBPACK_IMPORTED_MODULE_8__.setSetting)(key, !conf[key]);
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerf,
    role: "dialog"
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].helpHeader
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].helpTitle
  }, "设置中心"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].helpSub
  }, "改完立即生效，随项目一起保存在本机")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].helpClose,
    title: "关闭（Esc）",
    "aria-label": "关闭",
    type: "button",
    onClick: onClose
  }, "×")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfTabs,
    role: "tablist"
  }, TABS.map(item => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    key: item.id,
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfTab, tab === item.id && _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfTabActive),
    role: "tab",
    type: "button",
    "aria-selected": tab === item.id,
    onClick: () => setTab(item.id)
  }, item.label))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfBody
  }, tab === 'run' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(react__WEBPACK_IMPORTED_MODULE_2__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSection
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSectionTitle
  }, "运行速度"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "运行帧率"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "15–250 之间随意填，默认 30")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfInline
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfNumber,
    max: 250,
    min: 15,
    step: 1,
    type: "number",
    value: state.framerate,
    onChange: event => applyFps(event.target.value)
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfUnit
  }, "FPS"))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "常用档位")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSegmented
  }, FPS_PRESETS.map(value => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSegment, state.framerate === value && _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSegmentActive),
    key: value,
    type: "button",
    onClick: () => applyFps(value)
  }, value)))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(Toggle, {
    hint: "关掉只用于排查问题，正常项目务必开着",
    label: "启用脚本编译器",
    value: state.compiler,
    onChange: value => update({
      compiler: value
    })
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(Toggle, {
    hint: "角色移动更顺滑，3D / 画笔项目会变慢",
    label: "插值渲染",
    value: state.interpolation,
    onChange: value => update({
      interpolation: value
    })
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSection
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSectionTitle
  }, "运行限制"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(Toggle, {
    hint: "关掉后最多同时存在 300 个克隆体",
    label: "无限克隆体",
    value: state.infiniteClones,
    onChange: value => update({
      infiniteClones: value
    })
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(Toggle, {
    hint: "关掉后角色可以完全移出舞台边缘",
    label: "允许移出舞台边界",
    value: !state.fencing,
    onChange: value => update({
      fencing: !value
    })
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(Toggle, {
    hint: "放开音量、画笔粗细等上限",
    label: "移除杂项限制",
    value: !state.miscLimits,
    onChange: value => update({
      miscLimits: !value
    })
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSection
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSectionTitle
  }, "3D 与画面"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "阴影质量"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "角色多时关阴影提升最明显")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSegmented
  }, ['关', '普通', '高清'].map((label, index) => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSegment, state.shadowQuality === index && _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSegmentActive),
    key: label,
    type: "button",
    onClick: () => update({
      shadowQuality: index
    })
  }, label)))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "渲染分辨率"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "高 DPI 屏降到 1 能省一半像素")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSegmented
  }, [1, 1.5, 2].map(value => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSegment, Math.abs(state.pixelRatio - value) < 0.01 && _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSegmentActive),
    key: value,
    type: "button",
    onClick: () => update({
      pixelRatio: value
    })
  }, value, "x")))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "时间流速"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "0 暂停，0.5 慢动作，2 快进")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfNumber,
    max: 5,
    min: 0,
    step: 0.1,
    type: "number",
    value: state.timeScale,
    onChange: event => {
      const value = Number(event.target.value);
      if (Number.isFinite(value)) update({
        timeScale: Math.max(0, Math.min(5, value))
      });
    }
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "后处理 · 泛光 (Bloom)"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "亮部发光；强度可调，对帧率有一定开销")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    checked: Boolean(state.postBloom),
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfCheck,
    type: "checkbox",
    onChange: event => update({
      postBloom: event.target.checked
    })
  })), state.postBloom ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "泛光强度"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "0–3，默认 0.6")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfNumber,
    max: 3,
    min: 0,
    step: 0.1,
    type: "number",
    value: state.postBloomStrength,
    onChange: event => {
      const value = Number(event.target.value);
      if (Number.isFinite(value)) {
        update({
          postBloomStrength: Math.max(0, Math.min(3, value))
        });
      }
    }
  })) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "后处理 · 环境光遮蔽 (SSAO)"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "接缝与角落加深阴影，开销较大")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    checked: Boolean(state.postSSAO),
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfCheck,
    type: "checkbox",
    onChange: event => update({
      postSSAO: event.target.checked
    })
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "后处理 · 抗锯齿 (FXAA)"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "平滑边缘锯齿，开销很小")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    checked: Boolean(state.postFXAA),
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfCheck,
    type: "checkbox",
    onChange: event => update({
      postFXAA: event.target.checked
    })
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "调试 · 慢速执行"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "把脚本按间隔放慢播放，便于观察流程")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    checked: Boolean(state.slowMotionMs),
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfCheck,
    type: "checkbox",
    onChange: event => update({
      slowMotionMs: event.target.checked ? 120 : 0
    })
  })), state.slowMotionMs ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "慢放间隔 (毫秒)"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "每个 VM tick 的最小间隔，0–2000")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfNumber,
    max: 2000,
    min: 0,
    step: 10,
    type: "number",
    value: state.slowMotionMs,
    onChange: event => {
      const value = Number(event.target.value);
      if (Number.isFinite(value)) {
        update({
          slowMotionMs: Math.max(0, Math.min(2000, Math.round(value)))
        });
      }
    }
  })) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "调试 · 积木逐块高亮"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "点亮当前正在执行的积木（配合慢放观察）")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    checked: Boolean(state.stepHighlight),
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfCheck,
    type: "checkbox",
    onChange: event => update({
      stepHighlight: event.target.checked
    })
  }))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfFooter
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].toolBtnPrimary,
    type: "button",
    onClick: applyFastMode
  }, "一键性能模式"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "60 FPS · 关插值 · 关阴影 · 1x"))) : null, tab === 'monitor' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(react__WEBPACK_IMPORTED_MODULE_2__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSection
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSectionTitle
  }, "帧与耗时"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(StatRow, {
    label: "实际帧率",
    hint: monitor.running ? '有脚本在运行' : '当前没有脚本在运行',
    value: `${Math.round(monitor.fps)} FPS`
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(StatRow, {
    label: "帧间隔",
    hint: "相邻两帧的真实间隔",
    value: formatMs(monitor.frameMs, 1)
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(StatRow, {
    label: "物理耗时",
    hint: `固定步长 ${monitor.fixedStepMs.toFixed(1)} ms，本帧跑了 ${monitor.physicsSteps} 步`,
    value: formatMs(monitor.physicsMs)
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(StatRow, {
    label: "渲染耗时",
    hint: "3D 场景一帧的提交耗时",
    value: formatMs(monitor.renderMs)
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSection
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSectionTitle
  }, "渲染统计"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(StatRow, {
    label: "绘制调用",
    hint: "draw calls",
    value: String(monitor.drawCalls)
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(StatRow, {
    label: "三角形",
    hint: "本帧提交的三角形数",
    value: String(monitor.triangles)
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(StatRow, {
    label: "几何体",
    hint: "显存中的几何体数量",
    value: String(monitor.geometries)
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(StatRow, {
    label: "纹理",
    hint: "显存中的贴图数量",
    value: String(monitor.textures)
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSection
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSectionTitle
  }, "场景对象"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(StatRow, {
    label: "3D 角色",
    hint: "当前舞台上的 3D 目标",
    value: String(monitor.objects3D)
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(StatRow, {
    label: "点光源",
    hint: "上限 8 个",
    value: String(monitor.lights)
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(StatRow, {
    label: "粒子",
    hint: "存活中的粒子",
    value: String(monitor.particles)
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(StatRow, {
    label: "物理体",
    hint: "开启碰撞或物理的目标",
    value: String(monitor.physicsBodies)
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(StatRow, {
    label: "角色",
    hint: `含 ${monitor.clones} 个克隆体`,
    value: String(monitor.sprites)
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(StatRow, {
    label: "运行中的脚本",
    hint: "当前线程数",
    value: String(monitor.threads)
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfFooter
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "读数每 0.25 秒刷新一次；点开本页时才开始计时，关闭后不再采样"))) : null, tab === 'editor' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(react__WEBPACK_IMPORTED_MODULE_2__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSection
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSectionTitle
  }, "舞台读数"), ['hudFps', 'hudClones', 'hudMouse'].map(key => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(Toggle, {
    hint: "叠在舞台左上角，随时能关",
    key: key,
    label: _settings_js__WEBPACK_IMPORTED_MODULE_8__.SETTING_LABELS[key],
    value: conf[key],
    onChange: () => toggleSetting(key)
  }))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSection
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSectionTitle
  }, "操作习惯"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(Toggle, {
    hint: "避免误删角色或节点",
    label: _settings_js__WEBPACK_IMPORTED_MODULE_8__.SETTING_LABELS.confirmDelete,
    value: conf.confirmDelete,
    onChange: () => toggleSetting('confirmDelete')
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(Toggle, {
    hint: "右键菜单里保存机器码后直接跳到新版本",
    label: _settings_js__WEBPACK_IMPORTED_MODULE_8__.SETTING_LABELS.autoSwitchVersion,
    value: conf.autoSwitchVersion,
    onChange: () => toggleSetting('autoSwitchVersion')
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(Toggle, {
    hint: "浅色 / 深色随操作系统的外观设置自动切换；顶栏 ☀/🌙 按钮点击后会改回手动",
    label: _settings_js__WEBPACK_IMPORTED_MODULE_8__.SETTING_LABELS.followSystemTheme,
    value: conf.followSystemTheme,
    onChange: () => toggleSetting('followSystemTheme')
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSection
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSectionTitle
  }, "舞台尺寸"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "当前舞台"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "标准尺寸 480 × 360，4:3")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfValue
  }, Math.round(state.stageWidth), " × ", Math.round(state.stageHeight)))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfFooter
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].toolBtn,
    type: "button",
    onClick: _settings_js__WEBPACK_IMPORTED_MODULE_8__.resetSettings
  }, "恢复默认偏好"))) : null, tab === 'restore' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_restore_panel_jsx__WEBPACK_IMPORTED_MODULE_7__["default"], {
    vm: vm
  }) : null, tab === 'lab' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(react__WEBPACK_IMPORTED_MODULE_2__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSection
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSectionTitle
  }, "舞台录像"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, record.on ? `正在录制 ${record.seconds}s` : '录下舞台画面，导出 webm'), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "不加声音，只录舞台画布")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfInline
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: record.on ? _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].toolBtnDanger : _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].toolBtnPrimary,
    type: "button",
    onClick: record.on ? stopRec : startRec
  }, record.on ? '停止' : '开始录制'))), record.last ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "上一条录像"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, record.last.seconds, "s · ", formatSize(record.last.size))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].toolBtn,
    type: "button",
    onClick: downloadRec
  }, "下载")) : null, record.error ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfError
  }, record.error) : null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSection
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfSectionTitle
  }, "实测读数"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "当前帧率"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfHint
  }, "设置值与实际运行的差别")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfValue
  }, state.framerate, " FPS")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfRow
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfLabel
  }, "克隆体上限")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_9__["default"].fwPerfValue
  }, state.infiniteClones ? '不限' : '300')))) : null));
};
PerformancePanel.propTypes = {
  vm: prop_types__WEBPACK_IMPORTED_MODULE_1___default().instanceOf((scratch_vm__WEBPACK_IMPORTED_MODULE_3___default())).isRequired,
  onClose: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func).isRequired
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (PerformancePanel);

/***/ },

/***/ "./src/floorwarp/shell/recorder.js"
/*!*****************************************!*\
  !*** ./src/floorwarp/shell/recorder.js ***!
  \*****************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   isRecording: () => (/* binding */ isRecording),
/* harmony export */   lastRecording: () => (/* binding */ lastRecording),
/* harmony export */   recordingSeconds: () => (/* binding */ recordingSeconds),
/* harmony export */   startRecording: () => (/* binding */ startRecording),
/* harmony export */   stopRecording: () => (/* binding */ stopRecording)
/* harmony export */ });
/**
 * 舞台录像。
 * 舞台是 WebGL 画布，静止时不会产出新帧，直接 captureStream 会录出空文件，
 * 所以这里先画到一块 2D 中转画布上，再录中转画布：静止舞台也能录出正常画面。
 */
let recorder = null;
let chunks = [];
let startedAt = 0;
let lastResult = null;
let stream = null;
let pump = 0;
let mirror = null;
const pickMime = () => {
  if (typeof window.MediaRecorder !== 'function') return '';
  const candidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  for (let i = 0; i < candidates.length; i++) {
    if (window.MediaRecorder.isTypeSupported(candidates[i])) return candidates[i];
  }
  return '';
};
const getRenderer = vm => vm && vm.runtime ? vm.runtime.renderer : null;
const getGlCanvas = renderer => {
  if (!renderer) return null;
  if (renderer.canvas) return renderer.canvas;
  if (renderer.gl && renderer.gl.canvas) return renderer.gl.canvas;
  return null;
};
const releaseStream = () => {
  if (stream) {
    stream.getTracks().forEach(track => track.stop());
    stream = null;
  }
};
const isRecording = () => recorder !== null;
const recordingSeconds = () => recorder ? Math.round((Date.now() - startedAt) / 1000) : 0;
const lastRecording = () => lastResult;
const startRecording = vm => {
  if (recorder) return {
    ok: false,
    error: '已经在录制中'
  };
  const renderer = getRenderer(vm);
  const source = getGlCanvas(renderer);
  if (!source || typeof document.createElement !== 'function') {
    return {
      ok: false,
      error: '当前舞台还不支持录像'
    };
  }
  if (typeof window.MediaRecorder !== 'function') {
    return {
      ok: false,
      error: '当前环境不支持 MediaRecorder'
    };
  }
  mirror = document.createElement('canvas');
  mirror.width = source.width;
  mirror.height = source.height;
  const ctx = mirror.getContext('2d');
  if (!ctx) return {
    ok: false,
    error: '无法创建转录画布'
  };
  const paint = () => {
    try {
      if (typeof renderer.draw === 'function') renderer.draw();
      ctx.drawImage(source, 0, 0, mirror.width, mirror.height);
    } catch (e) {
      // 单帧失败不影响继续录
    }
  };
  paint();
  try {
    stream = mirror.captureStream(30);
  } catch (e) {
    return {
      ok: false,
      error: '无法捕获舞台画面'
    };
  }
  const mime = pickMime();
  chunks = [];
  try {
    recorder = new window.MediaRecorder(stream, mime ? {
      mimeType: mime
    } : undefined);
  } catch (e) {
    recorder = null;
    releaseStream();
    return {
      ok: false,
      error: '无法创建录像器'
    };
  }
  recorder.ondataavailable = event => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };
  recorder.onstop = () => {
    const blob = new Blob(chunks, {
      type: mime || 'video/webm'
    });
    chunks = [];
    lastResult = {
      url: URL.createObjectURL(blob),
      size: blob.size,
      seconds: Math.max(1, Math.round((Date.now() - startedAt) / 1000))
    };
    releaseStream();
  };
  recorder.start(500);
  startedAt = Date.now();
  const track = stream.getVideoTracks()[0];
  pump = window.setInterval(() => {
    paint();
    if (track && typeof track.requestFrame === 'function') track.requestFrame();
  }, 100);
  return {
    ok: true
  };
};
const stopRecording = () => new Promise(resolve => {
  if (pump) {
    window.clearInterval(pump);
    pump = 0;
  }
  if (!recorder) {
    releaseStream();
    resolve(lastResult);
    return;
  }
  const current = recorder;
  recorder = null;
  current.onstop = () => {
    const blob = new Blob(chunks, {
      type: current.mimeType || 'video/webm'
    });
    chunks = [];
    lastResult = {
      url: URL.createObjectURL(blob),
      size: blob.size,
      seconds: Math.max(1, Math.round((Date.now() - startedAt) / 1000))
    };
    releaseStream();
    resolve(lastResult);
  };
  try {
    current.stop();
  } catch (e) {
    resolve(lastResult);
  }
});

/***/ },

/***/ "./src/floorwarp/shell/restore-panel.jsx"
/*!***********************************************!*\
  !*** ./src/floorwarp/shell/restore-panel.jsx ***!
  \***********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! classnames */ "./node_modules/classnames/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(classnames__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var scratch_vm__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! scratch-vm */ "./node_modules/scratch-vm/src/index.js");
/* harmony import */ var scratch_vm__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(scratch_vm__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _restore_points_js__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../restore-points.js */ "./src/floorwarp/restore-points.js");
/* harmony import */ var _engine_js__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../engine.js */ "./src/floorwarp/engine.js");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");







const fmtTime = ts => {
  const d = new Date(ts);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
const fmtSize = size => {
  if (!size) return '';
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
};

/**
 * 还原点面板（A9）：不依赖桌面版与 Git 的轻量项目快照，存 IndexedDB。
 * 嵌在「版本控制」页底部；网页版也显示（代替 Git 面板的空提示）。
 */
const RestorePanelSection = ({
  vm
}) => {
  const [points, setPoints] = react__WEBPACK_IMPORTED_MODULE_2__.useState([]);
  const [label, setLabel] = react__WEBPACK_IMPORTED_MODULE_2__.useState('');
  const [busy, setBusy] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [notice, setNotice] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
  const refresh = react__WEBPACK_IMPORTED_MODULE_2__.useCallback(async () => {
    try {
      setPoints(await (0,_restore_points_js__WEBPACK_IMPORTED_MODULE_4__.listRestorePoints)(vm));
    } catch (e) {
      // IndexedDB 不可用时静默降级
      setPoints([]);
    }
  }, [vm]);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 8000);
    return () => clearInterval(timer);
  }, [refresh]);
  const handleCreate = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await (0,_restore_points_js__WEBPACK_IMPORTED_MODULE_4__.createRestorePoint)(vm, label);
      setNotice({
        type: 'ok',
        text: `已创建还原点「${res.label}」（${fmtSize(res.size)}）`
      });
      setLabel('');
      await refresh();
    } catch (e) {
      setNotice({
        type: 'error',
        text: e.message || '创建还原点失败'
      });
    } finally {
      setBusy(false);
    }
  };
  const handleRestore = async point => {
    const ok = window.confirm(`恢复到还原点「${point.label}」？\n当前项目状态会先自动存为「恢复前」还原点，可再恢复回来。`);
    if (!ok) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await (0,_restore_points_js__WEBPACK_IMPORTED_MODULE_4__.restorePoint)(vm, point.id);
      if (res && res.error) {
        setNotice({
          type: 'error',
          text: res.error
        });
      } else {
        setNotice({
          type: 'ok',
          text: `已恢复到「${res.label}」`
        });
        try {
          (0,_engine_js__WEBPACK_IMPORTED_MODULE_5__.notify)(vm);
        } catch (e) {
          // ignore
        }
      }
    } catch (e) {
      setNotice({
        type: 'error',
        text: e.message || '恢复失败'
      });
    } finally {
      setBusy(false);
      await refresh();
    }
  };
  const handleDelete = async point => {
    if (!window.confirm(`删除还原点「${point.label}」？`)) return;
    await (0,_restore_points_js__WEBPACK_IMPORTED_MODULE_4__.deleteRestorePoint)(vm, point.id);
    await refresh();
  };
  const handleClear = async () => {
    if (!points.length) return;
    if (!window.confirm(`清空本项目的全部 ${points.length} 个还原点？此操作不可撤销。`)) return;
    await (0,_restore_points_js__WEBPACK_IMPORTED_MODULE_4__.clearRestorePoints)(vm);
    await refresh();
  };
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].rpSection
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitSectionTitle
  }, "还原点（浏览器本地快照，最多 ", _restore_points_js__WEBPACK_IMPORTED_MODULE_4__.RESTORE_MAX, " 个）"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].rpCompose
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitInput,
    disabled: busy,
    placeholder: "还原点标签，留空则用当前时间",
    value: label,
    onChange: e => setLabel(e.target.value),
    onKeyDown: e => {
      if (e.key === 'Enter') handleCreate();
    }
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitPrimaryBtn,
    disabled: busy,
    type: "button",
    onClick: handleCreate
  }, busy ? '处理中…' : '保存还原点'), points.length ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitRestoreBtn,
    disabled: busy,
    type: "button",
    onClick: handleClear
  }, "清空") : null), notice ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitNotice, notice.type === 'error' && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitNoticeError, notice.type === 'ok' && _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitNoticeOk)
  }, notice.text) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].rpList
  }, points.length === 0 ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitEmpty
  }, "还没有还原点。随时可以保存一份，之后一键回到当时的状态。") : points.map(point => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    key: point.id,
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitCommit
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitCommitMain
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitCommitSubject
  }, point.label, point.auto ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].rpAutoBadge
  }, "自动") : null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitCommitMeta
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, fmtTime(point.ts)), point.size ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, fmtSize(point.size)) : null)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitRestoreBtn,
    disabled: busy,
    type: "button",
    onClick: () => handleRestore(point)
  }, "恢复"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitRestoreBtn,
    disabled: busy,
    type: "button",
    onClick: () => handleDelete(point)
  }, "删除")))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_6__["default"].gitHint
  }, "还原点保存在浏览器本地（IndexedDB），不会写进 .sb3 项目文件，也不依赖 Git； 每次恢复前会自动存一份「恢复前」，防止误恢复丢工作。"));
};
RestorePanelSection.propTypes = {
  vm: prop_types__WEBPACK_IMPORTED_MODULE_1___default().instanceOf((scratch_vm__WEBPACK_IMPORTED_MODULE_3___default())).isRequired
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (RestorePanelSection);

/***/ },

/***/ "./src/floorwarp/shell/shortcuts.js"
/*!******************************************!*\
  !*** ./src/floorwarp/shell/shortcuts.js ***!
  \******************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   combo: () => (/* binding */ combo),
/* harmony export */   formatCombo: () => (/* binding */ formatCombo),
/* harmony export */   groupShortcuts: () => (/* binding */ groupShortcuts),
/* harmony export */   resolveKeyGuard: () => (/* binding */ resolveKeyGuard),
/* harmony export */   searchCommands: () => (/* binding */ searchCommands),
/* harmony export */   useShortcuts: () => (/* binding */ useShortcuts)
/* harmony export */ });
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");


/**
 * 快捷键与命令内核。
 *
 * 编辑器里每个可以“一键完成”的动作都写成一个命令对象：
 *   {id, title, group, combo, keywords, run, when, allowInInput}
 * 顶部按钮、命令面板（Ctrl+K）和快捷键速查（F1）都从同一份命令表派生，
 * 因此新增动作只需要在一处登记，不会出现“按钮有、快捷键没有”的割裂感。
 */

const isMacPlatform = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');

/** 组合键描述器：combo('s', {ctrl: true}) */
const combo = (key, mods = {}) => ({
  key: String(key).toLowerCase(),
  ctrl: Boolean(mods.ctrl),
  shift: Boolean(mods.shift),
  alt: Boolean(mods.alt)
});
const KEY_LABEL = {
  space: 'Space',
  esc: 'Esc',
  delete: 'Delete',
  backspace: 'Backspace',
  left: '←',
  right: '→',
  up: '↑',
  down: '↓',
  '`': '`',
  '?': '?'
};
const formatCombo = value => {
  if (!value) return '';
  const list = Array.isArray(value) ? value : [value];
  return list.map(spec => {
    const parts = [];
    if (spec.ctrl) parts.push(isMacPlatform() ? '⌘' : 'Ctrl');
    if (spec.alt) parts.push(isMacPlatform() ? '⌥' : 'Alt');
    if (spec.shift) parts.push(isMacPlatform() ? '⇧' : 'Shift');
    parts.push(KEY_LABEL[spec.key] || spec.key.toUpperCase());
    return parts.join(isMacPlatform() ? '' : '+');
  }).join(' / ');
};

/** 把 KeyboardEvent 归一化成组合键里的 key */
const eventKey = event => {
  const raw = event.key || '';
  if (raw === ' ' || event.code === 'Space') return 'space';
  if (raw === 'Escape' || event.code === 'Escape') return 'esc';
  if (raw === 'Delete') return 'delete';
  if (raw === 'Backspace') return 'backspace';
  if (raw.indexOf('Arrow') === 0) return raw.slice(5).toLowerCase();
  return raw.toLowerCase();
};
const matchesCombo = (event, spec) => {
  if (!spec) return false;
  const ctrl = event.ctrlKey || event.metaKey;
  return eventKey(event) === spec.key && ctrl === Boolean(spec.ctrl) && Boolean(event.shiftKey) === Boolean(spec.shift) && Boolean(event.altKey) === Boolean(spec.alt);
};
const isEditable = el => {
  if (!el || !el.tagName) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
};
const within = (el, selector) => Boolean(el && el.closest && el.closest(selector));
const BLOCKLY_SELECTOR = '.blocklySvg, .blocklyWidgetDiv, .blocklyTooltipDiv, .injectionDiv';
const MODELER_SELECTOR = '[data-fw-surface="modeler"]';

/** 当前焦点是否落在会自己解释按键的区域（输入框 / 积木 / 建模器） */
const resolveKeyGuard = event => {
  const target = event.target;
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  return {
    // 输入状态以焦点为准（输入法、粘贴等都由控件自己处理）
    typing: isEditable(target) || isEditable(active),
    // 积木区只看按键事件的落点：焦点残留在积木区但用户已经在画布上操作时，
    // 编辑器快捷键仍应生效，否则会出现「点了画布 Ctrl+Z 却撤销积木」的割裂
    blocks: within(target, BLOCKLY_SELECTOR),
    // 3D 建模器挂着时（G / R / S / Tab / 1-3 等自带快捷键），按键默认归它
    modeler: typeof document !== 'undefined' && Boolean(document.querySelector(MODELER_SELECTOR)),
    overlay: typeof document !== 'undefined' && Boolean(document.querySelector('.ReactModal__Content'))
  };
};
const searchCommands = (commands, query) => {
  const keyword = String(query || '').trim().toLowerCase();
  const list = (commands || []).filter(command => command && command.title);
  if (!keyword) return list;
  const scored = [];
  list.forEach(command => {
    const title = command.title.toLowerCase();
    const group = (command.group || '').toLowerCase();
    const extra = String(command.keywords || '').toLowerCase();
    const combos = (Array.isArray(command.combo) ? command.combo : [command.combo]).filter(Boolean).map(spec => formatCombo(spec).toLowerCase()).join(' ');
    let score = -1;
    if (title.indexOf(keyword) === 0) score = 0;else if (title.indexOf(keyword) > 0) score = 1;else if (group.indexOf(keyword) >= 0) score = 2;else if (extra.indexOf(keyword) >= 0) score = 3;else if (combos.indexOf(keyword) >= 0) score = 4;
    if (score >= 0) scored.push({
      command,
      score
    });
  });
  scored.sort((a, b) => a.score - b.score || a.command.title.localeCompare(b.command.title));
  return scored.map(item => item.command);
};

/** 把命令表按分组聚合成帮助面板数据（只保留有快捷键的命令） */
const groupShortcuts = commands => {
  const order = [];
  const map = new Map();
  (commands || []).forEach(command => {
    if (!command || !command.combo) return;
    const group = command.group || '其他';
    if (!map.has(group)) {
      map.set(group, []);
      order.push(group);
    }
    map.get(group).push(command);
  });
  return order.map(group => ({
    group,
    items: map.get(group)
  }));
};

/**
 * 注册全局快捷键。
 * - 输入框、积木区、3D 建模器内的按键默认交给它们自己处理，
 *   只有标记 allowInInput 的命令（保存、命令面板、帮助）会穿透。
 * - 命令数组每次渲染重建，内部用 ref 保持最新闭包。
 */
const useShortcuts = commands => {
  const ref = react__WEBPACK_IMPORTED_MODULE_0__.useRef(commands);
  ref.current = commands;
  react__WEBPACK_IMPORTED_MODULE_0__.useEffect(() => {
    const onKeyDown = event => {
      if (event.isComposing || event.defaultPrevented) return;
      if (!event.key) return;
      const guard = resolveKeyGuard(event);
      const list = ref.current || [];
      for (let i = 0; i < list.length; i++) {
        const command = list[i];
        if (!command || !command.run || !command.combo) continue;
        const combos = Array.isArray(command.combo) ? command.combo : [command.combo];
        if (!combos.some(spec => matchesCombo(event, spec))) continue;
        const busy = guard.typing || guard.blocks || guard.modeler || guard.overlay;
        const modelerOnly = guard.modeler && !guard.typing && !guard.blocks && !guard.overlay;
        if (busy && !command.allowInInput && !(command.allowInModeler && modelerOnly)) continue;
        if (command.when && !command.when()) continue;
        event.preventDefault();
        command.run(event);
        return;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
};

/***/ },

/***/ "./src/floorwarp/shell/terminal.jsx"
/*!******************************************!*\
  !*** ./src/floorwarp/shell/terminal.jsx ***!
  \******************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! classnames */ "./node_modules/classnames/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(classnames__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var _desktop_js__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../desktop.js */ "./src/floorwarp/desktop.js");
/* harmony import */ var _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../system-bridge.js */ "./src/floorwarp/system-bridge.js");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");






const MAX_LINES = 800;
const BUILTIN_HELP = ['FloorWarp 终端内置命令：', '  help / ?                        显示这份帮助', '  clear / cls                     清屏', '  pwd                             显示当前目录', '  root                            显示项目根目录', '  cd [目录]                       切换目录（限制在项目根目录内）', '  ls / dir [路径]                 列出目录内容', '  tree [路径] [深度]              显示目录树', '  cat / type <文件>               查看文本文件', '  echo <文本> [> 文件 | >> 文件]   输出文本，或写入 / 追加到文件', '  mkdir / md <目录…>              新建文件夹（可多级）', '  touch <文件…>                   新建空文件（已存在则不改动）', '  rm / del <路径…>                删除文件或文件夹', '  cp / copy <源> <目标>           复制文件或文件夹', '  mv / move <源> <目标>           移动 / 重命名', '  find <关键词>                   按文件名搜索工作区', '  grep <关键词>                   按文件内容搜索工作区', '  stat <路径>                     查看路径类型与大小', '  open <路径>                     用系统程序打开', '  reveal <路径>                   在资源管理器中显示', '  info / sysinfo                  显示系统与 FloorWarp 信息', '  date                            显示当前日期时间', '  history                         查看本次命令历史', '  version                         显示 FloorWarp 版本', '', '其余命令会交给系统 Shell 执行（例如 npm、git、node、python、pip、powershell 等）。', '提示：上下方向键翻历史，Ctrl+L 清屏，Esc 关闭终端。'].join('\n');

/** 简单命令分词：支持单双引号，例如 cat "my file.txt" */
const tokenize = line => {
  const out = [];
  let cur = '';
  let quote = null;
  let has = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) quote = null;else cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      has = true;
      continue;
    }
    if (/\s/.test(ch)) {
      if (cur || has) {
        out.push(cur);
        cur = '';
        has = false;
      }
    } else {
      cur += ch;
    }
  }
  if (cur || has) out.push(cur);
  return out;
};
const stripQuotes = value => String(value || '').replace(/^["']|["']$/g, '');
const webRun = async (command, cwd) => {
  const response = await fetch('/api/terminal', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      command,
      cwd
    })
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};
const Line = ({
  line
}) => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalLine, line.type === 'cmd' && _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalLineCmd, line.type === 'err' && _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalLineErr, line.type === 'info' && _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalLineInfo)
}, line.text);
Line.propTypes = {
  line: prop_types__WEBPACK_IMPORTED_MODULE_1___default().shape({
    type: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
    text: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string)
  }).isRequired
};

/**
 * 终端面板：直接调用本机后端（桌面版走 Electron IPC，网页版走 server.js 的 /api/terminal）。
 * 用来做后端输入输出：跑脚本、读写文件、启动本地服务。
 */
const TerminalPanel = props => {
  const {
    onClose
  } = props;
  const bridge = react__WEBPACK_IMPORTED_MODULE_2__.useMemo(() => (0,_desktop_js__WEBPACK_IMPORTED_MODULE_3__.desktopTerminal)(), []);
  const [lines, setLines] = react__WEBPACK_IMPORTED_MODULE_2__.useState([{
    type: 'info',
    text: bridge ? 'FloorWarp 终端（桌面版）· 命令在本机执行，输出实时回传' : 'FloorWarp 终端（网页版）· 命令由 server.js 所在机器执行'
  }]);
  const [input, setInput] = react__WEBPACK_IMPORTED_MODULE_2__.useState('');
  const [cwd, setCwd] = react__WEBPACK_IMPORTED_MODULE_2__.useState('');
  const [rootPath, setRootPath] = react__WEBPACK_IMPORTED_MODULE_2__.useState('');
  const [busy, setBusy] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [history, setHistory] = react__WEBPACK_IMPORTED_MODULE_2__.useState([]);
  const historyIndex = react__WEBPACK_IMPORTED_MODULE_2__.useRef(-1);
  const bodyRef = react__WEBPACK_IMPORTED_MODULE_2__.useRef(null);
  const inputRef = react__WEBPACK_IMPORTED_MODULE_2__.useRef(null);
  const activeId = react__WEBPACK_IMPORTED_MODULE_2__.useRef(null);
  const push = react__WEBPACK_IMPORTED_MODULE_2__.useCallback(chunk => {
    setLines(current => {
      const next = current.concat(chunk);
      return next.length > MAX_LINES ? next.slice(next.length - MAX_LINES) : next;
    });
  }, []);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (!bridge) {
      setCwd('server.js 所在目录');
      return;
    }
    if (_system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.available()) {
      _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.info().then(info => {
        if (info && info.ok && info.root) {
          setRootPath(info.root);
          setCwd(info.root);
          return;
        }
        bridge.info().then(d => {
          if (d && d.cwd) setCwd(d.cwd);
        });
      }).catch(() => {
        bridge.info().then(d => {
          if (d && d.cwd) setCwd(d.cwd);
        });
      });
      return;
    }
    bridge.info().then(info => {
      if (info && info.cwd) setCwd(info.cwd);
    });
  }, [bridge]);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (!bridge) return undefined;
    return bridge.onEvent(event => {
      if (event.id !== activeId.current) return;
      if (event.type === 'data') {
        push({
          type: event.stream === 'stderr' ? 'err' : 'out',
          text: event.text
        });
      } else if (event.type === 'exit') {
        setBusy(false);
        activeId.current = null;
        push({
          type: event.code === 0 ? 'info' : 'err',
          text: `退出码 ${event.code}${event.error ? ` · ${event.error}` : ''}`
        });
      }
    });
  }, [bridge, push]);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (!bodyRef.current) return;
    bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [lines]);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (inputRef.current) inputRef.current.focus();
  }, []);
  const pushText = react__WEBPACK_IMPORTED_MODULE_2__.useCallback((text, type = 'out') => {
    const value = String(text == null ? '' : text);
    if (!value) return;
    const parts = value.replace(/\r\n/g, '\n').split('\n');
    push(parts.map(line => ({
      type,
      text: line
    })));
  }, [push]);

  /** 当前终端目录相对项目树根目录的路径；在根目录外时返回 null */
  const relCwd = () => {
    if (!rootPath) return '.';
    const root = rootPath.replace(/[\\/]+$/, '');
    const cur = String(cwd || root).replace(/[\\/]+$/, '');
    if (!cur || cur.toLowerCase() === root.toLowerCase()) return '.';
    const prefix = root + (root.includes('\\') ? '\\' : '/');
    if (cur.toLowerCase().startsWith(prefix.toLowerCase())) {
      return cur.slice(prefix.length).replace(/\\/g, '/') || '.';
    }
    return null;
  };
  const joinAbs = rel => {
    if (!rootPath) return rel;
    if (!rel || rel === '.') return rootPath;
    const sep = rootPath.includes('\\') ? '\\' : '/';
    return rootPath.replace(/[\\/]+$/, '') + sep + rel.replace(/[\\/]+/g, sep).replace(/^[\\/]+/, '');
  };

  /** 把用户输入转换为相对项目根的路径（绝对路径原样交给主进程校验） */
  const resolveArg = arg => {
    const rel = relCwd();
    if (rel === null) return null;
    const raw = String(arg == null ? '' : arg).trim();
    if (!raw || raw === '.') return rel;
    if (/^[a-zA-Z]:[\\/]/.test(raw) || raw.startsWith('\\\\') || raw.startsWith('/')) return raw;
    return rel === '.' ? raw : `${rel}/${raw}`;
  };

  /** 终端内置命令：返回 {handled:true} 表示已处理，false 交给系统 Shell */
  const runBuiltin = async raw => {
    const tokens = tokenize(raw);
    const name = (tokens.shift() || '').toLowerCase();
    const args = tokens;
    const plainArgs = args.filter(a => !a.startsWith('-'));
    const handled = extra => Object.assign({
      handled: true
    }, extra || {});
    const fail = msg => {
      push({
        type: 'err',
        text: msg
      });
      return handled();
    };
    const inside = () => {
      const rel = relCwd();
      if (rel === null) {
        push({
          type: 'err',
          text: '当前目录在项目根目录之外，内置命令不可用；请先 cd 回项目根目录。'
        });
        return null;
      }
      return rel;
    };
    const joinArg = arg => {
      const target = resolveArg(arg);
      if (target === null) {
        push({
          type: 'err',
          text: '当前目录在项目根目录之外；请先 cd 回项目根目录。'
        });
        return null;
      }
      return target;
    };
    switch (name) {
      case 'help':
      case '?':
        pushText(BUILTIN_HELP, 'info');
        return handled();
      case 'pwd':
        push({
          type: 'out',
          text: cwd || rootPath || '~'
        });
        return handled();
      case 'root':
        {
          const sub = (plainArgs[0] || '').toLowerCase();
          if (sub === 'open' || sub === '打开') {
            const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.openPath('.');
            if (!res || !res.ok) return fail(res && res.error || '打开失败');
            push({
              type: 'info',
              text: `已打开项目根目录：${rootPath}`
            });
            return handled();
          }
          if (sub === 'reveal' || sub === '定位') {
            const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.revealPath('.');
            if (!res || !res.ok) return fail(res && res.error || '定位失败');
            return handled();
          }
          push({
            type: 'out',
            text: rootPath || '（尚未取得项目根目录）'
          });
          return handled();
        }
      case 'cd':
        {
          const target = plainArgs[0] || '.';
          const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.stat(target);
          if (!res || !res.ok) return fail(res && res.error || `无法访问：${target}`);
          if (!res.exists) return fail(`目录不存在：${target}`);
          if (!res.isDir) return fail(`不是目录：${target}`);
          setCwd(joinAbs(res.path || '.'));
          return handled();
        }
      case 'ls':
      case 'dir':
        {
          const rel = inside();
          if (rel === null) return handled();
          const target = plainArgs[0] || '.';
          const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.readDir(target);
          if (!res || !res.ok) return fail(res && res.error || `无法读取目录：${target}`);
          const entries = res.entries || [];
          if (!entries.length) {
            push({
              type: 'info',
              text: '（空目录）'
            });
            return handled();
          }
          entries.forEach(entry => {
            const text = entry.isDir ? `[目录]  ${entry.name}/` : `[文件]  ${entry.name}  (${(0,_system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.formatBytes)(entry.size)})`;
            push({
              type: entry.isDir ? 'info' : 'out',
              text
            });
          });
          if (res.path && res.path !== '.') push({
            type: 'info',
            text: `共 ${entries.length} 项 · ${res.path}`
          });
          return handled();
        }
      case 'tree':
        {
          const rel = inside();
          if (rel === null) return handled();
          let target = '.';
          let depth = 4;
          plainArgs.forEach(arg => {
            if (/^\d+$/.test(arg) && depth === 4) depth = Number(arg);else target = arg;
          });
          const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.tree(target, depth);
          if (!res || !res.ok) return fail(res && res.error || `无法读取目录树：${target}`);
          pushText(res.text || '(空)', 'out');
          return handled();
        }
      case 'cat':
      case 'type':
        {
          const rel = inside();
          if (rel === null) return handled();
          if (!plainArgs.length) return fail('用法：cat <文件>');
          let hadError = false;
          for (const arg of plainArgs) {
            const target = joinArg(arg);
            if (target === null) return handled();
            const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.readFile(target);
            if (!res || !res.ok) {
              hadError = true;
              push({
                type: 'err',
                text: res && res.error || `读取失败：${arg}`
              });
              continue;
            }
            if (plainArgs.length > 1) push({
              type: 'info',
              text: `--- ${res.path || arg} ---`
            });
            const content = String(res.content == null ? '' : res.content);
            pushText(content.length > 30000 ? `${content.slice(0, 30000)}\n…（内容过长，仅显示前 30000 字符）` : content, 'out');
          }
          return handled({
            error: hadError
          });
        }
      case 'echo':
        {
          const m = raw.match(/^echo(?:\s+([\s\S]*))?$/i);
          let body = m && m[1] || '';
          const redirect = body.match(/(>>?)\s*("([^"]*)"|'([^']*)'|([^\s"']+))\s*$/);
          if (redirect) {
            const op = redirect[1];
            const fileName = redirect[3] || redirect[4] || redirect[5] || '';
            body = body.slice(0, redirect.index).trim();
            if (/^["'][\s\S]*["']$/.test(body)) body = body.slice(1, -1);
            const target = joinArg(fileName);
            if (target === null) return handled();
            const res = op === '>>' ? await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.appendFile(target, `${body}\n`) : await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.writeFile(target, `${body}\n`);
            if (!res || !res.ok) return fail(res && res.error || `写入失败：${fileName}`);
            push({
              type: 'info',
              text: `${op === '>>' ? '已追加' : '已写入'} ${res.path || fileName}`
            });
            return handled();
          }
          if (/^["'][\s\S]*["']$/.test(body)) body = body.slice(1, -1);
          push({
            type: 'out',
            text: body
          });
          return handled();
        }
      case 'mkdir':
      case 'md':
        {
          if (!plainArgs.length) return fail('用法：mkdir <目录…>');
          let hadError = false;
          for (const arg of plainArgs) {
            const target = joinArg(arg);
            if (target === null) return handled();
            const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.mkdir(target);
            if (!res || !res.ok) {
              hadError = true;
              push({
                type: 'err',
                text: res && res.error || `创建失败：${arg}`
              });
            } else push({
              type: 'info',
              text: `已创建目录：${res.path || arg}`
            });
          }
          return handled({
            error: hadError
          });
        }
      case 'touch':
        {
          if (!plainArgs.length) return fail('用法：touch <文件…>');
          let hadError = false;
          for (const arg of plainArgs) {
            const target = joinArg(arg);
            if (target === null) return handled();
            const exists = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.exists(target);
            if (!exists || !exists.ok) {
              hadError = true;
              push({
                type: 'err',
                text: exists && exists.error || `检查失败：${arg}`
              });
              continue;
            }
            if (exists.exists) {
              push({
                type: 'info',
                text: `已存在：${exists.path || arg}`
              });
              continue;
            }
            const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.writeFile(target, '');
            if (!res || !res.ok) {
              hadError = true;
              push({
                type: 'err',
                text: res && res.error || `创建失败：${arg}`
              });
            } else push({
              type: 'info',
              text: `已创建文件：${res.path || arg}`
            });
          }
          return handled({
            error: hadError
          });
        }
      case 'rm':
      case 'del':
        {
          if (!plainArgs.length) return fail('用法：rm <路径…>');
          let hadError = false;
          for (const arg of plainArgs) {
            const target = joinArg(arg);
            if (target === null) return handled();
            const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.remove(target);
            if (!res || !res.ok) {
              hadError = true;
              push({
                type: 'err',
                text: res && res.error || `删除失败：${arg}`
              });
            } else push({
              type: 'info',
              text: `已删除：${res.path || arg}`
            });
          }
          return handled({
            error: hadError
          });
        }
      case 'cp':
      case 'copy':
        {
          if (plainArgs.length < 2) return fail('用法：cp <源> <目标>');
          const from = joinArg(plainArgs[0]);
          const to = from === null ? null : joinArg(plainArgs[1]);
          if (from === null || to === null) return handled();
          const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.copy(from, to);
          if (!res || !res.ok) return fail(res && res.error || '复制失败');
          push({
            type: 'info',
            text: `已复制：${res.from} -> ${res.to}`
          });
          return handled();
        }
      case 'mv':
      case 'move':
      case 'ren':
        {
          if (plainArgs.length < 2) return fail('用法：mv <源> <目标>');
          const from = joinArg(plainArgs[0]);
          const to = from === null ? null : joinArg(plainArgs[1]);
          if (from === null || to === null) return handled();
          const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.move(from, to);
          if (!res || !res.ok) return fail(res && res.error || '移动失败');
          push({
            type: 'info',
            text: `已移动：${res.from} -> ${res.to}`
          });
          return handled();
        }
      case 'find':
      case 'grep':
        {
          const rel = inside();
          if (rel === null) return handled();
          const keyword = plainArgs.join(' ').trim();
          if (!keyword) return fail(`用法：${name} <关键词>`);
          const list = args.filter(a => !a.startsWith('-'));
          const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.search(rel, keyword, name === 'grep');
          if (!res || !res.ok) return fail(res && res.error || '搜索失败');
          const results = res.results || [];
          if (!results.length) {
            push({
              type: 'info',
              text: `没有匹配「${keyword}」的结果`
            });
            return handled();
          }
          results.forEach(item => {
            push({
              type: 'out',
              text: item.line ? `${item.path}:${item.line}  ${item.text}` : item.path
            });
          });
          push({
            type: 'info',
            text: `共 ${results.length} 条${res.truncated ? '（已截断）' : ''}`
          });
          return handled();
        }
      case 'stat':
        {
          if (!plainArgs.length) return fail('用法：stat <路径>');
          const target = joinArg(plainArgs[0]);
          if (target === null) return handled();
          const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.stat(target);
          if (!res || !res.ok) return fail(res && res.error || '读取失败');
          if (!res.exists) return fail(`路径不存在：${res.path || plainArgs[0]}`);
          push({
            type: 'out',
            text: `路径：${res.path}\n类型：${res.isDir ? '目录' : '文件'}\n大小：${(0,_system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.formatBytes)(res.size)}`
          });
          return handled();
        }
      case 'open':
        {
          if (!plainArgs.length) return fail('用法：open <路径>');
          const target = joinArg(plainArgs[0]);
          if (target === null) return handled();
          const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.openPath(target);
          if (!res || !res.ok) return fail(res && res.error || '打开失败');
          push({
            type: 'info',
            text: `已打开：${res.path || plainArgs[0]}`
          });
          return handled();
        }
      case 'reveal':
        {
          if (!plainArgs.length) return fail('用法：reveal <路径>');
          const target = joinArg(plainArgs[0]);
          if (target === null) return handled();
          const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.revealPath(target);
          if (!res || !res.ok) return fail(res && res.error || '定位失败');
          push({
            type: 'info',
            text: `已在资源管理器中显示：${res.path || plainArgs[0]}`
          });
          return handled();
        }
      case 'info':
      case 'sysinfo':
        {
          const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwSystem.info();
          if (!res || !res.ok) return fail(res && res.error || '无法读取系统信息');
          pushText([`FloorWarp ${res.appVersion || ''}`, `系统：${res.osVersion || res.platform}（${res.platform}/${res.arch}）`, `用户：${res.username || ''}@${res.hostname || ''}`, `CPU：${res.cpuModel || ''} × ${res.cpuCount || 0}`, `内存：${(0,_system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.formatBytes)(res.freeMem)} 可用 / ${(0,_system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.formatBytes)(res.totalMem)} 总计`, `Electron ${res.electron || ''} · Chrome ${res.chrome || ''} · Node ${res.node || ''}`, `项目根目录：${res.root || rootPath}`].join('\n'), 'out');
          return handled();
        }
      case 'date':
        {
          const now = new Date();
          push({
            type: 'out',
            text: `${now.toLocaleString()}（${now.toISOString()}）`
          });
          return handled();
        }
      case 'history':
        if (!history.length) {
          push({
            type: 'info',
            text: '暂无历史命令'
          });
          return handled();
        }
        history.forEach((item, index) => {
          push({
            type: 'out',
            text: `${String(index + 1).padStart(3, ' ')}  ${item}`
          });
        });
        return handled();
      case 'version':
      case 'ver':
        {
          const res = await _system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwSystem.info();
          const version = res && res.ok && res.appVersion ? res.appVersion : '';
          push({
            type: 'out',
            text: version ? `FloorWarp ${version}` : 'FloorWarp'
          });
          return handled();
        }
      default:
        return {
          handled: false
        };
    }
  };
  const runCommand = async raw => {
    const command = raw.trim();
    if (!command) return;
    if (command === 'clear' || command === 'cls') {
      setLines([]);
      return;
    }
    setHistory(current => current.concat(command));
    historyIndex.current = -1;
    push({
      type: 'cmd',
      text: `${cwd || '~'}> ${command}`
    });
    setBusy(true);
    if (bridge) {
      if (_system_bridge_js__WEBPACK_IMPORTED_MODULE_4__.fwFiles.available()) {
        let builtin = null;
        try {
          builtin = await runBuiltin(command);
        } catch (error) {
          push({
            type: 'err',
            text: `内置命令执行失败：${error && error.message ? error.message : error}`
          });
          builtin = {
            handled: true
          };
        }
        if (builtin && builtin.handled) {
          setBusy(false);
          return;
        }
      }
      const result = await bridge.run({
        command,
        cwd
      });
      if (result && result.handled) {
        setBusy(false);
        if (result.error) push({
          type: 'err',
          text: result.error
        });
        if (result.cwd) setCwd(result.cwd);
        return;
      }
      if (!result || !result.ok) {
        setBusy(false);
        push({
          type: 'err',
          text: result && result.message || '命令启动失败'
        });
        return;
      }
      activeId.current = result.id;
      if (result.cwd) setCwd(result.cwd);
      return;
    }
    try {
      const result = await webRun(command, cwd);
      if (result.stdout) push({
        type: 'out',
        text: result.stdout
      });
      if (result.stderr) push({
        type: 'err',
        text: result.stderr
      });
      push({
        type: result.ok ? 'info' : 'err',
        text: `退出码 ${result.code}`
      });
    } catch (error) {
      push({
        type: 'err',
        text: `调用后端失败：${error.message}`
      });
    } finally {
      setBusy(false);
    }
  };
  const handleSubmit = event => {
    event.preventDefault();
    const value = input;
    setInput('');
    runCommand(value);
  };
  const handleKeyDown = event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!history.length) return;
      const next = historyIndex.current < 0 ? history.length - 1 : Math.max(0, historyIndex.current - 1);
      historyIndex.current = next;
      setInput(history[next]);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (historyIndex.current < 0) return;
      const next = historyIndex.current + 1;
      if (next >= history.length) {
        historyIndex.current = -1;
        setInput('');
      } else {
        historyIndex.current = next;
        setInput(history[next]);
      }
      return;
    }
    if (event.key === 'l' && event.ctrlKey) {
      event.preventDefault();
      setLines([]);
    }
  };
  const handleStop = () => {
    if (!bridge || !activeId.current) return;
    bridge.kill(activeId.current);
    activeId.current = null;
    setBusy(false);
  };
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminal,
    role: "dialog"
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalHeader
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalDot
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalTitle
  }, "终端"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalCwd,
    title: cwd
  }, cwd), busy ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalAction,
    type: "button",
    onClick: handleStop
  }, "中断") : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalAction,
    type: "button",
    onClick: () => setLines([])
  }, "清屏"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalAction,
    title: "关闭",
    "aria-label": "关闭",
    type: "button",
    onClick: onClose
  }, "×")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalBody,
    ref: bodyRef
  }, lines.map((line, index) => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(Line, {
    key: index,
    line: line
  })), busy ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalCursor
  }, "▌") : null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("form", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalInputRow,
    onSubmit: handleSubmit
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalPrompt
  }, ">"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].fwTerminalInput,
    placeholder: bridge ? '输入命令，回车执行（输入 help 查看内置命令，clear 清屏）' : '输入命令（由 server.js 执行）',
    ref: inputRef,
    spellCheck: false,
    value: input,
    onChange: event => setInput(event.target.value),
    onKeyDown: handleKeyDown
  })));
};
TerminalPanel.propTypes = {
  onClose: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func).isRequired
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (TerminalPanel);

/***/ },

/***/ "./src/floorwarp/shell/theme-toggle.jsx"
/*!**********************************************!*\
  !*** ./src/floorwarp/shell/theme-toggle.jsx ***!
  \**********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! classnames */ "./node_modules/classnames/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(classnames__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var react_redux__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! react-redux */ "./node_modules/react-redux/es/index.js");
/* harmony import */ var _lib_themes__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../lib/themes */ "./src/lib/themes/index.js");
/* harmony import */ var _lib_themes_themePersistance__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../lib/themes/themePersistance */ "./src/lib/themes/themePersistance.js");
/* harmony import */ var _settings_js__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./settings.js */ "./src/floorwarp/shell/settings.js");
/* harmony import */ var _reducers_theme__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../reducers/theme */ "./src/reducers/theme.js");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");










/**
 * 浅色 / 深色外观切换按钮（A9 增强：支持「跟随系统」三态循环）。
 * 单击循环：浅色 → 深色 → 跟随系统 → 浅色…
 * 主题存放在 Redux（scratchGui.theme.theme），并由 TWThemeManagerHOC 应用到 :root 变量，
 * 因此三种外壳与 TurboWarp 原生界面会同时切换。
 */
const ThemeToggle = ({
  theme,
  onChangeTheme,
  className
}) => {
  const following = Boolean((0,_settings_js__WEBPACK_IMPORTED_MODULE_6__.getSetting)('followSystemTheme'));
  const dark = theme.gui === 'dark';

  // 跟随系统开启时监听系统深浅变化，实时切换
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (!following) return undefined;
    const query = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    if (!query || !query.addEventListener) return undefined;
    const listener = () => onChangeTheme((0,_lib_themes_themePersistance__WEBPACK_IMPORTED_MODULE_5__.systemPreferencesTheme)());
    query.addEventListener('change', listener);
    return () => query.removeEventListener('change', listener);
  }, [following, onChangeTheme]);

  // 跟随系统刚开启时立刻应用系统偏好（其它窗口 / 设置中心打开的开关也会同步）
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (following) onChangeTheme((0,_lib_themes_themePersistance__WEBPACK_IMPORTED_MODULE_5__.systemPreferencesTheme)());
  }, [following, onChangeTheme]);
  const handleClick = () => {
    // 从「跟随系统」点击 → 先切回手动模式，再沿用当前实际外观的反面作为新选择
    if (following) (0,_settings_js__WEBPACK_IMPORTED_MODULE_6__.setSetting)('followSystemTheme', false);
    const next = theme.set('gui', dark ? 'light' : 'dark');
    (0,_lib_themes_themePersistance__WEBPACK_IMPORTED_MODULE_5__.persistTheme)(next);
    onChangeTheme(next);
  };
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].themeToggle, className),
    title: following ? `外观跟随系统（当前${dark ? '深色' : '浅色'}），点击改为手动切换` : dark ? '切换到浅色外观' : '切换到深色外观',
    type: "button",
    onClick: handleClick
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
    height: "15",
    viewBox: "0 0 20 20",
    width: "15"
  }, following ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("g", {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.6"
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("circle", {
    cx: "10",
    cy: "10",
    r: "7.4"
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
    d: "M10 2.6a7.4 7.4 0 0 0 0 14.8z",
    fill: "currentColor",
    stroke: "none"
  })) : dark ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("g", {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round",
    strokeWidth: "1.6"
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("circle", {
    cx: "10",
    cy: "10",
    r: "3.6"
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
    d: "M10 2.6v1.8M10 15.6v1.8M2.6 10h1.8M15.6 10h1.8M4.8 4.8l1.3 1.3M13.9 13.9l1.3 1.3M15.2 4.8l-1.3 1.3M6.1 13.9l-1.3 1.3"
  })) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
    d: "M15.6 12.6A6.6 6.6 0 0 1 7.4 4.4a6.6 6.6 0 1 0 8.2 8.2z",
    fill: "currentColor"
  })));
};
ThemeToggle.propTypes = {
  className: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  onChangeTheme: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func).isRequired,
  theme: prop_types__WEBPACK_IMPORTED_MODULE_1___default().instanceOf(_lib_themes__WEBPACK_IMPORTED_MODULE_4__.Theme)
};
ThemeToggle.defaultProps = {
  theme: _lib_themes__WEBPACK_IMPORTED_MODULE_4__.Theme.light
};
const mapStateToProps = state => ({
  theme: state.scratchGui.theme.theme
});
const mapDispatchToProps = dispatch => ({
  onChangeTheme: theme => dispatch((0,_reducers_theme__WEBPACK_IMPORTED_MODULE_7__.setTheme)(theme))
});
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = ((0,react_redux__WEBPACK_IMPORTED_MODULE_3__.connect)(mapStateToProps, mapDispatchToProps)(ThemeToggle));

/***/ },

/***/ "./src/floorwarp/shell/topbar-icons.jsx"
/*!**********************************************!*\
  !*** ./src/floorwarp/shell/topbar-icons.jsx ***!
  \**********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");



// 顶栏快捷操作的统一 SVG 图标，替代 emoji 字符。20x20 视口，跟随 currentColor。
const PATHS = {
  play: /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("path", {
    d: "M7 5.5v9l7.5-4.5z",
    fill: "currentColor"
  }),
  stop: /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("rect", {
    x: "5",
    y: "5",
    width: "10",
    height: "10",
    rx: "1.5",
    fill: "currentColor"
  }),
  code: /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("path", {
    d: "M7 5 3 10l4 5M13 5l4 5-4 5",
    stroke: "currentColor",
    strokeWidth: "1.7",
    fill: "none",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }),
  command: /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement(react__WEBPACK_IMPORTED_MODULE_1__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("rect", {
    x: "4",
    y: "5",
    width: "12",
    height: "10",
    rx: "2",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.6"
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("path", {
    d: "M7 10h6",
    stroke: "currentColor",
    strokeWidth: "1.6",
    strokeLinecap: "round"
  })),
  help: /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement(react__WEBPACK_IMPORTED_MODULE_1__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("circle", {
    cx: "10",
    cy: "10",
    r: "6.5",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.6"
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("path", {
    d: "M8.2 8.4a1.9 1.9 0 1 1 2.6 1.8c-.6.3-.8.7-.8 1.4",
    stroke: "currentColor",
    strokeWidth: "1.6",
    strokeLinecap: "round",
    fill: "none"
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("circle", {
    cx: "10",
    cy: "13.6",
    r: "0.9",
    fill: "currentColor"
  })),
  settings: /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement(react__WEBPACK_IMPORTED_MODULE_1__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("path", {
    d: "M5 7h10M5 10h10M5 13h10",
    stroke: "currentColor",
    strokeWidth: "1.6",
    strokeLinecap: "round"
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("circle", {
    cx: "9",
    cy: "7",
    r: "1.5",
    fill: "currentColor"
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("circle", {
    cx: "13",
    cy: "10",
    r: "1.5",
    fill: "currentColor"
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("circle", {
    cx: "7",
    cy: "13",
    r: "1.5",
    fill: "currentColor"
  })),
  extensions: /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement(react__WEBPACK_IMPORTED_MODULE_1__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("rect", {
    x: "5",
    y: "5",
    width: "6",
    height: "6",
    rx: "1",
    fill: "currentColor"
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("rect", {
    x: "9",
    y: "9",
    width: "6",
    height: "6",
    rx: "1",
    fill: "currentColor",
    opacity: "0.75"
  })),
  terminal: /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement(react__WEBPACK_IMPORTED_MODULE_1__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("rect", {
    x: "4",
    y: "5",
    width: "12",
    height: "10",
    rx: "1.5",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.6"
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("path", {
    d: "M6.5 8l2.5 2-2.5 2M10.5 12h3",
    stroke: "currentColor",
    strokeWidth: "1.6",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    fill: "none"
  })),
  switch: /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("path", {
    d: "M5 8h8.5L11 5.5M15 12H6.5L9 14.5",
    stroke: "currentColor",
    strokeWidth: "1.7",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    fill: "none"
  })
};
const TopbarIcon = ({
  name,
  size = 16
}) => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("svg", {
  width: size,
  height: size,
  viewBox: "0 0 20 20",
  "aria-hidden": "true"
}, PATHS[name] || null);
TopbarIcon.propTypes = {
  name: prop_types__WEBPACK_IMPORTED_MODULE_0___default().oneOf(Object.keys(PATHS)).isRequired,
  size: (prop_types__WEBPACK_IMPORTED_MODULE_0___default().number)
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (TopbarIcon);

/***/ },

/***/ "./src/floorwarp/shell/update-panel.jsx"
/*!**********************************************!*\
  !*** ./src/floorwarp/shell/update-panel.jsx ***!
  \**********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! classnames */ "./node_modules/classnames/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(classnames__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _desktop_js__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../desktop.js */ "./src/floorwarp/desktop.js");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");





/**
 * 热更新面板：查看当前版本、开关自动更新、手动检查并下载新版本。
 * 后端通道来自 electron/updater.js：fw:update:state / set / check / ask。
 */
const UpdatePanel = () => {
  const updater = (0,_desktop_js__WEBPACK_IMPORTED_MODULE_2__.desktopUpdater)();
  const desktop = (0,_desktop_js__WEBPACK_IMPORTED_MODULE_2__.isDesktop)();
  const [state, setState] = react__WEBPACK_IMPORTED_MODULE_0__.useState(null);
  const [busy, setBusy] = react__WEBPACK_IMPORTED_MODULE_0__.useState(false);
  const [notice, setNotice] = react__WEBPACK_IMPORTED_MODULE_0__.useState(null);
  const [pending, setPending] = react__WEBPACK_IMPORTED_MODULE_0__.useState(null);
  const refresh = react__WEBPACK_IMPORTED_MODULE_0__.useCallback(async () => {
    if (!updater) return;
    try {
      const next = await updater.state();
      setState(next);
    } catch (e) {
      setNotice({
        type: 'error',
        text: `读取更新状态失败：${e.message}`
      });
    }
  }, [updater]);
  react__WEBPACK_IMPORTED_MODULE_0__.useEffect(() => {
    refresh();
  }, [refresh]);
  const handleToggle = async event => {
    if (!updater) return;
    const enabled = event.target.checked;
    setBusy(true);
    try {
      await updater.set(enabled);
      setState(prev => prev ? Object.assign({}, prev, {
        autoUpdate: enabled
      }) : prev);
    } catch (e) {
      setNotice({
        type: 'error',
        text: `设置失败：${e.message}`
      });
    } finally {
      setBusy(false);
    }
  };
  const handleCheck = async () => {
    if (!updater) return;
    setBusy(true);
    setNotice(null);
    setPending(null);
    try {
      const result = await updater.check();
      if (!result) return;
      if (result.status === 'latest') {
        setNotice({
          type: 'ok',
          text: `已是最新版本（本地 ${result.current} 与线上 ${result.latest} 一致）。`
        });
      } else if (result.status === 'ahead') {
        setNotice({
          type: 'ok',
          text: `本地 ${result.current} 比线上公开版 ${result.latest} 新，说明这是内部构建版。` + '1.0.0~1.1.0 之间不上传中间版本，正式版发布后再走热更新。'
        });
      } else if (result.status === 'available') {
        setPending(result.latest);
        setNotice({
          type: 'ok',
          text: `线上有更新版本 ${result.latest}，可以立即更新。`
        });
      } else if (result.status === 'no-asset') {
        setNotice({
          type: 'warn',
          text: `最新版本 ${result.latest} 还没有可用的更新包。`
        });
      } else if (result.status === 'downloaded') {
        setNotice({
          type: 'ok',
          text: `FloorWarp ${result.latest} 已下载，重启后替换本体。`
        });
      } else if (result.status === 'unknown') {
        setNotice({
          type: 'warn',
          text: '线上 Release 里读不到版本号，稍后再试。'
        });
      }
    } catch (e) {
      setNotice({
        type: 'error',
        text: `检查更新失败：${e.message}`
      });
    } finally {
      setBusy(false);
    }
  };
  const handleApply = async () => {
    if (!updater || !updater.apply) return;
    setBusy(true);
    setNotice({
      type: 'ok',
      text: '正在下载更新，下载完会自动替换本体并重启。'
    });
    try {
      await updater.apply();
    } catch (e) {
      setNotice({
        type: 'error',
        text: `更新失败：${e.message}`
      });
      setBusy(false);
    }
  };
  if (!desktop) {
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitPanel
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitEmptyState
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitEmptyTitle
    }, "版本更新与检测需要桌面版"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitEmptyText
    }, "版本更新与检测在 EXE 桌面版中可用，网页版无法访问本地安装目录。")));
  }
  const version = state && state.version;
  const autoUpdate = state ? state.autoUpdate !== false : true;
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitPanel
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitHeader
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitHeaderTitle
  }, "版本更新与检测"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitHeaderSpacer
  }), version ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitRepoPath
  }, "当前版本 ", version) : null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitEmptyState
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitSectionTitle
  }, "自动更新"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("label", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitEmptyText,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("input", {
    type: "checkbox",
    checked: autoUpdate,
    disabled: busy,
    onChange: handleToggle
  }), "有新版本时自动下载并替换本体，不需要重新安装。"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitActions
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitPrimaryBtn,
    disabled: busy,
    type: "button",
    onClick: handleCheck
  }, "检查更新"), pending ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitPrimaryBtn,
    disabled: busy,
    type: "button",
    onClick: handleApply
  }, `立即更新到 ${pending}`) : null), notice ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: classnames__WEBPACK_IMPORTED_MODULE_1___default()(_shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].gitEmptyText, _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].updateNotice, notice.type === 'warn' && _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].updateNoticeWarn, notice.type === 'error' && _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].updateNoticeError)
  }, notice.text) : null));
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (UpdatePanel);

/***/ },

/***/ "./src/floorwarp/shell/version-stage.jsx"
/*!***********************************************!*\
  !*** ./src/floorwarp/shell/version-stage.jsx ***!
  \***********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ VersionStage)
/* harmony export */ });
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var scratch_vm__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! scratch-vm */ "./node_modules/scratch-vm/src/index.js");
/* harmony import */ var scratch_vm__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(scratch_vm__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _ensure_renderer__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../ensure-renderer */ "./src/floorwarp/ensure-renderer.js");
/* harmony import */ var _shell_common_jsx__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./shell-common.jsx */ "./src/floorwarp/shell/shell-common.jsx");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");







/**
 * 机器码版本的独立舞台：每个版本都有自己的 VM 和渲染器，
 * 所以保存过的版本可以同时跑，互不影响，也不会被之后的代码改动影响。
 */
class VersionStage extends react__WEBPACK_IMPORTED_MODULE_1__.Component {
  constructor(props) {
    super(props);
    this.state = {
      status: 'loading',
      error: null
    };
    this.vm = null;
    this.handleRun = this.handleRun.bind(this);
    this.handleStop = this.handleStop.bind(this);
  }
  componentDidMount() {
    let vm = null;
    try {
      vm = new (scratch_vm__WEBPACK_IMPORTED_MODULE_2___default())();
      this.vm = vm;
      (0,_ensure_renderer__WEBPACK_IMPORTED_MODULE_3__["default"])(vm);
      vm.loadProject(this.props.project).then(() => {
        if (!this.vm || this.unmounted) return;
        this.setState({
          status: 'ready'
        });
        vm.start();
        vm.greenFlag();
      }).catch(error => {
        if (this.unmounted) return;
        this.setState({
          status: 'error',
          error: error && error.message || '无法载入这个版本'
        });
      });
    } catch (error) {
      this.setState({
        status: 'error',
        error: error && error.message || '无法载入这个版本'
      });
    }
  }
  componentWillUnmount() {
    this.unmounted = true;
    const vm = this.vm;
    this.vm = null;
    if (!vm) return;
    try {
      vm.stopAll();
    } catch (e) {
      // ignore
    }
    try {
      // 每个版本都自带 runtime 的计时循环与 WebGL 渲染器，卸载时必须一起停掉，
      // 否则切标签页会越积越多，最后整个界面卡住。
      if (vm.runtime && typeof vm.runtime.dispose === 'function') vm.runtime.dispose();else if (typeof vm.quit === 'function') vm.quit();
    } catch (e) {
      // ignore
    }
    try {
      if (vm.runtime && vm.runtime.renderer && typeof vm.runtime.renderer.dispose === 'function') {
        vm.runtime.renderer.dispose();
      }
    } catch (e) {
      // ignore
    }
  }
  handleRun() {
    if (!this.vm) return;
    try {
      this.vm.greenFlag();
    } catch (e) {
      // ignore
    }
  }
  handleStop() {
    if (!this.vm) return;
    try {
      this.vm.stopAll();
    } catch (e) {
      // ignore
    }
  }
  render() {
    const {
      version,
      active,
      onRemove
    } = this.props;
    const {
      status,
      error
    } = this.state;
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].versionStage
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].versionBar
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].versionName
    }, version.name), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].versionMeta
    }, version.time, " 保存"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].dockSpacer
    }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].versionBtn,
      title: "运行这个版本",
      type: "button",
      onClick: this.handleRun
    }, "▶"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].versionBtn,
      title: "停止这个版本",
      type: "button",
      onClick: this.handleStop
    }, "⏹"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].versionBtn,
      title: "删除这个版本",
      type: "button",
      onClick: () => onRemove(version.id)
    }, "✕")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].versionBody
    }, status === 'error' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].versionError
    }, error) : this.vm ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_4__.StageView, {
      mode: active ? 'fill' : 'dock',
      vm: this.vm
    }) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_1__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].versionError
    }, "正在还原机器码…")));
  }
}
VersionStage.propTypes = {
  version: prop_types__WEBPACK_IMPORTED_MODULE_0___default().shape({
    id: (prop_types__WEBPACK_IMPORTED_MODULE_0___default().string).isRequired,
    name: (prop_types__WEBPACK_IMPORTED_MODULE_0___default().string),
    time: (prop_types__WEBPACK_IMPORTED_MODULE_0___default().string)
  }).isRequired,
  project: (prop_types__WEBPACK_IMPORTED_MODULE_0___default().string).isRequired,
  active: (prop_types__WEBPACK_IMPORTED_MODULE_0___default().bool),
  onRemove: (prop_types__WEBPACK_IMPORTED_MODULE_0___default().func)
};
VersionStage.defaultProps = {
  active: true,
  onRemove: () => {}
};

/***/ },

/***/ "./src/floorwarp/shell/versions.js"
/*!*****************************************!*\
  !*** ./src/floorwarp/shell/versions.js ***!
  \*****************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   clearVersions: () => (/* binding */ clearVersions),
/* harmony export */   loadVersions: () => (/* binding */ loadVersions),
/* harmony export */   nextVersionName: () => (/* binding */ nextVersionName),
/* harmony export */   removeVersion: () => (/* binding */ removeVersion),
/* harmony export */   renameVersion: () => (/* binding */ renameVersion),
/* harmony export */   saveVersion: () => (/* binding */ saveVersion)
/* harmony export */ });
const STORE_KEY = 'fw.machine.versions.v1';
const LIMIT = 8;

/**
 * 机器码版本：保存一次就把当前项目编译结果（sb3 JSON）留档，
 * 之后代码怎么改都不影响已保存的版本，可以并行运行。
 */

const readRaw = () => {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
};
const loadVersions = () => readRaw().filter(item => item && item.json);
const persist = list => {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(list));
    return true;
  } catch (e) {
    // 超出配额时先砍掉最旧的几个版本再试一次
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, 3)));
      return true;
    } catch (err) {
      return false;
    }
  }
};
const stamp = () => {
  const now = new Date();
  const pad = value => String(value).padStart(2, '0');
  return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
};
const nextVersionName = list => {
  const used = new Set(list.map(item => item.name));
  let index = list.length + 1;
  let name = `版本 ${index}`;
  while (used.has(name)) {
    index += 1;
    name = `版本 ${index}`;
  }
  return name;
};

/** 保存当前项目为机器码版本；返回 {list, version, duplicate} */
const saveVersion = (vm, options = {}) => {
  const json = vm.toJSON();
  const list = loadVersions();
  if (list.length && list[list.length - 1].json === json && !options.force) {
    return {
      list,
      version: list[list.length - 1],
      duplicate: true
    };
  }
  const version = {
    id: `v${Date.now().toString(36)}`,
    name: options.name || nextVersionName(list),
    time: stamp(),
    createdAt: Date.now(),
    size: json.length,
    json
  };
  const next = [...list, version].slice(-LIMIT);
  persist(next);
  return {
    list: next,
    version,
    duplicate: false
  };
};
const removeVersion = id => {
  const next = loadVersions().filter(item => item.id !== id);
  persist(next);
  return next;
};
const renameVersion = (id, name) => {
  const next = loadVersions().map(item => item.id === id ? {
    ...item,
    name
  } : item);
  persist(next);
  return next;
};
const clearVersions = () => {
  persist([]);
  return [];
};

/***/ },

/***/ "./src/floorwarp/shell/window-controls.jsx"
/*!*************************************************!*\
  !*** ./src/floorwarp/shell/window-controls.jsx ***!
  \*************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! classnames */ "./node_modules/classnames/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(classnames__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var _desktop_js__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../desktop.js */ "./src/floorwarp/desktop.js");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");





const MinimizeIcon = () => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
  height: "10",
  viewBox: "0 0 10 10",
  width: "10"
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("rect", {
  fill: "currentColor",
  height: "1",
  width: "8",
  x: "1",
  y: "4.5"
}));
const MaximizeIcon = () => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
  height: "10",
  viewBox: "0 0 10 10",
  width: "10"
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("rect", {
  fill: "none",
  height: "7",
  stroke: "currentColor",
  strokeWidth: "1",
  width: "7",
  x: "1.5",
  y: "1.5"
}));

/** 已最大化时显示「还原」图标：两个叠起来的小方块 */
const RestoreIcon = () => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
  height: "10",
  viewBox: "0 0 10 10",
  width: "10"
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("rect", {
  fill: "none",
  height: "6",
  stroke: "currentColor",
  strokeWidth: "1",
  width: "6",
  x: "1",
  y: "3"
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
  d: "M3 3V1.5h5.5V7H7",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "1"
}));
const CloseIcon = () => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
  height: "10",
  viewBox: "0 0 10 10",
  width: "10"
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
  d: "M1.5 1.5 8.5 8.5M8.5 1.5 1.5 8.5",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "1.2"
}));

/**
 * 桌面版窗口按钮（最小化 / 最大化-还原 / 关闭）。
 *
 * 3.8.1 起不再依赖 React 的事件委托：直接给按钮挂原生 click 监听。
 * 之前顶栏被登记成系统拖拽区，点击在命中测试阶段就被吞掉，
 * 现在顶栏改成 no-drag，再加上原生监听，两条路都通。
 */
class WindowControls extends react__WEBPACK_IMPORTED_MODULE_2__.Component {
  constructor(props) {
    super(props);
    this.state = {
      maximized: false
    };
    this.api = null;
    this.minRef = /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createRef();
    this.maxRef = /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createRef();
    this.closeRef = /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createRef();
    this.handleMinimize = this.handleMinimize.bind(this);
    this.handleMaximize = this.handleMaximize.bind(this);
    this.handleClose = this.handleClose.bind(this);
  }
  componentDidMount() {
    const api = (0,_desktop_js__WEBPACK_IMPORTED_MODULE_3__.desktopWindow)();
    if (!api) return;
    this.api = api;
    if (this.minRef.current) this.minRef.current.addEventListener('click', this.handleMinimize);
    if (this.maxRef.current) this.maxRef.current.addEventListener('click', this.handleMaximize);
    if (this.closeRef.current) this.closeRef.current.addEventListener('click', this.handleClose);
    if (api.state) {
      api.state().then(state => {
        if (state && typeof state.maximized === 'boolean') this.setState({
          maximized: state.maximized
        });
      }).catch(() => {});
    }
    if (api.onState) {
      this.unsubscribe = api.onState(state => {
        if (state && typeof state.maximized === 'boolean') this.setState({
          maximized: state.maximized
        });
      });
    }
  }
  componentWillUnmount() {
    if (this.minRef.current) this.minRef.current.removeEventListener('click', this.handleMinimize);
    if (this.maxRef.current) this.maxRef.current.removeEventListener('click', this.handleMaximize);
    if (this.closeRef.current) this.closeRef.current.removeEventListener('click', this.handleClose);
    if (this.unsubscribe) this.unsubscribe();
  }
  handleMinimize() {
    if (this.api) this.api.minimize();
  }
  handleMaximize() {
    if (this.api) this.api.maximize();
  }
  handleClose() {
    if (this.api) this.api.close();
  }
  render() {
    if (!(0,_desktop_js__WEBPACK_IMPORTED_MODULE_3__.isDesktop)() || !(0,_desktop_js__WEBPACK_IMPORTED_MODULE_3__.desktopWindow)()) return null;
    const {
      variant
    } = this.props;
    const {
      maximized
    } = this.state;
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].winControls, variant === 'light' && _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].winControlsLight)
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].winBtn,
      ref: this.minRef,
      title: "最小化",
      type: "button"
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(MinimizeIcon, null)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].winBtn,
      ref: this.maxRef,
      title: maximized ? '向下还原' : '最大化',
      type: "button"
    }, maximized ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(RestoreIcon, null) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(MaximizeIcon, null)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
      className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].winBtn, _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].winBtnClose),
      ref: this.closeRef,
      title: "关闭",
      type: "button"
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(CloseIcon, null)));
  }
}
WindowControls.propTypes = {
  variant: prop_types__WEBPACK_IMPORTED_MODULE_1___default().oneOf(['light', 'dark'])
};
WindowControls.defaultProps = {
  variant: 'dark'
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (WindowControls);

/***/ },

/***/ "./src/floorwarp/ztodo/compilers-js.js"
/*!*********************************************!*\
  !*** ./src/floorwarp/ztodo/compilers-js.js ***!
  \*********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   generateJavascript: () => (/* binding */ generateJavascript)
/* harmony export */ });
/* harmony import */ var _sonar_dofloor_js__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ../sonar/dofloor.js */ "./src/floorwarp/sonar/dofloor.js");
/**
 * Ztodo 的 JavaScript（HTML5 Canvas）编译器：生成一个可以直接用浏览器打开的 .html 单文件。
 * 积木树与 GDScript / pygame 编译器共用同一份 dofloor 解析结果（node.op / node.inputs / node.fields）。
 */

const SPEC_BY_OP = {};
_sonar_dofloor_js__WEBPACK_IMPORTED_MODULE_0__.SPECS.forEach(s => {
  SPEC_BY_OP[s.op] = s;
});
const NUM_TYPES = ['num', 'whole', 'integer', 'positive', 'angle'];
const isNumType = type => NUM_TYPES.indexOf(type) !== -1;
const isNumeric = text => {
  const t = String(text).trim();
  return t !== '' && Number.isFinite(Number(t));
};
const numOr = (text, fallback) => isNumeric(text) ? String(Number(text)) : String(fallback);
const jsString = s => JSON.stringify(String(s));
const unq = v => String(v).replace(/^"|"$/g, '');
const fieldOf = (node, name) => {
  const spec = SPEC_BY_OP[node.op] || {};
  if (node.fields && node.fields[name] !== undefined) return node.fields[name];
  return (spec.fields || {})[name] !== undefined ? spec.fields[name] : '';
};
const RUNTIME = `const SCREEN_W = 480, SCREEN_H = 360;

function fwCmp(a, b) {
    const sa = String(a), sb = String(b);
    const fa = Number(sa), fb = Number(sb);
    if (sa.trim() !== "" && sb.trim() !== "" && Number.isFinite(fa) && Number.isFinite(fb)) {
        return fa > fb ? 1 : fa < fb ? -1 : 0;
    }
    return sa > sb ? 1 : sa < sb ? -1 : 0;
}

class FwSprite {
    constructor(app, name) {
        this.app = app;
        this.name = name;
        this.x = 0;
        this.y = 0;
        this.direction = 90;
        this.size = 100;
        this.visible = true;
        this.vars = {};
        this.lists = {};
        this.answer = "";
        this.costume = "";
        this.volume = 100;
        this.color = "#4c97ff";
        this._timer = performance.now();
        this._keys = {};
        this._msgs = {};
    }
    moveSteps(steps) {
        this.x += steps * Math.cos(this.direction * Math.PI / 180);
        this.y += steps * Math.sin(this.direction * Math.PI / 180);
    }
    turnRight(deg) {
        this.direction = ((this.direction - deg + 180) % 360 + 360) % 360 - 180;
    }
    turnLeft(deg) {
        this.turnRight(-deg);
    }
    goTo(x, y) {
        this.x = Number(x);
        this.y = Number(y);
    }
    async glideTo(secs, x, y) {
        await this.waitSecs(secs);
        this.goTo(x, y);
    }
    pointInDirection(deg) {
        this.direction = Number(deg);
    }
    ifOnEdgeBounce() {
        if (this.x > 240) { this.x = 240; this.direction = 180 - this.direction; }
        else if (this.x < -240) { this.x = -240; this.direction = 180 - this.direction; }
        if (this.y > 180) { this.y = 180; this.direction = -this.direction; }
        else if (this.y < -180) { this.y = -180; this.direction = -this.direction; }
        this.direction = ((this.direction + 180) % 360 + 360) % 360 - 180;
    }
    say(msg) {
        console.log("[" + this.name + "] " + msg);
    }
    async sayForSecs(msg, secs) {
        this.say(msg);
        await this.waitSecs(secs);
    }
    timer() {
        return (performance.now() - this._timer) / 1000;
    }
    resetTimer() {
        this._timer = performance.now();
    }
    timePart(part) {
        const d = new Date();
        const map = {
            YEAR: d.getFullYear(),
            MONTH: d.getMonth() + 1,
            DATE: d.getDate(),
            DAYOFWEEK: d.getDay(),
            HOUR: d.getHours(),
            MINUTE: d.getMinutes(),
            SECOND: d.getSeconds()
        };
        return map[part] ?? 0;
    }
    waitSecs(secs) {
        return new Promise(resolve => setTimeout(resolve, Math.max(Number(secs) || 0, 0) * 1000));
    }
    keyPressed(code) {
        return Boolean(this.app.keys[String(code).toLowerCase()]);
    }
    mouseDown() {
        return this.app.mouseDown;
    }
    mouseX() {
        return this.app.mouseX - SCREEN_W / 2;
    }
    mouseY() {
        return SCREEN_H / 2 - this.app.mouseY;
    }
    ask(question) {
        return window.prompt(question) || "";
    }
    broadcast(msg) {
        this.app.broadcast(msg);
    }
    run(fn) {
        Promise.resolve().then(() => fn.call(this)).catch(err => console.error(err));
    }
    start() {
        if (this.onFlag) this.run(this.onFlag);
        if (this.onClone) this.run(this.onClone);
    }
    onKey(key) {
        const fn = this._keys[key];
        if (fn) this.run(fn);
    }
    onBroadcast(msg) {
        const fn = this._msgs[msg];
        if (fn) this.run(fn);
    }
}

class FwApp {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.sprites = [];
        this.keys = {};
        this.mouseX = 0;
        this.mouseY = 0;
        this.mouseDown = false;
        window.addEventListener("keydown", e => {
            const key = e.key === " " ? "space" : e.key.toLowerCase();
            this.keys[key] = true;
            this.sprites.forEach(s => s.onKey(key));
            this.sprites.forEach(s => s.onKey(e.key.toLowerCase()));
        });
        window.addEventListener("keyup", e => {
            const key = e.key === " " ? "space" : e.key.toLowerCase();
            this.keys[key] = false;
        });
        canvas.addEventListener("mousemove", e => {
            const r = canvas.getBoundingClientRect();
            this.mouseX = e.clientX - r.left;
            this.mouseY = e.clientY - r.top;
        });
        canvas.addEventListener("mousedown", () => { this.mouseDown = true; });
        window.addEventListener("mouseup", () => { this.mouseDown = false; });
    }
    add(s) {
        this.sprites.push(s);
    }
    startAll() {
        this.sprites.forEach(s => s.start());
        const loop = () => {
            this.draw();
            requestAnimationFrame(loop);
        };
        loop();
    }
    broadcast(msg) {
        this.sprites.forEach(s => s.onBroadcast(msg));
    }
    draw() {
        this.ctx.clearRect(0, 0, SCREEN_W, SCREEN_H);
        this.sprites.forEach(s => {
            if (!s.visible) return;
            const px = SCREEN_W / 2 + s.x;
            const py = SCREEN_H / 2 - s.y;
            const r = Math.max(4, 20 * s.size / 100);
            this.ctx.fillStyle = s.color;
            this.ctx.beginPath();
            this.ctx.arc(px, py, r, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }
}`;
const jsExpr = (node, type) => {
  if (!node) return '0';
  if (node.kind === 'lit') {
    const t = String(node.text);
    if (isNumType(type)) return numOr(t, 0);
    if (isNumeric(t)) return String(Number(t));
    return jsString(t);
  }
  const spec = SPEC_BY_OP[node.op] || {
    inputs: {}
  };
  const arg = n => jsExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
  const fld = n => fieldOf(node, n);
  switch (node.op) {
    case 'motion_xposition':
      return 'this.x';
    case 'motion_yposition':
      return 'this.y';
    case 'motion_direction':
      return 'this.direction';
    case 'looks_size':
      return 'this.size';
    case 'sensing_mousex':
      return 'this.mouseX()';
    case 'sensing_mousey':
      return 'this.mouseY()';
    case 'sensing_mousedown':
      return 'this.mouseDown()';
    case 'sensing_timer':
      return 'this.timer()';
    case 'sensing_answer':
      return 'this.answer';
    case 'sensing_username':
      return '"player"';
    case 'sensing_dayssince2000':
      return '(Date.now() / 1000 - 946684800) / 86400';
    case 'sensing_current':
      return `this.timePart(${jsString(String(fld('CURRENTMENU')).toUpperCase())})`;
    case 'sensing_keypressed':
      return `this.keyPressed(${jsString(unq(arg('KEY_OPTION')))})`;
    case 'operator_add':
      return `(${arg('NUM1')} + ${arg('NUM2')})`;
    case 'operator_subtract':
      return `(${arg('NUM1')} - ${arg('NUM2')})`;
    case 'operator_multiply':
      return `(${arg('NUM1')} * ${arg('NUM2')})`;
    case 'operator_divide':
      return `(${arg('NUM1')} / ${arg('NUM2')})`;
    case 'operator_mod':
      return `(${arg('NUM1')} % ${arg('NUM2')})`;
    case 'operator_round':
      return `Math.round(${arg('NUM')})`;
    case 'operator_random':
      return `(Number(${arg('FROM')}) + Math.random() * (Number(${arg('TO')}) - Number(${arg('FROM')})))`;
    case 'operator_mathop':
      {
        const op = String(fld('OPERATOR')).toLowerCase();
        const v = arg('NUM');
        const rad = `(${v} * Math.PI / 180)`;
        const map = {
          abs: `Math.abs(${v})`,
          floor: `Math.floor(${v})`,
          ceiling: `Math.ceil(${v})`,
          sqrt: `Math.sqrt(${v})`,
          sin: `Math.sin(${rad})`,
          cos: `Math.cos(${rad})`,
          tan: `Math.tan(${rad})`,
          asin: `(Math.asin(${v}) * 180 / Math.PI)`,
          acos: `(Math.acos(${v}) * 180 / Math.PI)`,
          atan: `(Math.atan(${v}) * 180 / Math.PI)`,
          ln: `Math.log(${v})`,
          log: `Math.log10(${v})`,
          'e ^': `Math.exp(${v})`,
          '10 ^': `(10 ** ${v})`
        };
        return map[op] || '0';
      }
    case 'operator_gt':
      return `(fwCmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) > 0)`;
    case 'operator_lt':
      return `(fwCmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) < 0)`;
    case 'operator_equals':
      return `(fwCmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) === 0)`;
    case 'operator_and':
      return `(${arg('OPERAND1')} && ${arg('OPERAND2')})`;
    case 'operator_or':
      return `(${arg('OPERAND1')} || ${arg('OPERAND2')})`;
    case 'operator_not':
      return `(!(${arg('OPERAND')}))`;
    case 'operator_join':
      return `(String(${arg('STRING1')}) + String(${arg('STRING2')}))`;
    case 'operator_letter_of':
      return `String(${arg('STRING')}).charAt(Math.floor(${arg('LETTER')}) - 1)`;
    case 'operator_length':
      return `String(${arg('STRING')}).length`;
    case 'operator_contains':
      return `String(${arg('STRING1')}).includes(String(${arg('STRING2')}))`;
    case 'data_variable':
      return `(this.vars[${jsString(fld('VARIABLE'))}] ?? 0)`;
    case 'data_listcontents':
      return `(this.lists[${jsString(fld('LIST'))}] || []).join(" ")`;
    case 'data_itemoflist':
      return `(this.lists[${jsString(fld('LIST'))}] || [])[Math.floor(${arg('INDEX')}) - 1]`;
    case 'data_lengthoflist':
      return `(this.lists[${jsString(fld('LIST'))}] || []).length`;
    case 'data_itemnumoflist':
      return `((this.lists[${jsString(fld('LIST'))}] || []).indexOf(${arg('ITEM')}) + 1)`;
    case 'data_listcontainsitem':
      return `(this.lists[${jsString(fld('LIST'))}] || []).includes(${arg('ITEM')})`;
    default:
      return `0 /* 未支持的值积木 ${node.op} */`;
  }
};
const jsBody = (nodes, indent) => {
  const out = [];
  (nodes || []).forEach(node => jsStmt(node, indent, out));
  if (!out.length) out.push(`${indent}// 空`);
  return out;
};
const jsStmt = (node, ind, out) => {
  const spec = SPEC_BY_OP[node.op] || {
    inputs: {}
  };
  const arg = n => jsExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
  const fld = n => fieldOf(node, n);
  switch (node.op) {
    case 'motion_movesteps':
      out.push(`${ind}this.moveSteps(${arg('STEPS')});`);
      break;
    case 'motion_turnright':
      out.push(`${ind}this.turnRight(${arg('DEGREES')});`);
      break;
    case 'motion_turnleft':
      out.push(`${ind}this.turnLeft(${arg('DEGREES')});`);
      break;
    case 'motion_gotoxy':
      out.push(`${ind}this.goTo(${arg('X')}, ${arg('Y')});`);
      break;
    case 'motion_glidesecstoxy':
      out.push(`${ind}await this.glideTo(${arg('SECS')}, ${arg('X')}, ${arg('Y')});`);
      break;
    case 'motion_changexby':
      out.push(`${ind}this.goTo(this.x + ${arg('DX')}, this.y);`);
      break;
    case 'motion_setx':
      out.push(`${ind}this.goTo(${arg('X')}, this.y);`);
      break;
    case 'motion_changeyby':
      out.push(`${ind}this.goTo(this.x, this.y + ${arg('DY')});`);
      break;
    case 'motion_sety':
      out.push(`${ind}this.goTo(this.x, ${arg('Y')});`);
      break;
    case 'motion_pointindirection':
      out.push(`${ind}this.pointInDirection(${arg('DIRECTION')});`);
      break;
    case 'motion_pointtowards':
      out.push(`${ind}// 面向 ${unq(arg('TOWARDS'))}`);
      break;
    case 'motion_ifonedgebounce':
      out.push(`${ind}this.ifOnEdgeBounce();`);
      break;
    case 'motion_setrotationstyle':
      out.push(`${ind}// 旋转方式：${fld('STYLE')}`);
      break;
    case 'looks_say':
      out.push(`${ind}this.say(${arg('MESSAGE')});`);
      break;
    case 'looks_sayforsecs':
      out.push(`${ind}await this.sayForSecs(${arg('MESSAGE')}, ${arg('SECS')});`);
      break;
    case 'looks_think':
      out.push(`${ind}this.say(${arg('MESSAGE')});  // 思考`);
      break;
    case 'looks_thinkforsecs':
      out.push(`${ind}await this.sayForSecs(${arg('MESSAGE')}, ${arg('SECS')});  // 思考`);
      break;
    case 'looks_show':
      out.push(`${ind}this.visible = true;`);
      break;
    case 'looks_hide':
      out.push(`${ind}this.visible = false;`);
      break;
    case 'looks_switchcostumeto':
      out.push(`${ind}this.costume = String(${arg('COSTUME')});`);
      break;
    case 'looks_nextcostume':
      out.push(`${ind}// 下一个造型`);
      break;
    case 'looks_switchbackdropto':
      out.push(`${ind}// 换成背景 ${unq(arg('BACKDROP'))}`);
      break;
    case 'looks_nextbackdrop':
      out.push(`${ind}// 下一个背景`);
      break;
    case 'looks_changesizeby':
      out.push(`${ind}this.size += ${arg('CHANGE')};`);
      break;
    case 'looks_setsizeto':
      out.push(`${ind}this.size = ${arg('SIZE')};`);
      break;
    case 'looks_changeeffectby':
      out.push(`${ind}// 特效 ${fld('EFFECT')} += ${arg('CHANGE')}`);
      break;
    case 'looks_seteffectto':
      out.push(`${ind}// 特效 ${fld('EFFECT')} = ${arg('VALUE')}`);
      break;
    case 'looks_cleargraphiceffects':
      out.push(`${ind}// 清除图形特效`);
      break;
    case 'looks_gotofrontback':
      out.push(`${ind}// 移到${fld('FRONT_BACK') === 'front' ? '最前' : '最后'}`);
      break;
    case 'looks_goforwardbackwardlayers':
      out.push(`${ind}// 图层 ${fld('FORWARD_BACKWARD')} ${arg('NUM')}`);
      break;
    case 'sound_play':
      out.push(`${ind}console.log("[音效] ${unq(arg('SOUND'))}");`);
      break;
    case 'sound_playuntildone':
      out.push(`${ind}console.log("[音效] ${unq(arg('SOUND'))}"); await this.waitSecs(0.5);`);
      break;
    case 'sound_stopallsounds':
      out.push(`${ind}// 停止所有声音`);
      break;
    case 'sound_changevolumeby':
      out.push(`${ind}this.volume = Math.max(0, Math.min(100, this.volume + Number(${arg('VOLUME')})));`);
      break;
    case 'sound_setvolumeto':
      out.push(`${ind}this.volume = Math.max(0, Math.min(100, Number(${arg('VOLUME')})));`);
      break;
    case 'control_wait':
      out.push(`${ind}await this.waitSecs(${arg('DURATION')});`);
      break;
    case 'control_wait_until':
      out.push(`${ind}while (!(${jsExpr(node.inputs.CONDITION, 'bool')})) {`);
      out.push(`${ind}    await this.waitSecs(0.01);`);
      out.push(`${ind}}`);
      break;
    case 'control_repeat':
      out.push(`${ind}for (let _i = 0; _i < Math.floor(${arg('TIMES')}); _i++) {`);
      out.push(...jsBody(node.sub, `${ind}    `));
      out.push(`${ind}}`);
      break;
    case 'control_forever':
      out.push(`${ind}while (true) {`);
      out.push(...jsBody(node.sub, `${ind}    `));
      out.push(`${ind}}`);
      break;
    case 'control_repeat_until':
      out.push(`${ind}while (!(${jsExpr(node.inputs.CONDITION, 'bool')})) {`);
      out.push(...jsBody(node.sub, `${ind}    `));
      out.push(`${ind}}`);
      break;
    case 'control_if':
      out.push(`${ind}if (${jsExpr(node.inputs.CONDITION, 'bool')}) {`);
      out.push(...jsBody(node.sub, `${ind}    `));
      if (node.hasElse) {
        out.push(`${ind}} else {`);
        out.push(...jsBody(node.sub2, `${ind}    `));
      }
      out.push(`${ind}}`);
      break;
    case 'control_stop':
      if (String(fld('STOP_OPTION')) === 'this script') out.push(`${ind}return;`);else out.push(`${ind}this.app.sprites.forEach(s => { s.visible = true; });  // 停止全部脚本`);
      break;
    case 'control_create_clone_of':
      out.push(`${ind}// 克隆 ${unq(arg('CLONE_OPTION'))}`);
      break;
    case 'control_delete_this_clone':
      out.push(`${ind}this.visible = false;`);
      break;
    case 'event_broadcast':
      out.push(`${ind}this.broadcast(${jsString(unq(arg('BROADCAST_INPUT')))});`);
      break;
    case 'event_broadcastandwait':
      out.push(`${ind}this.broadcast(${jsString(unq(arg('BROADCAST_INPUT')))});`);
      out.push(`${ind}await this.waitSecs(0.1);`);
      break;
    case 'data_setvariableto':
      out.push(`${ind}this.vars[${jsString(fld('VARIABLE'))}] = ${arg('VALUE')};`);
      break;
    case 'data_changevariableby':
      out.push(`${ind}this.vars[${jsString(fld('VARIABLE'))}] = Number(this.vars[${jsString(fld('VARIABLE'))}] ?? 0) + Number(${arg('VALUE')});`);
      break;
    case 'data_showvariable':
    case 'data_hidevariable':
      out.push(`${ind}// ${node.op === 'data_showvariable' ? '显示' : '隐藏'}变量 ${fld('VARIABLE')}`);
      break;
    case 'data_addtolist':
      out.push(`${ind}if (!this.lists[${jsString(fld('LIST'))}]) this.lists[${jsString(fld('LIST'))}] = [];`);
      out.push(`${ind}this.lists[${jsString(fld('LIST'))}].push(${arg('ITEM')});`);
      break;
    case 'data_deleteoflist':
      out.push(`${ind}(this.lists[${jsString(fld('LIST'))}] || []).splice(Math.floor(${arg('INDEX')}) - 1, 1);`);
      break;
    case 'data_deletealloflist':
      out.push(`${ind}this.lists[${jsString(fld('LIST'))}] = [];`);
      break;
    case 'data_insertatlist':
      out.push(`${ind}if (!this.lists[${jsString(fld('LIST'))}]) this.lists[${jsString(fld('LIST'))}] = [];`);
      out.push(`${ind}this.lists[${jsString(fld('LIST'))}].splice(Math.floor(${arg('INDEX')}) - 1, 0, ${arg('ITEM')});`);
      break;
    case 'data_replaceitemoflist':
      out.push(`${ind}this.lists[${jsString(fld('LIST'))}][Math.floor(${arg('INDEX')}) - 1] = ${arg('ITEM')};`);
      break;
    case 'data_showlist':
    case 'data_hidelist':
      out.push(`${ind}// ${node.op === 'data_showlist' ? '显示' : '隐藏'}列表 ${fld('LIST')}`);
      break;
    case 'sensing_askandwait':
      out.push(`${ind}this.answer = this.ask(String(${arg('QUESTION')}));`);
      break;
    case 'sensing_resettimer':
      out.push(`${ind}this.resetTimer();`);
      break;
    case 'sensing_setdragmode':
      out.push(`${ind}// 拖动模式：${fld('DRAG_MODE')}`);
      break;
    default:
      out.push(`${ind}// 未支持的积木：${node.op}`);
  }
};
const keyMethod = (k, i) => ({
  name: `onKey_${i}`,
  key: String(k)
});
const jsScriptPart = (spriteVar, tree, out) => {
  const keys = [];
  const msgs = [];
  tree.forEach(chain => chain.forEach(n => {
    if (n.op === 'event_whenkeypressed') keys.push(String(fieldOf(n, 'KEY_OPTION')));
    if (n.op === 'event_whenbroadcastreceived') msgs.push(String(fieldOf(n, 'BROADCAST_OPTION')));
  }));
  out.push(`    constructor(app) {`);
  out.push(`        super(app, ${jsString(spriteVar)});`);
  out.push(`        this.color = "#4c97ff";`);
  keys.forEach((k, i) => {
    const m = keyMethod(k, i + 1);
    out.push(`        this._keys[${jsString(m.key.toLowerCase())}] = this.${m.name};`);
  });
  msgs.forEach((m, i) => out.push(`        this._msgs[${jsString(m)}] = this.onBroadcast_${i + 1};`));
  out.push(`    }`);
  out.push('');
  const funcs = [];
  let cur = null;
  const stray = [];
  tree.forEach(chain => chain.forEach(node => {
    if (node.kind === 'hat') {
      cur = {
        hat: node,
        body: []
      };
      funcs.push(cur);
    } else if (cur) {
      cur.body.push(node);
    } else {
      stray.push(node);
    }
  }));
  let keyIdx = 0;
  let msgIdx = 0;
  funcs.forEach(f => {
    const op = f.hat.op;
    let fn = 'onEvent';
    let comment = '';
    if (op === 'event_whenflagclicked') {
      fn = 'onFlag';
      comment = '当绿旗被点击';
    } else if (op === 'event_whenkeypressed') {
      keyIdx++;
      fn = `onKey_${keyIdx}`;
      comment = `当按下 [${fieldOf(f.hat, 'KEY_OPTION')}] 键`;
    } else if (op === 'event_whenbroadcastreceived') {
      msgIdx++;
      fn = `onBroadcast_${msgIdx}`;
      comment = `当接收到 [${fieldOf(f.hat, 'BROADCAST_OPTION')}]`;
    } else if (op === 'control_start_as_clone') {
      fn = 'onClone';
      comment = '当作为克隆体启动时';
    } else if (op === 'event_whenthisspriteclicked') {
      fn = 'onSpriteClicked';
      comment = '当角色被点击';
    } else {
      comment = `事件积木：${op}`;
    }
    out.push(`    // ${comment}`);
    out.push(`    async ${fn}() {`);
    out.push(...jsBody(f.body, '        '));
    out.push(`    }`);
    out.push('');
  });
  if (stray.length) {
    out.push('    // 没有帽子积木的散积木');
    out.push('    async stray() {');
    out.push(...jsBody(stray, '        '));
    out.push('    }');
    out.push('');
  }
};
const generateJavascript = project => {
  const sprites = project.filter(t => !t.isStage);
  const out = [];
  out.push('<!DOCTYPE html>');
  out.push('<html lang="zh-CN">');
  out.push('<head>');
  out.push('<meta charset="utf-8">');
  out.push('<title>FloorWarp · Ztodo 导出</title>');
  out.push('<style>');
  out.push('body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #1e1f26; }');
  out.push('canvas { border-radius: 10px; background: #ffffff; box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45); }');
  out.push('</style>');
  out.push('</head>');
  out.push('<body>');
  out.push('<canvas id="stage" width="480" height="360"></canvas>');
  out.push('<script>');
  out.push(RUNTIME);
  out.push('');
  if (!sprites.length) {
    out.push('// 项目里没有可转换的角色');
  } else {
    sprites.forEach((t, i) => {
      out.push(`// ---------- 角色：${t.name} ----------`);
      out.push(`class Sprite${i + 1} extends FwSprite {`);
      if (!t.tree.length) {
        out.push('    constructor(app) {');
        out.push(`        super(app, ${jsString(t.name)});`);
        out.push('    }');
      } else {
        jsScriptPart(t.name, t.tree, out);
      }
      out.push('}');
      out.push('');
    });
  }
  out.push('const app = new FwApp(document.getElementById("stage"));');
  sprites.forEach((t, i) => out.push(`app.add(new Sprite${i + 1}(app));`));
  out.push('app.startAll();');
  out.push('</script>');
  out.push('</body>');
  out.push('</html>');
  return out.join('\n') + '\n';
};

/***/ },

/***/ "./src/floorwarp/ztodo/compilers-lua.js"
/*!**********************************************!*\
  !*** ./src/floorwarp/ztodo/compilers-lua.js ***!
  \**********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   generateLua: () => (/* binding */ generateLua)
/* harmony export */ });
/* harmony import */ var _sonar_dofloor_js__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ../sonar/dofloor.js */ "./src/floorwarp/sonar/dofloor.js");
/**
 * Ztodo 的 Lua（LÖVE 2D）编译器：生成 main.lua，用 LÖVE 打开即可运行。
 * 脚本用协程运行，wait / say-for-secs 会让出执行权，由 FwApp:update 统一唤醒。
 */

const SPEC_BY_OP = {};
_sonar_dofloor_js__WEBPACK_IMPORTED_MODULE_0__.SPECS.forEach(s => {
  SPEC_BY_OP[s.op] = s;
});
const NUM_TYPES = ['num', 'whole', 'integer', 'positive', 'angle'];
const isNumType = type => NUM_TYPES.indexOf(type) !== -1;
const isNumeric = text => {
  const t = String(text).trim();
  return t !== '' && Number.isFinite(Number(t));
};
const numOr = (text, fallback) => isNumeric(text) ? String(Number(text)) : String(fallback);
const luaString = s => JSON.stringify(String(s));
const unq = v => String(v).replace(/^"|"$/g, '');
const fieldOf = (node, name) => {
  const spec = SPEC_BY_OP[node.op] || {};
  if (node.fields && node.fields[name] !== undefined) return node.fields[name];
  return (spec.fields || {})[name] !== undefined ? spec.fields[name] : '';
};
const LUA_RUNTIME = `local SCREEN_W, SCREEN_H = 480, 360

local function fwCmp(a, b)
    local sa, sb = tostring(a or 0), tostring(b or 0)
    local fa, fb = tonumber(sa), tonumber(sb)
    if fa and fb then
        if fa > fb then return 1 elseif fa < fb then return -1 else return 0 end
    end
    if sa > sb then return 1 elseif sa < sb then return -1 end
    return 0
end

local FwSprite = {}
FwSprite.__index = FwSprite

function FwSprite.new(app, name)
    local self = setmetatable({}, FwSprite)
    self.app = app
    self.name = name
    self.x = 0
    self.y = 0
    self.direction = 90
    self.size = 100
    self.visible = true
    self.vars = {}
    self.lists = {}
    self.answer = ""
    self.costume = ""
    self.volume = 100
    self.color = {0.3, 0.6, 1}
    self._timer = love.timer.getTime()
    self._keys = {}
    self._msgs = {}
    return self
end

function FwSprite:moveSteps(steps)
    self.x = self.x + steps * math.cos(math.rad(self.direction))
    self.y = self.y + steps * math.sin(math.rad(self.direction))
end

function FwSprite:turnRight(deg)
    self.direction = ((self.direction - deg + 180) % 360 + 360) % 360 - 180
end

function FwSprite:turnLeft(deg)
    self.direction = ((self.direction + deg + 180) % 360 + 360) % 360 - 180
end

function FwSprite:goTo(x, y)
    self.x = tonumber(x) or 0
    self.y = tonumber(y) or 0
end

function FwSprite:glideTo(secs, x, y)
    self:waitSecs(secs)
    self:goTo(x, y)
end

function FwSprite:pointInDirection(deg)
    self.direction = ((tonumber(deg) or 0) + 180) % 360 - 180
end

function FwSprite:ifOnEdgeBounce()
    if self.x > 240 then self.x = 240; self.direction = 180 - self.direction
    elseif self.x < -240 then self.x = -240; self.direction = 180 - self.direction end
    if self.y > 180 then self.y = 180; self.direction = -self.direction
    elseif self.y < -180 then self.y = -180; self.direction = -self.direction end
end

function FwSprite:say(msg)
    print("[" .. tostring(self.name) .. "] " .. tostring(msg))
end

function FwSprite:sayForSecs(msg, secs)
    self:say(msg)
    self:waitSecs(secs)
end

function FwSprite:timer()
    return love.timer.getTime() - self._timer
end

function FwSprite:resetTimer()
    self._timer = love.timer.getTime()
end

function FwSprite:waitSecs(secs)
    coroutine.yield(math.max(tonumber(secs) or 0, 0))
end

function FwSprite:keyPressed(code)
    return self.app.keys[string.lower(tostring(code))] == true
end

function FwSprite:mouseDown()
    return self.app.mouseDown
end

function FwSprite:mouseX()
    return self.app.mouseX - SCREEN_W / 2
end

function FwSprite:mouseY()
    return SCREEN_H / 2 - self.app.mouseY
end

function FwSprite:ask(question)
    print("[询问] " .. tostring(question))
    return ""
end

function FwSprite:timePart(part)
    local t = os.date("*t")
    local map = {
        YEAR = t.year, MONTH = t.month, DATE = t.day,
        DAYOFWEEK = t.wday - 1, HOUR = t.hour, MINUTE = t.min, SECOND = t.sec
    }
    return map[string.upper(tostring(part))] or 0
end

function FwSprite:broadcast(msg)
    self.app:broadcast(msg)
end

local FwApp = {}
FwApp.__index = FwApp

function FwApp.new()
    local self = setmetatable({}, FwApp)
    self.sprites = {}
    self.threads = {}
    self.keys = {}
    self.mouseX = 0
    self.mouseY = 0
    self.mouseDown = false
    return self
end

function FwApp:add(sprite)
    table.insert(self.sprites, sprite)
end

function FwApp:spawn(fn)
    table.insert(self.threads, {co = coroutine.create(fn), wake = 0})
end

function FwApp:startAll()
    for _, s in ipairs(self.sprites) do
        if s.onFlag then
            self:spawn(function() s:onFlag() end)
        end
    end
end

function FwApp:broadcast(msg)
    for _, s in ipairs(self.sprites) do
        local fn = s._msgs[msg]
        if fn then self:spawn(function() fn(s) end) end
    end
end

function FwApp:keyPressed(key)
    local k = string.lower(tostring(key))
    self.keys[k] = true
    for _, s in ipairs(self.sprites) do
        local fn = s._keys[k]
        if fn then self:spawn(function() fn(s) end) end
    end
end

function FwApp:keyReleased(key)
    self.keys[string.lower(tostring(key))] = false
end

function FwApp:update()
    local now = love.timer.getTime()
    local i = 1
    while i <= #self.threads do
        local t = self.threads[i]
        if now >= t.wake then
            if coroutine.status(t.co) == "dead" then
                table.remove(self.threads, i)
            else
                local ok, res = coroutine.resume(t.co)
                if not ok then
                    print("脚本出错: " .. tostring(res))
                    table.remove(self.threads, i)
                elseif coroutine.status(t.co) == "dead" then
                    table.remove(self.threads, i)
                else
                    t.wake = now + (tonumber(res) or 0)
                    i = i + 1
                end
            end
        else
            i = i + 1
        end
    end
end

function FwApp:draw()
    for _, s in ipairs(self.sprites) do
        if s.visible then
            local px = SCREEN_W / 2 + s.x
            local py = SCREEN_H / 2 - s.y
            local r = math.max(4, 20 * s.size / 100)
            love.graphics.setColor(s.color[1], s.color[2], s.color[3])
            love.graphics.circle("fill", px, py, r)
        end
    end
    love.graphics.setColor(1, 1, 1)
end`;
const luaExpr = (node, type) => {
  if (!node) return '0';
  if (node.kind === 'lit') {
    const t = String(node.text);
    if (isNumType(type)) return numOr(t, 0);
    if (isNumeric(t)) return String(Number(t));
    return luaString(t);
  }
  const spec = SPEC_BY_OP[node.op] || {
    inputs: {}
  };
  const arg = n => luaExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
  const fld = n => fieldOf(node, n);
  switch (node.op) {
    case 'motion_xposition':
      return 'self.x';
    case 'motion_yposition':
      return 'self.y';
    case 'motion_direction':
      return 'self.direction';
    case 'looks_size':
      return 'self.size';
    case 'sensing_mousex':
      return 'self:mouseX()';
    case 'sensing_mousey':
      return 'self:mouseY()';
    case 'sensing_mousedown':
      return 'self:mouseDown()';
    case 'sensing_timer':
      return 'self:timer()';
    case 'sensing_answer':
      return 'self.answer';
    case 'sensing_username':
      return '"player"';
    case 'sensing_dayssince2000':
      return '(os.time() - 946684800) / 86400';
    case 'sensing_current':
      return `self:timePart(${luaString(String(fld('CURRENTMENU')).toUpperCase())})`;
    case 'sensing_keypressed':
      return `self:keyPressed(${luaString(unq(arg('KEY_OPTION')))})`;
    case 'operator_add':
      return `(${arg('NUM1')} + ${arg('NUM2')})`;
    case 'operator_subtract':
      return `(${arg('NUM1')} - ${arg('NUM2')})`;
    case 'operator_multiply':
      return `(${arg('NUM1')} * ${arg('NUM2')})`;
    case 'operator_divide':
      return `(${arg('NUM1')} / ${arg('NUM2')})`;
    case 'operator_mod':
      return `(${arg('NUM1')} % ${arg('NUM2')})`;
    case 'operator_round':
      return `math.floor(${arg('NUM')} + 0.5)`;
    case 'operator_random':
      return `(${arg('FROM')} + math.random() * (${arg('TO')} - ${arg('FROM')}))`;
    case 'operator_mathop':
      {
        const op = String(fld('OPERATOR')).toLowerCase();
        const v = arg('NUM');
        const map = {
          abs: `math.abs(${v})`,
          floor: `math.floor(${v})`,
          ceiling: `math.ceil(${v})`,
          sqrt: `math.sqrt(${v})`,
          sin: `math.sin(math.rad(${v}))`,
          cos: `math.cos(math.rad(${v}))`,
          tan: `math.tan(math.rad(${v}))`,
          asin: `math.deg(math.asin(${v}))`,
          acos: `math.deg(math.acos(${v}))`,
          atan: `math.deg(math.atan(${v}))`,
          ln: `math.log(${v})`,
          log: `math.log(${v}, 10)`,
          'e ^': `math.exp(${v})`,
          '10 ^': `(10 ^ (${v}))`
        };
        return map[op] || '0';
      }
    case 'operator_gt':
      return `(fwCmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) > 0)`;
    case 'operator_lt':
      return `(fwCmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) < 0)`;
    case 'operator_equals':
      return `(fwCmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) == 0)`;
    case 'operator_and':
      return `(${arg('OPERAND1')} and ${arg('OPERAND2')})`;
    case 'operator_or':
      return `(${arg('OPERAND1')} or ${arg('OPERAND2')})`;
    case 'operator_not':
      return `(not (${arg('OPERAND')}))`;
    case 'operator_join':
      return `(tostring(${arg('STRING1')}) .. tostring(${arg('STRING2')}))`;
    case 'operator_letter_of':
      return `string.sub(tostring(${arg('STRING')}), ${arg('LETTER')}, ${arg('LETTER')})`;
    case 'operator_length':
      return `string.len(tostring(${arg('STRING')}))`;
    case 'operator_contains':
      return `(string.find(tostring(${arg('STRING1')}), tostring(${arg('STRING2')}), 1, true) ~= nil)`;
    case 'data_variable':
      return `(self.vars[${luaString(fld('VARIABLE'))}] or 0)`;
    case 'data_listcontents':
      return `table.concat(self.lists[${luaString(fld('LIST'))}] or {}, " ")`;
    case 'data_itemoflist':
      return `(self.lists[${luaString(fld('LIST'))}] or {})[${arg('INDEX')}]`;
    case 'data_lengthoflist':
      return `#(self.lists[${luaString(fld('LIST'))}] or {})`;
    default:
      return `0 -- 未支持的值积木 ${node.op}`;
  }
};
const luaBody = (nodes, indent) => {
  const out = [];
  (nodes || []).forEach(node => luaStmt(node, indent, out));
  if (!out.length) out.push(`${indent}-- 空`);
  return out;
};
const luaStmt = (node, ind, out) => {
  const spec = SPEC_BY_OP[node.op] || {
    inputs: {}
  };
  const arg = n => luaExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
  const fld = n => fieldOf(node, n);
  switch (node.op) {
    case 'motion_movesteps':
      out.push(`${ind}self:moveSteps(${arg('STEPS')})`);
      break;
    case 'motion_turnright':
      out.push(`${ind}self:turnRight(${arg('DEGREES')})`);
      break;
    case 'motion_turnleft':
      out.push(`${ind}self:turnLeft(${arg('DEGREES')})`);
      break;
    case 'motion_gotoxy':
      out.push(`${ind}self:goTo(${arg('X')}, ${arg('Y')})`);
      break;
    case 'motion_glidesecstoxy':
      out.push(`${ind}self:glideTo(${arg('SECS')}, ${arg('X')}, ${arg('Y')})`);
      break;
    case 'motion_changexby':
      out.push(`${ind}self:goTo(self.x + ${arg('DX')}, self.y)`);
      break;
    case 'motion_setx':
      out.push(`${ind}self:goTo(${arg('X')}, self.y)`);
      break;
    case 'motion_changeyby':
      out.push(`${ind}self:goTo(self.x, self.y + ${arg('DY')})`);
      break;
    case 'motion_sety':
      out.push(`${ind}self:goTo(self.x, ${arg('Y')})`);
      break;
    case 'motion_pointindirection':
      out.push(`${ind}self:pointInDirection(${arg('DIRECTION')})`);
      break;
    case 'motion_pointtowards':
      out.push(`${ind}-- 面向 ${unq(arg('TOWARDS'))}`);
      break;
    case 'motion_ifonedgebounce':
      out.push(`${ind}self:ifOnEdgeBounce()`);
      break;
    case 'motion_setrotationstyle':
      out.push(`${ind}-- 旋转方式：${fld('STYLE')}`);
      break;
    case 'looks_say':
      out.push(`${ind}self:say(${arg('MESSAGE')})`);
      break;
    case 'looks_sayforsecs':
      out.push(`${ind}self:sayForSecs(${arg('MESSAGE')}, ${arg('SECS')})`);
      break;
    case 'looks_think':
      out.push(`${ind}self:say(${arg('MESSAGE')}) -- 思考`);
      break;
    case 'looks_thinkforsecs':
      out.push(`${ind}self:sayForSecs(${arg('MESSAGE')}, ${arg('SECS')}) -- 思考`);
      break;
    case 'looks_show':
      out.push(`${ind}self.visible = true`);
      break;
    case 'looks_hide':
      out.push(`${ind}self.visible = false`);
      break;
    case 'looks_switchcostumeto':
      out.push(`${ind}self.costume = tostring(${arg('COSTUME')})`);
      break;
    case 'looks_nextcostume':
      out.push(`${ind}-- 下一个造型`);
      break;
    case 'looks_switchbackdropto':
      out.push(`${ind}-- 换成背景 ${unq(arg('BACKDROP'))}`);
      break;
    case 'looks_nextbackdrop':
      out.push(`${ind}-- 下一个背景`);
      break;
    case 'looks_changesizeby':
      out.push(`${ind}self.size = self.size + ${arg('CHANGE')}`);
      break;
    case 'looks_setsizeto':
      out.push(`${ind}self.size = ${arg('SIZE')}`);
      break;
    case 'looks_changeeffectby':
      out.push(`${ind}-- 特效 ${fld('EFFECT')} += ${arg('CHANGE')}`);
      break;
    case 'looks_seteffectto':
      out.push(`${ind}-- 特效 ${fld('EFFECT')} = ${arg('VALUE')}`);
      break;
    case 'looks_cleargraphiceffects':
      out.push(`${ind}-- 清除图形特效`);
      break;
    case 'looks_gotofrontback':
      out.push(`${ind}-- 移到${fld('FRONT_BACK') === 'front' ? '最前' : '最后'}`);
      break;
    case 'looks_goforwardbackwardlayers':
      out.push(`${ind}-- 图层 ${fld('FORWARD_BACKWARD')} ${arg('NUM')}`);
      break;
    case 'sound_play':
      out.push(`${ind}print("[音效] ${unq(arg('SOUND'))}")`);
      break;
    case 'sound_playuntildone':
      out.push(`${ind}print("[音效] ${unq(arg('SOUND'))}"); self:waitSecs(0.5)`);
      break;
    case 'sound_stopallsounds':
      out.push(`${ind}-- 停止所有声音`);
      break;
    case 'sound_changevolumeby':
      out.push(`${ind}self.volume = math.max(0, math.min(100, self.volume + ${arg('VOLUME')}))`);
      break;
    case 'sound_setvolumeto':
      out.push(`${ind}self.volume = math.max(0, math.min(100, ${arg('VOLUME')}))`);
      break;
    case 'control_wait':
      out.push(`${ind}self:waitSecs(${arg('DURATION')})`);
      break;
    case 'control_wait_until':
      out.push(`${ind}while not (${luaExpr(node.inputs.CONDITION, 'bool')}) do`);
      out.push(`${ind}    self:waitSecs(0.01)`);
      out.push(`${ind}end`);
      break;
    case 'control_repeat':
      out.push(`${ind}for _i = 1, math.floor(${arg('TIMES')}) do`);
      out.push(...luaBody(node.sub, `${ind}    `));
      out.push(`${ind}end`);
      break;
    case 'control_forever':
      out.push(`${ind}while true do`);
      out.push(...luaBody(node.sub, `${ind}    `));
      out.push(`${ind}end`);
      break;
    case 'control_repeat_until':
      out.push(`${ind}while not (${luaExpr(node.inputs.CONDITION, 'bool')}) do`);
      out.push(...luaBody(node.sub, `${ind}    `));
      out.push(`${ind}end`);
      break;
    case 'control_if':
      out.push(`${ind}if ${luaExpr(node.inputs.CONDITION, 'bool')} then`);
      out.push(...luaBody(node.sub, `${ind}    `));
      if (node.hasElse) {
        out.push(`${ind}else`);
        out.push(...luaBody(node.sub2, `${ind}    `));
      }
      out.push(`${ind}end`);
      break;
    case 'control_stop':
      if (String(fld('STOP_OPTION')) === 'this script') out.push(`${ind}do return end`);else out.push(`${ind}self.app.running = false`);
      break;
    case 'control_create_clone_of':
      out.push(`${ind}-- 克隆 ${unq(arg('CLONE_OPTION'))}`);
      break;
    case 'control_delete_this_clone':
      out.push(`${ind}self.visible = false`);
      break;
    case 'event_broadcast':
      out.push(`${ind}self:broadcast(${luaString(unq(arg('BROADCAST_INPUT')))})`);
      break;
    case 'event_broadcastandwait':
      out.push(`${ind}self:broadcast(${luaString(unq(arg('BROADCAST_INPUT')))}); self:waitSecs(0.1)`);
      break;
    case 'data_setvariableto':
      out.push(`${ind}self.vars[${luaString(fld('VARIABLE'))}] = ${arg('VALUE')}`);
      break;
    case 'data_changevariableby':
      out.push(`${ind}self.vars[${luaString(fld('VARIABLE'))}] = (tonumber(self.vars[${luaString(fld('VARIABLE'))}]) or 0) + ${arg('VALUE')}`);
      break;
    case 'data_showvariable':
    case 'data_hidevariable':
      out.push(`${ind}-- ${node.op === 'data_showvariable' ? '显示' : '隐藏'}变量 ${fld('VARIABLE')}`);
      break;
    case 'data_addtolist':
      out.push(`${ind}if not self.lists[${luaString(fld('LIST'))}] then self.lists[${luaString(fld('LIST'))}] = {} end`);
      out.push(`${ind}table.insert(self.lists[${luaString(fld('LIST'))}], ${arg('ITEM')})`);
      break;
    case 'data_deleteoflist':
      out.push(`${ind}table.remove(self.lists[${luaString(fld('LIST'))}] or {}, ${arg('INDEX')})`);
      break;
    case 'data_deletealloflist':
      out.push(`${ind}self.lists[${luaString(fld('LIST'))}] = {}`);
      break;
    case 'data_insertatlist':
      out.push(`${ind}if not self.lists[${luaString(fld('LIST'))}] then self.lists[${luaString(fld('LIST'))}] = {} end`);
      out.push(`${ind}table.insert(self.lists[${luaString(fld('LIST'))}], ${arg('INDEX')}, ${arg('ITEM')})`);
      break;
    case 'data_replaceitemoflist':
      out.push(`${ind}(self.lists[${luaString(fld('LIST'))}] or {})[${arg('INDEX')}] = ${arg('ITEM')}`);
      break;
    case 'data_showlist':
    case 'data_hidelist':
      out.push(`${ind}-- ${node.op === 'data_showlist' ? '显示' : '隐藏'}列表 ${fld('LIST')}`);
      break;
    case 'sensing_askandwait':
      out.push(`${ind}self.answer = self:ask(tostring(${arg('QUESTION')}))`);
      break;
    case 'sensing_resettimer':
      out.push(`${ind}self:resetTimer()`);
      break;
    case 'sensing_setdragmode':
      out.push(`${ind}-- 拖动模式：${fld('DRAG_MODE')}`);
      break;
    default:
      out.push(`${ind}-- 未支持的积木：${node.op}`);
  }
};
const luaScriptPart = (cls, tree, out) => {
  const keys = [];
  const msgs = [];
  tree.forEach(chain => chain.forEach(n => {
    if (n.op === 'event_whenkeypressed') keys.push(String(fieldOf(n, 'KEY_OPTION')));
    if (n.op === 'event_whenbroadcastreceived') msgs.push(String(fieldOf(n, 'BROADCAST_OPTION')));
  }));
  out.push(`function ${cls}.new(app)`);
  out.push('    local self = FwSprite.new(app, ' + luaString(cls) + ')');
  out.push(`    setmetatable(self, ${cls})`);
  keys.forEach((k, i) => out.push(`    self._keys[${luaString(k.toLowerCase())}] = ${cls}.onKey_${i + 1}`));
  msgs.forEach((m, i) => out.push(`    self._msgs[${luaString(m)}] = ${cls}.onBroadcast_${i + 1}`));
  out.push('    return self');
  out.push('end');
  out.push('');
  const funcs = [];
  let cur = null;
  const stray = [];
  tree.forEach(chain => chain.forEach(node => {
    if (node.kind === 'hat') {
      cur = {
        hat: node,
        body: []
      };
      funcs.push(cur);
    } else if (cur) {
      cur.body.push(node);
    } else {
      stray.push(node);
    }
  }));
  let keyIdx = 0;
  let msgIdx = 0;
  funcs.forEach(f => {
    const op = f.hat.op;
    let fn = 'onEvent';
    let comment = '';
    if (op === 'event_whenflagclicked') {
      fn = 'onFlag';
      comment = '当绿旗被点击';
    } else if (op === 'event_whenkeypressed') {
      keyIdx++;
      fn = `onKey_${keyIdx}`;
      comment = `当按下 [${fieldOf(f.hat, 'KEY_OPTION')}] 键`;
    } else if (op === 'event_whenbroadcastreceived') {
      msgIdx++;
      fn = `onBroadcast_${msgIdx}`;
      comment = `当接收到 [${fieldOf(f.hat, 'BROADCAST_OPTION')}]`;
    } else if (op === 'control_start_as_clone') {
      fn = 'onClone';
      comment = '当作为克隆体启动时';
    } else if (op === 'event_whenthisspriteclicked') {
      fn = 'onSpriteClicked';
      comment = '当角色被点击';
    } else {
      comment = `事件积木：${op}`;
    }
    out.push(`-- ${comment}`);
    out.push(`function ${cls}:${fn}()`);
    out.push(...luaBody(f.body, '    '));
    out.push('end');
    out.push('');
  });
  if (stray.length) {
    out.push('-- 没有帽子积木的散积木');
    out.push(`function ${cls}:stray()`);
    out.push(...luaBody(stray, '    '));
    out.push('end');
    out.push('');
  }
};
const generateLua = project => {
  const sprites = project.filter(t => !t.isStage);
  const out = [];
  out.push('-- 由 FloorWarp Ztodo 自动生成 · Lua（LÖVE 2D）');
  out.push('-- 用法：安装 LÖVE 后，把本文件所在文件夹拖到 love.exe 上运行（文件须命名为 main.lua）。');
  out.push('-- 坐标：Scratch 舞台 480x360，原点在中心；绘制时已换算成屏幕坐标。');
  out.push('');
  out.push(LUA_RUNTIME);
  out.push('');
  if (!sprites.length) {
    out.push('-- 项目里没有可转换的角色');
  } else {
    sprites.forEach((t, i) => {
      const cls = `Sprite${i + 1}`;
      out.push(`-- ---------- 角色：${t.name} ----------`);
      out.push(`local ${cls} = setmetatable({}, {__index = FwSprite})`);
      if (!t.tree.length) {
        out.push(`function ${cls}.new(app)`);
        out.push(`    local self = FwSprite.new(app, ${luaString(t.name)})`);
        out.push(`    setmetatable(self, ${cls})`);
        out.push('    return self');
        out.push('end');
      } else {
        luaScriptPart(cls, t.tree, out);
      }
      out.push('');
    });
  }
  out.push('local app');
  out.push('');
  out.push('function love.load()');
  out.push('    app = FwApp.new()');
  sprites.forEach((t, i) => out.push(`    app:add(Sprite${i + 1}.new(app))`));
  out.push('    app:startAll()');
  out.push('end');
  out.push('');
  out.push('function love.update()');
  out.push('    app:update()');
  out.push('end');
  out.push('');
  out.push('function love.draw()');
  out.push('    love.graphics.clear(1, 1, 1)');
  out.push('    app:draw()');
  out.push('end');
  out.push('');
  out.push('function love.keypressed(key)');
  out.push('    app:keyPressed(key)');
  out.push('end');
  out.push('');
  out.push('function love.keyreleased(key)');
  out.push('    app:keyReleased(key)');
  out.push('end');
  return out.join('\n') + '\n';
};

/***/ },

/***/ "./src/floorwarp/ztodo/compilers-text.js"
/*!***********************************************!*\
  !*** ./src/floorwarp/ztodo/compilers-text.js ***!
  \***********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   describeTextExport: () => (/* binding */ describeTextExport),
/* harmony export */   generateDofloor: () => (/* binding */ generateDofloor),
/* harmony export */   generateGfl: () => (/* binding */ generateGfl)
/* harmony export */ });
/**
 * Ztodo：导出 FloorWarp 专属的两种积木文本语言。
 *   - dofloor：中文积木文本（和 Sonar 读写积木用的是同一套写法）
 *   - GFL（godotfloorlarfe）：英文 opcode 写法，与 dofloor 一一对应
 * 两种都是“原样还原”的文本，不做二次编译，方便直接交给 Sonar 读取或改回积木。
 */

const sections = (project, pick) => {
  const blocks = [];
  project.forEach(t => {
    const body = String(pick(t) || '').replace(/\r\n/g, '\n').trim();
    if (!body) return;
    blocks.push({
      name: t.isStage ? '舞台' : `角色：${t.name}`,
      body
    });
  });
  if (!blocks.length) return [];
  const lines = [];
  blocks.forEach((b, i) => {
    if (i > 0) lines.push('');
    lines.push(b.body);
  });
  return lines;
};
const generateDofloor = project => {
  const lines = sections(project, t => t.code);
  if (!lines.length) return '';
  return lines.join('\n') + '\n';
};
const generateGfl = project => {
  const lines = sections(project, t => t.gfl);
  if (!lines.length) return '';
  return lines.join('\n') + '\n';
};

/** 供 Ztodo 面板显示用：每个角色各有多少行文本 */
const describeTextExport = project => {
  const rows = [];
  project.forEach(t => {
    const name = t.isStage ? '舞台' : t.name;
    rows.push({
      name,
      dofloorLines: String(t.code || '').trim() ? String(t.code).trim().split('\n').length : 0,
      gflLines: String(t.gfl || '').trim() ? String(t.gfl).trim().split('\n').length : 0
    });
  });
  return rows;
};

/***/ },

/***/ "./src/floorwarp/ztodo/compilers.js"
/*!******************************************!*\
  !*** ./src/floorwarp/ztodo/compilers.js ***!
  \******************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   ZTODO_LANGUAGES: () => (/* binding */ ZTODO_LANGUAGES),
/* harmony export */   collectProject: () => (/* binding */ collectProject),
/* harmony export */   generateZtodo: () => (/* binding */ generateZtodo)
/* harmony export */ });
/* harmony import */ var _sonar_dofloor_js__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ../sonar/dofloor.js */ "./src/floorwarp/sonar/dofloor.js");
/* harmony import */ var _compilers_js_js__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./compilers-js.js */ "./src/floorwarp/ztodo/compilers-js.js");
/* harmony import */ var _compilers_lua_js__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ./compilers-lua.js */ "./src/floorwarp/ztodo/compilers-lua.js");
/* harmony import */ var _compilers_text_js__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ./compilers-text.js */ "./src/floorwarp/ztodo/compilers-text.js");
/**
 * Ztodo：把 FloorWarp（Scratch）积木编译成其他文本编程语言。
 * 不是机器码，而是看得懂、改得动的源码：
 *   - GDScript（Godot 4）/ pygame（Python 3）/ Unreal（C++ 骨架）
 *   - JavaScript（HTML5 Canvas 单页）/ Lua（LÖVE 2D）
 *   - dofloor（FloorWarp 中文积木文本）/ GFL（FloorWarp 英文积木文本）
 * 积木先经 Sonar 的 dofloor 文本（dofloor.js）还原成脚本树，再按语言生成。
 */




const SPEC_BY_OP = {};
_sonar_dofloor_js__WEBPACK_IMPORTED_MODULE_0__.SPECS.forEach(s => {
  SPEC_BY_OP[s.op] = s;
});
const ZTODO_LANGUAGES = [{
  id: 'dofloor',
  name: 'dofloor',
  sub: 'FloorWarp 中文文本',
  file: 'floorwarp_project.dofloor',
  hint: 'FloorWarp 专属的中文积木文本，和积木写法一一对应，可直接交给 Sonar 读改后再写回积木'
}, {
  id: 'gfl',
  name: 'GFL',
  sub: 'godotfloorlarfe',
  file: 'floorwarp_project.gfl',
  hint: 'FloorWarp 专属的英文积木文本（Godot FloorWarp Language），写法与 dofloor 一一对应'
}, {
  id: 'gdscript',
  name: 'GDScript',
  sub: 'Godot 4',
  file: 'floorwarp_project.gd',
  hint: '新建 Node2D 场景，把脚本挂到根节点直接运行'
}, {
  id: 'pygame',
  name: 'pygame',
  sub: 'Python 3',
  file: 'floorwarp_project.py',
  hint: 'pip install pygame 后运行 python floorwarp_project.py'
}, {
  id: 'unreal',
  name: 'Unreal',
  sub: 'C++ 骨架',
  file: 'FloorWarpGenerated.h',
  hint: '放进 UE5 工程 Source 目录当骨架，按注释补资产与计时器'
}, {
  id: 'javascript',
  name: 'JavaScript',
  sub: 'HTML5 Canvas',
  file: 'floorwarp_project.html',
  hint: '保存后双击用浏览器打开即可运行，不需要安装任何环境'
}, {
  id: 'lua',
  name: 'Lua',
  sub: 'LÖVE 2D',
  file: 'main.lua',
  hint: '安装 LÖVE 后把所在文件夹拖到 love.exe 上运行'
}];
const NUM_TYPES = ['num', 'whole', 'integer', 'positive', 'angle'];
const isNumType = type => NUM_TYPES.indexOf(type) !== -1;
const isNumeric = text => {
  const t = String(text).trim();
  return t !== '' && Number.isFinite(Number(t));
};
const numOr = (text, fallback) => isNumeric(text) ? String(Number(text)) : String(fallback);

/** 角色名 → ASCII 标识符（GDScript / C++ 用不了中文类名） */
const asciiIdent = (name, fallback) => {
  const cleaned = String(name || '').replace(/[^A-Za-z0-9_]/g, '_').replace(/^_+|_+$/g, '');
  if (!cleaned || /^_+$/.test(cleaned) || /^\d/.test(cleaned)) return fallback;
  return cleaned;
};
const collectTargets = vm => {
  const list = [];
  (vm.runtime.targets || []).filter(t => t.isOriginal).forEach(t => {
    const name = t.isStage ? '舞台' : t.sprite ? t.sprite.name : '角色';
    let code = '';
    let gfl = '';
    let tree = [];
    try {
      code = (0,_sonar_dofloor_js__WEBPACK_IMPORTED_MODULE_0__.targetToDofloor)(t);
      gfl = (0,_sonar_dofloor_js__WEBPACK_IMPORTED_MODULE_0__.targetToGfl)(t);
      if (code.trim()) tree = (0,_sonar_dofloor_js__WEBPACK_IMPORTED_MODULE_0__.parseDofloor)(code);
    } catch (e) {
      tree = [];
    }
    list.push({
      id: t.id,
      name,
      isStage: t.isStage,
      code,
      gfl,
      tree
    });
  });
  return list;
};
const collectProject = collectTargets;
const fieldOf = (node, name) => {
  const spec = SPEC_BY_OP[node.op] || {};
  if (node.fields && node.fields[name] !== undefined) return node.fields[name];
  return (spec.fields || {})[name] !== undefined ? spec.fields[name] : '';
};

/* ------------------------------------------------------------------ */
/* GDScript（Godot 4）                                                  */
/* ------------------------------------------------------------------ */

const gdString = s => JSON.stringify(String(s));
const gdRuntime = ['class FwSprite extends Node2D:', '\tvar x: float = 0.0', '\tvar y: float = 0.0', '\tvar direction: float = 90.0', '\tvar size_percent: float = 100.0', '\tvar visible_flag: bool = true', '\tvar variables: Dictionary = {}', '\tvar lists: Dictionary = {}', '\tvar answer: String = ""', '\tvar costume: String = ""', '\tvar backdrop: String = ""', '\tvar volume: int = 100', '\tvar _timer_start: int = 0', '\tvar _effects: Dictionary = {}', '', '\tfunc _sync_transform() -> void:', '\t\tposition = Vector2(240.0 + x, 180.0 - y)', '\t\trotation = -deg_to_rad(direction - 90.0)', '\t\tscale = Vector2.ONE * (size_percent / 100.0)', '\t\tvisible = visible_flag', '', '\tfunc move_steps(steps: float) -> void:', '\t\tx += steps * cos(deg_to_rad(direction))', '\t\ty += steps * sin(deg_to_rad(direction))', '\t\t_sync_transform()', '', '\tfunc turn_right(deg: float) -> void:', '\t\tdirection = wrapf(direction - deg, -180.0, 180.0)', '\t\t_sync_transform()', '', '\tfunc turn_left(deg: float) -> void:', '\t\tdirection = wrapf(direction + deg, -180.0, 180.0)', '\t\t_sync_transform()', '', '\tfunc go_to(nx: float, ny: float) -> void:', '\t\tx = nx', '\t\ty = ny', '\t\t_sync_transform()', '', '\tfunc glide_to(secs: float, nx: float, ny: float) -> void:', '\t\t# 简化实现：等待时间后直接到位；要平滑移动可换成 Tween', '\t\tawait get_tree().create_timer(maxf(secs, 0.0)).timeout', '\t\tgo_to(nx, ny)', '', '\tfunc point_in_direction(deg: float) -> void:', '\t\tdirection = wrapf(deg, -180.0, 180.0)', '\t\t_sync_transform()', '', '\tfunc point_towards(target_name: String) -> void:', '\t\t# TODO: 传入目标角色坐标后方向 = rad_to_deg(atan2(dy, dx))', '\t\tpass', '', '\tfunc if_on_edge_bounce() -> void:', '\t\tif x > 240.0: x = 240.0; direction = 180.0 - direction', '\t\telif x < -240.0: x = -240.0; direction = 180.0 - direction', '\t\tif y > 180.0: y = 180.0; direction = -direction', '\t\telif y < -180.0: y = -180.0; direction = -direction', '\t\tdirection = wrapf(direction, -180.0, 180.0)', '\t\t_sync_transform()', '', '\tfunc say(msg) -> void:', '\t\tprint("[", name, "] ", str(msg))', '', '\tfunc say_for_secs(msg, secs: float) -> void:', '\t\tprint("[", name, "] ", str(msg))', '\t\tawait wait_secs(secs)', '', '\tfunc wait_secs(secs: float) -> void:', '\t\tawait get_tree().create_timer(maxf(secs, 0.0)).timeout', '', '\tfunc wait_until(cond: Callable) -> void:', '\t\twhile not cond.call():', '\t\t\tawait get_tree().process_frame', '', '\tfunc show_sprite() -> void:', '\t\tvisible_flag = true', '\t\t_sync_transform()', '', '\tfunc hide_sprite() -> void:', '\t\tvisible_flag = false', '\t\t_sync_transform()', '', '\tfunc set_size(percent: float) -> void:', '\t\tsize_percent = percent', '\t\t_sync_transform()', '', '\tfunc change_size(delta: float) -> void:', '\t\tset_size(size_percent + delta)', '', '\tfunc change_effect(effect_name: String, delta: float) -> void:', '\t\t_effects[effect_name] = float(_effects.get(effect_name, 0.0)) + delta', '', '\tfunc set_effect(effect_name: String, value: float) -> void:', '\t\t_effects[effect_name] = value', '', '\tfunc clear_effects() -> void:', '\t\t_effects.clear()', '\t\tmodulate = Color.WHITE', '\t\trotation = -deg_to_rad(direction - 90.0)', '', '\tfunc play_sound(sound_name: String) -> void:', '\t\t# TODO: 换成 AudioStreamPlayer 播放 sound_name', '\t\tprint("[音效] ", sound_name)', '', '\tfunc play_sound_until_done(sound_name: String) -> void:', '\t\tplay_sound(sound_name)', '\t\tawait get_tree().create_timer(0.5).timeout', '', '\tfunc stop_all_sounds() -> void:', '\t\tpass', '', '\tfunc timer() -> float:', '\t\treturn (Time.get_ticks_msec() - _timer_start) / 1000.0', '', '\tfunc reset_timer() -> void:', '\t\t_timer_start = Time.get_ticks_msec()', '', '\tfunc key_pressed(code: String) -> bool:', '\t\treturn Input.is_key_pressed(OS.find_keycode_from_string(code.capitalize()))', '', '\tfunc mouse_down() -> bool:', '\t\treturn Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT)', '', '\tfunc mouse_x() -> float:', '\t\treturn get_viewport().get_mouse_position().x - 240.0', '', '\tfunc mouse_y() -> float:', '\t\treturn 180.0 - get_viewport().get_mouse_position().y', '', '\tfunc ask(question: String) -> String:', '\t\t# TODO: 换成 LineEdit / 对话框收集输入；这里先用 print 占位', '\t\tprint("[询问] ", question)', '\t\treturn ""', '', '\tfunc touching(_name: String) -> bool:', '\t\treturn false', '', '\tfunc distance_to(_name: String) -> float:', '\t\treturn 0.0', '', '\tfunc current_time_part(part: String) -> float:', '\t\tvar d = Time.get_datetime_dict_from_system()', '\t\tmatch part:', '\t\t\t"YEAR": return float(d.year)', '\t\t\t"MONTH": return float(d.month)', '\t\t\t"DATE": return float(d.day)', '\t\t\t"DAYOFWEEK": return float(d.weekday - 1)', '\t\t\t"HOUR": return float(d.hour)', '\t\t\t"MINUTE": return float(d.minute)', '\t\t\t"SECOND": return float(d.second)', '\t\treturn 0.0', '', '\tfunc broadcast(msg_name: String) -> void:', '\t\t# 在根节点统一分发：见下方 _fw_broadcast', '\t\tvar root = get_tree().current_scene', '\t\tif root and root.has_method("_fw_broadcast"):', '\t\t\troot._fw_broadcast(msg_name)', '', '\tfunc _on_flag() -> void:', '\t\tpass', '', '\tfunc _on_clone_start() -> void:', '\t\tpass', '', '\t# 比较：能当数字比就按数字比，否则按文字比（和 Scratch 一致）', '\tfunc _cmp(a, b) -> int:', '\t\tvar sa := str(a)', '\t\tvar sb := str(b)', '\t\tif sa.is_valid_float() and sb.is_valid_float():', '\t\t\tif float(sa) < float(sb): return -1', '\t\t\tif float(sa) > float(sb): return 1', '\t\t\treturn 0', '\t\tif sa < sb: return -1', '\t\tif sa > sb: return 1', '\t\treturn 0', '', '\tfunc _gt(a, b) -> bool:', '\t\treturn _cmp(a, b) > 0', '', '\tfunc _lt(a, b) -> bool:', '\t\treturn _cmp(a, b) < 0', '', '\tfunc _eq(a, b) -> bool:', '\t\treturn _cmp(a, b) == 0'];
const gdExpr = (node, type) => {
  if (!node) return '0';
  if (node.kind === 'lit') {
    const t = String(node.text);
    if (isNumType(type)) return numOr(t, 0);
    if (isNumeric(t)) return String(Number(t));
    return gdString(t);
  }
  const spec = SPEC_BY_OP[node.op] || {
    inputs: {}
  };
  const arg = n => gdExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
  const fld = n => fieldOf(node, n);
  switch (node.op) {
    case 'motion_xposition':
      return 'x';
    case 'motion_yposition':
      return 'y';
    case 'motion_direction':
      return 'direction';
    case 'looks_size':
      return 'size_percent';
    case 'sensing_mousex':
      return 'mouse_x()';
    case 'sensing_mousey':
      return 'mouse_y()';
    case 'sensing_mousedown':
      return 'mouse_down()';
    case 'sensing_timer':
      return 'timer()';
    case 'sensing_answer':
      return 'answer';
    case 'sensing_username':
      return '"player"';
    case 'sensing_dayssince2000':
      return '(Time.get_unix_time_from_system() - 946684800.0) / 86400.0';
    case 'sensing_current':
      return `current_time_part(${gdString(String(fld('CURRENTMENU')).toUpperCase())})`;
    case 'sensing_keypressed':
      return `key_pressed(${gdString(arg('KEY_OPTION'))})`;
    case 'sensing_touchingobject':
      return `touching(${gdString(String(arg('TOUCHINGOBJECTMENU')).replace(/^"|"$/g, ''))})`;
    case 'sensing_touchingcolor':
      return 'false';
    case 'sensing_coloristouchingcolor':
      return 'false';
    case 'sensing_distanceto':
      return `distance_to(${gdString(String(arg('DISTANCETO')).replace(/^"|"$/g, ''))})`;
    case 'operator_add':
      return `(${arg('NUM1')} + ${arg('NUM2')})`;
    case 'operator_subtract':
      return `(${arg('NUM1')} - ${arg('NUM2')})`;
    case 'operator_multiply':
      return `(${arg('NUM1')} * ${arg('NUM2')})`;
    case 'operator_divide':
      return `(${arg('NUM1')} / float(${arg('NUM2')}))`;
    case 'operator_mod':
      return `fmod(${arg('NUM1')}, ${arg('NUM2')})`;
    case 'operator_round':
      return `round(${arg('NUM')})`;
    case 'operator_random':
      return `randf_range(${arg('FROM')}, ${arg('TO')})`;
    case 'operator_mathop':
      {
        const op = String(fld('OPERATOR')).toLowerCase();
        const v = arg('NUM');
        const map = {
          abs: `abs(${v})`,
          floor: `floor(${v})`,
          ceiling: `ceil(${v})`,
          sqrt: `sqrt(${v})`,
          sin: `sin(deg_to_rad(${v}))`,
          cos: `cos(deg_to_rad(${v}))`,
          tan: `tan(deg_to_rad(${v}))`,
          asin: `rad_to_deg(asin(${v}))`,
          acos: `rad_to_deg(acos(${v}))`,
          atan: `rad_to_deg(atan(${v}))`,
          ln: `log(${v})`,
          log: `(log(${v}) / log(10.0))`,
          'e ^': `exp(${v})`,
          '10 ^': `pow(10.0, ${v})`
        };
        return map[op] || '0';
      }
    case 'operator_gt':
      return `_gt(${arg('OPERAND1')}, ${arg('OPERAND2')})`;
    case 'operator_lt':
      return `_lt(${arg('OPERAND1')}, ${arg('OPERAND2')})`;
    case 'operator_equals':
      return `_eq(${arg('OPERAND1')}, ${arg('OPERAND2')})`;
    case 'operator_and':
      return `(${arg('OPERAND1')} and ${arg('OPERAND2')})`;
    case 'operator_or':
      return `(${arg('OPERAND1')} or ${arg('OPERAND2')})`;
    case 'operator_not':
      return `(not ${arg('OPERAND')})`;
    case 'operator_join':
      return `(str(${arg('STRING1')}) + str(${arg('STRING2')}))`;
    case 'operator_letter_of':
      return `str(${arg('STRING')}).substr(int(${arg('LETTER')}) - 1, 1)`;
    case 'operator_length':
      return `str(${arg('STRING')}).length()`;
    case 'operator_contains':
      return `(str(${arg('STRING2')}) in str(${arg('STRING1')}))`;
    case 'data_variable':
      return `variables.get(${gdString(fld('VARIABLE'))}, 0)`;
    case 'data_listcontents':
      return `lists.get(${gdString(fld('LIST'))}, [])`;
    case 'data_itemoflist':
      return `lists.get(${gdString(fld('LIST'))}, [])[int(${arg('INDEX')}) - 1]`;
    case 'data_lengthoflist':
      return `lists.get(${gdString(fld('LIST'))}, []).size()`;
    case 'data_itemnumoflist':
      return `(lists.get(${gdString(fld('LIST'))}, []).find(${arg('ITEM')}) + 1)`;
    case 'data_listcontainsitem':
      return `lists.get(${gdString(fld('LIST'))}, []).has(${arg('ITEM')})`;
    default:
      return `/* 未支持的值积木 ${node.op} */ 0`;
  }
};
const gdBody = (nodes, indent) => {
  const out = [];
  (nodes || []).forEach(node => {
    gdStmt(node, indent, out);
  });
  if (!out.length) out.push(`${indent}pass`);
  return out;
};
const gdCond = node => gdExpr(node, 'bool');
const gdStmt = (node, ind, out) => {
  const spec = SPEC_BY_OP[node.op] || {
    inputs: {}
  };
  const arg = n => gdExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
  const fld = n => fieldOf(node, n);
  switch (node.op) {
    case 'motion_movesteps':
      out.push(`${ind}move_steps(${arg('STEPS')})`);
      break;
    case 'motion_turnright':
      out.push(`${ind}turn_right(${arg('DEGREES')})`);
      break;
    case 'motion_turnleft':
      out.push(`${ind}turn_left(${arg('DEGREES')})`);
      break;
    case 'motion_gotoxy':
      out.push(`${ind}go_to(${arg('X')}, ${arg('Y')})`);
      break;
    case 'motion_glidesecstoxy':
      out.push(`${ind}await glide_to(${arg('SECS')}, ${arg('X')}, ${arg('Y')})`);
      break;
    case 'motion_changexby':
      out.push(`${ind}go_to(x + ${arg('DX')}, y)`);
      break;
    case 'motion_setx':
      out.push(`${ind}go_to(${arg('X')}, y)`);
      break;
    case 'motion_changeyby':
      out.push(`${ind}go_to(x, y + ${arg('DY')})`);
      break;
    case 'motion_sety':
      out.push(`${ind}go_to(x, ${arg('Y')})`);
      break;
    case 'motion_pointindirection':
      out.push(`${ind}point_in_direction(${arg('DIRECTION')})`);
      break;
    case 'motion_pointtowards':
      out.push(`${ind}point_towards(${gdString(String(arg('TOWARDS')).replace(/^"|"$/g, ''))})`);
      break;
    case 'motion_ifonedgebounce':
      out.push(`${ind}if_on_edge_bounce()`);
      break;
    case 'motion_setrotationstyle':
      out.push(`${ind}# 旋转方式：${fld('STYLE')}`);
      break;
    case 'looks_say':
      out.push(`${ind}say(${arg('MESSAGE')})`);
      break;
    case 'looks_sayforsecs':
      out.push(`${ind}await say_for_secs(${arg('MESSAGE')}, ${arg('SECS')})`);
      break;
    case 'looks_think':
      out.push(`${ind}say(${arg('MESSAGE')})  # 思考`);
      break;
    case 'looks_thinkforsecs':
      out.push(`${ind}await say_for_secs(${arg('MESSAGE')}, ${arg('SECS')})  # 思考`);
      break;
    case 'looks_show':
      out.push(`${ind}show_sprite()`);
      break;
    case 'looks_hide':
      out.push(`${ind}hide_sprite()`);
      break;
    case 'looks_switchcostumeto':
      out.push(`${ind}costume = str(${arg('COSTUME')})  # 换成造型`);
      break;
    case 'looks_nextcostume':
      out.push(`${ind}# 下一个造型（需要在场景里维护造型列表）`);
      break;
    case 'looks_switchbackdropto':
      out.push(`${ind}backdrop = str(${arg('BACKDROP')})  # 换成背景`);
      break;
    case 'looks_nextbackdrop':
      out.push(`${ind}# 下一个背景`);
      break;
    case 'looks_changesizeby':
      out.push(`${ind}change_size(${arg('CHANGE')})`);
      break;
    case 'looks_setsizeto':
      out.push(`${ind}set_size(${arg('SIZE')})`);
      break;
    case 'looks_changeeffectby':
      out.push(`${ind}change_effect(${gdString(fld('EFFECT'))}, ${arg('CHANGE')})`);
      break;
    case 'looks_seteffectto':
      out.push(`${ind}set_effect(${gdString(fld('EFFECT'))}, ${arg('VALUE')})`);
      break;
    case 'looks_cleargraphiceffects':
      out.push(`${ind}clear_effects()`);
      break;
    case 'looks_gotofrontback':
      out.push(`${ind}move_child(self, 0 if ${gdString(fld('FRONT_BACK'))} == "front" else get_parent().get_child_count() - 1)  # 移到${fld('FRONT_BACK') === 'front' ? '最前' : '最后'}`);
      break;
    case 'looks_goforwardbackwardlayers':
      out.push(`${ind}# 移动图层 ${fld('FORWARD_BACKWARD')} ${arg('NUM')} 层（用 move_child 实现）`);
      break;
    case 'sound_play':
      out.push(`${ind}play_sound(${gdString(String(arg('SOUND')).replace(/^"|"$/g, ''))})`);
      break;
    case 'sound_playuntildone':
      out.push(`${ind}await play_sound_until_done(${gdString(String(arg('SOUND')).replace(/^"|"$/g, ''))})`);
      break;
    case 'sound_stopallsounds':
      out.push(`${ind}stop_all_sounds()`);
      break;
    case 'sound_changevolumeby':
      out.push(`${ind}volume = clampi(volume + int(${arg('VOLUME')}), 0, 100)`);
      break;
    case 'sound_setvolumeto':
      out.push(`${ind}volume = clampi(int(${arg('VOLUME')}), 0, 100)`);
      break;
    case 'control_wait':
      out.push(`${ind}await wait_secs(${arg('DURATION')})`);
      break;
    case 'control_wait_until':
      out.push(`${ind}await wait_until(func() -> bool: return ${gdCond(node.inputs.CONDITION)})`);
      break;
    case 'control_repeat':
      out.push(`${ind}for _i in range(int(${arg('TIMES')})):`);
      out.push(...gdBody(node.sub, `${ind}\t`));
      break;
    case 'control_forever':
      out.push(`${ind}while true:`);
      out.push(...gdBody(node.sub, `${ind}\t`));
      break;
    case 'control_repeat_until':
      out.push(`${ind}while not (${gdCond(node.inputs.CONDITION)}):`);
      out.push(...gdBody(node.sub, `${ind}\t`));
      break;
    case 'control_if':
      out.push(`${ind}if ${gdCond(node.inputs.CONDITION)}:`);
      out.push(...gdBody(node.sub, `${ind}\t`));
      if (node.hasElse) {
        out.push(`${ind}else:`);
        out.push(...gdBody(node.sub2, `${ind}\t`));
      }
      break;
    case 'control_stop':
      if (String(fld('STOP_OPTION')) === 'this script') out.push(`${ind}return`);else out.push(`${ind}get_tree().quit()  # 停止[${fld('STOP_OPTION')}]`);
      break;
    case 'control_create_clone_of':
      out.push(`${ind}# 克隆 ${String(arg('CLONE_OPTION')).replace(/^"|"$/g, '')}：用 new() 再 add_child 即可，见文档`);
      break;
    case 'control_delete_this_clone':
      out.push(`${ind}queue_free()`);
      break;
    case 'event_broadcast':
      out.push(`${ind}broadcast(${gdString(String(arg('BROADCAST_INPUT')).replace(/^"|"$/g, ''))})`);
      break;
    case 'event_broadcastandwait':
      out.push(`${ind}broadcast(${gdString(String(arg('BROADCAST_INPUT')).replace(/^"|"$/g, ''))})  # 并等待：需要时改成 await`);
      break;
    case 'data_setvariableto':
      out.push(`${ind}variables[${gdString(fld('VARIABLE'))}] = ${arg('VALUE')}`);
      break;
    case 'data_changevariableby':
      out.push(`${ind}variables[${gdString(fld('VARIABLE'))}] = float(variables.get(${gdString(fld('VARIABLE'))}, 0)) + ${arg('VALUE')}`);
      break;
    case 'data_showvariable':
    case 'data_hidevariable':
      out.push(`${ind}# ${node.op === 'data_showvariable' ? '显示' : '隐藏'}变量 [${fld('VARIABLE')}]`);
      break;
    case 'data_addtolist':
      out.push(`${ind}if not lists.has(${gdString(fld('LIST'))}): lists[${gdString(fld('LIST'))}] = []`);
      out.push(`${ind}lists[${gdString(fld('LIST'))}].append(${arg('ITEM')})`);
      break;
    case 'data_deleteoflist':
      out.push(`${ind}var _l = lists.get(${gdString(fld('LIST'))}, []); if int(${arg('INDEX')}) >= 1 and int(${arg('INDEX')}) <= _l.size(): _l.remove_at(int(${arg('INDEX')}) - 1)`);
      break;
    case 'data_deletealloflist':
      out.push(`${ind}lists[${gdString(fld('LIST'))}] = []`);
      break;
    case 'data_insertatlist':
      out.push(`${ind}if not lists.has(${gdString(fld('LIST'))}): lists[${gdString(fld('LIST'))}] = []`);
      out.push(`${ind}lists[${gdString(fld('LIST'))}].insert(int(${arg('INDEX')}) - 1, ${arg('ITEM')})`);
      break;
    case 'data_replaceitemoflist':
      out.push(`${ind}lists[${gdString(fld('LIST'))}][int(${arg('INDEX')}) - 1] = ${arg('ITEM')}`);
      break;
    case 'data_showlist':
    case 'data_hidelist':
      out.push(`${ind}# ${node.op === 'data_showlist' ? '显示' : '隐藏'}列表 [${fld('LIST')}]`);
      break;
    case 'sensing_askandwait':
      out.push(`${ind}answer = await ask(str(${arg('QUESTION')}))`);
      break;
    case 'sensing_resettimer':
      out.push(`${ind}reset_timer()`);
      break;
    case 'sensing_setdragmode':
      out.push(`${ind}# 拖动模式：${fld('DRAG_MODE')}`);
      break;
    default:
      out.push(`${ind}pass  # 未支持的积木：${node.op}`);
  }
};
const gdFunction = (nodes, fnName, ind, out, comment) => {
  if (comment) out.push(`${ind}# ${comment}`);
  out.push(`${ind}func ${fnName}() -> void:`);
  const body = gdBody(nodes, `${ind}\t`);
  out.push(...body);
  out.push('');
};
const gdKeyConst = opt => {
  const k = String(opt).toLowerCase();
  const special = {
    'space': 'KEY_SPACE',
    'up arrow': 'KEY_UP',
    'down arrow': 'KEY_DOWN',
    'right arrow': 'KEY_RIGHT',
    'left arrow': 'KEY_LEFT',
    'enter': 'KEY_ENTER'
  };
  if (special[k]) return special[k];
  if (/^[a-z]$/.test(k)) return `KEY_${k.toUpperCase()}`;
  if (/^[0-9]$/.test(k)) return `KEY_${k}`;
  return null;
};
const gdScriptPart = (tree, ind, out) => {
  const flat = [];
  tree.forEach(chain => chain.forEach(n => flat.push(n)));
  // 帽子 → 函数
  const funcs = [];
  let cur = null;
  const stray = [];
  const keyNames = [];
  const msgNames = [];
  let strayCount = 0;
  flat.forEach(node => {
    if (node.kind === 'hat') {
      cur = {
        hat: node,
        body: []
      };
      funcs.push(cur);
    } else if (cur) {
      cur.body.push(node);
    } else {
      stray.push(node);
    }
  });
  funcs.forEach(f => {
    const op = f.hat.op;
    const fld = n => fieldOf(f.hat, n);
    if (op === 'event_whenflagclicked') {
      gdFunction(f.body, '_on_flag', ind, out, '当绿旗被点击');
    } else if (op === 'event_whenkeypressed') {
      keyNames.push(String(fld('KEY_OPTION')));
      gdFunction(f.body, `_on_key_${keyNames.length}`, ind, out, `当按下 [${fld('KEY_OPTION')}] 键`);
    } else if (op === 'event_whenthisspriteclicked') {
      gdFunction(f.body, '_on_sprite_clicked', ind, out, '当角色被点击（给角色加 Area2D 并连接 input_event 后调用）');
    } else if (op === 'event_whenbroadcastreceived') {
      msgNames.push(String(fld('BROADCAST_OPTION')));
      gdFunction(f.body, `_on_recv_${msgNames.length}`, ind, out, `当接收到 [${fld('BROADCAST_OPTION')}]`);
    } else if (op === 'control_start_as_clone') {
      gdFunction(f.body, '_on_clone_start', ind, out, '当作为克隆体启动时（生成克隆体时调用）');
    } else {
      strayCount++;
      gdFunction(f.body, `_on_event_${strayCount}`, ind, out, `事件积木：${op}（${fld('KEY_OPTION') || fld('BROADCAST_OPTION') || ''}）`);
    }
  });
  if (stray.length) {
    out.push(`${ind}# 没有帽子积木的散积木：`);
    out.push(...gdBody(stray, ind));
    out.push('');
  }
  // 按键派发
  const anyKeyIdx = keyNames.findIndex(k => String(k).toLowerCase() === 'any');
  const keyCases = [];
  keyNames.forEach((k, i) => {
    const c = gdKeyConst(k);
    if (c) keyCases.push(`${ind}\t\t\t${c}: _on_key_${i + 1}()`);
  });
  if (keyCases.length || anyKeyIdx !== -1) {
    out.push(`${ind}# 按键派发`);
    out.push(`${ind}func _unhandled_input(event: InputEvent) -> void:`);
    out.push(`${ind}\tif event is InputEventKey and event.pressed and not event.echo:`);
    if (keyCases.length) {
      out.push(`${ind}\t\tmatch event.keycode:`);
      out.push(...keyCases);
      if (anyKeyIdx !== -1) out.push(`${ind}\t\t\t_: _on_key_${anyKeyIdx + 1}()`);
    } else {
      out.push(`${ind}\t\t_on_key_${anyKeyIdx + 1}()`);
    }
    out.push('');
  }
  // 广播派发
  if (msgNames.length) {
    out.push(`${ind}func _fw_dispatch(msg_name: String) -> void:`);
    out.push(`${ind}\tmatch msg_name:`);
    msgNames.forEach((m, i) => out.push(`${ind}\t\t${gdString(m)}: _on_recv_${i + 1}()`));
    out.push(`${ind}\t\t_: pass`);
    out.push('');
  }
};
const generateGdscript = project => {
  const sprites = project.filter(t => !t.isStage);
  const out = [];
  out.push('# 由 FloorWarp Ztodo 自动生成 · GDScript（Godot 4）');
  out.push('# 用法：新建 Node2D 场景，把本文件作为脚本挂到根节点，运行即可。');
  out.push('# 坐标：Scratch 舞台 480x360，原点在中心；脚本里已自动换算成屏幕坐标。');
  out.push('');
  out.push('extends Node2D');
  out.push('');
  out.push(...gdRuntime);
  out.push('');
  if (!sprites.length) {
    out.push('# 项目里没有可转换的角色');
  } else {
    sprites.forEach((t, i) => {
      const cls = `Sprite${i + 1}`;
      out.push(`# ---------- 角色：${t.name} → ${cls} ----------`);
      out.push(`class ${cls} extends FwSprite:`);
      out.push('\tfunc _init() -> void:');
      out.push(`\t\tname = ${gdString(asciiIdent(t.name, cls))}`);
      out.push('');
      if (!t.tree.length) {
        out.push('\t# （这个角色还没有脚本）');
        out.push('');
      } else {
        gdScriptPart(t.tree, '\t', out);
      }
      out.push('\tfunc _ready() -> void:');
      out.push('\t\t_timer_start = Time.get_ticks_msec()');
      out.push('\t\t_sync_transform()');
      out.push('\t\t_on_flag()');
      out.push('');
    });
    out.push('func _ready() -> void:');
    out.push('\tfor s in [');
    sprites.forEach((t, i) => out.push(`\t\tSprite${i + 1}.new(),`));
    out.push('\t]:');
    out.push('\t\tadd_child(s)');
    out.push('');
    out.push('func _fw_broadcast(msg_name: String) -> void:');
    out.push('\tfor s in get_children():');
    out.push('\t\tif s.has_method("_fw_dispatch"):');
    out.push('\t\t\ts.call("_fw_dispatch", msg_name)');
  }
  return out.join('\n') + '\n';
};

/* ------------------------------------------------------------------ */
/* pygame（Python 3）                                                   */
/* ------------------------------------------------------------------ */

const pyString = s => JSON.stringify(String(s));
const pyRuntime = ['class FwSprite:', '    def __init__(self, app, name):', '        self.app = app', '        self.name = name', '        self.x = 0.0', '        self.y = 0.0', '        self.direction = 90.0', '        self.size = 100.0', '        self.visible = True', '        self.vars = {}', '        self.lists = {}', '        self.answer = ""', '        self.costume = ""', '        self.volume = 100', '        self._timer = time.time()', '        self._keys = {}', '        self._broadcasts = {}', '', '    # ---- 运行时----', '    def move_steps(self, steps):', '        self.x += steps * math.cos(math.radians(self.direction))', '        self.y += steps * math.sin(math.radians(self.direction))', '', '    def turn_right(self, deg):', '        self.direction = (self.direction - deg + 180) % 360 - 180', '', '    def turn_left(self, deg):', '        self.direction = (self.direction + deg + 180) % 360 - 180', '', '    def go_to(self, nx, ny):', '        self.x = float(nx)', '        self.y = float(ny)', '', '    def glide_to(self, secs, nx, ny):', '        time.sleep(max(float(secs), 0.0))', '        self.go_to(nx, ny)', '', '    def point_in_direction(self, deg):', '        self.direction = (float(deg) + 180) % 360 - 180', '', '    def if_on_edge_bounce(self):', '        if self.x > 240: self.x = 240; self.direction = 180 - self.direction', '        elif self.x < -240: self.x = -240; self.direction = 180 - self.direction', '        if self.y > 180: self.y = 180; self.direction = -self.direction', '        elif self.y < -180: self.y = -180; self.direction = -self.direction', '', '    def say(self, msg):', '        print("[%s] %s" % (self.name, msg))', '', '    def say_for_secs(self, msg, secs):', '        self.say(msg)', '        time.sleep(max(float(secs), 0.0))', '', '    def timer(self):', '        return time.time() - self._timer', '', '    def reset_timer(self):', '        self._timer = time.time()', '', '    def key_pressed(self, code):', '        return self.app.keys.get(str(code).lower(), False)', '', '    def mouse_down(self):', '        return self.app.mouse_down', '', '    def mouse_x(self):', '        return self.app.mouse[0] - SCREEN_W / 2', '', '    def mouse_y(self):', '        return SCREEN_H / 2 - self.app.mouse[1]', '', '    def ask(self, question):', '        print("[询问] %s" % question)', '        return ""', '', '    def current_time_part(self, part):', '        t = time.localtime()', '        return {', '            "YEAR": t.tm_year, "MONTH": t.tm_mon, "DATE": t.tm_mday,', '            "DAYOFWEEK": (t.tm_wday + 1) % 7, "HOUR": t.tm_hour,', '            "MINUTE": t.tm_min, "SECOND": t.tm_sec', '        }.get(str(part).upper(), 0)', '', '    def broadcast(self, msg):', '        self.app.broadcast(msg)', '', '    def screen_pos(self):', '        return (SCREEN_W / 2 + self.x, SCREEN_H / 2 - self.y)', '', '    def start(self):', '        fn = getattr(self, "on_flag", None)', '        if fn:', '            threading.Thread(target=fn, daemon=True).start()', '', '    def on_key(self, key):', '        fn = self._keys.get(key)', '        if fn:', '            threading.Thread(target=fn, daemon=True).start()', '', '    def on_broadcast(self, msg):', '        fn = self._broadcasts.get(msg)', '        if fn:', '            threading.Thread(target=fn, daemon=True).start()', '', '', 'class FwApp:', '    def __init__(self, screen):', '        self.screen = screen', '        self.sprites = []', '        self.running = True', '        self.keys = {}', '        self.mouse = (0, 0)', '        self.mouse_down = False', '', '    def add(self, sprite):', '        self.sprites.append(sprite)', '', '    def start_all(self):', '        for s in self.sprites:', '            s.start()', '', '    def stop_all(self):', '        self.running = False', '', '    def broadcast(self, msg):', '        for s in self.sprites:', '            s.on_broadcast(msg)', '', '    def handle_event(self, event):', '        if event.type == pygame.KEYDOWN:', '            key = pygame.key.name(event.key)', '            self.keys[key] = True', '            for s in self.sprites:', '                s.on_key(key)', '        elif event.type == pygame.KEYUP:', '            self.keys[pygame.key.name(event.key)] = False', '        elif event.type == pygame.MOUSEMOTION:', '            self.mouse = event.pos', '        elif event.type == pygame.MOUSEBUTTONDOWN:', '            self.mouse = event.pos', '            self.mouse_down = True', '        elif event.type == pygame.MOUSEBUTTONUP:', '            self.mouse_down = False', '', '    def draw(self):', '        self.screen.fill((255, 255, 255))', '        for s in self.sprites:', '            if not s.visible:', '                continue', '            px, py = s.screen_pos()', '            r = max(4, int(20 * s.size / 100))', '            pygame.draw.circle(self.screen, s.color, (int(px), int(py)), r)', ''];
const pyRuntimeTail = ['', 'def main():', '    pygame.init()', '    screen = pygame.display.set_mode((SCREEN_W, SCREEN_H))', '    pygame.display.set_caption("FloorWarp · Ztodo")', '    clock = pygame.time.Clock()', '    app = FwApp(screen)', '    build_sprites(app)', '    app.start_all()', '    while app.running:', '        for event in pygame.event.get():', '            if event.type == pygame.QUIT:', '                app.running = False', '            else:', '                app.handle_event(event)', '        app.draw()', '        pygame.display.flip()', '        clock.tick(60)', '    pygame.quit()', '', '', 'if __name__ == "__main__":', '    main()'];
const pyExpr = (node, type) => {
  if (!node) return '0';
  if (node.kind === 'lit') {
    const t = String(node.text);
    if (isNumType(type)) return numOr(t, 0);
    if (isNumeric(t)) return String(Number(t));
    return pyString(t);
  }
  const spec = SPEC_BY_OP[node.op] || {
    inputs: {}
  };
  const arg = n => pyExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
  const fld = n => fieldOf(node, n);
  const unq = v => String(v).replace(/^"|"$/g, '');
  switch (node.op) {
    case 'motion_xposition':
      return 'self.x';
    case 'motion_yposition':
      return 'self.y';
    case 'motion_direction':
      return 'self.direction';
    case 'looks_size':
      return 'self.size';
    case 'sensing_mousex':
      return 'self.mouse_x()';
    case 'sensing_mousey':
      return 'self.mouse_y()';
    case 'sensing_mousedown':
      return 'self.mouse_down()';
    case 'sensing_timer':
      return 'self.timer()';
    case 'sensing_answer':
      return 'self.answer';
    case 'sensing_username':
      return '"player"';
    case 'sensing_dayssince2000':
      return '(time.time() - 946684800) / 86400';
    case 'sensing_current':
      return `self.current_time_part(${pyString(String(fld('CURRENTMENU')).toUpperCase())})`;
    case 'sensing_keypressed':
      return `self.key_pressed(${pyString(unq(arg('KEY_OPTION')))})`;
    case 'operator_add':
      return `(${arg('NUM1')} + ${arg('NUM2')})`;
    case 'operator_subtract':
      return `(${arg('NUM1')} - ${arg('NUM2')})`;
    case 'operator_multiply':
      return `(${arg('NUM1')} * ${arg('NUM2')})`;
    case 'operator_divide':
      return `(${arg('NUM1')} / ${arg('NUM2')})`;
    case 'operator_mod':
      return `(${arg('NUM1')} % ${arg('NUM2')})`;
    case 'operator_round':
      return `round(${arg('NUM')})`;
    case 'operator_random':
      return `random.uniform(${arg('FROM')}, ${arg('TO')})`;
    case 'operator_mathop':
      {
        const op = String(fld('OPERATOR')).toLowerCase();
        const v = arg('NUM');
        const map = {
          abs: `abs(${v})`,
          floor: `math.floor(${v})`,
          ceiling: `math.ceil(${v})`,
          sqrt: `math.sqrt(${v})`,
          sin: `math.sin(math.radians(${v}))`,
          cos: `math.cos(math.radians(${v}))`,
          tan: `math.tan(math.radians(${v}))`,
          asin: `math.degrees(math.asin(${v}))`,
          acos: `math.degrees(math.acos(${v}))`,
          atan: `math.degrees(math.atan(${v}))`,
          ln: `math.log(${v})`,
          log: `math.log10(${v})`,
          'e ^': `math.exp(${v})`,
          '10 ^': `(10 ** ${v})`
        };
        return map[op] || '0';
      }
    case 'operator_gt':
      return `(fw_cmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) > 0)`;
    case 'operator_lt':
      return `(fw_cmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) < 0)`;
    case 'operator_equals':
      return `(fw_cmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) == 0)`;
    case 'operator_and':
      return `(${arg('OPERAND1')} and ${arg('OPERAND2')})`;
    case 'operator_or':
      return `(${arg('OPERAND1')} or ${arg('OPERAND2')})`;
    case 'operator_not':
      return `(not ${arg('OPERAND')})`;
    case 'operator_join':
      return `(str(${arg('STRING1')}) + str(${arg('STRING2')}))`;
    case 'operator_letter_of':
      return `str(${arg('STRING')})[int(${arg('LETTER')}) - 1]`;
    case 'operator_length':
      return `len(str(${arg('STRING')}))`;
    case 'operator_contains':
      return `(str(${arg('STRING2')}) in str(${arg('STRING1')}))`;
    case 'data_variable':
      return `self.vars.get(${pyString(fld('VARIABLE'))}, 0)`;
    case 'data_listcontents':
      return `self.lists.get(${pyString(fld('LIST'))}, [])`;
    case 'data_itemoflist':
      return `self.lists.get(${pyString(fld('LIST'))}, [])[int(${arg('INDEX')}) - 1]`;
    case 'data_lengthoflist':
      return `len(self.lists.get(${pyString(fld('LIST'))}, []))`;
    case 'data_itemnumoflist':
      return `(self.lists.get(${pyString(fld('LIST'))}, []).index(${arg('ITEM')}) + 1 if ${arg('ITEM')} in self.lists.get(${pyString(fld('LIST'))}, []) else 0)`;
    case 'data_listcontainsitem':
      return `(${arg('ITEM')} in self.lists.get(${pyString(fld('LIST'))}, []))`;
    default:
      return `0  # 未支持的值积木 ${node.op}`;
  }
};
const pyBody = (nodes, indent) => {
  const out = [];
  (nodes || []).forEach(node => pyStmt(node, indent, out));
  if (!out.length) out.push(`${indent}pass`);
  return out;
};
const pyStmt = (node, ind, out) => {
  const spec = SPEC_BY_OP[node.op] || {
    inputs: {}
  };
  const arg = n => pyExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
  const fld = n => fieldOf(node, n);
  const unq = v => String(v).replace(/^"|"$/g, '');
  switch (node.op) {
    case 'motion_movesteps':
      out.push(`${ind}self.move_steps(${arg('STEPS')})`);
      break;
    case 'motion_turnright':
      out.push(`${ind}self.turn_right(${arg('DEGREES')})`);
      break;
    case 'motion_turnleft':
      out.push(`${ind}self.turn_left(${arg('DEGREES')})`);
      break;
    case 'motion_gotoxy':
      out.push(`${ind}self.go_to(${arg('X')}, ${arg('Y')})`);
      break;
    case 'motion_glidesecstoxy':
      out.push(`${ind}self.glide_to(${arg('SECS')}, ${arg('X')}, ${arg('Y')})`);
      break;
    case 'motion_changexby':
      out.push(`${ind}self.go_to(self.x + ${arg('DX')}, self.y)`);
      break;
    case 'motion_setx':
      out.push(`${ind}self.go_to(${arg('X')}, self.y)`);
      break;
    case 'motion_changeyby':
      out.push(`${ind}self.go_to(self.x, self.y + ${arg('DY')})`);
      break;
    case 'motion_sety':
      out.push(`${ind}self.go_to(self.x, ${arg('Y')})`);
      break;
    case 'motion_pointindirection':
      out.push(`${ind}self.point_in_direction(${arg('DIRECTION')})`);
      break;
    case 'motion_pointtowards':
      out.push(`${ind}pass  # 面向 ${unq(arg('TOWARDS'))}`);
      break;
    case 'motion_ifonedgebounce':
      out.push(`${ind}self.if_on_edge_bounce()`);
      break;
    case 'motion_setrotationstyle':
      out.push(`${ind}pass  # 旋转方式：${fld('STYLE')}`);
      break;
    case 'looks_say':
      out.push(`${ind}self.say(${arg('MESSAGE')})`);
      break;
    case 'looks_sayforsecs':
      out.push(`${ind}self.say_for_secs(${arg('MESSAGE')}, ${arg('SECS')})`);
      break;
    case 'looks_think':
      out.push(`${ind}self.say(${arg('MESSAGE')})  # 思考`);
      break;
    case 'looks_thinkforsecs':
      out.push(`${ind}self.say_for_secs(${arg('MESSAGE')}, ${arg('SECS')})  # 思考`);
      break;
    case 'looks_show':
      out.push(`${ind}self.visible = True`);
      break;
    case 'looks_hide':
      out.push(`${ind}self.visible = False`);
      break;
    case 'looks_switchcostumeto':
      out.push(`${ind}self.costume = str(${arg('COSTUME')})`);
      break;
    case 'looks_nextcostume':
      out.push(`${ind}pass  # 下一个造型`);
      break;
    case 'looks_switchbackdropto':
      out.push(`${ind}pass  # 换成背景 ${unq(arg('BACKDROP'))}`);
      break;
    case 'looks_nextbackdrop':
      out.push(`${ind}pass  # 下一个背景`);
      break;
    case 'looks_changesizeby':
      out.push(`${ind}self.size += ${arg('CHANGE')}`);
      break;
    case 'looks_setsizeto':
      out.push(`${ind}self.size = ${arg('SIZE')}`);
      break;
    case 'looks_changeeffectby':
      out.push(`${ind}pass  # 特效 ${fld('EFFECT')} += ${arg('CHANGE')}`);
      break;
    case 'looks_seteffectto':
      out.push(`${ind}pass  # 特效 ${fld('EFFECT')} = ${arg('VALUE')}`);
      break;
    case 'looks_cleargraphiceffects':
      out.push(`${ind}pass  # 清除图形特效`);
      break;
    case 'looks_gotofrontback':
      out.push(`${ind}pass  # 移到${fld('FRONT_BACK') === 'front' ? '最前' : '最后'}`);
      break;
    case 'looks_goforwardbackwardlayers':
      out.push(`${ind}pass  # 图层 ${fld('FORWARD_BACKWARD')} ${arg('NUM')}`);
      break;
    case 'sound_play':
      out.push(`${ind}print("[音效] ${unq(arg('SOUND'))}")`);
      break;
    case 'sound_playuntildone':
      out.push(`${ind}print("[音效] ${unq(arg('SOUND'))}"); time.sleep(0.5)`);
      break;
    case 'sound_stopallsounds':
      out.push(`${ind}pass  # 停止所有声音`);
      break;
    case 'sound_changevolumeby':
      out.push(`${ind}self.volume = max(0, min(100, self.volume + int(${arg('VOLUME')})))`);
      break;
    case 'sound_setvolumeto':
      out.push(`${ind}self.volume = max(0, min(100, int(${arg('VOLUME')})))`);
      break;
    case 'control_wait':
      out.push(`${ind}time.sleep(max(float(${arg('DURATION')}), 0.0))`);
      break;
    case 'control_wait_until':
      out.push(`${ind}while not (${pyExpr(node.inputs.CONDITION, 'bool')}):`);
      out.push(`${ind}    time.sleep(0.01)`);
      break;
    case 'control_repeat':
      out.push(`${ind}for _i in range(int(${arg('TIMES')})):`);
      out.push(...pyBody(node.sub, `${ind}    `));
      break;
    case 'control_forever':
      out.push(`${ind}while self.app.running:`);
      out.push(...pyBody(node.sub, `${ind}    `));
      break;
    case 'control_repeat_until':
      out.push(`${ind}while self.app.running and not (${pyExpr(node.inputs.CONDITION, 'bool')}):`);
      out.push(...pyBody(node.sub, `${ind}    `));
      break;
    case 'control_if':
      out.push(`${ind}if ${pyExpr(node.inputs.CONDITION, 'bool')}:`);
      out.push(...pyBody(node.sub, `${ind}    `));
      if (node.hasElse) {
        out.push(`${ind}else:`);
        out.push(...pyBody(node.sub2, `${ind}    `));
      }
      break;
    case 'control_stop':
      if (String(fld('STOP_OPTION')) === 'this script') out.push(`${ind}return`);else out.push(`${ind}self.app.stop_all()`);
      break;
    case 'control_create_clone_of':
      out.push(`${ind}pass  # 克隆 ${unq(arg('CLONE_OPTION'))}`);
      break;
    case 'control_delete_this_clone':
      out.push(`${ind}self.visible = False`);
      break;
    case 'event_broadcast':
      out.push(`${ind}self.app.broadcast(${pyString(unq(arg('BROADCAST_INPUT')))})`);
      break;
    case 'event_broadcastandwait':
      out.push(`${ind}self.app.broadcast(${pyString(unq(arg('BROADCAST_INPUT')))}); time.sleep(0.1)`);
      break;
    case 'data_setvariableto':
      out.push(`${ind}self.vars[${pyString(fld('VARIABLE'))}] = ${arg('VALUE')}`);
      break;
    case 'data_changevariableby':
      out.push(`${ind}self.vars[${pyString(fld('VARIABLE'))}] = float(self.vars.get(${pyString(fld('VARIABLE'))}, 0)) + ${arg('VALUE')}`);
      break;
    case 'data_showvariable':
    case 'data_hidevariable':
      out.push(`${ind}pass  # ${node.op === 'data_showvariable' ? '显示' : '隐藏'}变量 ${fld('VARIABLE')}`);
      break;
    case 'data_addtolist':
      out.push(`${ind}self.lists.setdefault(${pyString(fld('LIST'))}, []).append(${arg('ITEM')})`);
      break;
    case 'data_deleteoflist':
      out.push(`${ind}_l = self.lists.get(${pyString(fld('LIST'))}, []); _i = int(${arg('INDEX')}); del _l[_i - 1] if 1 <= _i <= len(_l) else None`);
      break;
    case 'data_deletealloflist':
      out.push(`${ind}self.lists[${pyString(fld('LIST'))}] = []`);
      break;
    case 'data_insertatlist':
      out.push(`${ind}self.lists.setdefault(${pyString(fld('LIST'))}, []).insert(int(${arg('INDEX')}) - 1, ${arg('ITEM')})`);
      break;
    case 'data_replaceitemoflist':
      out.push(`${ind}self.lists[${pyString(fld('LIST'))}][int(${arg('INDEX')}) - 1] = ${arg('ITEM')}`);
      break;
    case 'data_showlist':
    case 'data_hidelist':
      out.push(`${ind}pass  # ${node.op === 'data_showlist' ? '显示' : '隐藏'}列表 ${fld('LIST')}`);
      break;
    case 'sensing_askandwait':
      out.push(`${ind}self.answer = self.ask(str(${arg('QUESTION')}))`);
      break;
    case 'sensing_resettimer':
      out.push(`${ind}self.reset_timer()`);
      break;
    case 'sensing_setdragmode':
      out.push(`${ind}pass  # 拖动模式：${fld('DRAG_MODE')}`);
      break;
    default:
      out.push(`${ind}pass  # 未支持的积木：${node.op}`);
  }
};
const pyScriptPart = (spriteVar, cls, tree, out) => {
  // __init__ 里注册按键/广播
  const keys = [];
  const msgs = [];
  tree.forEach(chain => chain.forEach(n => {
    if (n.op === 'event_whenkeypressed') keys.push(String(fieldOf(n, 'KEY_OPTION')));
    if (n.op === 'event_whenbroadcastreceived') msgs.push(String(fieldOf(n, 'BROADCAST_OPTION')));
  }));
  out.push(`    def __init__(self, app):`);
  out.push(`        super().__init__(app, ${pyString(spriteVar)})`);
  out.push(`        self.color = (64, 128, 255)`);
  keys.forEach((k, i) => out.push(`        self._keys[${pyString(k)}] = self.on_key_${i + 1}`));
  msgs.forEach((m, i) => out.push(`        self._broadcasts[${pyString(m)}] = self.on_broadcast_${i + 1}`));
  out.push('');
  let keyIdx = 0;
  let msgIdx = 0;
  // 帽子脚本合并：不同帽子的 body 各自成方法
  const funcs = [];
  let cur = null;
  const stray = [];
  tree.forEach(chain => chain.forEach(node => {
    if (node.kind === 'hat') {
      cur = {
        hat: node,
        body: []
      };
      funcs.push(cur);
    } else if (cur) {
      cur.body.push(node);
    } else {
      stray.push(node);
    }
  }));
  funcs.forEach(f => {
    const op = f.hat.op;
    let fn = 'on_event';
    let comment = '';
    if (op === 'event_whenflagclicked') {
      fn = 'on_flag';
      comment = '当绿旗被点击';
    } else if (op === 'event_whenkeypressed') {
      keyIdx++;
      fn = `on_key_${keyIdx}`;
      comment = `当按下 [${fieldOf(f.hat, 'KEY_OPTION')}] 键`;
    } else if (op === 'event_whenbroadcastreceived') {
      msgIdx++;
      fn = `on_broadcast_${msgIdx}`;
      comment = `当接收到 [${fieldOf(f.hat, 'BROADCAST_OPTION')}]`;
    } else if (op === 'control_start_as_clone') {
      fn = 'on_clone_start';
      comment = '当作为克隆体启动时';
    } else if (op === 'event_whenthisspriteclicked') {
      fn = 'on_sprite_clicked';
      comment = '当角色被点击';
    } else {
      comment = `事件积木：${op}`;
    }
    out.push(`    # ${comment}`);
    out.push(`    def ${fn}(self):`);
    out.push(...pyBody(f.body, '        '));
    out.push('');
  });
  if (stray.length) {
    out.push('    # 没有帽子积木的散积木');
    out.push('    def _stray(self):');
    out.push(...pyBody(stray, '        '));
    out.push('');
  }
};
const generatePygame = project => {
  const sprites = project.filter(t => !t.isStage);
  const out = [];
  out.push('"""由 FloorWarp Ztodo 自动生成 · pygame（Python 3 + pygame 2）');
  out.push('');
  out.push('用法：pip install pygame，然后运行 python floorwarp_project.py');
  out.push('坐标：Scratch 舞台 480x360，原点在中心；screen_pos() 已换算成屏幕坐标。');
  out.push('"""');
  out.push('import math');
  out.push('import random');
  out.push('import threading');
  out.push('import time');
  out.push('');
  out.push('import pygame');
  out.push('');
  out.push('SCREEN_W, SCREEN_H = 480, 360');
  out.push('');
  out.push('');
  out.push('def fw_cmp(a, b):');
  out.push('    """比较：能当数字比就按数字比，否则按文字比（和 Scratch 一致）"""');
  out.push('    sa, sb = str(a), str(b)');
  out.push('    try:');
  out.push('        fa, fb = float(sa), float(sb)');
  out.push('        return (fa > fb) - (fa < fb)');
  out.push('    except ValueError:');
  out.push('        return (sa > sb) - (sa < sb)');
  out.push('');
  out.push('');
  out.push(...pyRuntime);
  if (!sprites.length) {
    out.push('# 项目里没有可转换的角色');
    out.push('def build_sprites(app):');
    out.push('    pass');
  } else {
    sprites.forEach((t, i) => {
      out.push(`# ---------- 角色：${t.name} ----------`);
      out.push(`class Sprite${i + 1}(FwSprite):`);
      if (!t.tree.length) {
        out.push(`    def __init__(self, app):`);
        out.push(`        super().__init__(app, ${pyString(asciiIdent(t.name, `Sprite${i + 1}`))})`);
        out.push(`        self.color = (64, 128, 255)`);
        out.push('');
      } else {
        pyScriptPart(t.name, `Sprite${i + 1}`, t.tree, out);
      }
      out.push('');
    });
    out.push('def build_sprites(app):');
    sprites.forEach((t, i) => {
      out.push(`    app.add(Sprite${i + 1}(app))`);
    });
  }
  out.push(...pyRuntimeTail);
  return out.join('\n') + '\n';
};

/* ------------------------------------------------------------------ */
/* Unreal（C++ 骨架）                                                   */
/* ------------------------------------------------------------------ */

const cppString = s => `TEXT(${JSON.stringify(String(s))})`;
const cppRuntime = ['UCLASS()', 'class FLOORWARP_API AFloorWarpSprite : public AActor', '{', '    GENERATED_BODY()', 'public:', '    float X = 0.f;', '    float Y = 0.f;', '    float Direction = 90.f;', '    float SizePercent = 100.f;', '    bool bShown = true;', '    int32 Volume = 100;', '    FString Answer;', '    TMap<FString, FString> Vars;', '    TMap<FString, TArray<FString>> Lists;', '    double TimerStart = 0.0;', '', '    UFUNCTION(BlueprintCallable) void MoveSteps(float Steps)', '    {', '        X += Steps * FMath::Cos(FMath::DegreesToRadians(Direction));', '        Y += Steps * FMath::Sin(FMath::DegreesToRadians(Direction));', '    }', '    UFUNCTION(BlueprintCallable) void TurnRight(float Deg) { Direction = FMath::UnwindDegrees(Direction - Deg); }', '    UFUNCTION(BlueprintCallable) void TurnLeft(float Deg) { Direction = FMath::UnwindDegrees(Direction + Deg); }', '    UFUNCTION(BlueprintCallable) void GoTo(float NX, float NY) { X = NX; Y = NY; }', '    UFUNCTION(BlueprintCallable) void GlideTo(float Secs, float NX, float NY)', '    {', '        // 简化：阻塞等待；正式项目请改用 Timer 分帧插值', '        FPlatformProcess::Sleep(FMath::Max(Secs, 0.f));', '        GoTo(NX, NY);', '    }', '    UFUNCTION(BlueprintCallable) void WaitSecs(float Secs) { FPlatformProcess::Sleep(FMath::Max(Secs, 0.f)); }', '    UFUNCTION(BlueprintCallable) void Say(const FString& Msg) { UE_LOG(LogTemp, Log, TEXT("%s"), *Msg); }', '    UFUNCTION(BlueprintCallable) void SetVisible(bool bNewVisible) { bShown = bNewVisible; }', '    UFUNCTION(BlueprintCallable) void SetSize(float Percent) { SizePercent = Percent; }', '    UFUNCTION(BlueprintCallable) void ChangeSize(float Delta) { SizePercent += Delta; }', '    UFUNCTION(BlueprintCallable) void IfOnEdgeBounce()', '    {', '        if (X > 240.f) { X = 240.f; Direction = 180.f - Direction; }', '        else if (X < -240.f) { X = -240.f; Direction = 180.f - Direction; }', '        if (Y > 180.f) { Y = 180.f; Direction = -Direction; }', '        else if (Y < -180.f) { Y = -180.f; Direction = -Direction; }', '        Direction = FMath::UnwindDegrees(Direction);', '    }', '    float Timer() const { return (FPlatformTime::Seconds() - TimerStart); }', '    void ResetTimer() { TimerStart = FPlatformTime::Seconds(); }', '    bool KeyPressed(const FString& Code) const { return false; /* TODO: 用 PlayerInput 判断按键 */ }', '    bool MouseDown() const { return false; /* TODO: 用 PlayerController 判断 */ }', '', '    virtual void OnFlag() {}', '};'];
const cppToFString = node => {
  if (node && node.kind === 'lit') {
    const t = String(node.text);
    if (isNumeric(t)) return `FString::SanitizeFloat(${String(Number(t))}f)`;
    return `FString(${cppString(t)})`;
  }
  if (node && node.op === 'sensing_answer') return 'Answer';
  return `FString::SanitizeFloat(float(${cppExpr(node, 'num')}))`;
};
const cppToText = node => `*${cppToFString(node)}`;
const cppNum = node => {
  if (node && node.kind === 'lit') return `${numOr(node.text, 0)}f`;
  return cppExpr(node, 'num');
};
const cppExpr = (node, type) => {
  if (!node) return '0.0f';
  if (node.kind === 'lit') {
    const t = String(node.text);
    if (isNumType(type)) return `${numOr(t, 0)}f`;
    if (isNumeric(t)) return `${String(Number(t))}f`;
    return cppString(t);
  }
  const spec = SPEC_BY_OP[node.op] || {
    inputs: {}
  };
  const arg = n => cppExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
  const fld = n => fieldOf(node, n);
  switch (node.op) {
    case 'motion_xposition':
      return 'X';
    case 'motion_yposition':
      return 'Y';
    case 'motion_direction':
      return 'Direction';
    case 'looks_size':
      return 'SizePercent';
    case 'sensing_timer':
      return 'Timer()';
    case 'sensing_answer':
      return 'Answer';
    case 'operator_add':
      return `(${arg('NUM1')} + ${arg('NUM2')})`;
    case 'operator_subtract':
      return `(${arg('NUM1')} - ${arg('NUM2')})`;
    case 'operator_multiply':
      return `(${arg('NUM1')} * ${arg('NUM2')})`;
    case 'operator_divide':
      return `(${arg('NUM1')} / ${arg('NUM2')})`;
    case 'operator_mod':
      return `FMath::Fmod(${arg('NUM1')}, ${arg('NUM2')})`;
    case 'operator_round':
      return `FMath::RoundToFloat(${arg('NUM')})`;
    case 'operator_random':
      return `FMath::FRandRange(${arg('FROM')}, ${arg('TO')})`;
    case 'operator_mathop':
      {
        const op = String(fld('OPERATOR')).toLowerCase();
        const v = arg('NUM');
        const map = {
          abs: `FMath::Abs(${v})`,
          floor: `FMath::FloorToFloat(${v})`,
          ceiling: `FMath::CeilToFloat(${v})`,
          sqrt: `FMath::Sqrt(${v})`,
          sin: `FMath::Sin(FMath::DegreesToRadians(${v}))`,
          cos: `FMath::Cos(FMath::DegreesToRadians(${v}))`,
          tan: `FMath::Tan(FMath::DegreesToRadians(${v}))`,
          ln: `FMath::Loge(${v})`,
          log: `FMath::LogX(10.f, ${v})`,
          'e ^': `FMath::Exp(${v})`,
          '10 ^': `FMath::Pow(10.f, ${v})`
        };
        return map[op] || '0.0f';
      }
    case 'operator_gt':
      return `(${cppNum(node.inputs ? node.inputs.OPERAND1 : null)} > ${cppNum(node.inputs ? node.inputs.OPERAND2 : null)})`;
    case 'operator_lt':
      return `(${cppNum(node.inputs ? node.inputs.OPERAND1 : null)} < ${cppNum(node.inputs ? node.inputs.OPERAND2 : null)})`;
    case 'operator_equals':
      return `FMath::IsNearlyEqual(${cppNum(node.inputs ? node.inputs.OPERAND1 : null)}, ${cppNum(node.inputs ? node.inputs.OPERAND2 : null)})`;
    case 'operator_and':
      return `(${arg('OPERAND1')} && ${arg('OPERAND2')})`;
    case 'operator_or':
      return `(${arg('OPERAND1')} || ${arg('OPERAND2')})`;
    case 'operator_not':
      return `(!(${arg('OPERAND')}))`;
    case 'operator_join':
      return `FString::Printf(TEXT("%s%s"), ${cppToText(node.inputs ? node.inputs.STRING1 : null)}, ${cppToText(node.inputs ? node.inputs.STRING2 : null)})`;
    case 'data_variable':
      return `FCString::Atof(*Vars.FindRef(${cppString(fld('VARIABLE'))}))`;
    default:
      return `0.0f /* 未支持的值积木 ${node.op} */`;
  }
};
const cppBody = (nodes, indent) => {
  const out = [];
  (nodes || []).forEach(node => cppStmt(node, indent, out));
  if (!out.length) out.push(`${indent}// 空`);
  return out;
};
const cppStmt = (node, ind, out) => {
  const spec = SPEC_BY_OP[node.op] || {
    inputs: {}
  };
  const arg = n => cppExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
  const fld = n => fieldOf(node, n);
  const raw = v => String(v).replace(/^"|"$/g, '');
  const nameOf = n => {
    const c = node.inputs ? node.inputs[n] : null;
    if (!c) return '';
    if (c.kind === 'lit') return String(c.text);
    return c.op || '';
  };
  switch (node.op) {
    case 'motion_movesteps':
      out.push(`${ind}MoveSteps(${arg('STEPS')});`);
      break;
    case 'motion_turnright':
      out.push(`${ind}TurnRight(${arg('DEGREES')});`);
      break;
    case 'motion_turnleft':
      out.push(`${ind}TurnLeft(${arg('DEGREES')});`);
      break;
    case 'motion_gotoxy':
      out.push(`${ind}GoTo(${arg('X')}, ${arg('Y')});`);
      break;
    case 'motion_glidesecstoxy':
      out.push(`${ind}GlideTo(${arg('SECS')}, ${arg('X')}, ${arg('Y')});`);
      break;
    case 'motion_changexby':
      out.push(`${ind}GoTo(X + ${arg('DX')}, Y);`);
      break;
    case 'motion_setx':
      out.push(`${ind}GoTo(${arg('X')}, Y);`);
      break;
    case 'motion_changeyby':
      out.push(`${ind}GoTo(X, Y + ${arg('DY')});`);
      break;
    case 'motion_sety':
      out.push(`${ind}GoTo(X, ${arg('Y')});`);
      break;
    case 'motion_pointindirection':
      out.push(`${ind}Direction = FMath::UnwindDegrees(${arg('DIRECTION')});`);
      break;
    case 'motion_pointtowards':
      out.push(`${ind}// 面向 ${nameOf('TOWARDS')}`);
      break;
    case 'motion_ifonedgebounce':
      out.push(`${ind}IfOnEdgeBounce();`);
      break;
    case 'looks_say':
      out.push(`${ind}Say(FString::Printf(TEXT("%s"), ${cppToText(node.inputs ? node.inputs.MESSAGE : null)}));`);
      break;
    case 'looks_sayforsecs':
      out.push(`${ind}Say(FString::Printf(TEXT("%s"), ${cppToText(node.inputs ? node.inputs.MESSAGE : null)})); WaitSecs(${arg('SECS')});`);
      break;
    case 'looks_show':
      out.push(`${ind}SetVisible(true);`);
      break;
    case 'looks_hide':
      out.push(`${ind}SetVisible(false);`);
      break;
    case 'looks_changesizeby':
      out.push(`${ind}ChangeSize(${arg('CHANGE')});`);
      break;
    case 'looks_setsizeto':
      out.push(`${ind}SetSize(${arg('SIZE')});`);
      break;
    case 'looks_switchcostumeto':
      out.push(`${ind}// 换成造型 ${nameOf('COSTUME')}`);
      break;
    case 'looks_switchbackdropto':
      out.push(`${ind}// 换成背景 ${nameOf('BACKDROP')}`);
      break;
    case 'sound_play':
      out.push(`${ind}// 播放声音 ${nameOf('SOUND')}（用 UAudioComponent 实现）`);
      break;
    case 'sound_playuntildone':
      out.push(`${ind}// 播放声音 ${nameOf('SOUND')} 等待播完`);
      break;
    case 'control_wait':
      out.push(`${ind}WaitSecs(${arg('DURATION')});`);
      break;
    case 'control_repeat':
      out.push(`${ind}for (int32 _i = 0; _i < int32(${arg('TIMES')}); ++_i)`);
      out.push(`${ind}{`);
      out.push(...cppBody(node.sub, `${ind}    `));
      out.push(`${ind}}`);
      break;
    case 'control_forever':
      out.push(`${ind}while (true)`);
      out.push(`${ind}{`);
      out.push(...cppBody(node.sub, `${ind}    `));
      out.push(`${ind}}`);
      break;
    case 'control_repeat_until':
      out.push(`${ind}while (!(${cppExpr(node.inputs.CONDITION, 'bool')}))`);
      out.push(`${ind}{`);
      out.push(...cppBody(node.sub, `${ind}    `));
      out.push(`${ind}}`);
      break;
    case 'control_if':
      out.push(`${ind}if (${cppExpr(node.inputs.CONDITION, 'bool')})`);
      out.push(`${ind}{`);
      out.push(...cppBody(node.sub, `${ind}    `));
      out.push(`${ind}}`);
      if (node.hasElse) {
        out.push(`${ind}else`);
        out.push(`${ind}{`);
        out.push(...cppBody(node.sub2, `${ind}    `));
        out.push(`${ind}}`);
      }
      break;
    case 'control_stop':
      if (String(fld('STOP_OPTION')) === 'this script') out.push(`${ind}return;`);else out.push(`${ind}// 停止全部脚本`);
      break;
    case 'event_broadcast':
    case 'event_broadcastandwait':
      out.push(`${ind}// 广播 ${nameOf('BROADCAST_INPUT')}：用委托或 GameplayMessage 派发给其它 Actor`);
      break;
    case 'data_setvariableto':
      out.push(`${ind}Vars.Add(${cppString(fld('VARIABLE'))}, ${cppToFString(node.inputs ? node.inputs.VALUE : null)});`);
      break;
    case 'data_changevariableby':
      out.push(`${ind}Vars.Add(${cppString(fld('VARIABLE'))}, FString::SanitizeFloat(FCString::Atof(*Vars.FindRef(${cppString(fld('VARIABLE'))})) + ${arg('VALUE')}));`);
      break;
    case 'data_addtolist':
      out.push(`${ind}Lists.FindOrAdd(${cppString(fld('LIST'))}).Add(${cppToFString(node.inputs ? node.inputs.ITEM : null)});`);
      break;
    case 'sensing_resettimer':
      out.push(`${ind}ResetTimer();`);
      break;
    case 'sensing_askandwait':
      out.push(`${ind}Answer = ${cppToFString(node.inputs ? node.inputs.QUESTION : null)}; // TODO: 弹输入框`);
      break;
    default:
      out.push(`${ind}// 未支持的积木：${node.op}`);
  }
};
const cppScriptPart = (tree, ind, out) => {
  const funcs = [];
  let cur = null;
  const stray = [];
  tree.forEach(chain => chain.forEach(node => {
    if (node.kind === 'hat') {
      cur = {
        hat: node,
        body: []
      };
      funcs.push(cur);
    } else if (cur) {
      cur.body.push(node);
    } else {
      stray.push(node);
    }
  }));
  funcs.forEach(f => {
    const op = f.hat.op;
    if (op === 'event_whenflagclicked') {
      out.push(`${ind}virtual void OnFlag() override`);
      out.push(`${ind}{`);
      out.push(...cppBody(f.body, `${ind}    `));
      out.push(`${ind}}`);
    } else if (op === 'event_whenkeypressed') {
      out.push(`${ind}// 当按下 [${fieldOf(f.hat, 'KEY_OPTION')}] 键`);
      out.push(`${ind}void OnKey_${asciiIdent(fieldOf(f.hat, 'KEY_OPTION'), 'key')}()`);
      out.push(`${ind}{`);
      out.push(...cppBody(f.body, `${ind}    `));
      out.push(`${ind}}`);
    } else if (op === 'event_whenbroadcastreceived') {
      out.push(`${ind}// 当接收到 [${fieldOf(f.hat, 'BROADCAST_OPTION')}]`);
      out.push(`${ind}void OnRecv_${asciiIdent(fieldOf(f.hat, 'BROADCAST_OPTION'), 'msg')}()`);
      out.push(`${ind}{`);
      out.push(...cppBody(f.body, `${ind}    `));
      out.push(`${ind}}`);
    } else {
      out.push(`${ind}// 事件积木：${op}`);
      out.push(`${ind}void OnEvent_${asciiIdent(op, 'event')}()`);
      out.push(`${ind}{`);
      out.push(...cppBody(f.body, `${ind}    `));
      out.push(`${ind}}`);
    }
  });
  if (stray.length) {
    out.push(`${ind}void OnStray()`);
    out.push(`${ind}{`);
    out.push(...cppBody(stray, `${ind}    `));
    out.push(`${ind}}`);
  }
};
const generateUnreal = project => {
  const sprites = project.filter(t => !t.isStage);
  const out = [];
  out.push('// 由 FloorWarp Ztodo 自动生成 · Unreal Engine 5 C++ 骨架');
  out.push('// 用法：把本文件改名为 FloorWarpGenerated.h 放进 UE 工程的 Source/<模块>/，');
  out.push('//       在 .Build.cs 里加上 GameFramework 等依赖；类名/资产需按你的工程改。');
  out.push('// 注：等待与按键/鼠标判断是简化实现，正式项目请换成 Timer / PlayerInput。');
  out.push('#pragma once');
  out.push('');
  out.push('#include "CoreMinimal.h"');
  out.push('#include "GameFramework/Actor.h"');
  out.push('#include "FloorWarpGenerated.generated.h"');
  out.push('');
  out.push(...cppRuntime);
  out.push('');
  if (!sprites.length) {
    out.push('// 项目里没有可转换的角色');
  } else {
    sprites.forEach((t, i) => {
      out.push(`// ---------- 角色：${t.name} → AFloorWarpSprite${i + 1} ----------`);
      out.push('UCLASS()');
      out.push(`class FLOORWARP_API AFloorWarpSprite${i + 1} : public AFloorWarpSprite`);
      out.push('{');
      out.push('    GENERATED_BODY()');
      out.push('public:');
      if (!t.tree.length) {
        out.push('    // （这个角色还没有脚本）');
      } else {
        cppScriptPart(t.tree, '    ', out);
      }
      out.push('};');
      out.push('');
    });
  }
  return out.join('\n') + '\n';
};
const generateZtodo = (langId, project) => {
  if (langId === 'gdscript') return generateGdscript(project);
  if (langId === 'pygame') return generatePygame(project);
  if (langId === 'unreal') return generateUnreal(project);
  if (langId === 'javascript') return (0,_compilers_js_js__WEBPACK_IMPORTED_MODULE_1__.generateJavascript)(project);
  if (langId === 'lua') return (0,_compilers_lua_js__WEBPACK_IMPORTED_MODULE_2__.generateLua)(project);
  if (langId === 'dofloor') return (0,_compilers_text_js__WEBPACK_IMPORTED_MODULE_3__.generateDofloor)(project);
  if (langId === 'gfl') return (0,_compilers_text_js__WEBPACK_IMPORTED_MODULE_3__.generateGfl)(project);
  return '';
};

/***/ },

/***/ "./src/floorwarp/ztodo/ztodo.jsx"
/*!***************************************!*\
  !*** ./src/floorwarp/ztodo/ztodo.jsx ***!
  \***************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var _compilers_js__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./compilers.js */ "./src/floorwarp/ztodo/compilers.js");
/* harmony import */ var _ztodo_css__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ./ztodo.css */ "./src/floorwarp/ztodo/ztodo.css");



const getVm = () => window.vm || null;
const langById = id => _compilers_js__WEBPACK_IMPORTED_MODULE_1__.ZTODO_LANGUAGES.find(l => l.id === id) || _compilers_js__WEBPACK_IMPORTED_MODULE_1__.ZTODO_LANGUAGES[0];
const copyText = text => {
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(() => true).catch(fallback);
  }
  return Promise.resolve(fallback());
};
const downloadText = (text, filename) => {
  const blob = new Blob([text], {
    type: 'text/plain;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * Ztodo 面板：作为工作区页签（Godot 的「转码」、TurboWarp / VS Code 工作台的同名页签）内嵌显示，
 * 不再是悬浮球。切换语言或项目积木变化时自动重新生成。
 */
const ZtodoPanel = ({
  vm
}) => {
  const [langId, setLangId] = react__WEBPACK_IMPORTED_MODULE_0__.useState('gdscript');
  const [code, setCode] = react__WEBPACK_IMPORTED_MODULE_0__.useState('');
  const [info, setInfo] = react__WEBPACK_IMPORTED_MODULE_0__.useState('');
  const [status, setStatus] = react__WEBPACK_IMPORTED_MODULE_0__.useState(null);
  const regenerate = react__WEBPACK_IMPORTED_MODULE_0__.useCallback(id => {
    const target = vm || getVm();
    if (!target || !target.runtime || !target.runtime.targets) {
      setCode('');
      setInfo('当前还没有打开项目');
      return;
    }
    try {
      const project = (0,_compilers_js__WEBPACK_IMPORTED_MODULE_1__.collectProject)(target);
      const sprites = project.filter(t => !t.isStage);
      const withCode = sprites.filter(t => t.tree.length);
      const text = (0,_compilers_js__WEBPACK_IMPORTED_MODULE_1__.generateZtodo)(id, project);
      setCode(text);
      if (id === 'dofloor' || id === 'gfl') {
        const filled = project.filter(t => String(id === 'gfl' ? t.gfl : t.code).trim());
        setInfo(`角色 ${sprites.length} 个，其中 ${withCode.length} 个有积木脚本 · 有内容 ${filled.length} 个 · ${text ? text.split('\n').length : 0} 行`);
      } else {
        setInfo(`角色 ${sprites.length} 个，其中 ${withCode.length} 个有积木脚本 · ${text.split('\n').length} 行`);
      }
      setStatus(null);
    } catch (e) {
      setCode('');
      setInfo('转换失败');
      setStatus({
        ok: false,
        text: String(e && e.message || e)
      });
    }
  }, [vm]);
  react__WEBPACK_IMPORTED_MODULE_0__.useEffect(() => {
    regenerate(langId);
  }, [langId, regenerate]);
  react__WEBPACK_IMPORTED_MODULE_0__.useEffect(() => {
    const target = vm || getVm();
    if (!target || typeof target.on !== 'function') return undefined;
    const onUpdate = () => regenerate(langId);
    target.on('workspaceUpdate', onUpdate);
    return () => target.off('workspaceUpdate', onUpdate);
  }, [vm, langId, regenerate]);
  const lang = langById(langId);
  const doCopy = async () => {
    if (!code) return;
    const ok = await copyText(code);
    setStatus(ok ? {
      ok: true,
      text: '已复制到剪贴板'
    } : {
      ok: false,
      text: '复制失败，请手动全选复制'
    });
  };
  const doDownload = () => {
    if (!code) return;
    downloadText(code, lang.file);
    setStatus({
      ok: true,
      text: `已保存 ${lang.file}`
    });
  };
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].panel
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].side
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].brand
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].mark
  }, '{ }'), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].brandText
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].brandTitle
  }, "Ztodo"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].brandSub
  }, "积木 → 文本编程语言"))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].langList
  }, _compilers_js__WEBPACK_IMPORTED_MODULE_1__.ZTODO_LANGUAGES.map(l => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    key: l.id,
    type: "button",
    className: l.id === langId ? _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].langActive : _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].lang,
    onClick: () => setLangId(l.id)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].langName
  }, l.name), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].langSub
  }, l.sub))))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].main
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].bar
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("span", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].info
  }, info), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].barBtn,
    type: "button",
    onClick: () => regenerate(langId)
  }, "刷新"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].barBtn,
    type: "button",
    disabled: !code,
    onClick: doCopy
  }, "复制"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("button", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].barBtnPrimary,
    type: "button",
    disabled: !code,
    onClick: doDownload
  }, "下载 ", lang.file)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].hint
  }, lang.hint), status ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("div", {
    className: status.ok ? _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].ok : _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].err
  }, status.text) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0__.createElement("pre", {
    className: _ztodo_css__WEBPACK_IMPORTED_MODULE_2__["default"].code
  }, code || '（没有可转换的脚本：先在角色里搭几块积木，再回到这里刷新）')));
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (ZtodoPanel);

/***/ },

/***/ "./node_modules/css-loader/dist/cjs.js??ruleSet[1].rules[1].use[1]!./node_modules/postcss-loader/dist/cjs.js??ruleSet[1].rules[1].use[2]!./src/floorwarp/ztodo/ztodo.css"
/*!*******************************************************************************************************************************************************************************!*\
  !*** ./node_modules/css-loader/dist/cjs.js??ruleSet[1].rules[1].use[1]!./node_modules/postcss-loader/dist/cjs.js??ruleSet[1].rules[1].use[2]!./src/floorwarp/ztodo/ztodo.css ***!
  \*******************************************************************************************************************************************************************************/
(module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var _node_modules_css_loader_dist_runtime_noSourceMaps_js__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ../../../node_modules/css-loader/dist/runtime/noSourceMaps.js */ "./node_modules/css-loader/dist/runtime/noSourceMaps.js");
/* harmony import */ var _node_modules_css_loader_dist_runtime_noSourceMaps_js__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(_node_modules_css_loader_dist_runtime_noSourceMaps_js__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var _node_modules_css_loader_dist_runtime_api_js__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ../../../node_modules/css-loader/dist/runtime/api.js */ "./node_modules/css-loader/dist/runtime/api.js");
/* harmony import */ var _node_modules_css_loader_dist_runtime_api_js__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(_node_modules_css_loader_dist_runtime_api_js__WEBPACK_IMPORTED_MODULE_1__);
// Imports


var ___CSS_LOADER_EXPORT___ = _node_modules_css_loader_dist_runtime_api_js__WEBPACK_IMPORTED_MODULE_1___default()((_node_modules_css_loader_dist_runtime_noSourceMaps_js__WEBPACK_IMPORTED_MODULE_0___default()));
// Module
___CSS_LOADER_EXPORT___.push([module.id, `/* Ztodo：工作区「转码」页签的面板样式（嵌在外壳主区域里，不再是悬浮球） */

.ztodo_panel_QRGww {
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
  width: 100%;
  display: flex;
  background: var(--fw-bg, #eef3fb);
  color: var(--fw-text, #575e75);
  font-family: "PingFang SC", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif;
  overflow: hidden;
}

.ztodo_side_OVQzM {
  flex: 0 0 208px;
  display: flex;
  flex-direction: column;
  padding: 14px 10px 12px;
  border-right: 1px solid var(--fw-border-soft, rgba(0, 0, 0, 0.1));
  background: var(--fw-panel, #ffffff);
  overflow-y: auto;
}

.ztodo_brand_emmC5 {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 6px 12px;
}

.ztodo_mark_ifceS {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  color: #ffffff;
  background: linear-gradient(140deg, #8b6bff 0%, #5b3df5 60%, #3b22c9 100%);
  flex: none;
}

.ztodo_brandText_KhRWt {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ztodo_brandTitle_nZvBu {
  font-size: 15px;
  font-weight: 700;
  color: var(--fw-text, #575e75);
}

.ztodo_brandSub_cTpLP {
  font-size: 11px;
  color: var(--fw-muted, rgba(87, 94, 117, 0.75));
}

.ztodo_langList__cdUW {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ztodo_lang_q2lA7,
.ztodo_langActive_pZIeA {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--fw-text, #575e75);
  cursor: pointer;
  text-align: left;
  font: inherit;
}

.ztodo_lang_q2lA7:hover {
  background: var(--fw-accent-soft, rgba(133, 92, 214, 0.12));
}

.ztodo_langActive_pZIeA {
  background: var(--fw-accent-soft, rgba(133, 92, 214, 0.18));
  border-color: var(--fw-accent, #855cd6);
  color: var(--fw-accent-strong, #714eb6);
}

.ztodo_langName_yFvgY {
  font-size: 13px;
  font-weight: 700;
}

.ztodo_langSub_vXFIL {
  font-size: 11px;
  opacity: 0.78;
}

.ztodo_main_ieacE {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 12px 14px 14px;
  gap: 8px;
}

.ztodo_bar_vNpCN {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.ztodo_info_PMc9x {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 12px;
  color: var(--fw-muted, rgba(87, 94, 117, 0.75));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ztodo_barBtn_Lwtun,
.ztodo_barBtnPrimary_E4lCg {
  flex: none;
  padding: 6px 12px;
  border-radius: 7px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}

.ztodo_barBtn_Lwtun {
  border: 1px solid var(--fw-border, rgba(0, 0, 0, 0.15));
  background: var(--fw-panel, #ffffff);
  color: var(--fw-text, #575e75);
}

.ztodo_barBtn_Lwtun:hover {
  border-color: var(--fw-accent, #855cd6);
}

.ztodo_barBtn_Lwtun:disabled,
.ztodo_barBtnPrimary_E4lCg:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.ztodo_barBtnPrimary_E4lCg {
  border: 1px solid var(--fw-accent, #855cd6);
  background: var(--fw-accent, #855cd6);
  color: #ffffff;
}

.ztodo_barBtnPrimary_E4lCg:hover:not(:disabled) {
  background: var(--fw-accent-strong, #714eb6);
}

.ztodo_hint_pUgJM {
  flex: none;
  font-size: 12px;
  color: var(--fw-muted, rgba(87, 94, 117, 0.75));
}

.ztodo_ok_t5wc6 {
  flex: none;
  font-size: 12px;
  color: #1f9d45;
}

.ztodo_err_Qx7t8 {
  flex: none;
  font-size: 12px;
  color: #d9304a;
}

.ztodo_code_EruWs {
  flex: 1 1 auto;
  min-height: 0;
  margin: 0;
  padding: 12px 14px;
  border-radius: 10px;
  background: #16181f;
  color: #dfe3ee;
  font-family: "Cascadia Code", "JetBrains Mono", Consolas, "Courier New", monospace;
  font-size: 12.5px;
  line-height: 1.55;
  overflow: auto;
  white-space: pre;
  -moz-tab-size: 4;
       tab-size: 4;
}
`, ""]);
// Exports
___CSS_LOADER_EXPORT___.locals = {
	"panel": `ztodo_panel_QRGww`,
	"side": `ztodo_side_OVQzM`,
	"brand": `ztodo_brand_emmC5`,
	"mark": `ztodo_mark_ifceS`,
	"brandText": `ztodo_brandText_KhRWt`,
	"brandTitle": `ztodo_brandTitle_nZvBu`,
	"brandSub": `ztodo_brandSub_cTpLP`,
	"langList": `ztodo_langList__cdUW`,
	"lang": `ztodo_lang_q2lA7`,
	"langActive": `ztodo_langActive_pZIeA`,
	"langName": `ztodo_langName_yFvgY`,
	"langSub": `ztodo_langSub_vXFIL`,
	"main": `ztodo_main_ieacE`,
	"bar": `ztodo_bar_vNpCN`,
	"info": `ztodo_info_PMc9x`,
	"barBtn": `ztodo_barBtn_Lwtun`,
	"barBtnPrimary": `ztodo_barBtnPrimary_E4lCg`,
	"hint": `ztodo_hint_pUgJM`,
	"ok": `ztodo_ok_t5wc6`,
	"err": `ztodo_err_Qx7t8`,
	"code": `ztodo_code_EruWs`
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (___CSS_LOADER_EXPORT___);


/***/ },

/***/ "./src/floorwarp/ztodo/ztodo.css"
/*!***************************************!*\
  !*** ./src/floorwarp/ztodo/ztodo.css ***!
  \***************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var _node_modules_style_loader_dist_runtime_injectStylesIntoStyleTag_js__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! !../../../node_modules/style-loader/dist/runtime/injectStylesIntoStyleTag.js */ "./node_modules/style-loader/dist/runtime/injectStylesIntoStyleTag.js");
/* harmony import */ var _node_modules_style_loader_dist_runtime_injectStylesIntoStyleTag_js__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(_node_modules_style_loader_dist_runtime_injectStylesIntoStyleTag_js__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var _node_modules_style_loader_dist_runtime_styleDomAPI_js__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! !../../../node_modules/style-loader/dist/runtime/styleDomAPI.js */ "./node_modules/style-loader/dist/runtime/styleDomAPI.js");
/* harmony import */ var _node_modules_style_loader_dist_runtime_styleDomAPI_js__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(_node_modules_style_loader_dist_runtime_styleDomAPI_js__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _node_modules_style_loader_dist_runtime_insertBySelector_js__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! !../../../node_modules/style-loader/dist/runtime/insertBySelector.js */ "./node_modules/style-loader/dist/runtime/insertBySelector.js");
/* harmony import */ var _node_modules_style_loader_dist_runtime_insertBySelector_js__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(_node_modules_style_loader_dist_runtime_insertBySelector_js__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _node_modules_style_loader_dist_runtime_setAttributesWithoutAttributes_js__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! !../../../node_modules/style-loader/dist/runtime/setAttributesWithoutAttributes.js */ "./node_modules/style-loader/dist/runtime/setAttributesWithoutAttributes.js");
/* harmony import */ var _node_modules_style_loader_dist_runtime_setAttributesWithoutAttributes_js__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(_node_modules_style_loader_dist_runtime_setAttributesWithoutAttributes_js__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _node_modules_style_loader_dist_runtime_insertStyleElement_js__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! !../../../node_modules/style-loader/dist/runtime/insertStyleElement.js */ "./node_modules/style-loader/dist/runtime/insertStyleElement.js");
/* harmony import */ var _node_modules_style_loader_dist_runtime_insertStyleElement_js__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(_node_modules_style_loader_dist_runtime_insertStyleElement_js__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _node_modules_style_loader_dist_runtime_styleTagTransform_js__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! !../../../node_modules/style-loader/dist/runtime/styleTagTransform.js */ "./node_modules/style-loader/dist/runtime/styleTagTransform.js");
/* harmony import */ var _node_modules_style_loader_dist_runtime_styleTagTransform_js__WEBPACK_IMPORTED_MODULE_5___default = /*#__PURE__*/__webpack_require__.n(_node_modules_style_loader_dist_runtime_styleTagTransform_js__WEBPACK_IMPORTED_MODULE_5__);
/* harmony import */ var _node_modules_css_loader_dist_cjs_js_ruleSet_1_rules_1_use_1_node_modules_postcss_loader_dist_cjs_js_ruleSet_1_rules_1_use_2_ztodo_css__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! !!../../../node_modules/css-loader/dist/cjs.js??ruleSet[1].rules[1].use[1]!../../../node_modules/postcss-loader/dist/cjs.js??ruleSet[1].rules[1].use[2]!./ztodo.css */ "./node_modules/css-loader/dist/cjs.js??ruleSet[1].rules[1].use[1]!./node_modules/postcss-loader/dist/cjs.js??ruleSet[1].rules[1].use[2]!./src/floorwarp/ztodo/ztodo.css");

      
      
      
      
      
      
      
      
      

var options = {};

options.styleTagTransform = (_node_modules_style_loader_dist_runtime_styleTagTransform_js__WEBPACK_IMPORTED_MODULE_5___default());
options.setAttributes = (_node_modules_style_loader_dist_runtime_setAttributesWithoutAttributes_js__WEBPACK_IMPORTED_MODULE_3___default());
options.insert = _node_modules_style_loader_dist_runtime_insertBySelector_js__WEBPACK_IMPORTED_MODULE_2___default().bind(null, "head");
options.domAPI = (_node_modules_style_loader_dist_runtime_styleDomAPI_js__WEBPACK_IMPORTED_MODULE_1___default());
options.insertStyleElement = (_node_modules_style_loader_dist_runtime_insertStyleElement_js__WEBPACK_IMPORTED_MODULE_4___default());

var update = _node_modules_style_loader_dist_runtime_injectStylesIntoStyleTag_js__WEBPACK_IMPORTED_MODULE_0___default()(_node_modules_css_loader_dist_cjs_js_ruleSet_1_rules_1_use_1_node_modules_postcss_loader_dist_cjs_js_ruleSet_1_rules_1_use_2_ztodo_css__WEBPACK_IMPORTED_MODULE_6__["default"], options);




       /* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (_node_modules_css_loader_dist_cjs_js_ruleSet_1_rules_1_use_1_node_modules_postcss_loader_dist_cjs_js_ruleSet_1_rules_1_use_2_ztodo_css__WEBPACK_IMPORTED_MODULE_6__["default"] && _node_modules_css_loader_dist_cjs_js_ruleSet_1_rules_1_use_1_node_modules_postcss_loader_dist_cjs_js_ruleSet_1_rules_1_use_2_ztodo_css__WEBPACK_IMPORTED_MODULE_6__["default"].locals ? _node_modules_css_loader_dist_cjs_js_ruleSet_1_rules_1_use_1_node_modules_postcss_loader_dist_cjs_js_ruleSet_1_rules_1_use_2_ztodo_css__WEBPACK_IMPORTED_MODULE_6__["default"].locals : undefined);


/***/ }

}]);
//# sourceMappingURL=src_floorwarp_export-standalone_js-src_floorwarp_shell_animation-timeline_jsx-src_floorwarp_s-88846d.js.map