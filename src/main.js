// src/main.js
// StressOUT – Main entry point
// Nature map edition: loads Stylized Nature MegaKit as the actual game world

import './style.css';
import * as THREE from 'three';

import { SceneManager }      from './core/scene.js';
import { RendererManager }   from './core/renderer.js';
import { CameraManager }     from './core/camera.js';
import { ControlsSystem }    from './systems/controls.js';
import { WorldManager }        from './world/WorldManager.js';
import { PhysicsSystem }     from './systems/physics.js';
import { HUD }               from './ui/hud.js';

// ─── DOM references ───────────────────────────────────────────
const loadingScreen  = document.getElementById('loading-screen');
const progressBar    = document.getElementById('progress-bar');
const loadingStatus  = document.getElementById('loading-status');
const canvasContainer = document.getElementById('canvas-container');

// ─── Engine ───────────────────────────────────────────────────
const sceneMgr    = new SceneManager();
const rendererMgr = new RendererManager(canvasContainer);
const cameraMgr   = new CameraManager();
const physics     = new PhysicsSystem(sceneMgr.get());
const hud         = new HUD();

const scene    = sceneMgr.get();
const renderer = rendererMgr.get();
const camera   = cameraMgr.get();

// ─── WebGL context safety (Edge) ──────────────────────────────
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  console.warn('WebGL context lost – waiting for restore…');
}, false);
renderer.domElement.addEventListener('webglcontextrestored', () => {
  console.info('WebGL context restored.');
}, false);

// ─── Global error banner ──────────────────────────────────────
window.addEventListener('error', (e) => {
  const banner = document.createElement('div');
  banner.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:9999;background:#ef4444;color:#fff;font:12px monospace;padding:8px 12px;white-space:pre-wrap';
  banner.textContent = `❌ JS Error: ${e.message}  (${e.filename?.split('/').pop()}:${e.lineno})`;
  document.body.appendChild(banner);
  setTimeout(() => banner.remove(), 10000);
});

// ─── Controls ─────────────────────────────────────────────────
const controls = new ControlsSystem(
  camera,
  document.body,
  () => { hud.showEnterPrompt(false); hud.log('Entered sandbox'); },
  () => { hud.showEnterPrompt(true);  hud.log('Controls unlocked'); },
  physics
);

canvasContainer.addEventListener('click', (e) => {
  if (e.target.closest('.hud-panel')) return;
  if (!document.pointerLockElement) controls.lock();
});

// ─── Map builder ──────────────────────────────────────────────
let _worldManager = null;

// ─── Loading progress helpers ─────────────────────────────────
function setProgress(pct, msg) {
  progressBar.style.width = `${Math.min(pct, 100)}%`;
  if (msg) loadingStatus.textContent = msg;
}

async function dismissLoadingScreen() {
  setProgress(100, 'Enter the world…');
  await new Promise(r => setTimeout(r, 300));
  hud.show();
  hud.showEnterPrompt(true);
  loadingScreen.classList.add('fade-out');
  await new Promise(r => setTimeout(r, 650));
  loadingScreen.style.display = 'none';
  hud.log('Nature world loaded!', 'info');
}

// ─── No object selection logic ────────────────────────────────

// ─── Keyboard shortcuts ───────────────────────────────────────
document.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') { controls.unlock(); }
});

// ─── Render loop ──────────────────────────────────────────────
const timer = new THREE.Timer();

function animate() {
  requestAnimationFrame(animate);
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);

  controls.update(dt);
  physics.update(dt);

  if (_worldManager) _worldManager.update(dt);

  if (rendererMgr.composer) {
    rendererMgr.composer.render();
  } else {
    renderer.render(scene, camera);
  }
  hud.update(renderer.info, scene.children);
}

// ─── Bootstrap ────────────────────────────────────────────────
(async () => {
  setProgress(5, 'Initializing engine…');
  rendererMgr.setupPostProcessing(scene, camera);
  animate(); // start render loop early

  await new Promise(r => setTimeout(r, 100));

  // Build scalable procedural world
  setProgress(8, 'Preparing infinite world…');
  _worldManager = new WorldManager(scene, camera, physics, (loaded, total, msg) => {
    const pct = total > 0 ? 8 + (loaded / total) * 88 : 8;
    setProgress(pct, msg);
  });
  controls.worldManager = _worldManager;

  try {
    await _worldManager.init();
    hud.log(`Infinite World Generated`);
  } catch (err) {
    console.error('World build failed:', err);
    hud.log(`World error: ${err.message}`, 'error');
  }

  await dismissLoadingScreen();
})();
