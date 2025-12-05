/**
 * 2D Vector class for physics calculations
 */
export class Vector2D {
  constructor(
    public x: number = 0,
    public y: number = 0
  ) {}

  /**
   * Add another vector to this one
   */
  add(v: Vector2D): Vector2D {
    return new Vector2D(this.x + v.x, this.y + v.y);
  }

  /**
   * Subtract another vector from this one
   */
  subtract(v: Vector2D): Vector2D {
    return new Vector2D(this.x - v.x, this.y - v.y);
  }

  /**
   * Multiply by a scalar
   */
  multiply(scalar: number): Vector2D {
    return new Vector2D(this.x * scalar, this.y * scalar);
  }

  /**
   * Divide by a scalar
   */
  divide(scalar: number): Vector2D {
    if (scalar === 0) return new Vector2D(0, 0);
    return new Vector2D(this.x / scalar, this.y / scalar);
  }

  /**
   * Get the magnitude (length) of the vector
   */
  magnitude(): number {
    return Math.sqrt(this.x * this.x + this.y * this.y);
  }

  /**
   * Get the squared magnitude (avoids sqrt for performance)
   */
  magnitudeSquared(): number {
    return this.x * this.x + this.y * this.y;
  }

  /**
   * Normalize to unit vector
   */
  normalize(): Vector2D {
    const mag = this.magnitude();
    if (mag === 0) return new Vector2D(0, 0);
    return this.divide(mag);
  }

  /**
   * Distance to another vector
   */
  distanceTo(v: Vector2D): number {
    return this.subtract(v).magnitude();
  }

  /**
   * Squared distance to another vector (avoids sqrt)
   */
  distanceSquaredTo(v: Vector2D): number {
    return this.subtract(v).magnitudeSquared();
  }

  /**
   * Clone this vector
   */
  clone(): Vector2D {
    return new Vector2D(this.x, this.y);
  }

  /**
   * Set values from another vector
   */
  set(v: Vector2D): void {
    this.x = v.x;
    this.y = v.y;
  }

  /**
   * Create a vector from an angle and magnitude
   */
  static fromAngle(angle: number, magnitude: number = 1): Vector2D {
    return new Vector2D(
      Math.cos(angle) * magnitude,
      Math.sin(angle) * magnitude
    );
  }

  /**
   * Create a random vector within bounds
   */
  static random(minX: number, maxX: number, minY: number, maxY: number): Vector2D {
    return new Vector2D(
      minX + Math.random() * (maxX - minX),
      minY + Math.random() * (maxY - minY)
    );
  }
}

