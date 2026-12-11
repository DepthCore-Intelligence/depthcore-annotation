(() => {
  'use strict';

  const CLI_CMD = 'python depthcore_hand_continuity_qa.py --hand hand_camera.npz --pose camera_pose.npz --profile high_motion_closeup';

  const DEFAULT_CASES = [
    {
      id: 'case1_pet_closeup_rapid_motion',
      shortLabel: 'Case 1 · 近距高频梳毛',
      title: '案例 1：宠物洗护近距快速操作（透视放大效应）',
      subtitle: '手距仅 Z ≈ 0.24 m 时，正常梳毛产生 34–56 px/帧 2D 位移，世界系 3D 位移仅 1.8–2.6 cm/帧。',
      accent: 'accent-coral',
      kicker: '25 px 规则误检实例 · CASE 1 · 1920×1200 · 30 fps',
      verdictHeadline: '25 px 规则误检率高达 19.89%',
      verdictHtml: '典型误检样例：相邻帧手部识别准确贴合，因近距操作（Z ≈ 0.24 m）真实 2D 运动高达 <strong>56.0 px/帧</strong>，被固定 25 px 规则误判为失败。',
      isAnomalyCase: false,
      video: './media/videos/case1_pet_closeup_rapid_motion.mp4',
      poster: './media/videos/case1_pet_closeup_rapid_motion.webp',
      fps: 30,
      width: 1920,
      height: 1200,
      video_width: 1920,
      video_height: 1080,
      num_frames: 180,
      duration_s: 6.0,
      verdictLabel: 'PASS'
    },
    {
      id: 'case2_pet_head_rotation_coupling',
      shortLabel: 'Case 2 · 第一视角转头',
      title: '案例 2：第一视角头部转向光流耦合',
      subtitle: '快速转头（Δθ = 5.7°–7.7°/帧）带动手部横扫 34–52 px/帧，世界系补偿后位移 ≤ 4.2 cm/帧。',
      accent: 'accent-amber',
      kicker: '25 px 规则误检实例 · CASE 2 · 1920×1200 · 30 fps',
      verdictHeadline: '头部转向引发 43.2% 的 25 px 误检',
      verdictHtml: '典型误检样例：温和转头（7.7°/帧）令静止背景黄瓶同步横移 <strong>50 px/帧</strong>，手部识别准确却被 25 px 规则误判为跳变。',
      isAnomalyCase: false,
      video: './media/videos/case2_pet_head_rotation_coupling.mp4',
      poster: './media/videos/case2_pet_head_rotation_coupling.webp',
      fps: 30,
      width: 1920,
      height: 1200,
      video_width: 1920,
      video_height: 1080,
      num_frames: 180,
      duration_s: 6.0,
      verdictLabel: 'PASS'
    },
    {
      id: 'case3_15fps_cadence_artifact',
      shortLabel: 'Case 3 · 原生 15 fps',
      title: '案例 3：原生 15 fps 采样间隔双倍步长效应',
      subtitle: '2× 时间间隔（66.7 ms）自然放大 2D 位移至 45–68 px/帧，世界系 3D 位移仅 1.0–2.0 cm/帧。',
      accent: 'accent-coral',
      kicker: '25 px 规则误检实例 · CASE 3 · 1920×1200 · 15 fps',
      verdictHeadline: '15 fps 片段 25 px 误检率高达 22.77%',
      verdictHtml: '典型误检样例：原生 15 fps 帧间隔翻倍（66.7 ms），正常操作 2D 跨度高达 <strong>67.7 px/帧</strong>，被未按帧率归一化的旧标准误判为最差。',
      isAnomalyCase: false,
      video: './media/videos/case3_15fps_cadence_artifact.mp4',
      poster: './media/videos/case3_15fps_cadence_artifact.webp',
      fps: 15,
      width: 1920,
      height: 1200,
      video_width: 1920,
      video_height: 1080,
      num_frames: 90,
      duration_s: 6.0,
      verdictLabel: 'PASS'
    },
    {
      id: 'case4_pet_rare_occlusion_spike',
      shortLabel: 'Case 4 · 排序倒挂对照',
      title: '案例 4：强遮挡偶发 1–3 帧真实物理跳变对照',
      subtitle: '重遮挡诱发 3 帧 57.3 cm / 659 px 跨屏突跳与回弹，世界系与脉冲检测 100% 精准拦截。',
      accent: 'accent-crimson',
      kicker: '规则失效排序倒挂反证 · CASE 4 · 1920×1200 · 30 fps',
      verdictHeadline: '排序倒挂：真异常片段 25 px 仅报 9.53%',
      verdictHtml: '规则失效反证：本段存在 <strong>57.3 cm / 659 px</strong> 真实遮挡突跳，但 25 px 报警率不到干净片段的一半；DepthCore 物理质检以 <strong>1.48% 脉冲</strong>精准拦截。',
      isAnomalyCase: true,
      video: './media/videos/case4_pet_rare_occlusion_spike.mp4',
      poster: './media/videos/case4_pet_rare_occlusion_spike.webp',
      fps: 30,
      width: 1920,
      height: 1200,
      video_width: 1920,
      video_height: 1080,
      num_frames: 180,
      duration_s: 6.0,
      verdictLabel: '拦截'
    }
  ];

  const PDF_EDITIONS = {
    summary: {
      key: 'summary',
      label: '第一视角手部标注连续性核验报告（速览版）',
      pages: 2,
      dir: './media/summary_pages',
      pdfHref: './assets/DepthCore_EgoHand_Continuity_Summary.pdf',
      pdfDownload: 'DepthCore_EgoHand_Continuity_Summary.pdf',
      downloadLabel: '下载速览版 PDF',
      switchLabel: '切换完整版 (10 页)',
      switchTarget: 'full',
      titles: [
        'P1 核心结论与 25 px 误检机理实景核验',
        'P2 优劣排序倒挂对比与物理验收框架'
      ]
    },
    full: {
      key: 'full',
      label: '第一视角手部标注连续性质检标准报告（完整版）',
      pages: 10,
      dir: './media/handbook_pages',
      pdfHref: './assets/DepthCore_EgoHand_Continuity_QA_Handbook.pdf',
      pdfDownload: 'DepthCore_EgoHand_Continuity_QA_Handbook.pdf',
      downloadLabel: '下载完整版 PDF',
      switchLabel: '切换速览版 (2 页)',
      switchTarget: 'summary',
      titles: [
        'P1 封面与核心结论',
        'P2 物理失真机理',
        'P3 全量定量审计',
        'P4 场景分布核验',
        'P5 同步时序对照',
        'P6 案例表与 Case 1',
        'P7 Case 2 与 Case 3',
        'P8 Case 4 与标准',
        'P9 五层质检规范',
        'P10 附录 A 源码'
      ]
    }
  };

  let cases = DEFAULT_CASES.map((c) => ({ ...c }));
  let currentIdx = 0;
  let currentFrame = 0;
  let playbackRate = 0.5;
  let rafId = null;
  let videoLoadedForIdx = -1;
  let loadToken = 0;

  const video = document.getElementById('stageVideo');
  const stagePoster = document.getElementById('stagePoster');
  const stageCenterPlay = document.getElementById('stageCenterPlay');
  const stageBuffering = document.getElementById('stageBuffering');
  const scrubber = document.getElementById('stageScrubber');
  const scrubberHighlight = document.getElementById('scrubberHighlight');
  const timeReadout = document.getElementById('timeReadout');
  const hudFrame = document.getElementById('hudFrame');
  const btnPlayPause = document.getElementById('btnPlayPause');
  const iconPlay = document.getElementById('iconPlay');
  const iconPause = document.getElementById('iconPause');
  const lblPlayPause = document.getElementById('lblPlayPause');
  const btnStepPrev = document.getElementById('btnStepPrev');
  const btnStepNext = document.getElementById('btnStepNext');
  const btnJumpBurst = document.getElementById('btnJumpBurst');
  const btnFullscreen = document.getElementById('btnFullscreen');
  const btnDownloadCurrent = document.getElementById('btnDownloadCurrent');
  const lblDownloadCurrent = document.getElementById('lblDownloadCurrent');

  const verdictHero = document.getElementById('verdictHero');
  const verdictKicker = document.getElementById('verdictKicker');
  const verdictHeadline = document.getElementById('verdictHeadline');
  const verdictDesc = document.getElementById('verdictDesc');

  const tile2d = document.getElementById('tile2d');
  const tile3d = document.getElementById('tile3d');
  const tele2d = document.getElementById('tele2d');
  const tele3d = document.getElementById('tele3d');
  const teleRot = document.getElementById('teleRot');
  const teleZ = document.getElementById('teleZ');
  const valOld25 = document.getElementById('valOld25');
  const valQa = document.getElementById('valQa');
  const canvas = document.getElementById('telemetryCanvas');
  const ctx = canvas ? canvas.getContext('2d') : null;

  const caseBtns = [...document.querySelectorAll('.case-card-btn')];
  const speedBtns = [...document.querySelectorAll('.speed-btn')];

  function fmtMiB(bytes) {
    if (!bytes || !Number.isFinite(bytes)) return '';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MiB';
  }

  function fmtShortM(bytes) {
    if (!bytes || !Number.isFinite(bytes)) return '';
    return (bytes / (1024 * 1024)).toFixed(1) + 'M';
  }

  function normalizeTelemetry(raw) {
    const list = Array.isArray(raw?.cases) ? raw.cases : (Array.isArray(raw) ? raw : []);
    const byId = new Map(list.map((item) => [item.id, item]));
    return DEFAULT_CASES.map((def, idx) => {
      const m = byId.get(def.id) || list[idx] || {};
      const framesArr = Array.isArray(m.frames) ? m.frames : null;
      const col = (key) => (Array.isArray(m[key]) ? m[key] : (framesArr ? framesArr.map((f) => f[key]) : null));
      const hw = m.highlight_window_s;
      const win = Array.isArray(hw) && hw.length >= 2 ? [Number(hw[0]), Number(hw[1])] : null;
      return {
        ...def,
        ...m,
        shortLabel: m.short_label || def.shortLabel,
        video: m.video_rel ? './' + m.video_rel.replace(/^\.?\//, '') : def.video,
        poster: m.poster_rel ? './' + m.poster_rel.replace(/^\.?\//, '') : def.poster,
        title: m.title || def.title,
        subtitle: m.subtitle || def.subtitle,
        fps: Number(m.fps || def.fps),
        width: Number(m.width || 1920),
        height: Number(m.height || 1200),
        video_width: Number(m.video_width || 1920),
        video_height: Number(m.video_height || 1080),
        num_frames: Number(m.num_frames || (framesArr ? framesArr.length : def.num_frames)),
        duration_s: Number(m.duration_s || def.duration_s),
        file_bytes: Number(m.file_bytes || 0),
        highlight_win: win,
        t_s: col('t_s'),
        src_frame: col('src_frame'),
        d2d_px: col('d2d_px'),
        d3d_cm: col('d3d_cm'),
        rot_deg: col('rot_deg'),
        z_m: col('z_m'),
        old25_fail: col('old25_fail'),
        qa_pass: col('qa_pass'),
        is_spike: col('is_spike')
      };
    });
  }

  function frameFromTime(c, t) {
    const n = Math.max(1, c.num_frames);
    if (c.t_s && c.t_s.length === n) {
      let lo = 0, hi = n - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (c.t_s[mid] <= t + 1e-4) lo = mid;
        else hi = mid - 1;
      }
      return lo;
    }
    return Math.max(0, Math.min(n - 1, Math.round(t * c.fps)));
  }

  function timeFromFrame(c, idx) {
    const clamped = Math.max(0, Math.min(c.num_frames - 1, idx));
    if (c.t_s && c.t_s.length > clamped) return Number(c.t_s[clamped]);
    return clamped / c.fps;
  }

  function setPlayUI(playing) {
    iconPlay.hidden = playing;
    iconPause.hidden = !playing;
    lblPlayPause.textContent = playing ? '暂停' : '播放';
    if (stageCenterPlay) stageCenterPlay.hidden = playing || videoLoadedForIdx === currentIdx;
  }

  function drawWaveform(c, activeIdx) {
    if (!ctx || !canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 720;
    const cssH = canvas.clientHeight || 110;
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const padL = 36, padR = 38, padT = 8, padB = 16;
    const plotW = Math.max(20, cssW - padL - padR);
    const plotH = Math.max(20, cssH - padT - padB);
    const n = Math.max(2, c.num_frames);

    if (c.highlight_win && c.duration_s > 0) {
      const x0 = padL + Math.max(0, Math.min(1, c.highlight_win[0] / c.duration_s)) * plotW;
      const x1 = padL + Math.max(0, Math.min(1, c.highlight_win[1] / c.duration_s)) * plotW;
      ctx.fillStyle = 'rgba(217, 119, 87, 0.14)';
      ctx.fillRect(x0, padT, Math.max(4, x1 - x0), plotH);
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    [0, 0.5, 1].forEach((f) => {
      const y = padT + plotH * f;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
    });

    if (!c.d2d_px || !c.d3d_cm) return;

    const max2d = Math.min(120, Math.max(70, Math.max(...c.d2d_px.map((v) => Math.min(v || 0, 120))) * 1.08));
    const max3d = max2d * (15 / 25);
    const yFor2d = (v) => padT + plotH * (1 - Math.min(max2d, Math.max(0, v || 0)) / max2d);
    const yFor3d = (v) => padT + plotH * (1 - Math.min(max3d, Math.max(0, v || 0)) / max3d);
    const xForI = (i) => padL + (i / (n - 1)) * plotW;

    const yGate = yFor2d(25);
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = 'rgba(255, 107, 87, 0.58)';
    ctx.beginPath(); ctx.moveTo(padL, yGate); ctx.lineTo(padL + plotW, yGate); ctx.stroke();
    ctx.restore();

    ctx.font = '9.5px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = '#FF7A66'; ctx.textAlign = 'right';
    ctx.fillText(Math.round(max2d) + 'px', padL - 4, padT + 8);
    ctx.fillText('25px', padL - 4, yGate + 3);
    ctx.fillStyle = '#4ADE80'; ctx.textAlign = 'left';
    ctx.fillText(Math.round(max3d) + 'cm', padL + plotW + 4, padT + 8);
    ctx.fillText('15cm', padL + plotW + 4, yGate + 3);

    if (c.is_spike) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.30)';
      for (let i = 0; i < n; i++) {
        if (c.is_spike[i]) ctx.fillRect(xForI(i) - 2, padT, 4, plotH);
      }
    }

    ctx.strokeStyle = '#FF6B57'; ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = xForI(i), y = yFor2d(c.d2d_px[i]);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#4ADE80'; ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = xForI(i), y = yFor3d(c.d3d_cm[i]);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    const px = xForI(Math.max(0, Math.min(n - 1, activeIdx)));
    ctx.strokeStyle = '#FAF9F5'; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.moveTo(px, padT - 2); ctx.lineTo(px, padT + plotH + 2); ctx.stroke();

    ctx.fillStyle = '#FF6B57'; ctx.beginPath(); ctx.arc(px, yFor2d(c.d2d_px[activeIdx]), 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4ADE80'; ctx.beginPath(); ctx.arc(px, yFor3d(c.d3d_cm[activeIdx]), 3.2, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#8A877F'; ctx.textAlign = 'center';
    for (let s = 0; s <= Math.round(c.duration_s); s += 1) {
      ctx.fillText(s + 's', padL + (s / Math.max(c.duration_s, 0.1)) * plotW, cssH - 3);
    }
  }

  function updateFrameUI(frameIdx) {
    const c = cases[currentIdx];
    const n = Math.max(1, c.num_frames);
    const idx = Math.max(0, Math.min(n - 1, frameIdx));
    currentFrame = idx;

    scrubber.value = String(idx);
    const curT = timeFromFrame(c, idx);
    timeReadout.textContent = `${curT.toFixed(2)} s / ${c.duration_s.toFixed(2)} s`;
    if (hudFrame) hudFrame.textContent = `F ${String(idx).padStart(3, '0')} / ${n - 1}`;

    if (c.d2d_px && c.d3d_cm) {
      const v2d = Number(c.d2d_px[idx] || 0);
      const v3d = Number(c.d3d_cm[idx] || 0);
      const vRot = c.rot_deg ? Number(c.rot_deg[idx] || 0) : 0;
      const vZ = c.z_m ? Number(c.z_m[idx] || 0) : 0;
      const oldFail = c.old25_fail ? Boolean(c.old25_fail[idx]) : v2d > 25.0;
      const qaOk = c.qa_pass ? Boolean(c.qa_pass[idx]) : !(c.is_spike && c.is_spike[idx]) && v3d <= 15.0;
      const isSpk = c.is_spike ? Boolean(c.is_spike[idx]) : false;

      tele2d.innerHTML = `${v2d.toFixed(1)}<span class="tele-unit">px/帧</span>`;
      tele2d.className = 'live-num' + (oldFail ? ' alert' : '');
      tele3d.innerHTML = `${v3d.toFixed(2)}<span class="tele-unit">cm/帧</span>`;
      tele3d.className = 'live-num' + (!qaOk || isSpk ? ' alert' : ' safe');
      teleRot.innerHTML = `${vRot.toFixed(2)}<span class="tele-unit">°/帧</span>`;
      teleZ.innerHTML = `${vZ > 0 ? vZ.toFixed(2) : '—'}<span class="tele-unit">${vZ > 0 ? 'm' : ''}</span>`;

      if (tile2d) tile2d.className = 'live-tile' + (oldFail ? ' is-warn' : '');
      if (valOld25) {
        if (!oldFail) valOld25.textContent = '未触发';
        else valOld25.textContent = (qaOk && !isSpk) ? '触发 25 px 误判' : '触发 25 px 报警';
      }
      if (tile3d) tile3d.className = 'live-tile ' + (qaOk && !isSpk ? 'is-ok' : 'is-warn');
      if (valQa) {
        valQa.textContent = isSpk ? '异常脉冲拦截' : (qaOk ? '识别准确 · PASS' : '三维超限拦截');
      }
    }

    drawWaveform(c, idx);
  }

  function ensureVideoLoaded(targetTime = null, autoPlay = false) {
    const c = cases[currentIdx];
    const myToken = ++loadToken;
    if (videoLoadedForIdx !== currentIdx) {
      videoLoadedForIdx = currentIdx;
      stageBuffering.hidden = false;
      if (stageCenterPlay) stageCenterPlay.hidden = true;
      video.poster = c.poster;
      video.src = c.video;
      video.playbackRate = playbackRate;
      video.load();
      const onReady = () => {
        if (myToken !== loadToken) return;
        stageBuffering.hidden = true;
        if (targetTime != null) {
          try { video.currentTime = targetTime; } catch (_) {}
        }
        stagePoster.hidden = true;
        if (autoPlay) video.play().catch(() => {});
      };
      video.addEventListener('loadeddata', onReady, { once: true });
      video.addEventListener('canplay', onReady, { once: true });
      video.addEventListener('error', () => {
        if (myToken !== loadToken) return;
        stageBuffering.hidden = true;
      }, { once: true });
    } else {
      if (targetTime != null) video.currentTime = targetTime;
      if (autoPlay) video.play().catch(() => {});
    }
  }

  function selectCase(idx) {
    currentIdx = idx;
    ++loadToken;
    videoLoadedForIdx = -1;
    const c = cases[idx];

    caseBtns.forEach((b, i) => b.setAttribute('aria-selected', i === idx ? 'true' : 'false'));
    video.pause();
    video.removeAttribute('src');
    video.load();

    const wantPoster = c.poster.replace(/^\.\//, '');
    if (!(stagePoster.getAttribute('src') || '').endsWith(wantPoster)) {
      stagePoster.src = c.poster;
    }
    stagePoster.alt = c.title;
    stagePoster.hidden = false;
    stageBuffering.hidden = true;
    if (stageCenterPlay) stageCenterPlay.hidden = false;
    setPlayUI(false);

    scrubber.min = '0';
    scrubber.max = String(Math.max(0, c.num_frames - 1));
    scrubber.value = '0';

    if (c.highlight_win && c.duration_s > 0) {
      const leftPct = Math.max(0, Math.min(100, (c.highlight_win[0] / c.duration_s) * 100));
      const widthPct = Math.max(2, Math.min(100 - leftPct, ((c.highlight_win[1] - c.highlight_win[0]) / c.duration_s) * 100));
      scrubberHighlight.style.left = leftPct + '%';
      scrubberHighlight.style.width = widthPct + '%';
      scrubberHighlight.hidden = false;
    } else {
      scrubberHighlight.hidden = true;
    }

    if (verdictHero) verdictHero.className = `verdict-hero ${c.accent || 'accent-coral'}`;
    if (verdictKicker) verdictKicker.textContent = c.kicker || '';
    if (verdictHeadline) verdictHeadline.textContent = c.verdictHeadline || c.title;
    if (verdictDesc) verdictDesc.innerHTML = c.verdictHtml || c.subtitle;
    btnDownloadCurrent.href = c.video;
    btnDownloadCurrent.setAttribute('download', `${c.id}.mp4`);
    lblDownloadCurrent.textContent = c.file_bytes ? `下载原片 (${fmtShortM(c.file_bytes)})` : '下载原片';

    updateFrameUI(0);
  }

  function togglePlay() {
    if (videoLoadedForIdx !== currentIdx) {
      ensureVideoLoaded(timeFromFrame(cases[currentIdx], currentFrame), true);
      return;
    }
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }

  function seekToFrame(idx) {
    const c = cases[currentIdx];
    const clamped = Math.max(0, Math.min(c.num_frames - 1, idx));
    const t = timeFromFrame(c, clamped) + 1e-4;
    updateFrameUI(clamped);
    if (videoLoadedForIdx === currentIdx) {
      video.pause();
      video.currentTime = t;
    } else {
      ensureVideoLoaded(t, false);
    }
  }

  function syncLoop() {
    if (!video.paused && !video.ended) {
      const f = frameFromTime(cases[currentIdx], video.currentTime);
      if (f !== currentFrame) updateFrameUI(f);
      rafId = requestAnimationFrame(syncLoop);
    }
  }

  video.addEventListener('waiting', () => { stageBuffering.hidden = false; });
  video.addEventListener('playing', () => { stageBuffering.hidden = true; stagePoster.hidden = true; });
  video.addEventListener('play', () => {
    setPlayUI(true);
    video.playbackRate = playbackRate;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(syncLoop);
  });
  video.addEventListener('pause', () => {
    setPlayUI(false);
    if (rafId) cancelAnimationFrame(rafId);
    if (videoLoadedForIdx === currentIdx) {
      updateFrameUI(frameFromTime(cases[currentIdx], video.currentTime));
    }
  });
  video.addEventListener('timeupdate', () => {
    if (videoLoadedForIdx === currentIdx) {
      updateFrameUI(frameFromTime(cases[currentIdx], video.currentTime));
    }
  });

  video.addEventListener('click', togglePlay);
  stagePoster.addEventListener('click', togglePlay);
  if (stageCenterPlay) stageCenterPlay.addEventListener('click', togglePlay);
  btnPlayPause.addEventListener('click', togglePlay);
  btnStepPrev.addEventListener('click', () => seekToFrame(currentFrame - 1));
  btnStepNext.addEventListener('click', () => seekToFrame(currentFrame + 1));
  btnJumpBurst.addEventListener('click', () => {
    const c = cases[currentIdx];
    const f = c.highlight_win ? frameFromTime(c, c.highlight_win[0]) : Math.floor(c.num_frames / 2);
    seekToFrame(f);
  });
  scrubber.addEventListener('input', () => seekToFrame(Number(scrubber.value)));

  speedBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      playbackRate = Number(btn.dataset.rate);
      video.playbackRate = playbackRate;
      speedBtns.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  btnFullscreen.addEventListener('click', () => {
    if (videoLoadedForIdx !== currentIdx) ensureVideoLoaded(timeFromFrame(cases[currentIdx], currentFrame), true);
    if (video.requestFullscreen) video.requestFullscreen();
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
  });

  caseBtns.forEach((btn) => {
    btn.addEventListener('click', () => selectCase(Number(btn.dataset.case)));
  });

  if (canvas) {
    canvas.addEventListener('click', (ev) => {
      const rect = canvas.getBoundingClientRect();
      const padL = 36, padR = 38;
      const plotW = Math.max(20, rect.width - padL - padR);
      const frac = Math.max(0, Math.min(1, (ev.clientX - rect.left - padL) / plotW));
      seekToFrame(Math.round(frac * (cases[currentIdx].num_frames - 1)));
    });
  }

  window.addEventListener('resize', () => drawWaveform(cases[currentIdx], currentFrame));

  // Section 3: Clean 2-Tab Gallery Switcher
  const filterTabs = [...document.querySelectorAll('.filter-tab')];
  const galleryCards = [...document.querySelectorAll('.gallery-card')];
  filterTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      filterTabs.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      galleryCards.forEach((card) => {
        const show = card.dataset.kind === f;
        card.hidden = !show;
        if (show) {
          card.querySelectorAll('img').forEach((img) => {
            img.loading = 'eager';
            img.setAttribute('loading', 'eager');
          });
        }
      });
    });
  });

  // Instant Dual-Edition WebP PDF Reader Modal (Lazy-loaded on open!)
  const pdfModal = document.getElementById('pdfModal');
  const pdfModalTitle = document.getElementById('pdfModalTitle');
  const pdfPageStrip = document.getElementById('pdfPageStrip');
  const pdfReaderStage = document.getElementById('pdfReaderStage');
  const pdfSwitchEdition = document.getElementById('pdfSwitchEdition');
  const pdfPrev = document.getElementById('pdfPrev');
  const pdfNext = document.getElementById('pdfNext');
  const pdfModeToggle = document.getElementById('pdfModeToggle');
  const pdfModalDownload = document.getElementById('pdfModalDownload');
  const pdfClose = document.getElementById('pdfClose');
  let pdfEditionKey = 'summary';
  let pdfPage = 1;
  let pdfScrollAll = false;

  function activeEdition() {
    return PDF_EDITIONS[pdfEditionKey] || PDF_EDITIONS.full;
  }

  function pageUrl(ed, p) {
    return `${ed.dir}/page-${String(p).padStart(2, '0')}.webp`;
  }

  function rebuildPageStrip(ed) {
    if (!pdfPageStrip) return;
    pdfPageStrip.innerHTML = '';
    ed.titles.forEach((label, i) => {
      const p = i + 1;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pg-pill';
      btn.textContent = ed.pages <= 2 ? label : `P${p}`;
      btn.title = label;
      btn.addEventListener('click', () => {
        pdfPage = p;
        if (pdfScrollAll) {
          const el = document.getElementById(`pdf-sheet-${p}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          renderPdfModal();
        }
      });
      pdfPageStrip.appendChild(btn);
    });
  }

  function renderPdfModal() {
    const ed = activeEdition();
    pdfPage = Math.max(1, Math.min(ed.pages, pdfPage));
    pdfModalTitle.textContent = pdfScrollAll
      ? `${ed.label} · 全部 ${ed.pages} 页连续阅读`
      : `${ed.label} · 第 ${pdfPage} / ${ed.pages} 页`;
    if (pdfSwitchEdition) pdfSwitchEdition.textContent = ed.switchLabel;
    if (pdfModalDownload) {
      pdfModalDownload.href = ed.pdfHref;
      pdfModalDownload.setAttribute('download', ed.pdfDownload);
      pdfModalDownload.textContent = ed.downloadLabel;
    }
    pdfPrev.hidden = pdfScrollAll;
    pdfNext.hidden = pdfScrollAll;
    pdfModeToggle.textContent = pdfScrollAll ? '切换单页翻阅' : `全部 ${ed.pages} 页连续滚动`;

    pdfPageStrip.querySelectorAll('.pg-pill').forEach((pill, i) => {
      pill.setAttribute('aria-current', !pdfScrollAll && i + 1 === pdfPage ? 'page' : 'false');
    });

    pdfReaderStage.innerHTML = '';
    if (pdfScrollAll) {
      for (let p = 1; p <= ed.pages; p++) {
        const sheet = document.createElement('div');
        sheet.className = 'pdf-page-sheet';
        sheet.id = `pdf-sheet-${p}`;
        sheet.innerHTML = `<img src="${pageUrl(ed, p)}" alt="${ed.label} 第 ${p} 页" loading="${p <= 2 ? 'eager' : 'lazy'}" decoding="async">`;
        pdfReaderStage.appendChild(sheet);
      }
    } else {
      const sheet = document.createElement('div');
      sheet.className = 'pdf-page-sheet';
      sheet.innerHTML = `<img src="${pageUrl(ed, pdfPage)}" alt="${ed.label} 第 ${pdfPage} 页" loading="eager" decoding="async">`;
      pdfReaderStage.appendChild(sheet);
      if (pdfPage < ed.pages) {
        const preload = new Image();
        preload.src = pageUrl(ed, pdfPage + 1);
      }
      pdfReaderStage.scrollTop = 0;
    }
  }

  function openPdfModal(editionKey = 'summary', startPage = 1) {
    pdfEditionKey = PDF_EDITIONS[editionKey] ? editionKey : 'full';
    pdfPage = startPage;
    pdfScrollAll = false;
    rebuildPageStrip(activeEdition());
    pdfModal.hidden = false;
    document.body.style.overflow = 'hidden';
    renderPdfModal();
  }

  function closePdfModal() {
    pdfModal.hidden = true;
    document.body.style.overflow = '';
  }

  const btnOpenSummary = document.getElementById('btnOpenSummaryReader');
  const summaryCoverCard = document.getElementById('summaryCoverCard');
  if (btnOpenSummary) btnOpenSummary.addEventListener('click', () => openPdfModal('summary', 1));
  if (summaryCoverCard) summaryCoverCard.addEventListener('click', () => openPdfModal('summary', 1));
  document.getElementById('btnOpenPdfReader').addEventListener('click', () => openPdfModal('full', 1));
  document.getElementById('pdfCoverCard').addEventListener('click', () => openPdfModal('full', 1));
  if (pdfSwitchEdition) {
    pdfSwitchEdition.addEventListener('click', () => openPdfModal(activeEdition().switchTarget, 1));
  }
  pdfClose.addEventListener('click', closePdfModal);
  pdfPrev.addEventListener('click', () => { if (pdfPage > 1) { pdfPage--; renderPdfModal(); } });
  pdfNext.addEventListener('click', () => { if (pdfPage < activeEdition().pages) { pdfPage++; renderPdfModal(); } });
  pdfModeToggle.addEventListener('click', () => { pdfScrollAll = !pdfScrollAll; renderPdfModal(); });
  pdfReaderStage.addEventListener('click', (e) => { if (e.target === pdfReaderStage) closePdfModal(); });

  // Python Source Viewer Modal (Lazy-fetched on open!)
  const codeModal = document.getElementById('codeModal');
  const codeViewer = document.getElementById('codeViewer');
  const codeClose = document.getElementById('codeClose');
  const codeBackdrop = document.getElementById('codeModalBackdrop');
  let rawPyCode = '';

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function highlightPython(code) {
    const kw = new Set(['from', 'import', 'def', 'return', 'for', 'in', 'if', 'elif', 'else', 'and', 'or', 'not', 'as', 'continue', 'break', 'True', 'False', 'None']);
    return code.split('\n').map((line) => {
      let out = '', i = 0, n = line.length;
      while (i < n) {
        const ch = line[i];
        if (ch === '#') { out += `<span class="tok-com">${escapeHtml(line.slice(i))}</span>`; break; }
        if (ch === '"' || ch === "'") {
          const triple = line.slice(i, i + 3) === ch.repeat(3);
          const delim = triple ? ch.repeat(3) : ch;
          let j = i + delim.length;
          while (j < n) {
            if (line[j] === '\\' && !triple) { j += 2; continue; }
            if (line.slice(j, j + delim.length) === delim) { j += delim.length; break; }
            j++;
          }
          out += `<span class="tok-str">${escapeHtml(line.slice(i, j))}</span>`;
          i = j; continue;
        }
        if (/[A-Za-z_]/.test(ch)) {
          let j = i + 1;
          while (j < n && /[A-Za-z0-9_]/.test(line[j])) j++;
          const w = line.slice(i, j);
          if (kw.has(w)) out += `<span class="tok-kw">${w}</span>`;
          else if (line[j] === '(') out += `<span class="tok-fn">${w}</span>`;
          else out += w;
          i = j; continue;
        }
        if (/[0-9]/.test(ch)) {
          let j = i + 1;
          while (j < n && /[0-9.eE+-]/.test(line[j])) j++;
          out += `<span class="tok-num">${line.slice(i, j)}</span>`;
          i = j; continue;
        }
        out += escapeHtml(ch); i++;
      }
      return out;
    }).join('\n');
  }

  function openCodeModal() {
    codeModal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (!rawPyCode) {
      fetch('./assets/depthcore_hand_continuity_qa.py')
        .then((r) => (r.ok ? r.text() : Promise.reject(new Error('HTTP ' + r.status))))
        .then((txt) => {
          rawPyCode = txt;
          codeViewer.innerHTML = `<code>${highlightPython(txt)}</code>`;
        })
        .catch(() => { codeViewer.textContent = '请点击右上角按钮直接下载 depthcore_hand_continuity_qa.py 查看源码。'; });
    }
  }

  function closeCodeModal() {
    codeModal.hidden = true;
    document.body.style.overflow = '';
  }

  function copyWithFeedback(text, btn, orig) {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(() => {
      btn.textContent = '已复制';
      setTimeout(() => { btn.textContent = orig; }, 1500);
    }).catch(() => {});
  }

  document.getElementById('btnOpenCodeModal').addEventListener('click', openCodeModal);
  codeClose.addEventListener('click', closeCodeModal);
  codeBackdrop.addEventListener('click', (e) => { if (e.target === codeBackdrop) closeCodeModal(); });
  document.getElementById('btnCopyCli').addEventListener('click', (e) => copyWithFeedback(CLI_CMD, e.currentTarget, '复制命令'));
  document.getElementById('btnCopyCliModal').addEventListener('click', (e) => copyWithFeedback(CLI_CMD, e.currentTarget, '复制命令'));
  document.getElementById('btnCopyCodeModal').addEventListener('click', (e) => {
    if (rawPyCode) copyWithFeedback(rawPyCode, e.currentTarget, '复制全部源码');
  });

  // Full-Resolution 1:1 Image Lightbox
  const lb = document.getElementById('lightbox');
  const lbImg = document.getElementById('lbImg');
  const lbTitle = document.getElementById('lbTitle');
  const lbStage = document.getElementById('lbStage');
  const lbDownload = document.getElementById('lbDownload');
  const lbZoom = document.getElementById('lbZoom');
  const lbTriggers = [...document.querySelectorAll('[data-lightbox]')];
  let lbIndex = 0;

  function openLightbox(index) {
    lbIndex = (index + lbTriggers.length) % lbTriggers.length;
    const t = lbTriggers[lbIndex];
    const src = t.getAttribute('data-lightbox');
    const title = t.getAttribute('data-title') || '';
    lbImg.src = src; lbImg.alt = title; lbTitle.textContent = title; lbDownload.href = src;
    lbStage.classList.remove('zoomed'); lbZoom.textContent = '1:1 原图尺寸';
    lb.hidden = false; document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    lb.hidden = true; document.body.style.overflow = '';
  }

  function toggleZoom() {
    const z = lbStage.classList.toggle('zoomed');
    lbZoom.textContent = z ? '适应窗口' : '1:1 原图尺寸';
  }

  lbTriggers.forEach((t, i) => t.addEventListener('click', () => openLightbox(i)));
  document.getElementById('lbClose').addEventListener('click', closeLightbox);
  document.getElementById('lbPrev').addEventListener('click', () => openLightbox(lbIndex - 1));
  document.getElementById('lbNext').addEventListener('click', () => openLightbox(lbIndex + 1));
  lbZoom.addEventListener('click', toggleZoom);
  lbImg.addEventListener('click', (e) => { e.stopPropagation(); toggleZoom(); });
  lbStage.addEventListener('click', (e) => { if (e.target === lbStage) closeLightbox(); });

  // Unified Keyboard Navigation
  document.addEventListener('keydown', (e) => {
    if (e.target && e.target.closest('input, textarea, select')) return;
    if (!pdfModal.hidden) {
      if (e.key === 'Escape') closePdfModal();
      else if (!pdfScrollAll && e.key === 'ArrowLeft' && pdfPage > 1) { pdfPage--; renderPdfModal(); }
      else if (!pdfScrollAll && e.key === 'ArrowRight' && pdfPage < activeEdition().pages) { pdfPage++; renderPdfModal(); }
      return;
    }
    if (!codeModal.hidden) {
      if (e.key === 'Escape') closeCodeModal();
      return;
    }
    if (!lb.hidden) {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') openLightbox(lbIndex - 1);
      else if (e.key === 'ArrowRight') openLightbox(lbIndex + 1);
      return;
    }
    if (e.key === 'ArrowLeft') { e.preventDefault(); seekToFrame(currentFrame - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); seekToFrame(currentFrame + 1); }
  });

  // Lazy-load telemetry.json only when #theater approaches viewport (keeps above-the-fold payload < 420 KiB!)
  let telemetryStarted = false;
  function loadTelemetryOnce() {
    if (telemetryStarted) return;
    telemetryStarted = true;
    fetch('./data/telemetry.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
      .then((data) => {
        cases = normalizeTelemetry(data);
        const c = cases[currentIdx];
        if (c.highlight_win && c.duration_s > 0) {
          const leftPct = Math.max(0, Math.min(100, (c.highlight_win[0] / c.duration_s) * 100));
          const widthPct = Math.max(2, Math.min(100 - leftPct, ((c.highlight_win[1] - c.highlight_win[0]) / c.duration_s) * 100));
          scrubberHighlight.style.left = leftPct + '%';
          scrubberHighlight.style.width = widthPct + '%';
          scrubberHighlight.hidden = false;
        }
        lblDownloadCurrent.textContent = c.file_bytes ? `下载原片 (${fmtShortM(c.file_bytes)})` : '下载原片';
        updateFrameUI(currentFrame);
      })
      .catch(() => {});
  }

  selectCase(0);
  const theaterEl = document.getElementById('theater');
  if ('IntersectionObserver' in window && theaterEl) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        loadTelemetryOnce();
      }
    }, { rootMargin: '360px 0px' });
    io.observe(theaterEl);
  } else {
    loadTelemetryOnce();
  }
  if (theaterEl) {
    theaterEl.addEventListener('pointerdown', loadTelemetryOnce, { once: true });
  }
})();
