import { Body, resetBodyIdCounter } from '../classes/Body';
import { PhysicsEngine } from './PhysicsEngine';
import { CanvasRenderer, Camera } from '../renderers/CanvasRenderer';
import {
  spawnRandomBody,
  spawnCluster,
  spawnSolarSystem,
  spawnBinarySystem,
  spawnThreeBody,
  spawnGalaxy,
  spawnCollision,
  spawnRing
} from './SpawnTemplates';

export type SimulationPreset = 
  | 'solar_system' 
  | 'binary' 
  | 'three_body' 
  | 'galaxy' 
  | 'collision' 
  | 'ring'
  | 'cluster'
  | 'empty';

/**
 * Main simulation controller
 */
export class Simulation {
  private canvas: HTMLCanvasElement;
  private renderer: CanvasRenderer;
  private physics: PhysicsEngine;
  private bodies: Body[] = [];
  
  private camera: Camera = { x: 0, y: 0, zoom: 1 };
  private isPaused: boolean = false;
  private lastTime: number = 0;
  private fps: number = 0;
  private frameCount: number = 0;
  private fpsTime: number = 0;
  
  private timeScale: number = 1;
  private maxBodies: number = 500;
  
  // Interaction state
  private isDragging: boolean = false;
  private dragStart: { x: number; y: number } = { x: 0, y: 0 };
  private cameraStart: { x: number; y: number } = { x: 0, y: 0 };
  
  // Animation frame ID
  private animationId: number | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new CanvasRenderer(canvas);
    this.physics = new PhysicsEngine({
      G: 0.5,
      theta: 0.7,
      softening: 5,
      collisions: true,
      merge: false
    });
    
