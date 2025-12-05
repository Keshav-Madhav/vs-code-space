import * as vscode from 'vscode';

/**
 * Webview provider for the N-body space simulation drawer in the Explorer
 */
export class SpaceViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'vsCodeSpace.simulationView';
  
  private _view?: vscode.WebviewView;
  private _extensionUri: vscode.Uri;
  private _onPauseStateChanged: ((isPaused: boolean) => void) | undefined;

  constructor(private readonly context: vscode.ExtensionContext) {
    this._extensionUri = context.extensionUri;
  }

  /**
   * Register callback for pause state changes from webview
   */
  public onPauseStateChanged(callback: (isPaused: boolean) => void): void {
    this._onPauseStateChanged = callback;
  }

  /**
   * Called when the view is first displayed
   */
  public resolveWebviewView(
    webviewView: vscode.WebviewView,
    _context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ): void {
    this._view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this._extensionUri]
    };

    webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

    // Handle messages from the webview
    webviewView.webview.onDidReceiveMessage(
      message => {
        switch (message.command) {
          case 'pauseStateChanged':
            if (this._onPauseStateChanged) {
              this._onPauseStateChanged(message.isPaused);
            }
            break;
          case 'info':
            vscode.window.showInformationMessage(message.text);
            break;
        }
      },
      undefined,
      this.context.subscriptions
    );

    // When the view becomes visible again
    webviewView.onDidChangeVisibility(() => {
      if (webviewView.visible) {
        webviewView.webview.postMessage({ command: 'resume' });
      } else {
        webviewView.webview.postMessage({ command: 'pause' });
      }
    });
  }

  /**
   * Send a command to the webview
   */
  public sendCommand(command: string, value?: unknown): void {
    if (this._view) {
      this._view.webview.postMessage({ command, value });
    }
  }

  /**
   * Generate the HTML content for the webview
   */
  private _getHtmlForWebview(_webview: vscode.Webview): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';">
  <title>N-Body Simulation</title>
  <style>
    *, *::before, *::after {
      margin: 0 !important;
      padding: 0 !important;
      box-sizing: border-box !important;
    }

    html, body {
      width: 100vw !important;
      height: 100vh !important;
      overflow: hidden !important;
      background: #050510 !important;
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
    }

    #simulationCanvas {
      display: block !important;
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      width: 100vw !important;
      height: 100vh !important;
    }
  </style>
</head>
<body>
  <canvas id="simulationCanvas"></canvas>
  <script>
    ${this._getSimulationScript()}
  </script>
</body>
</html>`;
  }

  /**
   * Get the bundled simulation JavaScript
   */
  private _getSimulationScript(): string {
    return `
// ============= VECTOR 2D =============
class Vector2D {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }

  add(v) {
    return new Vector2D(this.x + v.x, this.y + v.y);
  }

  subtract(v) {
    return new Vector2D(this.x - v.x, this.y - v.y);
  }

  multiply(scalar) {
    return new Vector2D(this.x * scalar, this.y * scalar);
  }

  divide(scalar) {
    if (scalar === 0) return new Vector2D(0, 0);
    return new Vector2D(this.x / scalar, this.y / scalar);
  }

  magnitude() {
    return Math.sqrt(this.x * this.x + this.y * this.y);
  }

  magnitudeSquared() {
    return this.x * this.x + this.y * this.y;
  }

  normalize() {
    const mag = this.magnitude();
    if (mag === 0) return new Vector2D(0, 0);
    return this.divide(mag);
  }

  distanceTo(v) {
    return this.subtract(v).magnitude();
  }

  clone() {
    return new Vector2D(this.x, this.y);
  }

  static fromAngle(angle, magnitude = 1) {
    return new Vector2D(Math.cos(angle) * magnitude, Math.sin(angle) * magnitude);
  }
}

// ============= COLOR UTILS =============
function hslToRgb(h, s, l) {
  s /= 100;
  l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h >= 0 && h < 60) { r = c; g = x; b = 0; }
  else if (h >= 60 && h < 120) { r = x; g = c; b = 0; }
  else if (h >= 120 && h < 180) { r = 0; g = c; b = x; }
  else if (h >= 180 && h < 240) { r = 0; g = x; b = c; }
  else if (h >= 240 && h < 300) { r = x; g = 0; b = c; }
  else { r = c; g = 0; b = x; }
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255)
  };
}

