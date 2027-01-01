// FloorWarp 图标说明
// 现行图标来自 electron/Floorwarp-source.png（TurboWarp 风格紫色 F 徽章），
// 经图片管线清理、裁剪、缩放后产出以下已提交的二进制资产：
//   electron/icon.ico、electron/icon.png
//   static/images/floorwarp-icon.png、192.png、512.png、apple-touch-icon.png
// 本脚本不再用程序化方式重绘旧的蓝色 F，以免覆盖现行图标。
// 若要更换图标，请替换 Floorwarp-source.png 后重新走图片管线生成上述文件。
const fs = require('fs');
const path = require('path');

const files = ['icon.ico', 'icon.png'];
const missing = files.filter(f => !fs.existsSync(path.join(__dirname, f)));
if (missing.length) {
    console.error('缺少预构建图标：' + missing.join(', '));
    process.exit(1);
}
console.log('图标为预构建资产（来源 Floorwarp-source.png），无需重新生成。');
