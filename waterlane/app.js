(() => {
  'use strict';

  const DEFAULT_CASES = [
    {
      id: 'case1_pet_closeup_rapid_motion',
      shortLabel: 'Case 1 · 近距高频梳毛',
      title: 'Case 1 · 宠物洗护近距高频梳毛（Z ≈ 0.24 m）',
      subtitle: '近距透视放大触发 34–56 px/帧 2D 步长，世界系真实移动仅 1.9–2.6 cm/帧，778 顶点 MANO 网格全程紧贴。',
      video: './media/videos/case1_pet_closeup_rapid_motion.mp4',
      poster: './media/videos/case1_pet_closeup_rapid_motion.jpg',
      fps: 30,
      width: 1920,
      height: 1200,
      num_frames: 180,
      duration_s: 6.0,
      verdictKind: 'pass',
      verdictBadge: 'PASS · 真实运动'
    },
    {
      id: 'case2_pet_head_rotation_coupling',
      shortLabel: 'Case 2 · 第一视角转头',
      title: 'Case 2 · 第一视角快速转头光流耦合（Δθ = 5.7°–7.7°/帧）',
      subtitle: '头部快速摆动带动画面整体平移 34–52 px/帧，世界系位姿补偿后手部轨迹平滑连续（≤ 4.2 cm/帧）。',
      video: './media/videos/case2_pet_head_rotation_coupling.mp4',
      poster: './media/videos/case2_pet_head_rotation_coupling.jpg',
      fps: 30,
      width: 1920,
      height: 1200,
      num_frames: 180,
      duration_s: 6.0,
      verdictKind: 'pass',
      verdictBadge: 'PASS · 头转耦合'
    },
    {
      id: 'case3_15fps_cadence_artifact',
      shortLabel: 'Case 3 · 原生 15 fps',
      title: 'Case 3 · 原生 15 fps 采样间隔效应（Δt = 66.7 ms）',
      subtitle: '2× 帧间隔使 2D 单步增至 45–68 px/帧，帧率归一化后的世界系速度与三维位移完全处于正常物理区间。',
      video: './media/videos/case3_15fps_cadence_artifact.mp4',
      poster: './media/videos/case3_15fps_cadence_artifact.jpg',
      fps: 15,
      width: 1920,
      height: 1200,
      num_frames: 90,
      duration_s: 6.0,
      verdictKind: 'pass',
      verdictBadge: 'PASS · 帧率效应'
    },
    {
      id: 'case4_pet_rare_occlusion_spike',
      shortLabel: 'Case 4 · 偶发重遮挡脉冲',
      title: 'Case 4 · 强遮挡偶发 3 帧真实物理跳变对照（57.3 cm）',
      subtitle: '重遮挡引发孤立 3 帧跳变与 56.3 cm 回弹，世界系速度与 1–5 帧脉冲检测实时精准拦截（全局仅占 0.063%）。',
      video: './media/videos/case4_pet_rare_occlusion_spike.mp4',
      poster: './media/videos/case4_pet_rare_occlusion_spike.jpg',
      fps: 30,
      width: 1920,
      height: 1200,
      num_frames: 180,
      duration_s: 6.0,
      verdictKind: 'fail',
      verdictBadge: 'FAIL · 精准拦截'
    }
  ];

  let cases = DEFAULT_CASES.map((c) => ({ ...c }));
  let currentIdx = 0;
  let currentFrame = 0;
  let playbackRate = 0.5;
  let rafId = null;
  let loadToken = 0;

  const video = document.getElementById('stageVideo');
  const stagePoster = document.getElementById('stagePoster');
  const scrubber = document.getElementById('stageScrubber');
  const scrubberHighlight = document.getElementById('scrubberHighlight');
  const timeReadout = document.getElementById('timeReadout');
  const hudRes = document.getElementById('hudRes');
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
  const stageTitle = document.getElementById('stageTitle');
  const stageSubtitle = document.getElementById('stageSubtitle');
  const stageClipBadge = document.getElementById('stageClipBadge');

  const tele2d = document.getElementById('tele2d');
  const tele3d = document.getElementById('tele3d');
  const teleRot = document.getElementById('teleRot');
  const teleZ = document.getElementById('teleZ');
  const pillOld25 = document.getElementById('pillOld25');
  const valOld25 = document.getElementById('valOld25');
  const pillQa = document.getElementById('pillQa');
  const valQa = document.getElementById('valQa');
  const canvas = document.getElementById('telemetryCanvas');
  const ctx = canvas ? canvas.getContext('2d') : null;

  const caseTabs = [...document.querySelectorAll('.case-tab')];
  const speedBtns = [...document.querySelectorAll('.speed-btn')];

  function fmtSize(bytes) {
    if (!bytes || !Number.isFinite(bytes)) return '';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MiB';
  }

  function normalizeTelemetry(raw) {
    let list = [];
    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw && Array.isArray(raw.clips)) {
      list = raw.clips;
    } else if (raw && Array.isArray(raw.cases)) {
      list = raw.cases;
    } else if (raw && typeof raw === 'object') {
      list = Object.values(raw).filter((v) => v && typeof v === 'object' && v.id);
    }

    const byId = new Map(list.map((item) => [item.id, item]));
    return DEFAULT_CASES.map((def, idx) => {
      const m = byId.get(def.id) || list[idx] || {};
      const hw = m.highlight_window_s;
      let win = null;
      if (Array.isArray(hw) && hw.length >= 2) {
        win = [Number(hw[0]), Number(hw[1])];
      } else if (hw && typeof hw === 'object' && hw.start != null && hw.end != null) {
        win = [Number(hw.start), Number(hw.end)];
      }
      const framesArr = Array.isArray(m.frames) ? m.frames : null;
      const col = (key) => {
        if (Array.isArray(m[key])) return m[key];
        if (framesArr) return framesArr.map((f) => f[key]);
        return null;
      };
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
        is_spike: col('is_spike'),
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
  }

  function drawWaveform(c, activeIdx) {
    if (!ctx || !canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 720;
    const cssH = canvas.clientHeight || 126;
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const padL = 36, padR = 38, padT = 10, padB = 18;
    const plotW = Math.max(20, cssW - padL - padR);
    const plotH = Math.max(20, cssH - padT - padB);
    const n = Math.max(2, c.num_frames);

    // Highlight window shading
    if (c.highlight_win && c.duration_s > 0) {
      const x0 = padL + Math.max(0, Math.min(1, c.highlight_win[0] / c.duration_s)) * plotW;
      const x1 = padL + Math.max(0, Math.min(1, c.highlight_win[1] / c.duration_s)) * plotW;
      ctx.fillStyle = 'rgba(217, 119, 87, 0.14)';
      ctx.fillRect(x0, padT, Math.max(4, x1 - x0), plotH);
    }

    // Subtle horizontal grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    [0, 0.5, 1].forEach((frac) => {
      const y = padT + plotH * frac;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
    });

    if (!c.d2d_px || !c.d3d_cm) {
      ctx.fillStyle = '#8A877F';
      ctx.font = '12px ui-monospace, monospace';
      ctx.fillText('正在同步逐帧遥测曲线…', padL + 10, padT + plotH / 2);
      return;
    }

    // Use sensible capped scales so thresholds (25px and 15cm) align visually at ~36% height
    const max2d = Math.min(120, Math.max(70, Math.max(...c.d2d_px.map((v) => Math.min(v || 0, 120))) * 1.08));
    const max3d = max2d * (15 / 25); // aligns 25px and 15cm on the exact same dashed threshold line!

    const yFor2d = (v) => padT + plotH * (1 - Math.min(max2d, Math.max(0, v || 0)) / max2d);
    const yFor3d = (v) => padT + plotH * (1 - Math.min(max3d, Math.max(0, v || 0)) / max3d);
    const xForI = (i) => padL + (i / (n - 1)) * plotW;

    // Shared dashed threshold line (25 px / 15 cm)
    const yGate = yFor2d(25);
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = 'rgba(244, 242, 236, 0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, yGate);
    ctx.lineTo(padL + plotW, yGate);
    ctx.stroke();
    ctx.restore();

    // Axis labels
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = '#D97757';
    ctx.textAlign = 'right';
    ctx.fillText(Math.round(max2d) + 'px', padL - 5, padT + 8);
    ctx.fillText('25px', padL - 5, yGate + 3);
    ctx.fillStyle = '#488AF3';
    ctx.textAlign = 'left';
    ctx.fillText(Math.round(max3d) + 'cm', padL + plotW + 5, padT + 8);
    ctx.fillText('15cm', padL + plotW + 5, yGate + 3);

    // Spike frames subtle crimson markers
    if (c.is_spike) {
      ctx.fillStyle = 'rgba(227, 105, 91, 0.25)';
      for (let i = 0; i < n; i++) {
        if (c.is_spike[i]) {
          const x = xForI(i);
          ctx.fillRect(x - 2, padT, 4, plotH);
        }
      }
    }

    // 2D px curve (Clay #D97757)
    ctx.strokeStyle = '#D97757';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = xForI(i), y = yFor2d(c.d2d_px[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // World 3D cm curve (Blue #488AF3)
    ctx.strokeStyle = '#488AF3';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = xForI(i), y = yFor3d(c.d3d_cm[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Playhead
    const px = xForI(Math.max(0, Math.min(n - 1, activeIdx)));
    ctx.strokeStyle = '#FAF9F5';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px, padT - 2);
    ctx.lineTo(px, padT + plotH + 2);
    ctx.stroke();

    // Dots at playhead
    ctx.fillStyle = '#D97757';
    ctx.beginPath();
    ctx.arc(px, yFor2d(c.d2d_px[activeIdx]), 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#488AF3';
    ctx.beginPath();
    ctx.arc(px, yFor3d(c.d3d_cm[activeIdx]), 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Bottom time ticks
    ctx.fillStyle = '#8A877F';
    ctx.textAlign = 'center';
    for (let s = 0; s <= Math.round(c.duration_s); s += 1) {
      const x = padL + (s / Math.max(c.duration_s, 0.1)) * plotW;
      ctx.fillText(s + 's', x, cssH - 4);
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
    const srcF = c.src_frame && c.src_frame[idx] != null ? ` · src #${c.src_frame[idx]}` : '';
    hudFrame.textContent = `F ${String(idx).padStart(3, '0')} / ${n - 1} · ${curT.toFixed(2)} s${srcF}`;

    if (c.d2d_px && c.d3d_cm) {
      const v2d = Number(c.d2d_px[idx] || 0);
      const v3d = Number(c.d3d_cm[idx] || 0);
      const vRot = c.rot_deg ? Number(c.rot_deg[idx] || 0) : 0;
      const vZ = c.z_m ? Number(c.z_m[idx] || 0) : 0;
      const oldFail = c.old25_fail ? Boolean(c.old25_fail[idx]) : v2d > 25.0;
      const qaOk = c.qa_pass ? Boolean(c.qa_pass[idx]) : !(c.is_spike && c.is_spike[idx]) && v3d <= 15.0;
      const isSpk = c.is_spike ? Boolean(c.is_spike[idx]) : false;

      tele2d.innerHTML = `${v2d.toFixed(1)}<span class="tele-unit">px/帧</span>`;
      tele2d.className = 'tele-val' + (oldFail ? ' alert' : '');

      tele3d.innerHTML = `${v3d.toFixed(1)}<span class="tele-unit">cm/帧</span>`;
      tele3d.className = 'tele-val' + (!qaOk || isSpk ? ' alert' : ' safe');

      teleRot.innerHTML = `${vRot.toFixed(2)}<span class="tele-unit">°/帧</span>`;
      teleZ.innerHTML = `${vZ > 0 ? vZ.toFixed(2) : '—'}<span class="tele-unit">${vZ > 0 ? 'm' : ''}</span>`;

      pillOld25.className = 'verdict-pill ' + (oldFail ? 'is-warn' : 'is-ok');
      valOld25.textContent = oldFail ? '触发报警 (>25 px)' : '未触发';

      pillQa.className = 'verdict-pill ' + (qaOk && !isSpk ? 'is-ok' : 'is-warn');
      valQa.textContent = isSpk ? '异常脉冲拦截' : (qaOk ? '正常通过' : '三维超限拦截');
    }

    drawWaveform(c, idx);
  }

  function loadCase(idx, autoPlay = false) {
    currentIdx = idx;
    const myToken = ++loadToken;
    const c = cases[idx];
    caseTabs.forEach((tab, i) => tab.setAttribute('aria-selected', i === idx ? 'true' : 'false'));

    // Immediately cover viewport with crisp 1920x1200 poster to eliminate any stale-frame flash
    if (stagePoster) {
      stagePoster.src = c.poster;
      stagePoster.alt = c.title;
      stagePoster.hidden = false;
    }

    video.pause();
    setPlayUI(false);
    video.poster = c.poster;
    video.src = c.video;
    video.playbackRate = playbackRate;
    video.load();

    const revealVideo = () => {
      if (myToken !== loadToken) return;
      if (stagePoster) stagePoster.hidden = true;
    };
    video.addEventListener('loadeddata', revealVideo, { once: true });
    video.addEventListener('canplay', revealVideo, { once: true });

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

    hudRes.textContent = `${c.width}×${c.height} (${c.video_width}×${c.video_height} 原画) · ${c.fps} fps`;
    stageTitle.textContent = c.title;
    stageSubtitle.textContent = c.subtitle;
    const szTxt = c.file_bytes ? ` · ${fmtSize(c.file_bytes)}` : '';
    stageClipBadge.textContent = `${c.width}×${c.height} · ${c.fps} fps · ${c.num_frames} 帧${szTxt}`;
    btnDownloadCurrent.href = c.video;
    btnDownloadCurrent.setAttribute('download', `${c.id}.mp4`);
    lblDownloadCurrent.textContent = c.file_bytes ? `下载 1080p 原片 (${fmtSize(c.file_bytes)})` : '下载 1080p 原片';

    updateFrameUI(0);
    if (autoPlay) {
      video.play().then(() => { setPlayUI(true); revealVideo(); }).catch(() => {});
    }
  }

  function syncLoop() {
    if (!video.paused && !video.ended) {
      const c = cases[currentIdx];
      const f = frameFromTime(c, video.currentTime);
      if (f !== currentFrame) updateFrameUI(f);
      rafId = requestAnimationFrame(syncLoop);
    }
  }

  video.addEventListener('play', () => {
    setPlayUI(true);
    video.playbackRate = playbackRate;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(syncLoop);
  });

  video.addEventListener('pause', () => {
    setPlayUI(false);
    if (rafId) cancelAnimationFrame(rafId);
    updateFrameUI(frameFromTime(cases[currentIdx], video.currentTime));
  });

  video.addEventListener('timeupdate', () => {
    updateFrameUI(frameFromTime(cases[currentIdx], video.currentTime));
  });

  video.addEventListener('click', () => {
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  });

  btnPlayPause.addEventListener('click', () => {
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  });

  function seekToFrame(idx) {
    const c = cases[currentIdx];
    const clamped = Math.max(0, Math.min(c.num_frames - 1, idx));
    video.pause();
    video.currentTime = timeFromFrame(c, clamped) + 1e-4;
    updateFrameUI(clamped);
  }

  btnStepPrev.addEventListener('click', () => seekToFrame(currentFrame - 1));
  btnStepNext.addEventListener('click', () => seekToFrame(currentFrame + 1));

  btnJumpBurst.addEventListener('click', () => {
    const c = cases[currentIdx];
    if (c.highlight_win) {
      seekToFrame(frameFromTime(c, c.highlight_win[0]));
    } else {
      seekToFrame(Math.floor(c.num_frames / 2));
    }
  });

  scrubber.addEventListener('input', () => {
    seekToFrame(Number(scrubber.value));
  });

  speedBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      playbackRate = Number(btn.dataset.rate);
      video.playbackRate = playbackRate;
      speedBtns.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  btnFullscreen.addEventListener('click', () => {
    if (video.requestFullscreen) video.requestFullscreen();
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
  });

  caseTabs.forEach((tab) => {
    tab.addEventListener('click', () => loadCase(Number(tab.dataset.case), false));
  });

  // Click waveform to seek directly to frame
  if (canvas) {
    canvas.addEventListener('click', (ev) => {
      const rect = canvas.getBoundingClientRect();
      const padL = 36, padR = 38;
      const plotW = Math.max(20, rect.width - padL - padR);
      const frac = Math.max(0, Math.min(1, (ev.clientX - rect.left - padL) / plotW));
      const c = cases[currentIdx];
      seekToFrame(Math.round(frac * (c.num_frames - 1)));
    });
  }

  window.addEventListener('resize', () => {
    drawWaveform(cases[currentIdx], currentFrame);
  });

  // Render 2x2 Video Download Matrix
  function renderVideoDownloadMatrix() {
    const grid = document.getElementById('videoDownloadGrid');
    if (!grid) return;
    grid.innerHTML = '';
    cases.forEach((c, idx) => {
      const card = document.createElement('div');
      card.className = 'vdl-card';
      const badgeCls = c.verdictKind === 'fail' ? 'badge-no' : 'badge-ok';
      const sizeStr = c.file_bytes ? fmtSize(c.file_bytes) : '1080p MP4';
      card.innerHTML = `
        <div class="vdl-poster" data-play-case="${idx}" title="点击跳转至剧场播放">
          <img src="${c.poster}" alt="${c.title}" loading="lazy">
          <div class="vdl-play-overlay">
            <div class="vdl-play-circle">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M5 3v10l8-5-8-5z"/></svg>
            </div>
          </div>
          <div class="vdl-poster-badges">
            <span class="vdl-tag">${c.width}×${c.height} · ${c.fps} fps · ${c.duration_s.toFixed(1)}s</span>
            <span class="vdl-tag">${sizeStr}</span>
          </div>
        </div>
        <div class="vdl-body">
          <div>
            <div class="vdl-title-row">
              <h4>${c.shortLabel}</h4>
              <span class="badge ${badgeCls}">${c.verdictBadge}</span>
            </div>
            <p>${c.subtitle}</p>
          </div>
          <div class="vdl-actions">
            <button class="btn" type="button" data-play-case="${idx}">在剧场中播放</button>
            <a class="btn btn-primary" href="${c.video}" download="${c.id}.mp4">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.5v8M4.5 7.5L8 11l3.5-3.5M2.5 13.5h11"/></svg>
              下载原分辨率 MP4
            </a>
          </div>
        </div>
      `;
      grid.appendChild(card);
    });

    grid.querySelectorAll('[data-play-case]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.getAttribute('data-play-case'));
        loadCase(idx, true);
        document.getElementById('theater').scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  // Gallery Filter Tabs
  const filterTabs = [...document.querySelectorAll('.filter-tab')];
  const galleryCards = [...document.querySelectorAll('.gallery-card')];
  filterTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      filterTabs.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      galleryCards.forEach((card) => {
        card.hidden = f !== 'all' && card.dataset.kind !== f;
      });
    });
  });

  // Full-Resolution Lightbox
  const lb = document.getElementById('lightbox');
  const lbImg = document.getElementById('lbImg');
  const lbTitle = document.getElementById('lbTitle');
  const lbStage = document.getElementById('lbStage');
  const lbDownload = document.getElementById('lbDownload');
  const lbZoom = document.getElementById('lbZoom');
  const lbPrev = document.getElementById('lbPrev');
  const lbNext = document.getElementById('lbNext');
  const lbClose = document.getElementById('lbClose');
  const lbTriggers = [...document.querySelectorAll('[data-lightbox]')];
  let lbIndex = 0;

  function openLightbox(index) {
    lbIndex = (index + lbTriggers.length) % lbTriggers.length;
    const t = lbTriggers[lbIndex];
    const src = t.getAttribute('data-lightbox');
    const title = t.getAttribute('data-title') || '';
    lbImg.src = src;
    lbImg.alt = title;
    lbTitle.textContent = title;
    lbDownload.href = src;
    lbStage.classList.remove('zoomed');
    lbZoom.textContent = '1:1 原图尺寸';
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    lb.hidden = true;
    document.body.style.overflow = '';
  }

  lbTriggers.forEach((t, i) => t.addEventListener('click', () => openLightbox(i)));
  lbClose.addEventListener('click', closeLightbox);
  lbPrev.addEventListener('click', () => openLightbox(lbIndex - 1));
  lbNext.addEventListener('click', () => openLightbox(lbIndex + 1));

  function toggleZoom() {
    const z = lbStage.classList.toggle('zoomed');
    lbZoom.textContent = z ? '适应窗口' : '1:1 原图尺寸';
  }

  lbZoom.addEventListener('click', toggleZoom);
  lbImg.addEventListener('click', (e) => { e.stopPropagation(); toggleZoom(); });
  lbStage.addEventListener('click', (e) => { if (e.target === lbStage) closeLightbox(); });

  // Keyboard shortcuts (Esc for lightbox, ←/→ for lightbox or video frame step)
  document.addEventListener('keydown', (e) => {
    if (e.target && e.target.closest('input, textarea, select')) return;
    if (!lb.hidden) {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') openLightbox(lbIndex - 1);
      else if (e.key === 'ArrowRight') openLightbox(lbIndex + 1);
      return;
    }
    if (e.key === 'ArrowLeft') { e.preventDefault(); seekToFrame(currentFrame - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); seekToFrame(currentFrame + 1); }
  });

  // Collapsible 10-Page PDF Chapter TOC Drawer (zero iframe compositing glitch)
  const btnToggleToc = document.getElementById('btnToggleToc');
  const lblToggleToc = document.getElementById('lblToggleToc');
  const pdfTocDrawer = document.getElementById('pdfTocDrawer');
  const btnCloseToc = document.getElementById('btnCloseToc');

  function setTocOpen(open) {
    if (!pdfTocDrawer || !btnToggleToc) return;
    pdfTocDrawer.hidden = !open;
    btnToggleToc.setAttribute('aria-expanded', String(open));
    if (lblToggleToc) lblToggleToc.textContent = open ? '收起 10 页章节目录' : '10 页章节目录速览';
    if (open) {
      pdfTocDrawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  if (btnToggleToc) btnToggleToc.addEventListener('click', () => setTocOpen(pdfTocDrawer.hidden));
  if (btnCloseToc) btnCloseToc.addEventListener('click', () => setTocOpen(false));

  // Python Tool Source Preview & Lightweight Syntax Highlighter
  const codeViewer = document.getElementById('codeViewer');
  const btnExpandCode = document.getElementById('btnExpandCode');
  const btnCopyCli = document.getElementById('btnCopyCli');
  const btnCopyCode = document.getElementById('btnCopyCode');
  let rawPyCode = '';

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function highlightPython(code) {
    const kw = new Set([
      'from', 'import', 'def', 'return', 'for', 'in', 'if', 'elif', 'else',
      'and', 'or', 'not', 'as', 'continue', 'break', 'True', 'False', 'None'
    ]);
    return code.split('\n').map((line) => {
      let out = '';
      let i = 0;
      const n = line.length;
      while (i < n) {
        const ch = line[i];
        if (ch === '#') {
          out += `<span class="tok-com">${escapeHtml(line.slice(i))}</span>`;
          break;
        }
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
          i = j;
          continue;
        }
        if (/[A-Za-z_]/.test(ch)) {
          let j = i + 1;
          while (j < n && /[A-Za-z0-9_]/.test(line[j])) j++;
          const word = line.slice(i, j);
          if (kw.has(word)) {
            out += `<span class="tok-kw">${word}</span>`;
          } else if (line[j] === '(') {
            out += `<span class="tok-fn">${word}</span>`;
          } else {
            out += word;
          }
          i = j;
          continue;
        }
        if (/[0-9]/.test(ch)) {
          let j = i + 1;
          while (j < n && /[0-9.eE+-]/.test(line[j])) j++;
          out += `<span class="tok-num">${line.slice(i, j)}</span>`;
          i = j;
          continue;
        }
        out += escapeHtml(ch);
        i++;
      }
      return out;
    }).join('\n');
  }

  fetch('./assets/depthcore_hand_continuity_qa.py')
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error('HTTP ' + r.status))))
    .then((txt) => {
      rawPyCode = txt;
      codeViewer.innerHTML = `<code>${highlightPython(txt)}</code>`;
    })
    .catch(() => {
      codeViewer.textContent = '请点击上方按钮直接下载 depthcore_hand_continuity_qa.py 查看完整源码。';
    });

  btnExpandCode.addEventListener('click', () => {
    const exp = codeViewer.classList.toggle('expanded');
    btnExpandCode.textContent = exp ? '收起代码预览' : '展开全部代码';
  });

  function copyWithFeedback(text, btn, origLabel) {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(() => {
      btn.textContent = '已复制';
      setTimeout(() => { btn.textContent = origLabel; }, 1600);
    }).catch(() => {});
  }

  btnCopyCli.addEventListener('click', () => {
    copyWithFeedback(
      'python depthcore_hand_continuity_qa.py --hand hand_camera.npz --pose camera_pose.npz --profile high_motion_closeup',
      btnCopyCli,
      '一键复制命令'
    );
  });

  btnCopyCode.addEventListener('click', () => {
    if (rawPyCode) copyWithFeedback(rawPyCode, btnCopyCode, '复制源码');
  });

  // Boot: Load synchronized telemetry.json then initialize video theater & matrix
  fetch('./data/telemetry.json')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
    .then((data) => {
      cases = normalizeTelemetry(data);
    })
    .catch(() => {
      cases = DEFAULT_CASES.map((c) => ({ ...c }));
    })
    .finally(() => {
      renderVideoDownloadMatrix();
      loadCase(0, false);
    });
})();
