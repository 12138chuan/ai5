/* ==========================================================
   AI 画风实验室
   开源任意风格迁移 · TensorFlow.js + Magenta 模型
   ========================================================== */
(function () {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };

  const el = {
    studio: $('studio'),
    styleDrop: $('styleDrop'),
    styleFile: $('styleFile'),
    styleEmpty: $('styleEmpty'),
    styleFilled: $('styleFilled'),
    styleThumb: $('styleThumb'),
    styleName: $('styleName'),
    styleState: $('styleState'),
    samples: $('samples'),
    dna: $('dna'),
    dnaLabel: $('dnaLabel'),
    dnaPalette: $('dnaPalette'),
    dnaStats: $('dnaStats'),

    prompt: $('prompt'),
    promptCount: $('promptCount'),
    chips: $('chips'),
    seed: $('seed'),
    dice: $('dice'),
    textPane: $('textPane'),
    imagePane: $('imagePane'),
    contentDrop: $('contentDrop'),
    contentFile: $('contentFile'),
    contentEmpty: $('contentEmpty'),
    contentFilled: $('contentFilled'),
    contentThumb: $('contentThumb'),
    contentName: $('contentName'),

    strength: $('strength'),
    vStrength: $('vStrength'),
    sizeSeg: $('sizeSeg'),
    qualitySeg: $('qualitySeg'),
    compareToggle: $('compareToggle'),

    generateBtn: $('generateBtn'),
    generateLabel: $('generateLabel'),
    enginePill: $('enginePill'),

    canvasShell: $('canvasShell'),
    baseCanvas: $('baseCanvas'),
    art: $('art'),
    empty: $('empty'),
    loading: $('loading'),
    loadingText: $('loadingText'),
    loadingSub: $('loadingSub'),
    loadBar: $('loadBar'),
    compareUI: $('compareUI'),
    compareLine: $('compareLine'),
    canvasTag: $('canvasTag'),
    status: $('status'),
    liveDot: $('liveDot'),
    metaModel: $('metaModel'),
    metaTime: $('metaTime'),
    compareRow: $('compareRow'),
    compareRange: $('compareRange'),
    compareBtn: $('compareBtn'),
    download: $('download'),
    history: $('history'),
    histCount: $('histCount'),
    toast: $('toast')
  };

  const MODELS = {
    style: 'assets/ai/style/model.json',
    fast: 'assets/ai/transform-sep/model.json',
    fine: 'assets/ai/transform/model.json'
  };
  const MODEL_LABEL = {
    fast: '快速 · 可分离卷积',
    fine: '精细 · 原始网络'
  };
  const SAMPLE_META = {
    vangogh: { name: '星月夜', file: 'style-vangogh.jpg' },
    monet: { name: '日出·印象', file: 'style-monet.jpg' },
    hokusai: { name: '神奈川冲浪里', file: 'style-hokusai.jpg' }
  };

  const state = {
    styleImage: null,
    styleName: '',
    styleURL: null,
    styleToken: 0,
    styleKey: '',
    styleBottleneck: null,
    bottleneckToken: -1,
    contentImage: null,
    contentName: '',
    contentURL: null,
    mode: 'text',
    seed: 2026,
    size: 512,
    quality: 'fast',
    strength: 82,
    busy: false,
    comparing: false,
    lastBase: null,
    current: null,
    history: [],
    compareRequested: false
  };

  const engine = {
    ready: false,
    backend: '',
    styleNet: null,
    fast: null,
    fine: null,
    loading: null,
    warmed: false
  };

  /* ---------- 小工具 ---------- */

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let toastTimer = 0;
  function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('is-on'); }, 3200);
  }

  function setStatus(text, kind) {
    el.status.textContent = text;
    el.liveDot.className = 'live-dot' + (kind ? ' is-' + kind : '');
  }

  function setEngine(kind, text) {
    el.enginePill.className = 'engine-pill' + (kind ? ' is-' + kind : '');
    el.enginePill.lastElementChild.textContent = text;
  }

  function setLoading(text, sub, percent) {
    el.loading.hidden = false;
    el.loadingText.textContent = text;
    if (sub) el.loadingSub.textContent = sub;
    if (typeof percent === 'number') {
      el.loadBar.style.animation = 'none';
      el.loadBar.style.width = clamp(percent, 2, 100) + '%';
      el.loadBar.style.transform = 'none';
    } else {
      el.loadBar.style.animation = '';
      el.loadBar.style.width = '';
      el.loadBar.style.transform = '';
    }
  }

  function hideLoading(delay) {
    setTimeout(function () {
      if (!state.busy) el.loading.hidden = true;
    }, delay == null ? 0 : delay);
  }

  function setCanvasSize(canvas, size) {
    if (canvas.width !== size) canvas.width = size;
    if (canvas.height !== size) canvas.height = size;
  }

  function fitImage(img, size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#101014';
    ctx.fillRect(0, 0, size, size);
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.max(size / iw, size / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
    return canvas;
  }

  function loadImage(url) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('图片读取失败')); };
      img.src = url;
    });
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('没有选择文件'));
      if (!/^image\//.test(file.type)) return reject(new Error('请选择图片文件'));
      if (file.size > 24 * 1024 * 1024) return reject(new Error('图片超过 24 MB，请先压缩'));
      const url = URL.createObjectURL(file);
      loadImage(url).then(function (img) {
        resolve({ img: img, url: url });
      }).catch(function (err) {
        URL.revokeObjectURL(url);
        reject(err);
      });
    });
  }

  function revoke(url) {
    if (url && url.indexOf('blob:') === 0) URL.revokeObjectURL(url);
  }

  /* ---------- 风格指纹 ---------- */

  function analyzeStyle(img) {
    const size = 120;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.max(size / iw, size / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
    const data = ctx.getImageData(0, 0, size, size).data;

    const points = [];
    let sumL = 0;
    let sumS = 0;
    let sumWarm = 0;
    const lums = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const l = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        lums[y * size + x] = l;
        sumL += l;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        sumS += mx === 0 ? 0 : (mx - mn) / mx;
        sumWarm += (r - b) / 255;
        if (x % 2 === 0 && y % 2 === 0) points.push([r, g, b, l]);
      }
    }
    const n = size * size;
    const brightness = sumL / n;
    const saturation = sumS / n;
    const warmth = sumWarm / n;
    let variance = 0;
    for (let i = 0; i < lums.length; i++) {
      const d = lums[i] - brightness;
      variance += d * d;
    }
    const contrast = Math.sqrt(variance / lums.length);

    // Sobel 边缘密度
    let edges = 0;
    let edgeTotal = 0;
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const i = y * size + x;
        const gx =
          -lums[i - size - 1] + lums[i - size + 1] +
          -2 * lums[i - 1] + 2 * lums[i + 1] +
          -lums[i + size - 1] + lums[i + size + 1];
        const gy =
          -lums[i - size - 1] - 2 * lums[i - size] - lums[i - size + 1] +
          lums[i + size - 1] + 2 * lums[i + size] + lums[i + size + 1];
        const mag = Math.sqrt(gx * gx + gy * gy);
        if (mag > 0.16) edges++;
        edgeTotal++;
      }
    }
    const edgeDensity = edgeTotal ? edges / edgeTotal : 0;

    const palette = kmeans(points, 5, 9);

    const warmTag = warmth > 0.07 ? '暖调' : warmth < -0.07 ? '冷调' : '中性调';
    const brightTag = brightness > 0.58 ? '明亮' : brightness < 0.34 ? '暗调' : '中间调';
    const edgeLabel = edgeDensity > 0.24 ? '细密' : edgeDensity < 0.1 ? '色块' : '中等';
    const edgeTag = edgeLabel + '笔触';

    return {
      palette: palette,
      brightness: brightness,
      saturation: saturation,
      contrast: contrast,
      warmth: warmth,
      edgeDensity: edgeDensity,
      edgeLabel: edgeLabel,
      tags: [warmTag, brightTag, edgeTag]
    };
  }

  function kmeans(points, k, iterations) {
    if (!points.length) {
      return ['#1a1a1e', '#3a3430', '#6b5c4e', '#a38d72', '#ded1bc'];
    }
    const sorted = points.slice().sort(function (a, b) { return a[3] - b[3]; });
    const centers = [];
    for (let i = 0; i < k; i++) {
      const idx = Math.min(sorted.length - 1, Math.floor((i + 0.5) * sorted.length / k));
      centers.push([sorted[idx][0], sorted[idx][1], sorted[idx][2]]);
    }

    for (let it = 0; it < iterations; it++) {
      const sums = [];
      const counts = [];
      for (let i = 0; i < k; i++) {
        sums.push([0, 0, 0]);
        counts.push(0);
      }
      for (let p = 0; p < points.length; p++) {
        const pt = points[p];
        let best = 0;
        let bestD = Infinity;
        for (let c = 0; c < k; c++) {
          const dr = pt[0] - centers[c][0];
          const dg = pt[1] - centers[c][1];
          const db = pt[2] - centers[c][2];
          const d = dr * dr + dg * dg + db * db;
          if (d < bestD) { bestD = d; best = c; }
        }
        sums[best][0] += pt[0];
        sums[best][1] += pt[1];
        sums[best][2] += pt[2];
        counts[best]++;
      }
      for (let c = 0; c < k; c++) {
        if (counts[c] > 0) {
          centers[c][0] = sums[c][0] / counts[c];
          centers[c][1] = sums[c][1] / counts[c];
          centers[c][2] = sums[c][2] / counts[c];
        } else {
          const pt = points[Math.floor((c + 0.5) * points.length / k)];
          centers[c][0] = pt[0];
          centers[c][1] = pt[1];
          centers[c][2] = pt[2];
        }
      }
    }

    const result = centers.map(function (c) {
      return [Math.round(c[0]), Math.round(c[1]), Math.round(c[2])];
    });
    result.sort(function (a, b) {
      return (0.2126 * b[0] + 0.7152 * b[1] + 0.0722 * b[2]) -
        (0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]);
    });
    return result.map(function (c) {
      return '#' + c.map(function (v) {
        return clamp(v, 0, 255).toString(16).padStart(2, '0');
      }).join('');
    });
  }

  function renderDNA(dna) {
    el.dna.hidden = false;
    el.dnaPalette.innerHTML = dna.palette.map(function (c) {
      return '<i style="background:' + c + '" title="' + c + '"></i>';
    }).join('');
    const cells = [
      ['明度', Math.round(dna.brightness * 100)],
      ['饱和', Math.round(clamp(dna.saturation, 0, 1) * 100)],
      ['对比', Math.round(clamp(dna.contrast * 3.2, 0, 1) * 100)],
      ['笔触', dna.edgeLabel]
    ];
    el.dnaStats.innerHTML = cells.map(function (c) {
      return '<span><b>' + c[0] + '</b>' + c[1] + '</span>';
    }).join('');
    el.dnaLabel.textContent = dna.tags.join(' · ');
  }

  /* ---------- 上传 ---------- */

  function updateGenerateState() {
    if (state.busy) {
      el.generateBtn.disabled = true;
      el.generateLabel.textContent = '正在迁移…';
      return;
    }
    if (!state.styleImage) {
      el.generateBtn.disabled = true;
      el.generateLabel.textContent = '先上传一幅画';
      return;
    }
    el.generateBtn.disabled = false;
    el.generateLabel.textContent = '开始迁移 →';
  }

  async function setStyleFromFile(file) {
    if (state.busy) {
      toast('正在迁移，完成后再换参考画');
      return;
    }
    try {
      el.styleState.textContent = '读取中';
      const result = await readFile(file);
      setStyle(result.img, file.name.replace(/\.[^.]+$/, ''), '', result.url);
    } catch (err) {
      el.styleState.textContent = '读取失败';
      toast(err.message);
    }
  }

  function setStyle(img, name, key, url) {
    if (state.styleURL && state.styleURL !== url) revoke(state.styleURL);
    if (state.styleBottleneck) {
      state.styleBottleneck.dispose();
      state.styleBottleneck = null;
    }
    state.bottleneckToken = -1;
    state.styleImage = img;
    state.styleName = name || '参考画';
    state.styleURL = url || img.src;
    state.styleKey = key || '';
    state.styleToken++;

    el.styleThumb.src = state.styleURL;
    el.styleFilled.hidden = false;
    el.styleEmpty.hidden = true;
    el.styleName.textContent = state.styleName;
    el.styleState.textContent = '已就绪';
    el.styleState.classList.add('is-ready');

    Array.prototype.forEach.call(el.samples.querySelectorAll('.sample'), function (b) {
      b.classList.toggle('is-on', b.dataset.sample === key);
    });

    try {
      const dna = analyzeStyle(img);
      renderDNA(dna);
    } catch (err) {
      el.dna.hidden = true;
      console.warn('DNA analysis failed', err);
    }

    updateGenerateState();
    setStatus('画风已就绪 · 可以开始迁移', 'ready');
    if (state.current) {
      el.canvasTag.hidden = false;
      el.canvasTag.textContent = '画风：' + state.styleName;
    }
  }

  function setContent(img, name, url) {
    if (state.contentURL) revoke(state.contentURL);
    state.contentImage = img;
    state.contentName = name || '底稿';
    state.contentURL = url;
    el.contentThumb.src = url || img.src;
    el.contentFilled.hidden = false;
    el.contentEmpty.hidden = true;
    el.contentName.textContent = state.contentName;
    setStatus('底稿已就绪 · 可以开始迁移', 'ready');
  }

  async function loadSample(key) {
    const meta = SAMPLE_META[key];
    if (!meta) return;
    el.styleState.textContent = '读取中';
    try {
      const url = 'assets/ai/samples/' + meta.file;
      const img = await loadImage(url);
      setStyle(img, meta.name, key, url);
    } catch (err) {
      el.styleState.textContent = '读取失败';
      toast('示例画读取失败，请刷新试试');
    }
  }

  /* ---------- 模型 ---------- */

  async function ensureTransform(quality, stage) {
    if (engine[quality]) return engine[quality];
    const path = MODELS[quality];
    if (stage) {
      stage(quality === 'fast' ? '正在加载快速网络…' : '正在加载精细网络…',
        quality === 'fast' ? '2.3 MB · 可分离卷积' : '8.2 MB · 原始网络',
        quality === 'fast' ? 66 : 72);
    }
    engine[quality] = await tf.loadGraphModel(path);
    return engine[quality];
  }

  async function initEngine(stage) {
    if (engine.ready && engine[state.quality]) return;
    if (engine.loading) { await engine.loading; return; }

    engine.loading = (async function () {
      if (location.protocol === 'file:') {
        throw new Error('FILE_PROTOCOL');
      }
      if (typeof tf === 'undefined') {
        throw new Error('TensorFlow.js 没有加载');
      }
      if (!engine.styleNet) {
        setEngine('busy', '连接 WebGL…');
        stage('正在连接 WebGL…', '模型运行在你的显卡上', 8);
        let ok = true;
        try {
          await tf.setBackend('webgl');
          await tf.ready();
        } catch (err) {
          ok = false;
        }
        if (!ok || tf.getBackend() !== 'webgl') {
          try {
            await tf.setBackend('cpu');
            await tf.ready();
          } catch (err) {
            throw new Error('浏览器不支持 WebGL / CPU 推理');
          }
        }
        engine.backend = tf.getBackend();
        if (engine.backend !== 'webgl') {
          toast('没有 WebGL，已切到 CPU，速度会慢很多');
        }
      }

      if (!engine.styleNet) {
        setEngine('busy', '加载风格编码器…');
        stage('正在加载风格编码器…', 'MobileNet · 约 11 MB', 22);
        engine.styleNet = await tf.loadGraphModel(MODELS.style);
      }

      if (!engine[state.quality]) {
        setEngine('busy', '加载迁移网络…');
        await ensureTransform(state.quality, stage);
      }

      engine.ready = true;
      setEngine('ready', engine.backend.toUpperCase() + ' 引擎就绪');
      stage('模型就绪', '开始读取画风', 78);
    })();

    try {
      await engine.loading;
    } finally {
      engine.loading = null;
    }
  }

  async function getBottleneck(stage) {
    if (state.styleBottleneck && state.bottleneckToken === state.styleToken) {
      return state.styleBottleneck;
    }
    stage('正在读取这幅画的风格…', '编码成 100 维风格向量', 82);
    await tf.nextFrame();
    const c = fitImage(state.styleImage, 256);
    const bottleneck = tf.tidy(function () {
      return engine.styleNet.predict(
        tf.browser.fromPixels(c).toFloat().div(tf.scalar(255)).expandDims(0)
      );
    });
    if (state.styleBottleneck) state.styleBottleneck.dispose();
    state.styleBottleneck = bottleneck;
    state.bottleneckToken = state.styleToken;
    return bottleneck;
  }

  async function stylize(base, bottleneck, quality, size) {
    const net = engine[quality];
    if (!net) throw new Error('迁移网络尚未加载');
    const out = tf.tidy(function () {
      const x = tf.browser.fromPixels(base).toFloat().div(tf.scalar(255)).expandDims(0);
      const y = net.predict([x, bottleneck]);
      return y.squeeze();
    });
    const work = document.createElement('canvas');
    work.width = size;
    work.height = size;
    try {
      await tf.browser.toPixels(out, work);
    } finally {
      out.dispose();
    }
    return work;
  }

  /* ---------- 生成 ---------- */

  function paintBase(base) {
    setCanvasSize(el.baseCanvas, state.size);
    setCanvasSize(el.art, state.size);
    const bctx = el.baseCanvas.getContext('2d');
    bctx.clearRect(0, 0, state.size, state.size);
    bctx.drawImage(base, 0, 0, state.size, state.size);

    const actx = el.art.getContext('2d');
    actx.clearRect(0, 0, state.size, state.size);
    actx.drawImage(base, 0, 0, state.size, state.size);
  }

  function paintArt(base, stylized, strength) {
    const ctx = el.art.getContext('2d');
    ctx.clearRect(0, 0, state.size, state.size);
    ctx.drawImage(base, 0, 0, state.size, state.size);
    if (strength > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(strength, 0, 1);
      ctx.drawImage(stylized, 0, 0, state.size, state.size);
      ctx.restore();
    }
  }

  async function runGenerate(event) {
    if (event) event.preventDefault();
    if (state.busy) return;

    if (!state.styleImage) {
      toast('先上传一幅画，或点一张公版名画');
      el.styleDrop.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (state.mode === 'image' && !state.contentImage) {
      toast('切到了底稿模式，先上传一张底稿或照片');
      el.contentDrop.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (location.protocol === 'file:') {
      setStatus('file:// 不能加载模型，请用 start.bat 打开', 'error');
      setEngine('error', '需要本地服务器');
      toast('直接双击打不开模型：请双击 start.bat，或放到 GitHub Pages 上');
      return;
    }

    state.busy = true;
    state.compareRequested = el.compareToggle.checked;
    state.current = null;
    updateGenerateState();
    setCompare(false);
    el.download.disabled = true;
    el.compareBtn.disabled = true;
    el.canvasTag.hidden = true;
    el.empty.hidden = true;
    setEngine('busy', '准备迁移…');
    setStatus('正在准备模型…', 'busy');
    setLoading('正在准备模型…', '第一次会慢一点', 5);

    const prompt = (el.prompt.value || '').trim() || '雪山日出，云海翻涌';
    const seed = parseInt(el.seed.value, 10) || 2026;

    try {
      await initEngine(function (text, sub, percent) {
        setLoading(text, sub, percent);
      });

      const bottleneck = await getBottleneck(function (text, sub, percent) {
        setLoading(text, sub, percent);
      });

      setLoading('正在铺构图底稿…', state.mode === 'text' ? '文字 → 构图' : '保留原图构图', 86);
      await tf.nextFrame();

      let base;
      if (state.mode === 'image') {
        base = fitImage(state.contentImage, state.size);
      } else {
        base = window.YaoSketch.build(prompt, state.size, seed);
      }
      state.lastBase = base;
      paintBase(base);

      setLoading('正在迁移笔触…',
        engine.warmed ? 'WebGL 推理 · ' + state.size + ' × ' + state.size
          : '首次推理要编译 WebGL 着色器，可能稍慢',
        92);
      await tf.nextFrame();
      const t0 = performance.now();
      const stylized = await stylize(base, bottleneck, state.quality, state.size);
      engine.warmed = true;
      const elapsed = (performance.now() - t0) / 1000;

      paintArt(base, stylized, state.strength / 100);
      state.current = {
        baseURL: base.toDataURL('image/png'),
        artURL: el.art.toDataURL('image/png'),
        label: state.mode === 'text' ? prompt : state.contentName,
        styleName: state.styleName,
        model: MODEL_LABEL[state.quality],
        time: elapsed,
        strength: state.strength,
        size: state.size
      };

      el.canvasTag.hidden = false;
      el.canvasTag.textContent = '画风：' + state.styleName;
      el.metaModel.textContent = MODEL_LABEL[state.quality];
      el.metaTime.textContent = elapsed.toFixed(1) + ' s';
      el.download.disabled = false;
      el.compareBtn.disabled = false;
      setStatus('画好了 · 画风强度 ' + state.strength + '%', 'ready');
      setEngine('ready', engine.backend.toUpperCase() + ' 引擎就绪');

      pushHistory(state.current);
      if (state.compareRequested) {
        setCompare(true);
        el.compareToggle.checked = true;
      }
      toast('迁移完成 · ' + elapsed.toFixed(1) + ' 秒');
    } catch (err) {
      console.error(err);
      const msg = String(err && err.message || err);
      if (msg === 'FILE_PROTOCOL' || location.protocol === 'file:') {
        setStatus('file:// 不能加载模型，请用 start.bat 打开', 'error');
        setEngine('error', '需要本地服务器');
        toast('请双击 start.bat，或把网站放到 GitHub Pages 上再试');
      } else {
        setStatus('迁移失败：' + msg.slice(0, 70), 'error');
        setEngine('error', '迁移失败');
        toast('迁移失败：' + msg.slice(0, 90));
      }
      if (!state.current) el.empty.hidden = false;
    } finally {
      state.busy = false;
      updateGenerateState();
      hideLoading(180);
    }
  }

  /* ---------- 历史 ---------- */

  function pushHistory(item) {
    state.history.unshift(item);
    if (state.history.length > 8) state.history.length = 8;
    renderHistory();
  }

  function renderHistory() {
    if (!state.history.length) {
      el.history.innerHTML = '<p class="history-empty">生成后会在这里留下缩略图，点一下就能回到那一张。</p>';
      el.histCount.textContent = '0 / 8';
      return;
    }
    el.history.innerHTML = state.history.map(function (item, i) {
      const label = escapeHTML((item.label || '未命名').slice(0, 16));
      return '<button type="button" class="history-item" data-index="' + i + '" title="' +
        escapeHTML(item.label || '') + ' · ' + escapeHTML(item.styleName) + '">' +
        '<img src="' + item.artURL + '" alt="第 ' + (i + 1) + ' 张迁移作品" loading="lazy" />' +
        '<em>' + (i + 1 < 10 ? '0' + (i + 1) : i + 1) + ' · ' + label + '</em>' +
        '</button>';
    }).join('');
    el.histCount.textContent = state.history.length + ' / 8';
  }

  async function restoreHistory(index) {
    const item = state.history[index];
    if (!item || state.busy) return;
    try {
      const size = item.size || 512;
      state.size = size;
      setCanvasSize(el.baseCanvas, size);
      setCanvasSize(el.art, size);
      state.lastBase = await loadImage(item.baseURL);
      const artImg = await loadImage(item.artURL);
      const bctx = el.baseCanvas.getContext('2d');
      bctx.clearRect(0, 0, size, size);
      bctx.drawImage(state.lastBase, 0, 0, size, size);
      const actx = el.art.getContext('2d');
      actx.clearRect(0, 0, size, size);
      actx.drawImage(artImg, 0, 0, size, size);
      el.empty.hidden = true;
      el.download.disabled = false;
      el.compareBtn.disabled = false;
      el.canvasTag.hidden = false;
      el.canvasTag.textContent = '画风：' + item.styleName;
      el.metaModel.textContent = item.model;
      el.metaTime.textContent = item.time.toFixed(1) + ' s';
      setStatus('回看 · ' + (index + 1) + ' / ' + state.history.length, 'ready');
      setCompare(true);
      el.compareToggle.checked = true;
      Array.prototype.forEach.call(el.history.querySelectorAll('.history-item'), function (b, i) {
        b.classList.toggle('is-on', i === index);
      });
      toast('已回到这一张 · ' + item.label.slice(0, 24));
    } catch (err) {
      toast('这张图读取失败');
    }
  }

  /* ---------- 对比 / 下载 ---------- */

  function updateCompare(value) {
    const v = clamp(parseInt(value, 10) || 0, 0, 100);
    el.canvasShell.style.setProperty('--clip', v + '%');
    el.compareLine.style.left = v + '%';
  }

  function setCompare(on) {
    const has = !!state.lastBase;
    state.comparing = !!on && has;
    el.canvasShell.classList.toggle('is-compare', state.comparing);
    el.compareUI.hidden = !state.comparing;
    el.compareRow.hidden = !state.comparing;
    el.compareBtn.textContent = state.comparing ? '关闭对比' : '对比底稿';
    if (state.comparing) updateCompare(el.compareRange.value);
  }

  function downloadArt() {
    if (!state.current) {
      toast('先生成一张画');
      return;
    }
    el.art.toBlob(function (blob) {
      if (!blob) { toast('导出失败，请重试'); return; }
      const a = document.createElement('a');
      const d = new Date();
      a.href = URL.createObjectURL(blob);
      a.download = 'yao-style-' +
        d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' +
        pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      toast('PNG 已开始下载');
    }, 'image/png');
  }

  /* ---------- 事件 ---------- */

  function bindDrop(label, input, handler) {
    ['dragenter', 'dragover'].forEach(function (type) {
      label.addEventListener(type, function (e) {
        e.preventDefault();
        e.stopPropagation();
        label.classList.add('is-drag');
      });
    });
    ['dragleave', 'dragend', 'drop'].forEach(function (type) {
      label.addEventListener(type, function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (type !== 'dragleave' || e.relatedTarget === null) label.classList.remove('is-drag');
      });
    });
    label.addEventListener('drop', function (e) {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handler(file);
    });
    input.addEventListener('change', function () {
      const file = input.files && input.files[0];
      if (file) handler(file);
      input.value = '';
    });
  }

  bindDrop(el.styleDrop, el.styleFile, setStyleFromFile);

  bindDrop(el.contentDrop, el.contentFile, async function (file) {
    if (state.busy) {
      toast('正在迁移，完成后再换底稿');
      return;
    }
    try {
      const result = await readFile(file);
      setContent(result.img, file.name.replace(/\.[^.]+$/, ''), result.url);
      switchMode('image');
    } catch (err) {
      toast(err.message);
    }
  });

  el.samples.addEventListener('click', function (e) {
    const btn = e.target.closest('.sample');
    if (!btn || state.busy) return;
    loadSample(btn.dataset.sample);
  });

  el.prompt.addEventListener('input', function () {
    el.promptCount.textContent = el.prompt.value.length + ' / 120';
  });
  el.chips.addEventListener('click', function (e) {
    const btn = e.target.closest('button[data-p]');
    if (!btn) return;
    el.prompt.value = btn.dataset.p;
    el.promptCount.textContent = el.prompt.value.length + ' / 120';
    el.prompt.focus();
  });

  el.dice.addEventListener('click', function () {
    el.seed.value = String(Math.floor(Math.random() * 999999) + 1);
  });

  el.strength.addEventListener('input', function () {
    state.strength = parseInt(el.strength.value, 10) || 0;
    el.vStrength.textContent = state.strength;
    el.strength.style.setProperty('--fill', state.strength + '%');
  });

  el.sizeSeg.addEventListener('click', function (e) {
    const btn = e.target.closest('button[data-size]');
    if (!btn || state.busy) return;
    state.size = parseInt(btn.dataset.size, 10);
    Array.prototype.forEach.call(el.sizeSeg.querySelectorAll('button'), function (b) {
      b.classList.toggle('is-on', b === btn);
    });
  });

  el.qualitySeg.addEventListener('click', function (e) {
    const btn = e.target.closest('button[data-quality]');
    if (!btn || state.busy) return;
    state.quality = btn.dataset.quality;
    Array.prototype.forEach.call(el.qualitySeg.querySelectorAll('button'), function (b) {
      b.classList.toggle('is-on', b === btn);
    });
    el.metaModel.textContent = MODEL_LABEL[state.quality];
  });

  Array.prototype.forEach.call(document.querySelectorAll('.mode-tabs button'), function (btn) {
    btn.addEventListener('click', function () {
      if (state.busy) return;
      switchMode(btn.dataset.mode);
    });
  });

  function switchMode(mode) {
    state.mode = mode;
    Array.prototype.forEach.call(document.querySelectorAll('.mode-tabs button'), function (b) {
      const on = b.dataset.mode === mode;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    el.textPane.hidden = mode !== 'text';
    el.imagePane.hidden = mode !== 'image';
  }

  el.compareBtn.addEventListener('click', function () {
    setCompare(!state.comparing);
    el.compareToggle.checked = state.comparing;
  });

  el.compareToggle.addEventListener('change', function () {
    if (el.compareToggle.checked) {
      if (state.lastBase) {
        setCompare(true);
      } else {
        el.compareToggle.checked = false;
        toast('先生成一张画，才有底稿可以对比');
      }
    } else {
      setCompare(false);
    }
  });

  el.compareRange.addEventListener('input', function () {
    updateCompare(el.compareRange.value);
  });

  el.download.addEventListener('click', downloadArt);

  el.history.addEventListener('click', function (e) {
    const btn = e.target.closest('.history-item');
    if (!btn) return;
    restoreHistory(parseInt(btn.dataset.index, 10));
  });

  el.studio.addEventListener('submit', runGenerate);

  // 防止在页面上误拖文件时浏览器直接打开
  window.addEventListener('dragover', function (e) { e.preventDefault(); });
  window.addEventListener('drop', function (e) { e.preventDefault(); });

  /* ---------- 初始化 ---------- */

  el.promptCount.textContent = el.prompt.value.length + ' / 120';
  el.strength.style.setProperty('--fill', el.strength.value + '%');
  el.vStrength.textContent = el.strength.value;
  state.strength = parseInt(el.strength.value, 10);
  setCompare(false);
  updateGenerateState();
  el.metaModel.textContent = MODEL_LABEL[state.quality];

  if (location.protocol === 'file:') {
    setEngine('error', 'file:// 不能加载模型');
    setStatus('请双击 start.bat 打开', 'error');
  } else {
    setEngine('', '引擎待命 · 首次点击加载');
    setStatus('等待第一张画');
  }

  console.log('%c AI 画风实验室 ', 'background:#c9a87c;color:#08080a', 'Magenta arbitrary style transfer · TFJS');
})();
