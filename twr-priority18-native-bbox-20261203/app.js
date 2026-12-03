'use strict';
const $ = (id) => document.getElementById(id);
const videos = [$('enhanced'), $('empty'), $('control')];
let manifest, sceneIndex = 0, version = 0, action = 0, running = false, animation;
function status(message, error = false) { $('status').textContent = message; $('status').classList.toggle('error', error); }
function activeVideos() { return videos.filter(v => v.hasAttribute('src') && (v.id !== 'control' || $('control-panel').open)); }
function pause() { action++; running = false; cancelAnimationFrame(animation); videos.forEach(v => v.pause()); }
function ready(v) {
  if (v.readyState >= 2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const events = ['loadeddata', 'canplay', 'seeked'];
    const cleanup = () => { clearTimeout(timer); events.forEach(event => v.removeEventListener(event, ok)); v.removeEventListener('error', fail); };
    const ok = () => { if (v.readyState >= 2) { cleanup(); resolve(); } }; const fail = () => { cleanup(); reject(new Error('视频读取失败，请重试')); };
    const timer = setTimeout(() => { cleanup(); reject(new Error('视频加载超时，请重试')); }, 60000);
    events.forEach(event => v.addEventListener(event, ok)); v.addEventListener('error', fail); v.preload = 'auto';
  });
}
function showFrame(time) { const n = Math.min(56, Math.max(0, Math.floor(time * 8 + .001))); $('seek').value = n; $('frame').value = `${n + 1} / 57`; }
function tick() {
  if (!running) return;
  const group = activeVideos(), master = group[0];
  if (master) {
    showFrame(master.currentTime);
    group.slice(1).forEach(v => { if (Math.abs(v.currentTime - master.currentTime) > .12) v.currentTime = master.currentTime; });
    if (master.ended) { pause(); showFrame(7); status('播放完成。'); return; }
  }
  animation = requestAnimationFrame(tick);
}
async function play() {
  pause(); const token = version, intent = action, group = activeVideos(); if (!group.length) return;
  status('正在加载同步视频…'); $('play').disabled = true;
  try {
    await Promise.all(group.map(ready)); if (token !== version || intent !== action) return;
    const time = group[0].ended || group[0].currentTime >= 7.08 ? 0 : group[0].currentTime;
    group.forEach(v => { v.currentTime = time; });
    await Promise.all(group.map(v => v.play())); if (token !== version || intent !== action) { pause(); return; }
    running = true; tick(); status('同步播放中。');
  } catch (error) { pause(); status(error.message, true); }
  finally { $('play').disabled = false; }
}
async function seek(frame) {
  pause(); const token = version, intent = action; const time = Math.min(56, Math.max(0, frame)) / 8;
  showFrame(time);
  try { await Promise.all(activeVideos().map(ready)); if (token !== version || intent !== action) return; activeVideos().forEach(v => { v.currentTime = time; }); status('已暂停，可逐帧查看。'); }
  catch (error) { status(error.message, true); }
}
function source(video, row, control = false) {
  const url = row && (control ? row.control : row.video);
  if (url) { video.src = url; video.poster = control ? row.control_poster : row.poster; video.hidden = false; }
  else { video.removeAttribute('src'); video.removeAttribute('poster'); video.hidden = true; }
  const missing = video.parentElement.querySelector('.unavailable'); if (missing) missing.hidden = Boolean(url);
  const link = $('download-' + video.id); link.hidden = !url;
  if (url) { link.href = url; link.download = url.split('/').pop(); } else link.removeAttribute('href');
  video.load();
}
function loadSeed(updateHash = true) {
  pause(); version++; const scene = manifest.scenes[sceneIndex], seed = Number($('seed').value);
  const matches = manifest.results.filter(r => r.clip_id === scene.clip_id && r.seed === seed);
  source($('enhanced'), matches.find(r => r.text_mode === 'nuplan_side_caption'));
  source($('empty'), matches.find(r => r.text_mode === 'empty_side_caption'));
  source($('control'), scene, true); showFrame(0); status('选择场景后可同步播放、逐帧查看。');
  $('front-caption').textContent = scene.front_caption; $('side-caption').textContent = scene.side_caption;
  if (updateHash) history.replaceState(null, '', '#' + new URLSearchParams({scene: scene.clip_id, seed}));
}
function selectScene(index, seed) {
  pause(); sceneIndex = (index + manifest.scenes.length) % manifest.scenes.length;
  const scene = manifest.scenes[sceneIndex]; $('scene').value = String(sceneIndex);
  const available = scene.seeds.filter(s => manifest.results.some(r => r.clip_id === scene.clip_id && r.seed === s));
  $('seed').replaceChildren(...available.map(s => new Option(String(s), String(s))));
  if (available.includes(Number(seed))) $('seed').value = String(seed);
  $('scene-title').textContent = scene.title; $('position').textContent = `${sceneIndex + 1} / ${manifest.scenes.length}`;
  document.querySelectorAll('.scene-card').forEach((el, i) => el.setAttribute('aria-current', String(i === sceneIndex)));
  loadSeed();
}
async function init() {
  try {
    const response = await fetch('manifest.json'); if (!response.ok) throw new Error('结果清单加载失败'); manifest = await response.json();
    $('count').textContent = `已发布 ${manifest.completed_count} / ${manifest.planned_count} 条 · ${manifest.completed_scenes} / ${manifest.planned_scenes} 个场景`;
    $('snapshot').textContent = `本页为已完成结果快照 · ${new Date(manifest.snapshot_utc).toLocaleString('zh-CN', {timeZone:'Asia/Shanghai', hour12:false})} 北京时间。后续结果尚未包含。`;
    manifest.scenes.forEach((scene, index) => {
      $('scene').add(new Option(`${String(index + 1).padStart(2, '0')}  ${scene.title}`, String(index)));
      const rows = manifest.results.filter(r => r.clip_id === scene.clip_id); const preview = rows.find(r => r.text_mode === 'nuplan_side_caption') || rows[0];
      const card = document.createElement('button'); card.type = 'button'; card.className = 'scene-card';
      const img = document.createElement('img'); img.src = preview.poster; img.alt = scene.title; img.loading = 'lazy';
      const title = document.createElement('strong'); title.textContent = `${String(index + 1).padStart(2, '0')}  ${scene.title}`;
      const detail = document.createElement('span'); detail.textContent = `${rows.length} / 4 条 · ${new Set(rows.map(r => r.seed)).size} 个 seed`;
      card.append(img, title, detail); card.addEventListener('click', () => { selectScene(index); document.querySelector('.workspace').scrollIntoView({behavior:'smooth', block:'start'}); }); $('scene-list').append(card);
    });
    const hash = new URLSearchParams(location.hash.slice(1)); const index = manifest.scenes.findIndex(s => s.clip_id === hash.get('scene'));
    selectScene(Math.max(0, index), hash.get('seed'));
    window.addEventListener('hashchange', () => { const h = new URLSearchParams(location.hash.slice(1)); const i = manifest.scenes.findIndex(s => s.clip_id === h.get('scene')); if (i >= 0) selectScene(i, h.get('seed')); });
    $('scene').addEventListener('change', () => selectScene(Number($('scene').value)));
    $('seed').addEventListener('change', () => loadSeed()); $('previous').onclick = () => selectScene(sceneIndex - 1); $('next').onclick = () => selectScene(sceneIndex + 1);
    $('play').onclick = play; $('pause').onclick = () => { pause(); status('已暂停。'); };
    $('seek').oninput = () => seek(Number($('seek').value)); $('prev-frame').onclick = () => seek(Number($('seek').value) - 1); $('next-frame').onclick = () => seek(Number($('seek').value) + 1);
    $('control-panel').addEventListener('toggle', () => { if ($('control-panel').open) seek(Number($('seek').value)); else $('control').pause(); });
    document.querySelectorAll('[data-fullscreen]').forEach(button => { button.onclick = () => { const v = $(button.dataset.fullscreen); if (v.hasAttribute('src')) (v.requestFullscreen ? v.requestFullscreen() : v.webkitEnterFullscreen?.()); }; });
    videos.forEach(v => v.addEventListener('error', () => { if (v.hasAttribute('src')) status('视频加载失败，请刷新后重试。', true); }));
  } catch (error) { status(error.message, true); $('count').textContent = '结果加载失败，请刷新重试'; }
}
init();