function rgba(r, g, b, a = 1) {
  return \`rgba(\${r}, \${g}, \${b}, \${a})\`;
}

// ============= BODY =============
let bodyIdCounter = 0;

class Body {
  constructor(x, y, mass, vx = 0, vy = 0, color = null) {
    this.id = bodyIdCounter++;
    this.position = new Vector2D(x, y);
    this.velocity = new Vector2D(vx, vy);
    this.acceleration = new Vector2D(0, 0);
    this.mass = mass;
    this.radius = Math.max(1.5, Math.pow(mass, 1/3) * 0.8);
    this.color = color || this.generateColorFromMass(mass);
    // Trail color is same as body color but will be used with varying alpha
    this.trailColor = this.color;
  }

  generateColorFromMass(mass) {
    const normalizedMass = Math.min(1, mass / 5000);
    if (normalizedMass > 0.8) {
      const rgb = hslToRgb(45, 100, 85);
      return rgba(rgb.r, rgb.g, rgb.b, 1);
    } else if (normalizedMass > 0.5) {
      const rgb = hslToRgb(30 + normalizedMass * 20, 100, 60);
      return rgba(rgb.r, rgb.g, rgb.b, 1);
    } else if (normalizedMass > 0.2) {
      const rgb = hslToRgb(10 + normalizedMass * 30, 90, 55);
      return rgba(rgb.r, rgb.g, rgb.b, 1);
    } else {
      const hue = 180 + Math.random() * 60;
      const rgb = hslToRgb(hue, 70, 60);
      return rgba(rgb.r, rgb.g, rgb.b, 1);
    }
  }

  applyForce(force) {
    const acc = force.divide(this.mass);
    this.acceleration = this.acceleration.add(acc);
  }

  resetAcceleration() {
    this.acceleration = new Vector2D(0, 0);
  }

  update(dt) {
    const halfDtVel = this.acceleration.multiply(dt * 0.5);
    this.velocity = this.velocity.add(halfDtVel);
    const posChange = this.velocity.multiply(dt);
    this.position = this.position.add(posChange);
    this.velocity = this.velocity.add(halfDtVel);
  }
}

function resetBodyIdCounter() {
  bodyIdCounter = 0;
}

// ============= QUADTREE =============
class QuadTreeNode {
  constructor(bounds) {
    this.bounds = bounds;
    this.body = null;
    this.children = null;
    this.totalMass = 0;
    this.centerOfMass = new Vector2D(0, 0);
    this.bodyCount = 0;
  }

  isLeaf() { return this.children === null; }
  isEmpty() { return this.body === null && this.children === null; }

  contains(x, y) {
    return x >= this.bounds.x && x < this.bounds.x + this.bounds.width &&
           y >= this.bounds.y && y < this.bounds.y + this.bounds.height;
  }

  getQuadrantIndex(x, y) {
    const midX = this.bounds.x + this.bounds.width / 2;
    const midY = this.bounds.y + this.bounds.height / 2;
    if (y < midY) return x < midX ? 0 : 1;
    return x < midX ? 2 : 3;
  }

  subdivide() {
    const hw = this.bounds.width / 2;
    const hh = this.bounds.height / 2;
    const x = this.bounds.x;
    const y = this.bounds.y;
    this.children = [
      new QuadTreeNode({ x, y, width: hw, height: hh }),
      new QuadTreeNode({ x: x + hw, y, width: hw, height: hh }),
      new QuadTreeNode({ x, y: y + hh, width: hw, height: hh }),
      new QuadTreeNode({ x: x + hw, y: y + hh, width: hw, height: hh })
    ];
  }

  insert(body) {
    const newTotalMass = this.totalMass + body.mass;
    this.centerOfMass = new Vector2D(
      (this.centerOfMass.x * this.totalMass + body.position.x * body.mass) / newTotalMass,
      (this.centerOfMass.y * this.totalMass + body.position.y * body.mass) / newTotalMass
    );
    this.totalMass = newTotalMass;
    this.bodyCount++;

    if (this.isEmpty()) {
      this.body = body;
      return;
    }

    if (this.isLeaf() && this.body !== null) {
      const existingBody = this.body;
      this.body = null;
      this.subdivide();
      const eq = this.getQuadrantIndex(existingBody.position.x, existingBody.position.y);
      this.children[eq].insert(existingBody);
    }

    if (this.children) {
      const q = this.getQuadrantIndex(body.position.x, body.position.y);
      this.children[q].insert(body);
    }
  }
}

class QuadTree {
  constructor(bounds) {
    this.root = new QuadTreeNode(bounds);
  }

  insert(body) {
    if (this.root.contains(body.position.x, body.position.y)) {
      this.root.insert(body);
    }
  }

  static fromBodies(bodies) {
    if (bodies.length === 0) return new QuadTree({ x: 0, y: 0, width: 1000, height: 1000 });
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const b of bodies) {
      minX = Math.min(minX, b.position.x);
      minY = Math.min(minY, b.position.y);
      maxX = Math.max(maxX, b.position.x);
      maxY = Math.max(maxY, b.position.y);
    }
    const padding = 100;
    const size = Math.max(maxX - minX + padding * 2, maxY - minY + padding * 2);
    const tree = new QuadTree({ x: minX - padding, y: minY - padding, width: size, height: size });
    for (const b of bodies) tree.insert(b);
    return tree;
  }
}

// ============= BARNES-HUT =============
class BarnesHutTree {
  constructor(theta = 0.7, G = 0.5, softening = 5) {
    this.theta = theta;
    this.G = G;
    this.softening = softening;
    this.tree = new QuadTree({ x: 0, y: 0, width: 1000, height: 1000 });
  }

  build(bodies) {
    this.tree = QuadTree.fromBodies(bodies);
  }

  calculateForce(body) {
    return this._calcForce(this.tree.root, body);
  }

  _calcForce(node, body) {
    if (node.totalMass === 0) return new Vector2D(0, 0);
    if (node.isLeaf() && node.body === body) return new Vector2D(0, 0);

    const dx = node.centerOfMass.x - body.position.x;
    const dy = node.centerOfMass.y - body.position.y;
    const distSq = dx * dx + dy * dy;
    const dist = Math.sqrt(distSq);
    const ratio = node.bounds.width / dist;

    if (node.isLeaf() || ratio < this.theta) {
      const softDistSq = distSq + this.softening * this.softening;
      const softDist = Math.sqrt(softDistSq);
      const forceMag = (this.G * node.totalMass) / softDistSq;
      if (softDist === 0) return new Vector2D(0, 0);
      return new Vector2D((dx / softDist) * forceMag, (dy / softDist) * forceMag);
    }

    let total = new Vector2D(0, 0);
    if (node.children) {
      for (const child of node.children) {
        const f = this._calcForce(child, body);
        total = total.add(f);
      }
    }
    return total;
  }
}

// ============= PHYSICS ENGINE =============
class PhysicsEngine {
  constructor(options = {}) {
    this.G = options.G ?? 0.5;
    this.theta = options.theta ?? 0.7;
    this.softening = options.softening ?? 5;
    this.collisions = options.collisions ?? true;
    this.merge = options.merge ?? true;
    this.bh = new BarnesHutTree(this.theta, this.G, this.softening);
  }

  update(bodies, dt) {
    if (bodies.length === 0) return bodies;

    for (const b of bodies) b.resetAcceleration();

    this.bh.build(bodies);
    for (const b of bodies) {
      const force = this.bh.calculateForce(b);
      b.applyForce(force.multiply(b.mass));
    }

    for (const b of bodies) b.update(dt);

    if (this.collisions) return this.handleCollisions(bodies);
    return bodies;
  }

  handleCollisions(bodies) {
    const toRemove = new Set();
    const toAdd = [];

    for (let i = 0; i < bodies.length; i++) {
      if (toRemove.has(bodies[i].id)) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        if (toRemove.has(bodies[j].id)) continue;
        const b1 = bodies[i], b2 = bodies[j];
        const dx = b2.position.x - b1.position.x;
        const dy = b2.position.y - b1.position.y;
        const distSq = dx * dx + dy * dy;
        const rSum = b1.radius + b2.radius;
        if (distSq < rSum * rSum) {
          if (this.merge) {
            const [larger, smaller] = b1.mass >= b2.mass ? [b1, b2] : [b2, b1];
            const tm = larger.mass + smaller.mass;
            const nvx = (larger.velocity.x * larger.mass + smaller.velocity.x * smaller.mass) / tm;
            const nvy = (larger.velocity.y * larger.mass + smaller.velocity.y * smaller.mass) / tm;
            const merged = new Body(
              (larger.position.x * larger.mass + smaller.position.x * smaller.mass) / tm,
              (larger.position.y * larger.mass + smaller.position.y * smaller.mass) / tm,
              tm, nvx, nvy, larger.color
            );
            toRemove.add(larger.id);
            toRemove.add(smaller.id);
            toAdd.push(merged);
          }
        }
      }
    }
    return [...bodies.filter(b => !toRemove.has(b.id)), ...toAdd];
  }
}

// ============= TRAIL MANAGER =============
class TrailManager {
  constructor() {
    this.trails = new Map(); // bodyId -> trail data
    this.maxPoints = 800; // Max points per trail (using circular buffer)
    this.minDistance = 3; // Minimum distance between points (world units)
    this.collinearThreshold = 0.5; // Threshold for collinear point optimization
    this.fadeSpeed = 0.015; // Opacity decrease per fade update (lower = slower fade)
  }

  initTrail(bodyId, color) {
    if (!this.trails.has(bodyId)) {
      this.trails.set(bodyId, {
        // Circular buffer using Float32Array for efficiency
        positions: new Float32Array(this.maxPoints * 2), // x,y pairs
        head: 0, // Next write position
        tail: 0, // Start position for reading
        count: 0, // Number of valid points
        color: color,
        lastX: null,
        lastY: null,
        orphaned: false, // True when body is destroyed
        opacity: 1.0 // For fading orphaned trails
      });
    }
  }

  updateTrail(bodyId, x, y) {
    const trail = this.trails.get(bodyId);
    if (!trail || trail.orphaned) return; // Don't update orphaned trails

    // Skip if point is too close to last point (distance culling)
    if (trail.lastX !== null) {
      const dx = x - trail.lastX;
      const dy = y - trail.lastY;
      const distSq = dx * dx + dy * dy;
      if (distSq < this.minDistance * this.minDistance) {
        return; // Skip this point
      }

      // Collinear optimization: if last 3 points form a near-straight line,
      // overwrite the middle point instead of adding a new one
      if (trail.count >= 2) {
        const prevIdx = ((trail.head - 2) + this.maxPoints * 2) % (this.maxPoints * 2);
        const prevPrevIdx = ((trail.head - 4) + this.maxPoints * 2) % (this.maxPoints * 2);
        
        const p1x = trail.positions[prevPrevIdx];
        const p1y = trail.positions[prevPrevIdx + 1];
        const p2x = trail.positions[prevIdx];
        const p2y = trail.positions[prevIdx + 1];
        
        // Calculate triangle area (cross product) - if near zero, points are collinear
        const area = Math.abs((p2x - p1x) * (y - p1y) - (x - p1x) * (p2y - p1y));
        
        if (area < this.collinearThreshold) {
          // Overwrite middle point instead of adding new one
          trail.positions[prevIdx] = x;
          trail.positions[prevIdx + 1] = y;
          trail.lastX = x;
          trail.lastY = y;
          return;
        }
      }
    }

    // Add new point to circular buffer
    trail.positions[trail.head] = x;
    trail.positions[trail.head + 1] = y;
    trail.head = (trail.head + 2) % (this.maxPoints * 2);
    trail.count = Math.min(trail.count + 1, this.maxPoints);
    trail.lastX = x;
    trail.lastY = y;
  }

  getTrailPoints(bodyId) {
    const trail = this.trails.get(bodyId);
    if (!trail || trail.count < 2) return null;
    return trail;
  }

  clearTrail(bodyId) {
    this.trails.delete(bodyId);
  }

  clearAll() {
    this.trails.clear();
  }

  // Mark trails as orphaned instead of deleting them
  cleanup(existingBodyIds) {
    this.trails.forEach((trail, id) => {
      if (!existingBodyIds.has(id) && !trail.orphaned) {
        trail.orphaned = true; // Mark as orphaned to start fading
      }
    });
  }

  // Fade orphaned trails by decreasing opacity smoothly
  fadeOrphanedTrails() {
    const toRemove = [];
    
    this.trails.forEach((trail, id) => {
      if (!trail.orphaned) return;
      
      // Decrease opacity smoothly
      trail.opacity -= this.fadeSpeed;
      
      // If fully faded, mark for removal
      if (trail.opacity <= 0) {
        toRemove.push(id);
      }
    });
    
    // Remove fully faded trails
    for (const id of toRemove) {
      this.trails.delete(id);
    }
  }
}

// ============= RENDERER =============
class CanvasRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = canvas.width;
    this.height = canvas.height;
    
    // Background stars with offscreen canvas
    this.stars = [];
    this.starsInit = false;
    this.starCanvas = document.createElement('canvas');
    this.starCtx = this.starCanvas.getContext('2d');
    this.prevCameraX = null;
    this.prevCameraY = null;
    this.starsNeedRedraw = true;
  }

  resize(w, h) {
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.starCanvas.width = w;
    this.starCanvas.height = h;
    this.starsInit = false;
    this.starsNeedRedraw = true;
  }

  initStars() {
    this.stars = [];
    const count = Math.floor((this.width * this.height) / 800); // Many stars
    for (let i = 0; i < count; i++) {
      this.stars.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        z: Math.random() * 5 + 1, // Depth for parallax (1-6)
        size: Math.random() * 0.6 + 0.4, // Size: 0.4-1.0
        opacity: Math.random() * 0.25 + 0.15 // Opacity: 0.15-0.4
      });
    }
    this.starsInit = true;
    this.starsNeedRedraw = true;
  }

  clear() {
    this.ctx.fillStyle = '#050510';
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawBackground(camera) {
    if (!this.starsInit) this.initStars();
    
    // Only redraw stars if camera has moved
    const cameraMoved = this.prevCameraX !== camera.x || this.prevCameraY !== camera.y;
    
    if (cameraMoved || this.starsNeedRedraw) {
      // Clear star canvas
      this.starCtx.clearRect(0, 0, this.width, this.height);
      
      // Draw stars with parallax based on z-depth
      for (const s of this.stars) {
        // Parallax factor: deeper stars (higher z) move less
        const parallaxFactor = 1 / (s.z * 8);
        let sx = s.x - (camera.x * parallaxFactor);
        let sy = s.y - (camera.y * parallaxFactor);
        
        // Wrap stars around edges
        sx = ((sx % this.width) + this.width) % this.width;
        sy = ((sy % this.height) + this.height) % this.height;
        
        // Star size - small with subtle depth variation
        const starSize = s.size;
        
        this.starCtx.fillStyle = \`rgba(255, 255, 255, \${s.opacity})\`;
        this.starCtx.beginPath();
        this.starCtx.arc(sx, sy, starSize, 0, Math.PI * 2);
        this.starCtx.fill();
      }
      
      this.prevCameraX = camera.x;
      this.prevCameraY = camera.y;
      this.starsNeedRedraw = false;
    }
    
    // Composite star canvas onto main canvas
    this.ctx.drawImage(this.starCanvas, 0, 0);
  }

  drawBody(body, camera) {
    const sx = (body.position.x - camera.x) * camera.zoom + this.width / 2;
    const sy = (body.position.y - camera.y) * camera.zoom + this.height / 2;
    const sr = Math.max(1, body.radius * camera.zoom);
    if (sx + sr < 0 || sx - sr > this.width || sy + sr < 0 || sy - sr > this.height) return;

    // Draw body
    this.ctx.fillStyle = body.color;
    this.ctx.beginPath();
    this.ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    this.ctx.fill();
    
    // Black holes get a faint red border/aura
    if (body.isBlackHole) {
      this.ctx.strokeStyle = 'rgba(180, 40, 40, 0.6)';
      this.ctx.lineWidth = Math.max(1.5, sr * 0.15);
      this.ctx.beginPath();
      this.ctx.arc(sx, sy, sr + 2, 0, Math.PI * 2);
      this.ctx.stroke();
    }
  }

  drawBodies(bodies, camera) {
    const sorted = [...bodies].sort((a, b) => a.mass - b.mass);
    for (const b of sorted) this.drawBody(b, camera);
  }

  drawTrails(trailManager, camera) {
    this.ctx.save();
    this.ctx.lineWidth = 1;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';

    // Calculate view bounds in world coordinates for culling
    const margin = 100 / camera.zoom;
    const viewMinX = camera.x - (this.width / 2) / camera.zoom - margin;
    const viewMaxX = camera.x + (this.width / 2) / camera.zoom + margin;
    const viewMinY = camera.y - (this.height / 2) / camera.zoom - margin;
    const viewMaxY = camera.y + (this.height / 2) / camera.zoom + margin;

    // Adaptive decimation based on zoom (skip more points when zoomed out)
    const decimation = Math.max(1, Math.floor(1 / camera.zoom));
    // Minimum screen distance between rendered points
    const minScreenDist = 2;

    trailManager.trails.forEach((trail, bodyId) => {
      if (trail.count < 2) return;

      const positions = trail.positions;
      const maxPoints = trailManager.maxPoints;
      const total = trail.count;
      
      // Start from tail
      const startIdx = trail.tail;
      
      // For orphaned trails, calculate fade cutoff point
      // As opacity decreases, more of the trail from the start becomes invisible
      const fadeProgress = 1 - trail.opacity; // 0 = fully visible, 1 = fully faded
      const fadeStartPoint = Math.floor(fadeProgress * total); // Points before this are faded out

      let lastSX = 0, lastSY = 0;
      let lastWX = 0, lastWY = 0;
      let hasLastPoint = false;

      for (let i = 0; i < total; i++) {
        // Apply decimation (skip points when zoomed out)
        if (decimation > 1 && (i % decimation) !== 0 && i !== total - 1) continue;

        const idx = (startIdx + i * 2) % (maxPoints * 2);
        const wx = positions[idx];
        const wy = positions[idx + 1];

        // View culling - skip points outside viewport
        const inView = wx >= viewMinX && wx <= viewMaxX && wy >= viewMinY && wy <= viewMaxY;
        
        if (!inView) {
          hasLastPoint = false;
          continue;
        }

        // Convert to screen coordinates
        const sx = (wx - camera.x) * camera.zoom + this.width / 2;
        const sy = (wy - camera.y) * camera.zoom + this.height / 2;

        // Skip if too close to last rendered point on screen
        if (hasLastPoint) {
          const dx = sx - lastSX;
          const dy = sy - lastSY;
          if (dx * dx + dy * dy < minScreenDist * minScreenDist) {
            continue;
          }
        }

        // Draw segment if we have a previous point
        if (hasLastPoint) {
          // Calculate alpha based on position in trail
          // Older points (lower i) fade first for orphaned trails
          const positionRatio = i / total; // 0 = oldest, 1 = newest
          
          // For orphaned trails: fade from old to new
          // Points before fadeStartPoint are completely faded
          let segmentAlpha;
          if (trail.orphaned) {
            const relativePos = (i - fadeStartPoint) / (total - fadeStartPoint);
            segmentAlpha = Math.max(0, Math.min(1, relativePos)) * 0.6;
          } else {
            // Normal trail: older = fainter, newer = brighter
            segmentAlpha = positionRatio * 0.5 + 0.1;
          }
          
          if (segmentAlpha > 0.01) {
            const color = trail.color.replace(/[\\d.]+\\)$/, segmentAlpha + ')');
            this.ctx.strokeStyle = color;
            this.ctx.beginPath();
            this.ctx.moveTo(lastSX, lastSY);
            this.ctx.lineTo(sx, sy);
            this.ctx.stroke();
          }
        }
        
        lastSX = sx;
        lastSY = sy;
        lastWX = wx;
        lastWY = wy;
        hasLastPoint = true;
      }
    });

    this.ctx.restore();
  }

  drawUI(count, fps, paused, timeScale, selectedBodyType) {
    this.ctx.fillStyle = 'rgba(255,255,255,0.5)';
    this.ctx.font = '10px monospace';
    this.ctx.fillText(\`\${count} bodies | \${fps}fps | \${timeScale}x\`, 4, 12);
    
    let yOffset = 24;
    if (paused) {
      this.ctx.fillStyle = 'rgba(255,200,50,0.8)';
      this.ctx.fillText('PAUSED', 4, yOffset);
      yOffset += 12;
    }
    
    if (selectedBodyType) {
      const typeNames = {
        asteroid: '🪨 Asteroid',
        planet: '🪐 Planet',
        star: '⭐ Star',
        giant: '🔴 Giant',
        blackhole: '⚫ Black Hole'
      };
      this.ctx.fillStyle = 'rgba(100,200,255,0.8)';
      this.ctx.fillText(\`Selected: \${typeNames[selectedBodyType] || selectedBodyType} (click to spawn)\`, 4, yOffset);
    }
  }
}

// ============= SPAWN TEMPLATES =============
const G = 0.5;

function circularOrbitVelocity(G, M, r) {
  return Math.sqrt((G * M) / r);
}

function spawnSolarSystem(cx, cy) {
  const bodies = [];
  
  // Very massive sun for stable orbits (mass ratio > 1000:1 for most planets)
  const sunMass = 15000;
  const star = new Body(cx, cy, sunMass, 0, 0);
  star.color = 'rgb(255,230,120)';
  star.trailColor = 'rgba(255,230,120,0.6)';
  bodies.push(star);

  // Planets with realistic mass ratios and good spacing
  // Spacing increases geometrically to prevent interactions
  const planets = [
    { name: 'Mercury', d: 60,  m: 1,   h: 35,  s: 50, l: 60 },   // Small, gray-brown
    { name: 'Venus',   d: 95,  m: 3,   h: 45,  s: 60, l: 70 },   // Yellowish
    { name: 'Earth',   d: 140, m: 4,   h: 210, s: 70, l: 55 },   // Blue
    { name: 'Mars',    d: 195, m: 2,   h: 15,  s: 75, l: 50 },   // Red-orange
    { name: 'Jupiter', d: 320, m: 50,  h: 30,  s: 55, l: 60 },   // Orange-tan
    { name: 'Saturn',  d: 450, m: 35,  h: 45,  s: 45, l: 70 },   // Pale yellow
    { name: 'Uranus',  d: 580, m: 15,  h: 185, s: 50, l: 65 },   // Cyan
    { name: 'Neptune', d: 720, m: 15,  h: 220, s: 65, l: 55 },   // Deep blue
  ];

  // Place planets at fixed angles for initial visual appeal (spread out)
  const angleOffset = Math.random() * Math.PI * 2;
  
  for (let i = 0; i < planets.length; i++) {
    const p = planets[i];
    // Spread planets around the sun (not random, but evenly spaced with offset)
    const a = angleOffset + (i / planets.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
    const x = cx + Math.cos(a) * p.d;
    const y = cy + Math.sin(a) * p.d;
    
    // Precise circular orbit velocity: v = sqrt(G * M / r)
    const v = Math.sqrt(G * sunMass / p.d);
    // Tangential velocity (perpendicular to radius vector)
    const vx = -Math.sin(a) * v;
    const vy = Math.cos(a) * v;
    
    const rgb = hslToRgb(p.h, p.s, p.l);
    const b = new Body(x, y, p.m, vx, vy);
    b.color = rgba(rgb.r, rgb.g, rgb.b, 1);
    b.trailColor = 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ',0.6)';
    bodies.push(b);
  }
  return bodies;
}

function spawnBinarySystem(cx, cy) {
  const bodies = [];
  const sep = 100, sm = 2000;
  const ov = Math.sqrt(G * sm / (sep * 2)) * 0.7;

  const s1 = new Body(cx - sep / 2, cy, sm, 0, -ov);
  s1.color = 'rgb(255,200,100)';
  bodies.push(s1);

  const s2 = new Body(cx + sep / 2, cy, sm, 0, ov);
  s2.color = 'rgb(150,180,255)';
  bodies.push(s2);

  [200, 280, 380].forEach(d => {
    const a = Math.random() * Math.PI * 2;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    const v = circularOrbitVelocity(G, sm * 2, d);
    bodies.push(new Body(x, y, 20 + Math.random() * 40, -Math.sin(a) * v, Math.cos(a) * v));
  });
  return bodies;
}

function spawnThreeBody(cx, cy) {
  const bodies = [];
  const mass = 1000, dist = 100, v = 0.8;
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI / 3) - Math.PI / 2;
    const x = cx + Math.cos(a) * dist;
    const y = cy + Math.sin(a) * dist;
    const va = a + Math.PI / 2;
    const vx = Math.cos(va) * v * 3;
    const vy = Math.sin(va) * v * 3;
    const rgb = hslToRgb(i * 120, 80, 60);
    const b = new Body(x, y, mass, vx, vy);
    b.color = rgba(rgb.r, rgb.g, rgb.b, 1);
    bodies.push(b);
  }
  return bodies;
}

function spawnGalaxy(cx, cy) {
  const bodies = [];
  const cm = 10000;
  const c = new Body(cx, cy, cm, 0, 0);
  c.color = 'rgb(40,40,60)';
  bodies.push(c);

  const armCount = 2, bpa = 40, maxR = 300;
  for (let arm = 0; arm < armCount; arm++) {
    const off = (arm * 2 * Math.PI) / armCount;
    for (let i = 0; i < bpa; i++) {
      const t = i / bpa;
      const r = 50 + t * maxR;
      const a = off + t * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const x = cx + Math.cos(a) * r + (Math.random() - 0.5) * 30;
      const y = cy + Math.sin(a) * r + (Math.random() - 0.5) * 30;
      const ov = circularOrbitVelocity(G, cm, r) * (0.9 + Math.random() * 0.2);
      const m = 10 + Math.random() * 30;
      const hue = 200 - t * 180;
      const rgb = hslToRgb(hue, 70, 55);
      const b = new Body(x, y, m, -Math.sin(a) * ov, Math.cos(a) * ov);
      b.color = rgba(rgb.r, rgb.g, rgb.b, 1);
      bodies.push(b);
    }
  }
  return bodies;
}

function spawnCollision(cx, cy) {
  const bodies = [];
  const c1x = cx - 200, c2x = cx + 200;
  for (let i = 0; i < 20; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 60;
    const m = 30 + Math.random() * 50;
    const rgb1 = hslToRgb(220, 70, 55);
    const b1 = new Body(c1x + Math.cos(a) * r, cy + Math.sin(a) * r, m, 1.5, (Math.random() - 0.5) * 0.5);
    b1.color = rgba(rgb1.r, rgb1.g, rgb1.b, 1);
    bodies.push(b1);

    const rgb2 = hslToRgb(30, 70, 55);
    const b2 = new Body(c2x + Math.cos(a) * r, cy + Math.sin(a) * r, m, -1.5, (Math.random() - 0.5) * 0.5);
    b2.color = rgba(rgb2.r, rgb2.g, rgb2.b, 1);
    bodies.push(b2);
  }
  return bodies;
}

function spawnRing(cx, cy) {
  const bodies = [];
  const cm = 3000;
  const c = new Body(cx, cy, cm, 0, 0);
  c.color = 'rgb(255,220,150)';
  bodies.push(c);

  const rr = 150, rw = 40, pc = 60;
  for (let i = 0; i < pc; i++) {
    const a = (i / pc) * Math.PI * 2;
    const r = rr + (Math.random() - 0.5) * rw;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    const ov = circularOrbitVelocity(G, cm, r);
    const m = 5 + Math.random() * 15;
    const rgb = hslToRgb(40 + Math.random() * 20, 50, 70);
    const b = new Body(x, y, m, -Math.sin(a) * ov, Math.cos(a) * ov);
    b.color = rgba(rgb.r, rgb.g, rgb.b, 1);
    bodies.push(b);
  }
  return bodies;
}

function spawnCluster(cx, cy, count = 50, radius = 150) {
  const bodies = [];
  // Galaxy color palette - more vibrant and varied
  const colors = [
    [255, 180, 100],  // Warm orange
    [100, 180, 255],  // Cool blue
    [255, 100, 150],  // Pink
    [150, 255, 180],  // Mint green
    [255, 255, 150],  // Yellow
    [200, 150, 255],  // Lavender
    [255, 120, 80],   // Coral
    [80, 200, 255],   // Cyan
    [255, 200, 150],  // Peach
    [180, 220, 255],  // Light blue
  ];
  
  // Total mass for orbital velocity calculation
  const totalMass = count * 25; // Average mass * count
  
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    // Use sqrt distribution for more realistic galaxy density (denser in center)
    const r = Math.sqrt(Math.random()) * radius;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    const m = 3 + Math.random() * 30;
    
    // Orbital velocity increases with distance for stable rotation
    // v = sqrt(G * M_enclosed / r) but we want rotation, so scale with distance
    const rNorm = r / radius; // 0 to 1
    const baseSpeed = Math.sqrt(G * totalMass / (r + 30));
    // Increase velocity factor with distance for galaxy-like rotation curve
    const velocityFactor = 0.4 + rNorm * 0.4; // 0.4 at center, 0.8 at edge
    const sp = baseSpeed * velocityFactor;
    
    // Tangential velocity (perpendicular to radius)
    const vx = -Math.sin(a) * sp + (Math.random() - 0.5) * 0.3;
    const vy = Math.cos(a) * sp + (Math.random() - 0.5) * 0.3;
    
    const body = new Body(x, y, m, vx, vy);
    
    // Override trail color with varied galaxy colors
    const colorIdx = Math.floor(Math.random() * colors.length);
    const c = colors[colorIdx];
    // Add some variation to each color
    const vary = 30;
    const r1 = Math.max(0, Math.min(255, c[0] + (Math.random() - 0.5) * vary));
    const g1 = Math.max(0, Math.min(255, c[1] + (Math.random() - 0.5) * vary));
    const b1 = Math.max(0, Math.min(255, c[2] + (Math.random() - 0.5) * vary));
    body.trailColor = 'rgba(' + Math.floor(r1) + ',' + Math.floor(g1) + ',' + Math.floor(b1) + ',0.6)';
    body.color = 'rgb(' + Math.floor(r1) + ',' + Math.floor(g1) + ',' + Math.floor(b1) + ')';
    
    bodies.push(body);
  }
  return bodies;
}

// ============= SIMULATION =============
class Simulation {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new CanvasRenderer(canvas);
    this.physics = new PhysicsEngine({ G: 0.5, theta: 0.7, softening: 5, collisions: true, merge: true });
    this.trailManager = new TrailManager();
    this.bodies = [];
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.isPaused = false;
    this.lastTime = 0;
    this.fps = 0;
    this.frameCount = 0;
    this.fpsTime = 0;
    this.timeScale = 2; // Default 2x
    this.minTimeScale = 0.1;
    this.maxBodies = 1500;
    this.isDragging = false;
    this.dragStart = { x: 0, y: 0 };
    this.cameraStart = { x: 0, y: 0 };
    this.animationId = null;
    this.trailUpdateCounter = 0; // For throttling trail updates
    this.collisionsEnabled = true;
    this.trailsEnabled = true;
    this.selectedBodyType = null; // Currently selected body type for spawning
    this.hasDragged = false; // Track if mouse has moved during drag

    this.setupEvents();
    this.resize();
  }

  setupEvents() {
    // Pan with click and drag
    this.canvas.addEventListener('mousedown', e => {
      if (e.button === 0) {
        this.isDragging = true;
        this.hasDragged = false;
        this.dragStart = { x: e.clientX, y: e.clientY };
        this.cameraStart = { x: this.camera.x, y: this.camera.y };
      }
    });
    this.canvas.addEventListener('mousemove', e => {
      if (this.isDragging) {
        const dx = e.clientX - this.dragStart.x;
        const dy = e.clientY - this.dragStart.y;
        // Only count as drag if moved more than 5 pixels
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
          this.hasDragged = true;
        }
        this.camera.x = this.cameraStart.x - dx / this.camera.zoom;
        this.camera.y = this.cameraStart.y - dy / this.camera.zoom;
      }
    });
    this.canvas.addEventListener('mouseup', e => {
      // If we didn't drag (just clicked) and have a body type selected, spawn it
      if (!this.hasDragged && this.selectedBodyType && this.bodies.length < this.maxBodies) {
        const wx = (e.clientX - window.innerWidth / 2) / this.camera.zoom + this.camera.x;
        const wy = (e.clientY - window.innerHeight / 2) / this.camera.zoom + this.camera.y;
        this.spawnBodyAt(this.selectedBodyType, wx, wy);
        this.selectedBodyType = null; // Unselect after spawning
      }
      this.isDragging = false;
    });
    this.canvas.addEventListener('mouseleave', () => this.isDragging = false);
    
    // Zoom with scroll wheel
    this.canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const zf = e.deltaY > 0 ? 0.9 : 1.1;
      this.camera.zoom = Math.max(0.1, Math.min(5, this.camera.zoom * zf));
    });
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w > 0 && h > 0) {
      this.renderer.resize(w, h);
    }
  }

  loadPreset(preset) {
    this.reset();
    const cx = 0, cy = 0;
    
    // Default settings for most presets
    this.collisionsEnabled = true;
    this.trailsEnabled = true;
    
    switch (preset) {
      case 'solar_system': 
        this.bodies = spawnSolarSystem(cx, cy); 
        this.camera.zoom = 0.25;
        this.timeScale = 7;
        break;
      case 'binary': 
        this.bodies = spawnBinarySystem(cx, cy); 
        this.camera.zoom = 0.7; 
        break;
      case 'three_body': 
        this.bodies = spawnThreeBody(cx, cy); 
        this.camera.zoom = 1.2; 
        break;
      case 'galaxy': 
        this.bodies = spawnGalaxy(cx, cy); 
        this.camera.zoom = 0.5; 
        break;
      case 'collision': 
        this.bodies = spawnCollision(cx, cy); 
        this.camera.zoom = 0.6; 
        break;
      case 'ring': 
        this.bodies = spawnRing(cx, cy); 
        this.camera.zoom = 0.8; 
        break;
      case 'cluster': 
        // 1000 bodies, no collisions, no trails for performance
        this.bodies = spawnCluster(cx, cy, 1000, 300); 
        this.camera.zoom = 0.35;
        this.collisionsEnabled = false;
        this.trailsEnabled = false;
        this.timeScale = 1; // Slower timescale for cluster
        break;
    }
    this.camera.x = cx;
    this.camera.y = cy;
  }

  reset() {
    resetBodyIdCounter();
    this.bodies = [];
    this.trailManager.clearAll();
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.timeScale = 2;
    this.isPaused = false;
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    // Notify extension of state change
    vscode.postMessage({ command: 'pauseStateChanged', isPaused: this.isPaused });
  }

  setPaused(paused) {
    this.isPaused = paused;
  }

  adjustTimeScale(delta) {
    this.timeScale = Math.max(this.minTimeScale, this.timeScale + delta);
    // Round to 1 decimal place for cleaner display
    this.timeScale = Math.round(this.timeScale * 10) / 10;
  }

  spawnBody(type) {
    // Select this body type for spawning on click
    this.selectedBodyType = type;
  }

  spawnBodyAt(type, x, y) {
    if (this.bodies.length >= this.maxBodies) return;
    
    // Body presets with different characteristics
    const presets = {
      asteroid: {
        mass: 1 + Math.random() * 4,
        color: 'rgb(140, 130, 120)',
        trailColor: 'rgba(140, 130, 120, 0.6)',
        isBlackHole: false
      },
      planet: {
        mass: 15 + Math.random() * 35,
        color: null, // Use default color generation
        trailColor: null,
        isBlackHole: false
      },
      star: {
        mass: 800 + Math.random() * 400,
        color: 'rgb(255, 230, 150)',
        trailColor: 'rgba(255, 230, 150, 0.6)',
        isBlackHole: false
      },
      giant: {
        mass: 2000 + Math.random() * 1000,
        color: 'rgb(255, 100, 80)',
        trailColor: 'rgba(255, 100, 80, 0.6)',
        isBlackHole: false
      },
      blackhole: {
        mass: 8000 + Math.random() * 4000,
        color: 'rgb(0, 0, 0)',
        trailColor: 'rgba(60, 20, 20, 0.6)',
        isBlackHole: true
      }
    };
    
    const preset = presets[type] || presets.planet;
    const body = new Body(x, y, preset.mass, 0, 0);
    
    if (preset.color) {
      body.color = preset.color;
      body.trailColor = preset.trailColor;
    }
    body.isBlackHole = preset.isBlackHole;
    
    this.bodies.push(body);
  }

  start() {
    this.lastTime = performance.now();
    this.fpsTime = this.lastTime;
    this.animate();
  }

  stop() {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  animate() {
    this.animationId = requestAnimationFrame(() => this.animate());

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;

    this.frameCount++;
    if (now - this.fpsTime >= 1000) {
      this.fps = this.frameCount;
      this.frameCount = 0;
      this.fpsTime = now;
    }

    if (!this.isPaused) {
      const steps = Math.ceil(this.timeScale);
      const sdt = dt * this.timeScale / steps;
      for (let i = 0; i < steps; i++) {
        this.physics.collisions = this.collisionsEnabled;
        this.bodies = this.physics.update(this.bodies, sdt);
      }

      // Update trails (throttled to every 3rd frame for performance)
      if (this.trailsEnabled) {
        this.trailUpdateCounter++;
        if (this.trailUpdateCounter >= 3) {
          this.trailUpdateCounter = 0;
          const existingIds = new Set(this.bodies.map(b => b.id));
          this.trailManager.cleanup(existingIds);
          
          for (const body of this.bodies) {
            this.trailManager.initTrail(body.id, body.trailColor);
            this.trailManager.updateTrail(body.id, body.position.x, body.position.y);
          }
        }
      }
    }
    
    // Fade out orphaned trails smoothly (every frame)
    this.trailManager.fadeOrphanedTrails();

    this.render();
  }

  render() {
    this.renderer.clear();
    this.renderer.drawBackground(this.camera);
    if (this.trailsEnabled) {
      this.renderer.drawTrails(this.trailManager, this.camera);
    }
    this.renderer.drawBodies(this.bodies, this.camera);
    this.renderer.drawUI(this.bodies.length, this.fps, this.isPaused, this.timeScale, this.selectedBodyType);
  }
}

// ============= MAIN =============
const vscode = acquireVsCodeApi();
const canvas = document.getElementById('simulationCanvas');
const sim = new Simulation(canvas);

sim.loadPreset('solar_system');
sim.start();

// Resize handling
window.addEventListener('resize', () => sim.resize());
const resizeObserver = new ResizeObserver(() => sim.resize());
resizeObserver.observe(document.body);

// Handle messages from extension
window.addEventListener('message', event => {
  const msg = event.data;
  switch (msg.command) {
    case 'reset': sim.reset(); break;
    case 'loadPreset': sim.loadPreset(msg.value); break;
    case 'togglePause': sim.togglePause(); break;
    case 'setPaused': sim.setPaused(msg.value); break;
    case 'adjustTimeScale': sim.adjustTimeScale(msg.value); break;
    case 'pause': sim.isPaused = true; break;
    case 'resume': sim.isPaused = false; break;
    case 'spawnBody': sim.spawnBody(msg.value); break;
  }
});
`;
  }
}
