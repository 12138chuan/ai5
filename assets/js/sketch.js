/* ==========================================================
   构图底稿生成器
   文字只决定“画什么”，不负责画风。
   画风由上传的参考画经神经网络迁移得到。
   ========================================================== */
(function () {
  'use strict';

  const TAU = Math.PI * 2;

  const PALETTES = {
    dawn: {
      sky: ['#252338', '#6d4b63', '#cf7f66', '#f3c397'],
      sun: '#ffd9a4', glow: '#ffb173',
      far: '#6d5870', mid: '#493b51', near: '#211c2b',
      water: ['#d79a78', '#6a5064', '#2a2334'],
      accent: '#f0b98c', light: '#ffe3bd', dark: '#17131f', skin: '#e6bd9f'
    },
    day: {
      sky: ['#7fa9bf', '#b9d4d7', '#e8e0c8', '#f7e7c9'],
      sun: '#fff3cf', glow: '#ffe3a5',
      far: '#728d8d', mid: '#4f6d67', near: '#2e443c',
      water: ['#a9c7c6', '#5f8885', '#2e4d4b'],
      accent: '#d6b784', light: '#fff2d4', dark: '#1c2a26', skin: '#e8c3a4'
    },
    night: {
      sky: ['#060b18', '#0e1b35', '#1e3358', '#38527a'],
      sun: '#f3e8c9', glow: '#9db8e8',
      far: '#1b2b48', mid: '#111c33', near: '#080d18',
      water: ['#1b3355', '#0d1a30', '#050a12'],
      accent: '#f2c56f', light: '#cfe0ff', dark: '#04070d', skin: '#d9b092'
    },
    spring: {
      sky: ['#edd8dc', '#f6e5e3', '#d8e6d9', '#bfd7c4'],
      sun: '#fff1d2', glow: '#ffd9c9',
      far: '#b7c7b2', mid: '#8ba58c', near: '#5c7962',
      water: ['#d9e4dd', '#a8c4b7', '#6d9484'],
      accent: '#e8a9bb', light: '#fff6ec', dark: '#34463a', skin: '#f0cdb3'
    },
    ocean: {
      sky: ['#7fb3c5', '#b9dbe0', '#e9dcc4', '#f5c99c'],
      sun: '#ffe0a6', glow: '#ffbd7d',
      far: '#6d8f9c', mid: '#3f6878', near: '#1f3d4a',
      water: ['#d9b184', '#3d7e91', '#133544'],
      accent: '#efc99a', light: '#fff1cf', dark: '#0d2631', skin: '#e4b696'
    },
    desert: {
      sky: ['#1b2340', '#4f4460', '#b57662', '#e8b27c'],
      sun: '#f7ecd2', glow: '#e8b984',
      far: '#9a6f5c', mid: '#6f4e44', near: '#3a2a2c',
      water: ['#c19168', '#8a624d', '#4a3430'],
      accent: '#e9c18d', light: '#fff0cc', dark: '#241a1c', skin: '#d8a985'
    },
    snow: {
      sky: ['#6d8498', '#9fb4c2', '#d8d9d2', '#f4efe3'],
      sun: '#fff8e8', glow: '#e8eef6',
      far: '#8da1ad', mid: '#607784', near: '#334653',
      water: ['#b7c8ce', '#6f8a94', '#334b56'],
      accent: '#cbb89c', light: '#ffffff', dark: '#1d2b33', skin: '#e8c7ad'
    },
    autumn: {
      sky: ['#5a4b52', '#a76e5c', '#d99a65', '#f0c98e'],
      sun: '#ffe0a8', glow: '#f2a86e',
      far: '#7c5b4e', mid: '#5a3f37', near: '#2d2422',
      water: ['#b5825b', '#6b4c3f', '#2e2522'],
      accent: '#d9854e', light: '#ffe2b2', dark: '#1b1514', skin: '#e0b494'
    },
    pastel: {
      sky: ['#d8cbe8', '#eddce6', '#f6e4d3', '#d9ead9'],
      sun: '#fff3cf', glow: '#ffcfd9',
      far: '#b5a7c4', mid: '#8e7fa0', near: '#5d526d',
      water: ['#dfd1e2', '#b4a5c4', '#7d6e91'],
      accent: '#e3a9c1', light: '#fff6f0', dark: '#3a3045', skin: '#f0cdb7'
    }
  };

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function between(rng, a, b) { return a + (b - a) * rng(); }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; }

  function detectScene(prompt) {
    const p = prompt || '';
    if (/鲸/.test(p) && /星|宇宙|银河|极光|深海/.test(p)) return 'space';
    if (/沙漠|沙丘|戈壁/.test(p)) return 'landscape';
    if (/星空|星河|银河|宇宙|极光|星球|外星/.test(p)) return 'space';
    if (/雨夜|霓虹|赛博|城市|街道|高楼|楼宇/.test(p)) return 'city';
    if (/女孩|少女|男孩|少年|女人|男人|肖像|人像|自拍|人物/.test(p)) return 'portrait';
    if (/猫|狗|鹿|鸟|动物|兔|狐狸/.test(p)) return 'animal';
    if (/静物|花瓶|水果|窗边|桌面|杯子|早餐/.test(p)) return 'stilllife';
    if (/山|海|湖|江|河|日出|日落|落日|黄昏|云|森林|水乡|雪|浪|礁|草原|田野/.test(p)) return 'landscape';
    if (/花|樱|玫瑰|郁金香|花园|荷|莲/.test(p)) return 'flower';
    return 'abstract';
  }

  function choosePalette(prompt, scene) {
    const p = prompt || '';
    if (/沙漠|沙丘|戈壁/.test(p)) return PALETTES.desert;
    if (/雪|冬|冰|霜/.test(p)) return PALETTES.snow;
    if (/秋|枫|落叶|金黄/.test(p)) return PALETTES.autumn;
    if (/春|樱|花|生日|少女/.test(p)) return PALETTES.spring;
    if (scene === 'city') return PALETTES.night;
    if (/夜|星|月|梦|宇宙|极光|深海/.test(p)) return PALETTES.night;
    if (/海|浪|湖|水|江南|雨|河/.test(p)) return PALETTES.ocean;
    if (/日落|落日|黄昏|夕阳|日出|清晨/.test(p)) return PALETTES.dawn;
    if (scene === 'portrait') return PALETTES.pastel;
    if (scene === 'space') return PALETTES.night;
    return PALETTES.day;
  }

  /* ---------- 基础画笔 ---------- */

  function linear(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    return g;
  }

  function radial(ctx, x, y, r, stops) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
    stops.forEach((s, i) => g.addColorStop(s[0], s[1]));
    return g;
  }

  function softEllipse(ctx, x, y, rx, ry, color, alpha, blur) {
    ctx.save();
    ctx.globalAlpha = alpha;
    if (blur) ctx.filter = 'blur(' + blur + 'px)';
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function glow(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = radial(ctx, x, y, r, [[0, color], [0.45, color], [1, 'rgba(255,255,255,0)']]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function ridge(ctx, size, baseY, amp, color, rng, steps) {
    const n = steps || 9;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-size * 0.08, size);
    for (let i = 0; i <= n; i++) {
      const x = -size * 0.08 + (size * 1.16) * i / n;
      const wave = Math.sin(i * 1.7 + rng() * 0.5) * 0.5 + Math.sin(i * 0.63 + 1.2) * 0.5;
      const y = baseY - amp * (0.28 + 0.72 * Math.abs(wave)) - rng() * amp * 0.18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(size * 1.08, size);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function pine(ctx, x, baseY, h, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.fillRect(x - h * 0.025, baseY - h * 0.15, h * 0.05, h * 0.15);
    for (let i = 0; i < 3; i++) {
      const y = baseY - h * (0.13 + i * 0.22);
      const w = h * (0.26 - i * 0.055);
      ctx.beginPath();
      ctx.moveTo(x, y - h * 0.25);
      ctx.lineTo(x - w, y);
      ctx.lineTo(x + w, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function star(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 0.9 : alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.6, r * 0.16);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
    ctx.stroke();
    ctx.restore();
  }

  function bokeh(ctx, size, rng, color, count) {
    for (let i = 0; i < count; i++) {
      const x = rng() * size;
      const y = rng() * size * 0.7;
      const r = between(rng, size * 0.008, size * 0.045);
      softEllipse(ctx, x, y, r, r, color, between(rng, 0.05, 0.16), r * 0.6);
    }
  }

  function grain(ctx, size, rng, count) {
    for (let i = 0; i < count; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.globalAlpha = between(rng, 0.014, 0.04);
      ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#000000';
      ctx.fillRect(x, y, between(rng, 0.5, 1.4), between(rng, 0.5, 1.4));
    }
    ctx.globalAlpha = 1;
  }

  function vignette(ctx, size) {
    ctx.save();
    ctx.fillStyle = radial(ctx, size / 2, size / 2, size * 0.72, [
      [0.5, 'rgba(0,0,0,0)'],
      [1, 'rgba(0,0,0,0.24)']
    ]);
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
  }

  /* ---------- 场景 ---------- */

  function landscape(ctx, size, rng, p, prompt) {
    const horizon = size * 0.57;
    const night = /夜|星|月|极光/.test(prompt);
    ctx.fillStyle = linear(ctx, 0, 0, 0, horizon, p.sky);
    ctx.fillRect(0, 0, size, size);

    if (night) {
      for (let i = 0; i < 70; i++) {
        star(ctx, rng() * size, rng() * horizon * 0.8, between(rng, 0.6, 2.2), p.light, between(rng, 0.25, 0.85));
      }
    }

    const sx = size * (night ? 0.72 : 0.66), sy = size * (night ? 0.25 : 0.3);
    glow(ctx, sx, sy, size * 0.22, p.glow, night ? 0.22 : 0.42);
    ctx.save();
    ctx.fillStyle = p.sun;
    ctx.beginPath();
    ctx.arc(sx, sy, size * (night ? 0.055 : 0.047), 0, TAU);
    ctx.fill();
    ctx.restore();

    for (let i = 0; i < 6; i++) {
      softEllipse(ctx, between(rng, 0, size), between(rng, horizon * 0.34, horizon * 0.85),
        between(rng, size * 0.08, size * 0.3), between(rng, size * 0.008, size * 0.026),
        p.light, between(rng, 0.05, 0.15), size * 0.012);
    }

    ridge(ctx, size, horizon + size * 0.015, size * 0.17, p.far, rng, 8);
    ridge(ctx, size, horizon + size * 0.045, size * 0.105, p.mid, rng, 9);

    // 江南水乡：白墙黑瓦
    if (/江南|水乡|白墙|黑瓦/.test(prompt)) {
      const y = horizon + size * 0.015;
      for (let i = 0; i < 6; i++) {
        const w = size * between(rng, 0.07, 0.12);
        const x = size * 0.08 + i * size * 0.145 + between(rng, -4, 4);
        const h = size * between(rng, 0.05, 0.09);
        ctx.fillStyle = '#e6dfd2';
        ctx.globalAlpha = 0.88;
        ctx.fillRect(x, y - h, w, h);
        ctx.fillStyle = '#2b2a2c';
        ctx.beginPath();
        ctx.moveTo(x - w * 0.09, y - h);
        ctx.lineTo(x + w * 0.5, y - h - size * 0.03);
        ctx.lineTo(x + w * 1.09, y - h);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(52,44,38,0.72)';
        ctx.fillRect(x + w * 0.2, y - h * 0.55, w * 0.16, h * 0.26);
        ctx.fillRect(x + w * 0.62, y - h * 0.55, w * 0.16, h * 0.26);
      }
    }

    ctx.fillStyle = linear(ctx, 0, horizon, 0, size, p.water);
    ctx.fillRect(0, horizon, size, size - horizon);

    // 水面反光
    ctx.save();
    ctx.globalAlpha = 0.4;
    for (let i = 0; i < 26; i++) {
      const y = horizon + (size - horizon) * (i / 26);
      const w = size * between(rng, 0.06, 0.34);
      const x = sx - w * between(rng, 0.2, 0.8);
      ctx.fillStyle = i % 3 === 0 ? p.light : p.accent;
      ctx.globalAlpha = between(rng, 0.05, 0.2);
      ctx.fillRect(x, y, w, size * between(rng, 0.0015, 0.005));
    }
    ctx.restore();

    // 近景山与树
    ridge(ctx, size, size * 1.02, size * 0.14, p.near, rng, 7);
    pine(ctx, size * 0.1, size * 0.9, size * 0.2, p.dark);
    pine(ctx, size * 0.16, size * 0.94, size * 0.12, p.dark);
    pine(ctx, size * 0.9, size * 0.92, size * 0.16, p.dark);

    if (/船|舟|帆/.test(prompt)) {
      const bx = size * 0.7, by = horizon + (size - horizon) * 0.42;
      ctx.save();
      ctx.fillStyle = p.dark;
      ctx.beginPath();
      ctx.moveTo(bx - size * 0.035, by);
      ctx.lineTo(bx + size * 0.035, by);
      ctx.lineTo(bx + size * 0.022, by + size * 0.012);
      ctx.lineTo(bx - size * 0.022, by + size * 0.012);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(bx - size * 0.001, by - size * 0.055, size * 0.002, size * 0.055);
      ctx.beginPath();
      ctx.moveTo(bx + size * 0.002, by - size * 0.052);
      ctx.lineTo(bx + size * 0.03, by - size * 0.01);
      ctx.lineTo(bx + size * 0.002, by - size * 0.01);
      ctx.closePath();
      ctx.fillStyle = 'rgba(244,239,230,0.7)';
      ctx.fill();
      ctx.restore();
    }
  }

  function city(ctx, size, rng, p, prompt) {
    const horizon = size * 0.66;
    ctx.fillStyle = linear(ctx, 0, 0, 0, horizon, p.sky);
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 50; i++) {
      star(ctx, rng() * size, rng() * horizon * 0.6, between(rng, 0.5, 1.7), p.light, between(rng, 0.15, 0.6));
    }
    glow(ctx, size * 0.78, size * 0.2, size * 0.16, p.glow, 0.14);
    ctx.fillStyle = p.sun;
    ctx.beginPath();
    ctx.arc(size * 0.78, size * 0.2, size * 0.035, 0, TAU);
    ctx.fill();

    // 远建筑
    drawSkyline(ctx, size, horizon, rng, p.far, 0.12, 0.4, 0.23);
    // 近建筑
    drawSkyline(ctx, size, horizon + size * 0.02, rng, p.near, 0.18, 0.55, 1);

    // 霓虹
    const neons = ['#ff5f8f', '#54dff2', '#ffd36b', '#b58cff', '#76ffb0'];
    for (let i = 0; i < 12; i++) {
      const x = between(rng, size * 0.06, size * 0.94);
      const y = between(rng, horizon * 0.38, horizon * 0.9);
      const c = pick(rng, neons);
      const vertical = rng() > 0.45;
      ctx.save();
      ctx.globalAlpha = between(rng, 0.5, 0.95);
      ctx.shadowColor = c;
      ctx.shadowBlur = size * 0.02;
      ctx.fillStyle = c;
      if (vertical) ctx.fillRect(x, y, size * 0.007, size * between(rng, 0.03, 0.11));
      else ctx.fillRect(x, y, size * between(rng, 0.03, 0.12), size * 0.007);
      ctx.restore();
    }

    // 路面
    ctx.fillStyle = linear(ctx, 0, horizon, 0, size, ['#151823', '#080a0f']);
    ctx.fillRect(0, horizon, size, size - horizon);

    ctx.save();
    ctx.strokeStyle = 'rgba(244,239,230,0.22)';
    ctx.lineWidth = size * 0.002;
    const vx = size * 0.5;
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(vx + i * size * 0.035, horizon);
      ctx.lineTo(vx + i * size * 0.16, size);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(244,239,230,0.4)';
    ctx.setLineDash([size * 0.02, size * 0.035]);
    ctx.beginPath();
    ctx.moveTo(vx, horizon);
    ctx.lineTo(vx, size);
    ctx.stroke();
    ctx.restore();

    // 倒影
    for (let i = 0; i < 18; i++) {
      const x = size * 0.5 + (rng() - 0.5) * size * 0.7;
      const c = pick(rng, neons);
      ctx.save();
      ctx.globalAlpha = between(rng, 0.05, 0.18);
      ctx.fillStyle = c;
      ctx.fillRect(x, horizon + rng() * (size - horizon), size * between(rng, 0.003, 0.012), size * between(rng, 0.03, 0.16));
      ctx.restore();
    }

    if (/雨|雨夜/.test(prompt)) {
      ctx.save();
      ctx.strokeStyle = 'rgba(190,215,235,0.22)';
      ctx.lineWidth = 0.8;
      for (let i = 0; i < 170; i++) {
        const x = rng() * size, y = rng() * size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - size * 0.01, y + size * 0.045);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 撑伞的人
    if (/人|女孩|男孩|行人/.test(prompt)) {
      const x = size * 0.32, y = size * 0.78;
      ctx.save();
      ctx.fillStyle = '#07070a';
      ctx.beginPath();
      ctx.ellipse(x, y + size * 0.04, size * 0.018, size * 0.055, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y - size * 0.035, size * 0.024, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#07070a';
      ctx.lineWidth = size * 0.004;
      ctx.beginPath();
      ctx.moveTo(x, y - size * 0.05);
      ctx.lineTo(x, y - size * 0.12);
      ctx.stroke();
      ctx.fillStyle = 'rgba(20,20,28,0.95)';
      ctx.beginPath();
      ctx.arc(x, y - size * 0.13, size * 0.075, Math.PI, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSkyline(ctx, size, horizon, rng, color, minH, maxH, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    let x = -size * 0.03;
    while (x < size * 1.03) {
      const w = size * between(rng, 0.035, 0.09);
      const h = size * between(rng, minH, maxH);
      ctx.fillRect(x, horizon - h, w, h + size * 0.02);
      // 窗
      const cols = Math.max(2, Math.round(w / (size * 0.013)));
      const rows = Math.max(3, Math.round(h / (size * 0.024)));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rng() > 0.68) {
            ctx.fillStyle = rng() > 0.75 ? 'rgba(255,211,120,0.82)' : 'rgba(120,190,220,0.6)';
            ctx.fillRect(
              x + (c + 0.35) * (w / cols),
              horizon - h + (r + 0.35) * (h / rows) + size * 0.01,
              Math.max(1, w / cols * 0.28),
              Math.max(1, h / rows * 0.32)
            );
            ctx.fillStyle = color;
          }
        }
      }
      x += w + size * between(rng, 0.002, 0.012);
    }
    ctx.restore();
  }

  function portrait(ctx, size, rng, p, prompt) {
    // 春日原野
    const horizon = size * 0.56;
    ctx.fillStyle = linear(ctx, 0, 0, 0, horizon, p.sky);
    ctx.fillRect(0, 0, size, size);

    const sx = size * 0.76, sy = size * 0.17;
    glow(ctx, sx, sy, size * 0.2, p.glow, 0.34);
    ctx.fillStyle = p.sun;
    ctx.beginPath();
    ctx.arc(sx, sy, size * 0.042, 0, TAU);
    ctx.fill();

    for (let i = 0; i < 5; i++) {
      softEllipse(ctx, between(rng, 0, size), between(rng, horizon * 0.3, horizon * 0.8),
        between(rng, size * 0.09, size * 0.28), between(rng, size * 0.008, size * 0.022),
        p.light, between(rng, 0.05, 0.14), size * 0.012);
    }

    ridge(ctx, size, horizon + size * 0.01, size * 0.1, p.far, rng, 8);
    ridge(ctx, size, horizon + size * 0.04, size * 0.055, p.mid, rng, 9);

    // 草地
    const meadow = ctx.createLinearGradient(0, horizon, 0, size);
    meadow.addColorStop(0, '#91ad82');
    meadow.addColorStop(0.55, '#5f7d5a');
    meadow.addColorStop(1, '#2f4433');
    ctx.fillStyle = meadow;
    ctx.fillRect(0, horizon, size, size - horizon);

    // 草叶
    ctx.save();
    ctx.strokeStyle = 'rgba(238,232,214,0.16)';
    ctx.lineWidth = size * 0.0018;
    for (let i = 0; i < 260; i++) {
      const x = rng() * size;
      const y = size * between(rng, 0.62, 0.98);
      const h = size * between(rng, 0.008, 0.035);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + size * 0.006, y - h * 0.6, x + size * 0.012, y - h);
      ctx.stroke();
    }
    ctx.restore();

    // 樱花树
    ctx.save();
    ctx.strokeStyle = 'rgba(55,42,38,0.9)';
    ctx.lineCap = 'round';
    ctx.lineWidth = size * 0.025;
    ctx.beginPath();
    ctx.moveTo(size * 0.18, size * 1.02);
    ctx.bezierCurveTo(size * 0.2, size * 0.75, size * 0.16, size * 0.52, size * 0.24, size * 0.35);
    ctx.stroke();
    ctx.lineWidth = size * 0.012;
    ctx.beginPath();
    ctx.moveTo(size * 0.205, size * 0.6);
    ctx.bezierCurveTo(size * 0.1, size * 0.46, size * 0.02, size * 0.4, -size * 0.04, size * 0.28);
    ctx.moveTo(size * 0.22, size * 0.5);
    ctx.bezierCurveTo(size * 0.34, size * 0.38, size * 0.42, size * 0.32, size * 0.5, size * 0.18);
    ctx.moveTo(size * 0.18, size * 0.43);
    ctx.bezierCurveTo(size * 0.12, size * 0.32, size * 0.08, size * 0.26, size * 0.02, size * 0.14);
    ctx.stroke();
    ctx.restore();

    // 花冠
    softEllipse(ctx, size * 0.2, size * 0.24, size * 0.28, size * 0.19, '#e7a9bc', 0.3, size * 0.05);
    for (let i = 0; i < 44; i++) {
      flower(ctx,
        size * between(rng, -0.06, 0.48),
        size * between(rng, 0.04, 0.4),
        size * between(rng, 0.012, 0.026),
        pick(rng, ['#e9a6b8', '#f2c1c9', '#d98fa6', '#f7e0d2', '#f6c9d2']), rng);
    }

    // 远处的小小背影
    const cx = size * 0.62;
    const headY = size * 0.44;
    const headR = size * 0.038;
    const hair = /蓝|冷/.test(prompt) ? '#272a38' : '#2c2125';
    const dressColor = pick(rng, ['#e7d8c6', '#d9b7b0', '#c7d2c0', '#e3cfa9']);

    // 裙子
    ctx.save();
    const dress = ctx.createLinearGradient(0, headY, 0, size * 0.86);
    dress.addColorStop(0, dressColor);
    dress.addColorStop(1, 'rgba(92,74,72,0.95)');
    ctx.fillStyle = dress;
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.032, headY + size * 0.085);
    ctx.quadraticCurveTo(cx, headY + size * 0.105, cx + size * 0.032, headY + size * 0.085);
    ctx.lineTo(cx + size * 0.078, size * 0.83);
    ctx.quadraticCurveTo(cx, size * 0.87, cx - size * 0.078, size * 0.83);
    ctx.closePath();
    ctx.fill();
    // 裙褶
    ctx.strokeStyle = 'rgba(70,55,55,0.28)';
    ctx.lineWidth = size * 0.0022;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + (i - 1.5) * size * 0.012, headY + size * 0.11);
      ctx.lineTo(cx + (i - 1.5) * size * 0.033, size * 0.835);
      ctx.stroke();
    }
    // 手臂
    ctx.strokeStyle = dressColor;
    ctx.lineWidth = size * 0.012;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.034, headY + size * 0.1);
    ctx.quadraticCurveTo(cx - size * 0.075, headY + size * 0.18, cx - size * 0.06, headY + size * 0.26);
    ctx.moveTo(cx + size * 0.034, headY + size * 0.1);
    ctx.quadraticCurveTo(cx + size * 0.075, headY + size * 0.18, cx + size * 0.06, headY + size * 0.26);
    ctx.stroke();
    // 腿
    ctx.strokeStyle = '#d9b092';
    ctx.lineWidth = size * 0.008;
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.018, size * 0.84);
    ctx.lineTo(cx - size * 0.02, size * 0.9);
    ctx.moveTo(cx + size * 0.018, size * 0.84);
    ctx.lineTo(cx + size * 0.02, size * 0.9);
    ctx.stroke();
    ctx.restore();

    // 脖子
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.ellipse(cx, headY + headR * 1.55, headR * 0.38, headR * 0.58, 0, 0, TAU);
    ctx.fill();

    // 头发（背影，不画脸）
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(cx, headY + size * 0.075, headR * 1.1, headR * 1.9, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, headY, headR * 1.02, 0, TAU);
    ctx.fill();
    // 发带
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.ellipse(cx, headY + headR * 0.5, headR * 0.9, headR * 0.18, 0, 0, TAU);
    ctx.fill();

    // 花瓣
    for (let i = 0; i < 36; i++) {
      ctx.save();
      ctx.globalAlpha = between(rng, 0.25, 0.7);
      ctx.fillStyle = pick(rng, ['#e9a6b8', '#f2c1c9', '#d98fa6', '#f7e0d2']);
      ctx.beginPath();
      ctx.ellipse(size * between(rng, 0.02, 0.98), size * between(rng, 0.25, 0.98),
        size * 0.007, size * 0.004, rng() * TAU, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // 小路
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#e8d8b8';
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.05, size);
    ctx.quadraticCurveTo(cx, size * 0.7, cx + size * 0.01, horizon);
    ctx.lineTo(cx + size * 0.05, horizon);
    ctx.quadraticCurveTo(cx + size * 0.08, size * 0.7, cx + size * 0.16, size);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function flower(ctx, x, y, r, color, rng) {
    ctx.save();
    ctx.translate(x, y);
    const n = 6 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      ctx.rotate(TAU / n);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.ellipse(r * 0.55, 0, r * 0.55, r * 0.3, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e8c76a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function flowers(ctx, size, rng, p) {
    ctx.fillStyle = linear(ctx, 0, 0, size, size, p.sky);
    ctx.fillRect(0, 0, size, size);
    bokeh(ctx, size, rng, p.light, 16);

    const colors = ['#e8a6b7', '#f2c2cb', '#d988a1', '#f6ded4', '#c98aa9'];
    const stems = 5;
    for (let i = 0; i < stems; i++) {
      const x = size * between(rng, 0.14, 0.86);
      const topY = size * between(rng, 0.16, 0.45);
      ctx.save();
      ctx.strokeStyle = 'rgba(61,92,62,0.8)';
      ctx.lineWidth = size * between(rng, 0.005, 0.011);
      ctx.beginPath();
      ctx.moveTo(x, size * 0.92);
      ctx.bezierCurveTo(x + size * 0.04, size * 0.7, x - size * 0.05, size * 0.5, x, topY);
      ctx.stroke();
      // 叶
      ctx.fillStyle = 'rgba(61,92,62,0.72)';
      ctx.beginPath();
      ctx.ellipse(x + size * 0.03, size * between(rng, 0.58, 0.8), size * 0.06, size * 0.015, -0.5, 0, TAU);
      ctx.fill();
      ctx.restore();
      flower(ctx, x, topY, size * between(rng, 0.045, 0.085), pick(rng, colors), rng);
    }

    if (/花瓶|瓶/.test(prompt)) {
      ctx.save();
      ctx.fillStyle = 'rgba(230,220,205,0.72)';
      ctx.beginPath();
      ctx.moveTo(size * 0.4, size * 0.66);
      ctx.quadraticCurveTo(size * 0.34, size * 0.8, size * 0.4, size * 0.94);
      ctx.lineTo(size * 0.6, size * 0.94);
      ctx.quadraticCurveTo(size * 0.66, size * 0.8, size * 0.6, size * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 落下的花瓣
    for (let i = 0; i < 24; i++) {
      ctx.save();
      ctx.globalAlpha = between(rng, 0.2, 0.6);
      ctx.fillStyle = pick(rng, colors);
      ctx.beginPath();
      ctx.ellipse(rng() * size, size * between(rng, 0.55, 0.98), size * 0.008, size * 0.004, rng() * TAU, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function stilllife(ctx, size, rng, p) {
    ctx.fillStyle = linear(ctx, 0, 0, 0, size, p.sky);
    ctx.fillRect(0, 0, size, size);

    // 窗光
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = linear(ctx, 0, 0, size, size, ['rgba(255,244,214,0.9)', 'rgba(255,244,214,0)']);
    ctx.beginPath();
    ctx.moveTo(size * 0.08, 0);
    ctx.lineTo(size * 0.5, 0);
    ctx.lineTo(size * 0.28, size);
    ctx.lineTo(-size * 0.08, size);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 桌面
    ctx.fillStyle = linear(ctx, 0, size * 0.68, 0, size, ['#6d4b38', '#34241d']);
    ctx.fillRect(0, size * 0.68, size, size * 0.32);
    ctx.fillStyle = 'rgba(244,239,230,0.1)';
    ctx.fillRect(0, size * 0.68, size, size * 0.004);

    // 影子
    softEllipse(ctx, size * 0.55, size * 0.8, size * 0.28, size * 0.035, '#120c0a', 0.45, size * 0.02);

    // 花瓶
    const vx = size * 0.52;
    const vase = ctx.createLinearGradient(vx - size * 0.13, 0, vx + size * 0.13, 0);
    vase.addColorStop(0, 'rgba(235,225,208,0.92)');
    vase.addColorStop(0.45, 'rgba(180,168,150,0.95)');
    vase.addColorStop(1, 'rgba(120,110,98,0.95)');
    ctx.save();
    ctx.fillStyle = vase;
    ctx.beginPath();
    ctx.moveTo(vx - size * 0.055, size * 0.43);
    ctx.bezierCurveTo(vx - size * 0.1, size * 0.55, vx - size * 0.13, size * 0.68, vx - size * 0.085, size * 0.78);
    ctx.lineTo(vx + size * 0.085, size * 0.78);
    ctx.bezierCurveTo(vx + size * 0.13, size * 0.68, vx + size * 0.1, size * 0.55, vx + size * 0.055, size * 0.43);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 花枝
    const colors = ['#e2a3b5', '#f1c6cd', '#d9b36e', '#e8d6c0'];
    for (let i = 0; i < 5; i++) {
      const x = vx + size * between(rng, -0.09, 0.09);
      const y = size * between(rng, 0.16, 0.32);
      ctx.strokeStyle = 'rgba(60,82,55,0.8)';
      ctx.lineWidth = size * 0.004;
      ctx.beginPath();
      ctx.moveTo(vx, size * 0.44);
      ctx.quadraticCurveTo(x + size * 0.02, size * 0.32, x, y);
      ctx.stroke();
      flower(ctx, x, y, size * between(rng, 0.035, 0.055), pick(rng, colors), rng);
    }

    // 水果
    const fruits = [
      { x: size * 0.29, y: size * 0.76, r: size * 0.07, c: '#c8813d' },
      { x: size * 0.19, y: size * 0.8, r: size * 0.055, c: '#d9a34e' },
      { x: size * 0.78, y: size * 0.77, r: size * 0.06, c: '#b84d45' }
    ];
    fruits.forEach(function (f) {
      const g = ctx.createRadialGradient(f.x - f.r * 0.3, f.y - f.r * 0.4, f.r * 0.1, f.x, f.y, f.r);
      g.addColorStop(0, 'rgba(255,240,210,0.85)');
      g.addColorStop(0.35, f.c);
      g.addColorStop(1, 'rgba(45,25,20,0.9)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, TAU);
      ctx.fill();
    });

    // 布褶
    ctx.save();
    ctx.strokeStyle = 'rgba(244,239,230,0.16)';
    ctx.lineWidth = size * 0.003;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(size * (0.15 + i * 0.05), size * 0.88);
      ctx.quadraticCurveTo(size * (0.3 + i * 0.05), size * 0.84, size * (0.5 + i * 0.05), size * 0.9);
      ctx.stroke();
    }
    ctx.restore();
  }

  function animal(ctx, size, rng, p, prompt) {
    ctx.fillStyle = linear(ctx, 0, 0, 0, size, p.sky);
    ctx.fillRect(0, 0, size, size);

    // 窗
    if (/窗|午后|阳光/.test(prompt)) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,240,200,0.2)';
      ctx.fillRect(size * 0.08, size * 0.08, size * 0.55, size * 0.55);
      ctx.strokeStyle = 'rgba(60,45,35,0.5)';
      ctx.lineWidth = size * 0.012;
      ctx.strokeRect(size * 0.08, size * 0.08, size * 0.55, size * 0.55);
      ctx.beginPath();
      ctx.moveTo(size * 0.355, size * 0.08); ctx.lineTo(size * 0.355, size * 0.63);
      ctx.moveTo(size * 0.08, size * 0.355); ctx.lineTo(size * 0.63, size * 0.355);
      ctx.stroke();
      ctx.restore();
    }

    // 光斑
    softEllipse(ctx, size * 0.58, size * 0.74, size * 0.25, size * 0.05, p.light, 0.2, size * 0.03);

    const cat = /猫|兔|狐狸/.test(prompt) || !/狗|鹿|鸟/.test(prompt);
    if (cat) {
      const cx = size * 0.52, cy = size * 0.62;
      // 尾巴
      ctx.save();
      ctx.strokeStyle = '#2a2422';
      ctx.lineWidth = size * 0.045;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + size * 0.13, cy + size * 0.1);
      ctx.bezierCurveTo(cx + size * 0.3, cy + size * 0.12, cx + size * 0.26, cy - size * 0.08, cx + size * 0.16, cy - size * 0.02);
      ctx.stroke();
      ctx.restore();

      // 身体
      ctx.fillStyle = '#322a27';
      ctx.beginPath();
      ctx.ellipse(cx, cy + size * 0.08, size * 0.17, size * 0.14, 0, 0, TAU);
      ctx.fill();

      // 头
      ctx.beginPath();
      ctx.arc(cx, cy - size * 0.06, size * 0.115, 0, TAU);
      ctx.fill();

      // 耳朵
      ctx.beginPath();
      ctx.moveTo(cx - size * 0.1, cy - size * 0.13);
      ctx.lineTo(cx - size * 0.075, cy - size * 0.23);
      ctx.lineTo(cx - size * 0.025, cy - size * 0.15);
      ctx.closePath();
      ctx.moveTo(cx + size * 0.1, cy - size * 0.13);
      ctx.lineTo(cx + size * 0.075, cy - size * 0.23);
      ctx.lineTo(cx + size * 0.025, cy - size * 0.15);
      ctx.closePath();
      ctx.fill();

      // 眼睛
      ctx.fillStyle = '#d8c46c';
      [-1, 1].forEach(function (d) {
        ctx.beginPath();
        ctx.ellipse(cx + d * size * 0.042, cy - size * 0.07, size * 0.018, size * 0.024, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#0b0908';
        ctx.beginPath();
        ctx.ellipse(cx + d * size * 0.042, cy - size * 0.07, size * 0.007, size * 0.021, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#d8c46c';
      });

      // 鼻子与嘴
      ctx.fillStyle = '#b77a72';
      ctx.beginPath();
      ctx.moveTo(cx - size * 0.008, cy - size * 0.035);
      ctx.lineTo(cx + size * 0.008, cy - size * 0.035);
      ctx.lineTo(cx, cy - size * 0.023);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,15,14,0.7)';
      ctx.lineWidth = size * 0.002;
      ctx.beginPath();
      ctx.moveTo(cx, cy - size * 0.022);
      ctx.quadraticCurveTo(cx - size * 0.018, cy - size * 0.008, cx - size * 0.028, cy - size * 0.018);
      ctx.moveTo(cx, cy - size * 0.022);
      ctx.quadraticCurveTo(cx + size * 0.018, cy - size * 0.008, cx + size * 0.028, cy - size * 0.018);
      ctx.stroke();

      // 胡须
      ctx.strokeStyle = 'rgba(244,239,230,0.5)';
      [-1, 1].forEach(function (d) {
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(cx + d * size * 0.03, cy - size * 0.025 + i * size * 0.008);
          ctx.quadraticCurveTo(cx + d * size * 0.09, cy - size * 0.03 + i * size * 0.012, cx + d * size * 0.13, cy - size * 0.02 + i * size * 0.016);
          ctx.stroke();
        }
      });

      // 前爪
      ctx.fillStyle = '#3a302c';
      ctx.beginPath();
      ctx.ellipse(cx - size * 0.07, cy + size * 0.19, size * 0.04, size * 0.022, 0, 0, TAU);
      ctx.ellipse(cx + size * 0.07, cy + size * 0.19, size * 0.04, size * 0.022, 0, 0, TAU);
      ctx.fill();
    } else {
      // 鹿的剪影
      const cx = size * 0.5, cy = size * 0.58;
      ctx.fillStyle = '#2b2422';
      ctx.beginPath();
      ctx.ellipse(cx, cy, size * 0.16, size * 0.1, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx - size * 0.14, cy - size * 0.09, size * 0.05, size * 0.08, -0.3, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#2b2422';
      ctx.lineWidth = size * 0.012;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(cx - size * 0.1 + i * size * 0.07, cy + size * 0.08);
        ctx.lineTo(cx - size * 0.1 + i * size * 0.07, cy + size * 0.23);
        ctx.stroke();
      }
      // 角
      ctx.lineWidth = size * 0.006;
      [-1, 1].forEach(function (d) {
        ctx.beginPath();
        ctx.moveTo(cx - size * 0.14 + d * size * 0.02, cy - size * 0.16);
        ctx.quadraticCurveTo(cx - size * 0.14 + d * size * 0.1, cy - size * 0.3, cx - size * 0.14 + d * size * 0.14, cy - size * 0.24);
        ctx.stroke();
      });
    }
  }

  function space(ctx, size, rng, p, prompt) {
    ctx.fillStyle = linear(ctx, 0, 0, size, size, ['#050711', '#0c1328', '#141c35', '#060810']);
    ctx.fillRect(0, 0, size, size);

    // 星云
    for (let i = 0; i < 7; i++) {
      const x = rng() * size, y = rng() * size;
      const r = between(rng, size * 0.1, size * 0.4);
      const c = pick(rng, ['#5b3f8f', '#2e6f8a', '#8a3f6c', '#3b4f9a']);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = between(rng, 0.14, 0.3);
      ctx.fillStyle = radial(ctx, x, y, r, [[0, c], [0.5, c], [1, 'rgba(0,0,0,0)']]);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // 极光
    if (/极光/.test(prompt)) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = i % 2 ? 'rgba(90,230,190,0.18)' : 'rgba(140,120,255,0.16)';
        ctx.lineWidth = size * between(rng, 0.02, 0.05);
        ctx.beginPath();
        const y = size * (0.18 + i * 0.09);
        ctx.moveTo(-size * 0.1, y);
        ctx.bezierCurveTo(size * 0.3, y - size * 0.12, size * 0.6, y + size * 0.1, size * 1.1, y - size * 0.05);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 星星
    for (let i = 0; i < 230; i++) {
      const x = rng() * size, y = rng() * size;
      const r = between(rng, 0.4, 2.4);
      ctx.fillStyle = rng() > 0.8 ? '#ffe8b0' : '#dfe9ff';
      ctx.globalAlpha = between(rng, 0.2, 1);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 14; i++) {
      star(ctx, rng() * size, rng() * size, between(rng, 2, 5), '#fff4d8', between(rng, 0.35, 0.9));
    }

    // 行星
    const px = size * 0.76, py = size * 0.25, pr = size * 0.1;
    const pg = ctx.createRadialGradient(px - pr * 0.35, py - pr * 0.35, pr * 0.1, px, py, pr);
    pg.addColorStop(0, '#e9c9a0');
    pg.addColorStop(0.5, '#9b6f62');
    pg.addColorStop(1, '#2a1f2e');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = 'rgba(231,211,179,0.35)';
    ctx.lineWidth = size * 0.006;
    ctx.beginPath();
    ctx.ellipse(px, py, pr * 1.55, pr * 0.32, -0.35, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // 月牙
    ctx.save();
    ctx.fillStyle = 'rgba(247,238,212,0.9)';
    ctx.beginPath();
    ctx.arc(size * 0.19, size * 0.18, size * 0.055, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(size * 0.215, size * 0.165, size * 0.052, 0, TAU);
    ctx.fill();
    ctx.restore();

    // 鲸
    if (/鲸/.test(prompt)) {
      ctx.save();
      ctx.translate(size * 0.48, size * 0.6);
      ctx.rotate(-0.08);
      ctx.fillStyle = 'rgba(26,42,66,0.95)';
      ctx.beginPath();
      ctx.moveTo(-size * 0.24, 0);
      ctx.bezierCurveTo(-size * 0.15, -size * 0.1, size * 0.12, -size * 0.1, size * 0.22, -size * 0.01);
      ctx.bezierCurveTo(size * 0.27, size * 0.03, size * 0.22, size * 0.08, size * 0.15, size * 0.075);
      ctx.bezierCurveTo(size * 0.02, size * 0.09, -size * 0.16, size * 0.08, -size * 0.24, 0);
      ctx.closePath();
      ctx.fill();
      // 尾巴
      ctx.beginPath();
      ctx.moveTo(size * 0.22, -size * 0.01);
      ctx.lineTo(size * 0.3, -size * 0.08);
      ctx.lineTo(size * 0.29, size * 0.015);
      ctx.closePath();
      ctx.fill();
      // 鳍
      ctx.beginPath();
      ctx.moveTo(-size * 0.04, size * 0.04);
      ctx.lineTo(-size * 0.09, size * 0.13);
      ctx.lineTo(size * 0.02, size * 0.07);
      ctx.closePath();
      ctx.fill();
      // 腹部
      ctx.strokeStyle = 'rgba(190,214,236,0.35)';
      ctx.lineWidth = size * 0.002;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-size * 0.18, size * (0.03 + i * 0.012));
        ctx.quadraticCurveTo(0, size * (0.07 + i * 0.012), size * 0.15, size * (0.04 + i * 0.01));
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(230,240,255,0.8)';
      ctx.beginPath();
      ctx.arc(-size * 0.19, -size * 0.02, size * 0.006, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function abstract(ctx, size, rng, p, prompt) {
    ctx.fillStyle = linear(ctx, 0, 0, size, size, p.sky);
    ctx.fillRect(0, 0, size, size);

    const colors = [p.accent, p.mid, p.far, p.sun, p.near, '#c07a8a', '#6f8fa8'];
    for (let i = 0; i < 9; i++) {
      const x = rng() * size, y = rng() * size;
      const rx = between(rng, size * 0.1, size * 0.42);
      const ry = between(rng, size * 0.1, size * 0.38);
      ctx.save();
      ctx.globalAlpha = between(rng, 0.16, 0.42);
      ctx.fillStyle = radial(ctx, x, y, Math.max(rx, ry), [[0, pick(rng, colors)], [0.7, pick(rng, colors)], [1, 'rgba(0,0,0,0)']]);
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rng() * TAU, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.globalAlpha = between(rng, 0.2, 0.55);
      ctx.strokeStyle = pick(rng, colors);
      ctx.lineWidth = size * between(rng, 0.004, 0.03);
      ctx.lineCap = 'round';
      ctx.beginPath();
      const y = rng() * size;
      ctx.moveTo(-size * 0.05, y);
      ctx.bezierCurveTo(size * 0.3, y - size * 0.3, size * 0.6, y + size * 0.3, size * 1.05, y - size * 0.1);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.globalAlpha = between(rng, 0.2, 0.6);
      ctx.strokeStyle = pick(rng, colors);
      ctx.lineWidth = size * between(rng, 0.002, 0.006);
      ctx.beginPath();
      ctx.arc(rng() * size, rng() * size, between(rng, size * 0.03, size * 0.18), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  function build(prompt, size, seed) {
    const p = prompt && prompt.trim() ? prompt.trim() : '雪山日出，云海翻涌';
    const rng = mulberry32(hashString(p + '|' + seed + '|' + size));
    const scene = detectScene(p);
    const palette = choosePalette(p, scene);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = palette.sky[0];
    ctx.fillRect(0, 0, size, size);

    switch (scene) {
      case 'city': city(ctx, size, rng, palette, p); break;
      case 'portrait': portrait(ctx, size, rng, palette, p); break;
      case 'flower': flowers(ctx, size, rng, palette); break;
      case 'stilllife': stilllife(ctx, size, rng, palette); break;
      case 'animal': animal(ctx, size, rng, palette, p); break;
      case 'space': space(ctx, size, rng, palette, p); break;
      case 'abstract': abstract(ctx, size, rng, palette, p); break;
      default: landscape(ctx, size, rng, palette, p);
    }

    grain(ctx, size, rng, Math.round(size * 1.6));
    vignette(ctx, size);
    return canvas;
  }

  window.YaoSketch = {
    build: build,
    detectScene: detectScene,
    paletteOf: choosePalette
  };
})();