    this.setupEventListeners();
    this.resize();
  }

  /**
   * Set up event listeners for interaction
   */
  private setupEventListeners(): void {
    // Mouse events
    this.canvas.addEventListener('mousedown', this.handleMouseDown.bind(this));
    this.canvas.addEventListener('mousemove', this.handleMouseMove.bind(this));
    this.canvas.addEventListener('mouseup', this.handleMouseUp.bind(this));
    this.canvas.addEventListener('wheel', this.handleWheel.bind(this));
    this.canvas.addEventListener('click', this.handleClick.bind(this));
    
    // Keyboard events (need to be on window/document)
    window.addEventListener('keydown', this.handleKeyDown.bind(this));
    
    // Resize
    window.addEventListener('resize', () => this.resize());
  }

  /**
   * Handle mouse down (start drag)
   */
  private handleMouseDown(e: MouseEvent): void {
    if (e.button === 0) { // Left button
      this.isDragging = true;
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.cameraStart = { x: this.camera.x, y: this.camera.y };
    }
  }

  /**
   * Handle mouse move (drag camera)
   */
  private handleMouseMove(e: MouseEvent): void {
    if (this.isDragging) {
      const dx = (e.clientX - this.dragStart.x) / this.camera.zoom;
      const dy = (e.clientY - this.dragStart.y) / this.camera.zoom;
      this.camera.x = this.cameraStart.x - dx;
      this.camera.y = this.cameraStart.y - dy;
    }
  }

  /**
   * Handle mouse up (end drag)
   */
  private handleMouseUp(e: MouseEvent): void {
    this.isDragging = false;
  }

  /**
   * Handle mouse wheel (zoom)
   */
  private handleWheel(e: WheelEvent): void {
    e.preventDefault();
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    this.camera.zoom = Math.max(0.1, Math.min(5, this.camera.zoom * zoomFactor));
  }

  /**
   * Handle click (add body)
   */
  private handleClick(e: MouseEvent): void {
    // Only add body if not dragging
    if (this.isDragging) return;
    
    const rect = this.canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    
    // Convert screen coordinates to world coordinates
    const worldX = (clickX - this.canvas.width / 2) / this.camera.zoom + this.camera.x;
    const worldY = (clickY - this.canvas.height / 2) / this.camera.zoom + this.camera.y;
    
    if (this.bodies.length < this.maxBodies) {
      const mass = 20 + Math.random() * 100;
      const body = new Body(worldX, worldY, mass, 0, 0);
      this.bodies.push(body);
    }
  }

  /**
   * Handle keyboard input
   */
  private handleKeyDown(e: KeyboardEvent): void {
    switch (e.code) {
      case 'Space':
        e.preventDefault();
        this.togglePause();
        break;
      case 'KeyR':
        this.reset();
        break;
      case 'Digit1':
        this.loadPreset('solar_system');
        break;
      case 'Digit2':
        this.loadPreset('binary');
        break;
      case 'Digit3':
        this.loadPreset('three_body');
        break;
      case 'Digit4':
        this.loadPreset('galaxy');
        break;
      case 'Digit5':
        this.loadPreset('collision');
        break;
      case 'Digit6':
        this.loadPreset('ring');
        break;
      case 'Digit7':
        this.loadPreset('cluster');
        break;
      case 'Equal':
      case 'NumpadAdd':
        this.timeScale = Math.min(4, this.timeScale * 1.2);
        break;
      case 'Minus':
      case 'NumpadSubtract':
        this.timeScale = Math.max(0.1, this.timeScale / 1.2);
        break;
    }
  }

  /**
   * Resize canvas to fit container
   */
  resize(): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (rect) {
      this.renderer.resize(rect.width, rect.height);
    }
  }

  /**
   * Load a preset configuration
   */
  loadPreset(preset: SimulationPreset): void {
    this.reset();
    const centerX = 0;
    const centerY = 0;
    
    switch (preset) {
      case 'solar_system':
        this.bodies = spawnSolarSystem(centerX, centerY);
        this.camera.zoom = 0.8;
        break;
      case 'binary':
        this.bodies = spawnBinarySystem(centerX, centerY);
        this.camera.zoom = 0.7;
        break;
      case 'three_body':
        this.bodies = spawnThreeBody(centerX, centerY);
        this.camera.zoom = 1.2;
        break;
      case 'galaxy':
        this.bodies = spawnGalaxy(centerX, centerY);
        this.camera.zoom = 0.5;
        break;
      case 'collision':
        this.bodies = spawnCollision(centerX, centerY);
        this.camera.zoom = 0.6;
        break;
      case 'ring':
        this.bodies = spawnRing(centerX, centerY);
        this.camera.zoom = 0.8;
        break;
      case 'cluster':
        this.bodies = spawnCluster(centerX, centerY, 50, 150);
        this.camera.zoom = 0.8;
        break;
      case 'empty':
        // Already reset
        break;
    }
    
    this.camera.x = centerX;
    this.camera.y = centerY;
  }

  /**
   * Reset the simulation
   */
  reset(): void {
    resetBodyIdCounter();
    this.bodies = [];
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.timeScale = 1;
  }

  /**
   * Toggle pause state
   */
  togglePause(): void {
    this.isPaused = !this.isPaused;
  }

  /**
   * Start the simulation loop
   */
  start(): void {
    this.lastTime = performance.now();
    this.fpsTime = this.lastTime;
    this.animate();
  }

  /**
   * Stop the simulation loop
   */
  stop(): void {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  /**
   * Main animation loop
   */
  private animate(): void {
    this.animationId = requestAnimationFrame(() => this.animate());
    
    const currentTime = performance.now();
    const deltaTime = Math.min((currentTime - this.lastTime) / 1000, 0.1); // Cap at 100ms
    this.lastTime = currentTime;
    
    // Update FPS
    this.frameCount++;
    if (currentTime - this.fpsTime >= 1000) {
      this.fps = this.frameCount;
      this.frameCount = 0;
      this.fpsTime = currentTime;
    }
    
    // Update physics
    if (!this.isPaused) {
      const physicsSteps = Math.ceil(this.timeScale);
      const dt = deltaTime * this.timeScale / physicsSteps;
      
      for (let i = 0; i < physicsSteps; i++) {
        this.bodies = this.physics.update(this.bodies, dt);
      }
    }
    
    // Render
    this.render();
  }

  /**
   * Render the current frame
   */
  private render(): void {
    this.renderer.clear();
    this.renderer.drawBackground(this.camera);
    this.renderer.drawBodies(this.bodies, this.camera);
    this.renderer.drawCenterOfMass(this.bodies, this.camera);
    this.renderer.drawUI(this.bodies.length, this.fps, this.isPaused);
    this.renderer.drawInstructions();
  }

  /**
   * Get current body count
   */
  getBodyCount(): number {
    return this.bodies.length;
  }

  /**
   * Get paused state
   */
  getPaused(): boolean {
    return this.isPaused;
  }

  /**
   * Add a body at position
   */
  addBody(x: number, y: number, mass: number = 50): void {
    if (this.bodies.length < this.maxBodies) {
      this.bodies.push(new Body(x, y, mass, 0, 0));
    }
  }

  /**
   * Clear all bodies
   */
  clearBodies(): void {
    resetBodyIdCounter();
    this.bodies = [];
  }
}

