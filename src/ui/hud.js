// src/ui/hud.js
// HUD Manager – FPS counter, object count, debug panel, selection info

export class HUD {
  constructor() {
    this._fps       = document.getElementById('fps-counter');
    this._objCount  = document.getElementById('object-count');
    this._triCount  = document.getElementById('tri-count');
    this._selPanel  = document.getElementById('hud-selection');
    this._selName   = document.getElementById('sel-name');
    this._selType   = document.getElementById('sel-type');
    this._selPos    = document.getElementById('sel-pos');
    this._debugPanel    = document.getElementById('debug-panel');
    this._dbgRenderer   = document.getElementById('dbg-renderer');
    this._dbgDrawcalls  = document.getElementById('dbg-drawcalls');
    this._dbgGeo        = document.getElementById('dbg-geo');
    this._dbgTex        = document.getElementById('dbg-tex');
    this._debugLog      = document.getElementById('debug-log');
    this._enterPrompt   = document.getElementById('enter-prompt');

    this._debugVisible = false;
    this._fpsHistory = [];
    this._lastTime = performance.now();
    this._frameCount = 0;
    this._debugMaxLines = 30;

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        this.toggleDebug();
      }
    });
  }

  show() {
    document.getElementById('hud').classList.remove('hidden');
  }

  toggleDebug() {
    this._debugVisible = !this._debugVisible;
    if (this._debugVisible) this._debugPanel.classList.remove('hidden');
    else                    this._debugPanel.classList.add('hidden');
  }

  showEnterPrompt(show) {
    if (show) this._enterPrompt.classList.remove('hidden');
    else      this._enterPrompt.classList.add('hidden');
  }

  /** Called every frame */
  update(rendererInfo, sceneChildren) {
    // FPS
    this._frameCount++;
    const now = performance.now();
    const elapsed = now - this._lastTime;
    if (elapsed >= 500) {
      const fps = Math.round((this._frameCount / elapsed) * 1000);
      this._fps.textContent = fps;
      // Color FPS
      this._fps.style.color = fps >= 50 ? '#34d399' : fps >= 30 ? '#fbbf24' : '#ef4444';
      this._frameCount = 0;
      this._lastTime = now;
    }

    // Object count
    const meshes = sceneChildren.filter(o =>
      o.isMesh && !o.userData.isGround && o.name !== 'Grid'
    );
    this._objCount.textContent = meshes.length;

    // Triangle count
    const tris = rendererInfo.render.triangles;
    this._triCount.textContent = tris > 1000 ? `${(tris / 1000).toFixed(1)}k` : tris;

    // Debug panel
    if (this._debugVisible) {
      this._dbgRenderer.textContent  = rendererInfo.render.calls + ' calls';
      this._dbgDrawcalls.textContent = rendererInfo.render.calls;
      this._dbgGeo.textContent       = rendererInfo.memory.geometries;
      this._dbgTex.textContent       = rendererInfo.memory.textures;
    }
  }

  showSelection(obj) {
    if (!obj) {
      this._selPanel.classList.add('hidden');
      return;
    }
    this._selPanel.classList.remove('hidden');
    this._selName.textContent = obj.name || 'Object';
    this._selType.textContent = obj.userData.type || obj.type || 'Mesh';
    const p = obj.position;
    this._selPos.textContent = `${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`;
  }

  log(msg, level = 'info') {
    if (!this._debugLog) return;
    const el = document.createElement('div');
    el.className = `debug-entry ${level}`;
    el.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
    this._debugLog.prepend(el);

    // Cap lines
    while (this._debugLog.children.length > this._debugMaxLines) {
      this._debugLog.removeChild(this._debugLog.lastChild);
    }
  }
}
