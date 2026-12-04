# 姚佳男 · 个人网站（ai4）

苏州大学 2026 级 · 人工智能 · 学号 2662404078

一个纯静态、零依赖、零构建的个人网站。首页是照片壁纸轮播 + 可滚动可选中的自我介绍；
往里有 **AI 画风实验室**、课程知识串联、两次课程作业。所有页面都可以直接双击打开，
也可以原样放在 GitHub Pages 上。

---

## 一、这次更新了什么

原来的「AI 画坊」是一个本地程序化画笔，画风是写死的规则。这次把整个页面**换成真正的
开源 AI 风格迁移**：

| 页面 | 内容 |
|---|---|
| `index.html` | 首页：6 张照片壁纸自动轮播；中间是简单自我介绍，文字可选中 |
| `painting.html` | **AI 画风实验室**：上传一幅画 → 提取 100 维风格向量 → 用这套画风重画文字构图或照片底稿 |
| `knowledge.html` | 知识串联：16 节点 / 18 关系概念地图 + 20 章 + 16 个应用专题 |
| `homework.html` | 作业集合：作业一 AI 工具观察；作业二从零复现 MLP（含在线实验室） |
| `homework/mlp/` | 作业二配套的 MLP 交互讲解（可独立打开） |
| `mlp-quest/` | 原来的「小 P 的 MLP 大冒险」，完整保留，没有改动 |

新画风页的特点：

- **真的开源模型**：Google Magenta 的任意风格迁移（Arbitrary Image Stylization），
  TensorFlow.js 版本来自 `reiinakano/arbitrary-image-stylization-tfjs`，Apache-2.0。
- **真的本地推理**：模型文件和 TensorFlow.js 都在 `assets/ai/`，不上传图片、不需要 API Key、不依赖 CDN。
- **任意画风**：不是只能选 10 种预设，上传油画、水彩、手绘、版画、照片都可以。
- **两种底稿**：文字起稿（本地构图），或上传一张照片/线稿（保留构图，只迁移画风）。
- **可调强度**：画风强度 0–100，随时对比底稿和成画，下载 PNG，保留最近 8 张。

---

## 二、开源来源

