import { Vector2D } from './Vector2D';
import { hslToRgb } from '../helpers/colorUtils';

let bodyIdCounter = 0;

/**
 * Represents a celestial body in the N-body simulation
 */
export class Body {
  public id: number;
  public position: Vector2D;
  public velocity: Vector2D;
  public acceleration: Vector2D;
  public mass: number;
  public radius: number;
  public color: string;
  public glowColor: string;

  constructor(
    x: number,
    y: number,
    mass: number,
    vx: number = 0,
    vy: number = 0,
    color?: string
  ) {
    this.id = bodyIdCounter++;
    this.position = new Vector2D(x, y);
    this.velocity = new Vector2D(vx, vy);
    this.acceleration = new Vector2D(0, 0);
    this.mass = mass;
    this.radius = this.calculateRadius(mass);
    
    // Generate color based on mass if not provided
    if (color) {
      this.color = color;
      this.glowColor = color;
    } else {
      const colors = this.generateColorFromMass(mass);
      this.color = colors.main;
      this.glowColor = colors.glow;
    }
  }

  /**
   * Calculate radius based on mass (using density approximation)
   */
  private calculateRadius(mass: number): number {
    // Radius proportional to cube root of mass
    return Math.max(1, Math.pow(mass, 1/3) * 0.8);
  }

  /**
   * Generate color based on mass (like star classification)
   */
  private generateColorFromMass(mass: number): { main: string; glow: string } {
    // Map mass to hue: small = cool (blue), large = hot (yellow/white)
    const normalizedMass = Math.min(1, mass / 5000);
    
    if (normalizedMass > 0.8) {
      // Massive bodies: white/yellow (like O/B stars)
      const rgb = hslToRgb(45, 100, 85 + normalizedMass * 10);
      return {
        main: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
        glow: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.6)`
      };
    } else if (normalizedMass > 0.5) {
      // Medium-large: orange/yellow
      const rgb = hslToRgb(30 + normalizedMass * 20, 100, 60);
      return {
        main: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
        glow: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.5)`
      };
    } else if (normalizedMass > 0.2) {
      // Medium: red/orange
      const rgb = hslToRgb(10 + normalizedMass * 30, 90, 55);
      return {
        main: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
        glow: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.4)`
      };
    } else {
      // Small: blue/cyan (like planets or small bodies)
      const hue = 180 + Math.random() * 60; // Cyan to blue
      const rgb = hslToRgb(hue, 70, 60);
      return {
        main: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
        glow: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.3)`
      };
    }
  }

  /**
   * Apply force to the body
   */
  applyForce(force: Vector2D): void {
    // F = ma, so a = F/m
    const acc = force.divide(this.mass);
    this.acceleration = this.acceleration.add(acc);
  }

  /**
   * Reset acceleration (call at start of each physics step)
   */
  resetAcceleration(): void {
    this.acceleration = new Vector2D(0, 0);
  }

  /**
   * Update position using Velocity Verlet integration
   * More stable than Euler for orbital mechanics
   */
  update(dt: number): void {
    // Velocity Verlet integration (half-step)
    // v(t + dt/2) = v(t) + a(t) * dt/2
    const halfDtVel = this.acceleration.multiply(dt * 0.5);
    this.velocity = this.velocity.add(halfDtVel);
    
    // x(t + dt) = x(t) + v(t + dt/2) * dt
    const posChange = this.velocity.multiply(dt);
    this.position = this.position.add(posChange);
    
    // Second half of velocity update happens after new forces are calculated
    this.velocity = this.velocity.add(halfDtVel);
  }

  /**
   * Get kinetic energy of the body
   */
  kineticEnergy(): number {
    return 0.5 * this.mass * this.velocity.magnitudeSquared();
  }

  /**
   * Check if body is within bounds
   */
  isInBounds(width: number, height: number, padding: number = 1000): boolean {
    return (
      this.position.x > -padding &&
      this.position.x < width + padding &&
      this.position.y > -padding &&
      this.position.y < height + padding
    );
  }
}

/**
 * Reset body ID counter (useful for tests or resets)
 */
export function resetBodyIdCounter(): void {
  bodyIdCounter = 0;
}

