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
    const candidates = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm'
    ];
    for (let i = 0; i < candidates.length; i++) {
        if (window.MediaRecorder.isTypeSupported(candidates[i])) return candidates[i];
    }
    return '';
};

const getRenderer = vm => (vm && vm.runtime ? vm.runtime.renderer : null);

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

export const isRecording = () => recorder !== null;

export const recordingSeconds = () => (
    recorder ? Math.round((Date.now() - startedAt) / 1000) : 0
);

export const lastRecording = () => lastResult;

export const startRecording = vm => {
    if (recorder) return {ok: false, error: '已经在录制中'};
    const renderer = getRenderer(vm);
    const source = getGlCanvas(renderer);
    if (!source || typeof document.createElement !== 'function') {
        return {ok: false, error: '当前舞台还不支持录像'};
    }
    if (typeof window.MediaRecorder !== 'function') {
        return {ok: false, error: '当前环境不支持 MediaRecorder'};
    }
    mirror = document.createElement('canvas');
    mirror.width = source.width;
    mirror.height = source.height;
    const ctx = mirror.getContext('2d');
    if (!ctx) return {ok: false, error: '无法创建转录画布'};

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
        return {ok: false, error: '无法捕获舞台画面'};
    }
    const mime = pickMime();
    chunks = [];
    try {
        recorder = new window.MediaRecorder(stream, mime ? {mimeType: mime} : undefined);
    } catch (e) {
        recorder = null;
        releaseStream();
        return {ok: false, error: '无法创建录像器'};
    }
    recorder.ondataavailable = event => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = () => {
        const blob = new Blob(chunks, {type: mime || 'video/webm'});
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
    return {ok: true};
};

export const stopRecording = () => new Promise(resolve => {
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
        const blob = new Blob(chunks, {type: current.mimeType || 'video/webm'});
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