| 项目 | 用途 | 许可证 |
|---|---|---|
| [magenta/magenta · arbitrary_image_stylization](https://github.com/magenta/magenta/tree/main/magenta/models/arbitrary_image_stylization) | 原始模型与论文 | Apache-2.0 |
| [reiinakano/arbitrary-image-stylization-tfjs](https://github.com/reiinakano/arbitrary-image-stylization-tfjs) | TensorFlow.js 实现、模型转换 | Apache-2.0 |
| [TensorFlow.js](https://www.tensorflow.org/js) | 浏览器 WebGL 推理 | Apache-2.0 |

模型文件说明、许可证全文和替换方法见 `assets/ai/README.md`。

> 这一个是「风格迁移」，不是「提示词套壳」：参考画被编码成 100 维向量，
> 再注入到内容底稿的特征里。它学的是颜色、笔触、纹理的统计特征，
> 不会复制原画的具体内容，也不可能做到对原画的像素级复制。

---

## 三、怎么用

### 1. 本地打开

**方法 1（推荐）**：双击 `start.bat`，会自动打开 <http://127.0.0.1:8080/>。

**方法 2**：双击 `index.html` 看首页；但 AI 画风页**必须用本地服务器**打开，
因为浏览器不允许 `file://` 页面读取同目录的模型文件。

> 如果直接双击 `painting.html`，页面会提示「file:// 不能加载模型」。
> 这不是 bug，是浏览器的安全限制。

### 2. 画一张

1. 打开 **AI 画风**。
2. **01 投喂一幅画**：上传一张画风参考；没有现成的画，可以点「星月夜 / 日出·印象 /
   神奈川冲浪里」三张公版名画直接试。
3. **02 决定画什么**：
   - 「用文字起稿」：写一句画面描述，选随机种子；
   - 「用照片 / 底稿」：上传一张照片或线稿，模型只迁移画风，不改构图。
4. **03 调一下**：画风强度默认 82；强度越高越像参考画，越低越保留底稿。
5. 点 **开始迁移**。第一次会加载约 12–18 MB 模型，第一次推理还要编译 WebGL 着色器，
   可能比之后慢；之后浏览器会缓存。
6. 生成后可以拖动「底稿 / 成画」对比条，或下载 PNG。最近 8 张会留在下方。

### 3. 首次为什么慢

- 首次加载：风格编码器约 11 MB + 迁移网络 2.3 MB（快速）或 8.2 MB（精细）。
- 首次推理：浏览器要编译 WebGL 着色器，软件渲染环境（如无独显的远程桌面）会明显更慢。
- 之后：同一页面再次生成通常几秒；换「精细」网络会再加载一次。

手机建议选 **384** 尺寸；512 在部分手机上显存会紧张。

---

## 四、文件结构

```
ai4/
├── index.html                首页
├── painting.html             AI 画风实验室
├── knowledge.html            知识串联
├── homework.html             两次作业
├── assets/
│   ├── style.css             公共样式 + 首页
│   ├── painting.css          画风实验室样式
│   ├── knowledge.css         知识串联样式
│   ├── homework.css          作业样式
│   ├── js/
│   │   ├── home.js           壁纸轮播
│   │   ├── painting.js       画风实验室：上传、风格指纹、模型、生成、历史
│   │   ├── sketch.js         文字 → 构图底稿（不是画风模型）
│   │   ├── knowledge.js      20 章数据与交互
│   │   ├── map.js            可拖拽 / 缩放的概念地图
│   │   └── homework.js       作业切换
│   ├── ai/
│   │   ├── vendor/tf.min.js  TensorFlow.js 1.7.4（本地）
│   │   ├── style/            MobileNet 风格编码器（100 维）
│   │   ├── transform/        原始迁移网络（精细）
│   │   ├── transform-sep/    可分离卷积迁移网络（快速）
│   │   ├── samples/          三张公版名画 + 缩略图
│   │   ├── README.md         模型来源、许可证、替换说明
│   │   └── LICENSE-apache-2.0.txt
│   ├── wallpapers/           6 张壁纸（已裁水印）
│   └── thumb-quest.jpg       小游戏缩略图
├── homework/mlp/             作业二的 MLP 交互页
├── mlp-quest/                小 P 的 MLP 大冒险（原样保留）
└── start.bat                 本地预览
```

---

## 五、本地预览

**方法 1**：双击 `start.bat`，会自动打开 <http://127.0.0.1:8080/>。

**方法 2**：在文件夹里执行：

```bat
python -m http.server 8080
```

然后打开 <http://127.0.0.1:8080/>。

> 不要直接双击 `painting.html`：`file://` 下读不到 `assets/ai/` 里的模型。
> 上传图片、对比、下载在 `http://` 下都正常。

---

## 六、上线到 GitHub Pages

仓库是 `https://github.com/12138chuan/ai4`，网站是
`https://12138chuan.github.io/ai4/`。

### 1. 上传文件

1. 打开 `https://github.com/12138chuan/ai4`。
2. **Add file → Upload files**。
3. 把本文件夹里的**内容**一起拖进去（不要拖 `ai4` 这个外层文件夹）：
   - `index.html`、`painting.html`、`knowledge.html`、`homework.html`
   - `assets/`、`homework/`、`mlp-quest/`
   - `README.md`、`start.bat`、`先看这个.txt`
4. 写一句说明，点 **Commit changes**。
5. 等 1–3 分钟，打开 `https://12138chuan.github.io/ai4/`。

> 同名文件会覆盖；`index.html` 必须在仓库根目录。
> **不要拖最外层的 `ai4` 文件夹**，否则网址会变成 `/ai4/ai4/`。

### 2. 开启 Pages

1. 进入仓库 **Settings → Pages**。
2. **Build and deployment → Source** 选 **Deploy from a branch**。
3. **Branch** 选 `main`，目录选 `/ (root)`，点 **Save**。
4. 等 1–3 分钟，访问 `https://12138chuan.github.io/ai4/`。

> 仓库必须是 **Public**；免费账号的 Pages 只对公开仓库开放。
> 如果 404：先看 Settings → Pages 是否显示 “Your site is live at …”，再等一分钟，Ctrl+F5 强刷。

### 3. 以后每次改动的两种方式

**方式 A：网页上传（偶尔改几张图/几个文件）**

- 改文字：打开对应 `.html` → 右上角铅笔 → 改 → Commit。
- 换图片/加文件：**Add file → Upload files** → 只拖改过的文件 → 同名覆盖 → Commit。
- 等 1–2 分钟刷新，Ctrl+F5。

**方式 B：GitHub Desktop（推荐，改得多时最省事）**

1. 安装 GitHub Desktop，登录 `12138chuan`。
2. **File → Clone repository → `12138chuan/ai4`**，选一个本地文件夹，例如 `D:\ai4-site`。
3. 以后改文件：直接在这个文件夹里改；或把新文件覆盖进去。
4. 打开 GitHub Desktop，左下角写一句说明，点 **Commit to main**。
5. 点 **Push origin**，等 1–2 分钟刷新网站。

> 不要每次新建仓库；同一个 `ai4` 仓库一直用下去，历史记录还能回退。

### 4. 几条不要踩的坑

- 不要把 `index.html` 放进子文件夹；它必须在根目录。
- 不要改文件名大小写（GitHub Pages 区分大小写）。
- 不要用 `C:\...` 或 `/ai4/...` 这种绝对路径，站内链接一律用相对路径。
- `assets/ai/` 约 21 MB（含样例图），上传时不要漏掉模型分片；少了任何一片，模型都加载不了。
- 图片替换后如果没变化，先 Ctrl+F5；还不行的，等 2 分钟再看 Pages 的部署状态。

---

## 七、AI 画风实验室说明

### 它是怎么工作的

1. **读风格**：MobileNet 风格编码器把参考画压成 `1×1×1×100` 的风格向量。
2. **保构图**：文字描述先在浏览器里生成一张 512×512 的构图底稿；或者直接使用你上传的照片。
3. **本地重绘**：Transformer 迁移网络把风格向量注入底稿，在 WebGL 上输出新画。
   画风强度是最终输出与底稿的混合比例（0 = 完全底稿，100 = 完全迁移）。

### 三个边界

- **文字只负责构图**：这里没有接大模型文生图。文字会被翻译成「山 / 海 / 城市 / 人 /
  花 / 猫 / 星空 / 静物 / 抽象」等构图，再由风格迁移上色。想要更准的构图，请上传照片。
- **不是复制原画**：任意风格迁移只学统计特征，不能复刻原画的具体内容，也做不到像素级 90%。
- **只使用你有权使用的图**：公版名画可以随便试；别人的作品请先获得授权。商业使用前
  请自行确认版权与署名要求。

### 想换模型 / 加画风

- 模型文件和路径在 `assets/ai/README.md` 里。
- 快速网络：`assets/ai/transform-sep/model.json` + 1 个分片。
- 精细网络：`assets/ai/transform/model.json` + 2 个分片。
- 风格编码器：`assets/ai/style/model.json` + 3 个分片。
- 要换模型，保持目录结构不变，替换 `model.json` 和同名分片即可；`painting.js` 里的
  `MODELS` 常量指向这三个路径。

---

## 八、兼容性与隐私

- Chrome / Edge / Firefox / Safari 最近两年版本。
- 手机端已做响应式；画布、控制台、历史都会自动堆叠。
- 不加载外部字体、图标、统计脚本；模型、TensorFlow.js、样例图都在本地。
- 图片只在浏览器内存里处理，不上传任何服务器；没有账号、没有 Key、没有后端。
- 作业二的 MLP 训练完全在浏览器里完成，不上传数据。

---

## 九、公版名画

`assets/ai/samples/` 里的三张参考画均为公有领域作品：

- 文森特·梵高《星月夜》，1889。
- 克劳德·莫奈《日出·印象》，1872。
- 葛饰北斋《神奈川冲浪里》，1831。

它们只作为「画风参考」的示例，不代表本站对原作者或作品主张任何权利。

---

## 十、说明

本站为《人工智能通识》课程作业与个人作品集。页面中的数据集为教学用的合成数据，
模型规模很小，结论仅用于演示概念，不代表真实应用效果。AI 画风实验室使用的是
开源任意风格迁移模型，不是工业级图像生成模型；输出质量受参考画、底稿、设备 GPU
和浏览器 WebGL 实现影响。
