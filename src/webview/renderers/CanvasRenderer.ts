import { Body } from '../classes/Body';
import { QuadTree, QuadTreeNode } from '../classes/QuadTree';

/**
 * Camera state for viewport transformations
 */
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

/**
 * Canvas renderer for the N-body simulation
 */
export class CanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width: number;
  private height: number;
  
  // Background stars cache
  private backgroundStars: { x: number; y: number; size: number; brightness: number }[] = [];
  private starsInitialized: boolean = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not get 2D context');
    }
    this.ctx = ctx;
    this.width = canvas.width;
    this.height = canvas.height;
  }

  /**
   * Resize the canvas
   */
  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.canvas.width = width;
    this.canvas.height = height;
    this.starsInitialized = false; // Reinitialize stars on resize
  }

  /**
   * Initialize background stars
   */
  private initializeBackgroundStars(): void {
    this.backgroundStars = [];
    const starCount = Math.floor((this.width * this.height) / 2000);
    
    for (let i = 0; i < starCount; i++) {
      this.backgroundStars.push({
        x: Math.random() * this.width * 3 - this.width,
        y: Math.random() * this.height * 3 - this.height,
        size: Math.random() * 1.5 + 0.5,
        brightness: Math.random() * 0.5 + 0.3
      });
    }
    this.starsInitialized = true;
  }

  /**
   * Clear the canvas
   */
  clear(): void {
    this.ctx.fillStyle = '#050510';
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  /**
   * Draw background stars with parallax effect
   */
  drawBackground(camera: Camera): void {
    if (!this.starsInitialized) {
      this.initializeBackgroundStars();
    }

    const parallaxFactor = 0.1;
    
    for (const star of this.backgroundStars) {
      const screenX = (star.x - camera.x * parallaxFactor) % (this.width * 2);
      const screenY = (star.y - camera.y * parallaxFactor) % (this.height * 2);
      
      // Wrap around
      const x = screenX < 0 ? screenX + this.width * 2 : screenX;
      const y = screenY < 0 ? screenY + this.height * 2 : screenY;
      
      if (x >= 0 && x <= this.width && y >= 0 && y <= this.height) {
        const twinkle = 0.7 + Math.sin(Date.now() * 0.001 + star.x) * 0.3;
        this.ctx.fillStyle = `rgba(255, 255, 255, ${star.brightness * twinkle})`;
        this.ctx.beginPath();
        this.ctx.arc(x, y, star.size * camera.zoom, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }
  }

  /**
   * Draw a single body
   */
  drawBody(body: Body, camera: Camera): void {
    const screenX = (body.position.x - camera.x) * camera.zoom + this.width / 2;
    const screenY = (body.position.y - camera.y) * camera.zoom + this.height / 2;
    const screenRadius = Math.max(1, body.radius * camera.zoom);

    // Skip if off-screen
    if (
      screenX + screenRadius < 0 ||
      screenX - screenRadius > this.width ||
      screenY + screenRadius < 0 ||
      screenY - screenRadius > this.height
    ) {
      return;
    }

    // Draw glow effect for larger bodies
    if (body.mass > 100) {
      const gradient = this.ctx.createRadialGradient(
        screenX, screenY, 0,
        screenX, screenY, screenRadius * 3
      );
      gradient.addColorStop(0, body.glowColor);
      gradient.addColorStop(0.5, body.glowColor.replace(/[\d.]+\)$/, '0.2)'));
      gradient.addColorStop(1, 'transparent');
      
      this.ctx.fillStyle = gradient;
      this.ctx.beginPath();
      this.ctx.arc(screenX, screenY, screenRadius * 3, 0, Math.PI * 2);
      this.ctx.fill();
    }

    // Draw body
    this.ctx.fillStyle = body.color;
    this.ctx.beginPath();
    this.ctx.arc(screenX, screenY, screenRadius, 0, Math.PI * 2);
    this.ctx.fill();

    // Inner highlight for depth
    if (screenRadius > 3) {
      const highlightGradient = this.ctx.createRadialGradient(
        screenX - screenRadius * 0.3,
        screenY - screenRadius * 0.3,
        0,
        screenX,
        screenY,
        screenRadius
      );
      highlightGradient.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
      highlightGradient.addColorStop(1, 'transparent');
      
      this.ctx.fillStyle = highlightGradient;
      this.ctx.beginPath();
      this.ctx.arc(screenX, screenY, screenRadius, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  /**
   * Draw all bodies
   */
  drawBodies(bodies: Body[], camera: Camera): void {
    // Sort by mass so larger bodies are drawn on top
    const sortedBodies = [...bodies].sort((a, b) => a.mass - b.mass);
    
    for (const body of sortedBodies) {
      this.drawBody(body, camera);
    }
  }

  /**
   * Draw velocity vectors (optional debug visualization)
   */
  drawVelocityVectors(bodies: Body[], camera: Camera, scale: number = 5): void {
    this.ctx.strokeStyle = 'rgba(0, 255, 255, 0.5)';
    this.ctx.lineWidth = 1;

    for (const body of bodies) {
      const screenX = (body.position.x - camera.x) * camera.zoom + this.width / 2;
      const screenY = (body.position.y - camera.y) * camera.zoom + this.height / 2;
      
      const velX = body.velocity.x * scale * camera.zoom;
      const velY = body.velocity.y * scale * camera.zoom;

      this.ctx.beginPath();
      this.ctx.moveTo(screenX, screenY);
      this.ctx.lineTo(screenX + velX, screenY + velY);
      this.ctx.stroke();
    }
  }

  /**
   * Draw QuadTree visualization (debug)
   */
  drawQuadTree(tree: QuadTree, camera: Camera): void {
    this.ctx.strokeStyle = 'rgba(100, 100, 255, 0.2)';
    this.ctx.lineWidth = 1;
    this.drawQuadTreeNode(tree.root, camera);
  }

  private drawQuadTreeNode(node: QuadTreeNode, camera: Camera): void {
    const screenX = (node.bounds.x - camera.x) * camera.zoom + this.width / 2;
    const screenY = (node.bounds.y - camera.y) * camera.zoom + this.height / 2;
    const screenWidth = node.bounds.width * camera.zoom;
    const screenHeight = node.bounds.height * camera.zoom;

    this.ctx.strokeRect(screenX, screenY, screenWidth, screenHeight);

    if (node.children) {
      for (const child of node.children) {
        this.drawQuadTreeNode(child, camera);
      }
    }
  }

  /**
   * Draw UI overlay (body count, FPS, etc.)
   */
  drawUI(bodyCount: number, fps: number, paused: boolean): void {
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    this.ctx.font = '12px "JetBrains Mono", "Fira Code", monospace';
    
    const padding = 10;
    const lineHeight = 18;
    
    this.ctx.fillText(`Bodies: ${bodyCount}`, padding, padding + lineHeight);
    this.ctx.fillText(`FPS: ${fps.toFixed(0)}`, padding, padding + lineHeight * 2);
    
    if (paused) {
      this.ctx.fillStyle = 'rgba(255, 200, 50, 0.9)';
      this.ctx.font = '14px "JetBrains Mono", "Fira Code", monospace';
      this.ctx.fillText('⏸ PAUSED', padding, padding + lineHeight * 3);
    }
  }

  /**
   * Draw center of mass indicator
   */
  drawCenterOfMass(bodies: Body[], camera: Camera): void {
    if (bodies.length === 0) return;

    let totalMass = 0;
    let comX = 0;
    let comY = 0;

    for (const body of bodies) {
      totalMass += body.mass;
      comX += body.position.x * body.mass;
      comY += body.position.y * body.mass;
    }

    comX /= totalMass;
    comY /= totalMass;

    const screenX = (comX - camera.x) * camera.zoom + this.width / 2;
    const screenY = (comY - camera.y) * camera.zoom + this.height / 2;

    // Draw crosshair
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    this.ctx.lineWidth = 1;
    
    const size = 10;
    this.ctx.beginPath();
    this.ctx.moveTo(screenX - size, screenY);
    this.ctx.lineTo(screenX + size, screenY);
    this.ctx.moveTo(screenX, screenY - size);
    this.ctx.lineTo(screenX, screenY + size);
    this.ctx.stroke();
  }

  /**
   * Draw instructions/help text
   */
  drawInstructions(): void {
    const instructions = [
      'Click to add bodies',
      'Scroll to zoom',
      'Drag to pan',
      'Space to pause'
    ];

    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    this.ctx.font = '10px "JetBrains Mono", "Fira Code", monospace';
    
    const padding = 10;
    const lineHeight = 14;
    const startY = this.height - padding - (instructions.length * lineHeight);

    for (let i = 0; i < instructions.length; i++) {
      this.ctx.fillText(instructions[i], padding, startY + i * lineHeight);
    }
  }

  /**
   * Get canvas dimensions
   */
  getDimensions(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }
}

