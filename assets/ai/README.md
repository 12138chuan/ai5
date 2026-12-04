# assets/ai · 开源 AI 画风迁移模块

这个目录是一套可以单独复制到其它静态网站的「AI 模仿画风」能力：
上传一张参考画，提取 100 维风格向量，再用它重画另一张画。
整个推理在浏览器 WebGL 里完成，不需要后端、不需要 API Key。

## 一、来源

| 内容 | 来源 | 许可证 |
|---|---|---|
| 原始模型 / 论文 | [Google Magenta · arbitrary_image_stylization](https://github.com/magenta/magenta/tree/main/magenta/models/arbitrary_image_stylization) | Apache-2.0 |
| TensorFlow.js 实现 / 模型转换 | [reiinakano/arbitrary-image-stylization-tfjs](https://github.com/reiinakano/arbitrary-image-stylization-tfjs) | Apache-2.0 |
| 浏览器推理运行时 | [TensorFlow.js 1.7.4](https://www.tensorflow.org/js) | Apache-2.0 |

许可证全文见同目录 `LICENSE-apache-2.0.txt`。

论文：Golnaz Ghiasi, Honglak Lee, Manjunath Kudlur, Vincent Dumoulin, Jonathon Shlens.
*Exploring the Structure of a Real-time, Arbitrary Neural Artistic Stylization Network.* BMVC 2017.

## 二、模型结构

```
参考画 (256×256)
   │
   ▼
style/model.json            MobileNet 风格编码器
   │                        输出 1×1×1×100 的风格向量
   ▼
transform-sep/model.json    快速迁移网络（可分离卷积，约 2.3 MB）
或
transform/model.json       精细迁移网络（原始结构，约 8.2 MB）
   │
   ▼
底稿 (512×512)  ──────────► 输出 (512×512)
```

- 风格编码器：`style/model.json` + `group1-shard1of3` … `group1-shard3of3`
- 快速网络：`transform-sep/model.json` + `group1-shard1of1`
- 精细网络：`transform/model.json` + `group1-shard1of2` / `group1-shard2of2`
- TensorFlow.js：`vendor/tf.min.js`

模型训练分辨率是 256；本站把输出放大到 512 做展示，边缘会略软，这是模型的正常上限。
512 已经接近浏览器 WebGL 纹理的安全范围，不建议再往上加。

## 三、在别的静态站点里用

最小用法：

```html
<script src="assets/ai/vendor/tf.min.js"></script>
<script>
  // 1. 加载两个模型
  const styleNet = await tf.loadGraphModel('assets/ai/style/model.json');
  const transformNet = await tf.loadGraphModel('assets/ai/transform-sep/model.json');

  // 2. 参考画 → 100 维风格向量（先缩到 256×256）
  const bottleneck = tf.tidy(() =>
    styleNet.predict(tf.browser.fromPixels(styleCanvas).toFloat().div(255).expandDims(0))
  );

  // 3. 底稿 + 风格向量 → 新画（底稿缩到 512×512）
  const out = tf.tidy(() => {
    const x = tf.browser.fromPixels(contentCanvas).toFloat().div(255).expandDims(0);
    return transformNet.predict([x, bottleneck]).squeeze();
  });

  // 4. 写到 canvas
  await tf.browser.toPixels(out, outputCanvas);
  out.dispose();
</script>
```

注意：

- 风格图和底稿都要先**居中裁切并缩放**成正方形，否则会触发 WebGL 纹理上限。
- `tf.tidy` 会回收中间张量；`bottleneck` 如果还要复用，要在 tidy 外保存并及时 dispose。
- 首次推理会编译 WebGL 着色器，比后续慢；软件渲染环境尤其明显。
- `file://` 下浏览器不允许 fetch 本地模型，必须用本地服务器或 GitHub Pages。

## 四、公版名画

`samples/` 里是三张公有领域作品，仅作为画风示例：

- `style-vangogh.jpg`：梵高《星月夜》，1889。
- `style-monet.jpg`：莫奈《日出·印象》，1872。
- `style-hokusai.jpg`：葛饰北斋《神奈川冲浪里》，1831。
- 对应的 `*-thumb.jpg` 是页面缩略图。

## 五、替换 / 升级模型

保持目录结构和文件名不变，替换 `model.json` 与同名分片即可。
如果要换路径，改 `assets/js/painting.js` 顶部的：

```js
const MODELS = {
  style: 'assets/ai/style/model.json',
  fast: 'assets/ai/transform-sep/model.json',
  fine: 'assets/ai/transform/model.json'
};
```

如果新模型的输入输出形状不同，需要同时改 `getBottleneck()` 和 `stylize()`。

## 六、隐私

图片只在浏览器内存和 GPU 纹理里处理，不上传任何服务器。
页面没有统计脚本、没有外部字体、没有 CDN 请求。
