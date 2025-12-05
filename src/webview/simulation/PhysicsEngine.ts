import { Body } from '../classes/Body';
import { Vector2D } from '../classes/Vector2D';
import { BarnesHutTree } from '../classes/BarnesHutTree';
import { circlesIntersect } from '../helpers/mathUtils';

/**
 * Physics engine for the N-body simulation
 * Uses Barnes-Hut algorithm for efficient O(n log n) force calculations
 */
export class PhysicsEngine {
  private barnesHut: BarnesHutTree;
  private G: number;
  private theta: number;
  private softening: number;
  private collisionsEnabled: boolean;
  private mergeOnCollision: boolean;

  constructor(options: {
    G?: number;
    theta?: number;
    softening?: number;
    collisions?: boolean;
    merge?: boolean;
  } = {}) {
    this.G = options.G ?? 0.5;
    this.theta = options.theta ?? 0.7;
    this.softening = options.softening ?? 5;
    this.collisionsEnabled = options.collisions ?? true;
    this.mergeOnCollision = options.merge ?? true;

    this.barnesHut = new BarnesHutTree(this.theta, this.G, this.softening);
  }

  /**
   * Update all bodies for one time step
   */
  update(bodies: Body[], dt: number): Body[] {
    if (bodies.length === 0) return bodies;

    // Reset accelerations
    for (const body of bodies) {
      body.resetAcceleration();
    }

    // Build Barnes-Hut tree and calculate forces
    this.barnesHut.build(bodies);
    
    for (const body of bodies) {
      const force = this.barnesHut.calculateForce(body);
      body.applyForce(force.multiply(body.mass));
    }

    // Update positions
    for (const body of bodies) {
      body.update(dt);
    }

    // Handle collisions if enabled
    if (this.collisionsEnabled) {
      return this.handleCollisions(bodies);
    }

    return bodies;
  }

  /**
   * Handle collisions between bodies
   */
  private handleCollisions(bodies: Body[]): Body[] {
    const toRemove = new Set<number>();
    const toAdd: Body[] = [];

    // Check all pairs for collisions
    for (let i = 0; i < bodies.length; i++) {
      if (toRemove.has(bodies[i].id)) continue;

      for (let j = i + 1; j < bodies.length; j++) {
        if (toRemove.has(bodies[j].id)) continue;

        const body1 = bodies[i];
        const body2 = bodies[j];

        if (circlesIntersect(
          body1.position.x, body1.position.y, body1.radius,
          body2.position.x, body2.position.y, body2.radius
        )) {
          if (this.mergeOnCollision) {
            // Merge bodies (larger absorbs smaller)
            const [larger, smaller] = body1.mass >= body2.mass 
              ? [body1, body2] 
              : [body2, body1];

            // Conservation of momentum
            const totalMass = larger.mass + smaller.mass;
            const newVx = (larger.velocity.x * larger.mass + smaller.velocity.x * smaller.mass) / totalMass;
            const newVy = (larger.velocity.y * larger.mass + smaller.velocity.y * smaller.mass) / totalMass;

            // Create merged body
            const mergedBody = new Body(
              (larger.position.x * larger.mass + smaller.position.x * smaller.mass) / totalMass,
              (larger.position.y * larger.mass + smaller.position.y * smaller.mass) / totalMass,
              totalMass,
              newVx,
              newVy,
              larger.color
            );

            toRemove.add(larger.id);
            toRemove.add(smaller.id);
            toAdd.push(mergedBody);
          } else {
            // Elastic collision
            this.elasticCollision(body1, body2);
          }
        }
      }
    }

    // Remove merged bodies and add new ones
    const remainingBodies = bodies.filter(b => !toRemove.has(b.id));
    return [...remainingBodies, ...toAdd];
  }

  /**
   * Perform elastic collision between two bodies
   */
  private elasticCollision(body1: Body, body2: Body): void {
    const dx = body2.position.x - body1.position.x;
    const dy = body2.position.y - body1.position.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    if (distance === 0) return;

    // Normal and tangent vectors
    const nx = dx / distance;
    const ny = dy / distance;

    // Relative velocity
    const dvx = body1.velocity.x - body2.velocity.x;
    const dvy = body1.velocity.y - body2.velocity.y;

    // Relative velocity along normal
    const dvn = dvx * nx + dvy * ny;

    // Don't process if velocities are separating
    if (dvn > 0) return;

    // Coefficient of restitution (elasticity)
    const restitution = 0.8;

    // Impulse scalar
    const impulse = -(1 + restitution) * dvn / (1 / body1.mass + 1 / body2.mass);

    // Apply impulse
    body1.velocity.x += impulse * nx / body1.mass;
    body1.velocity.y += impulse * ny / body1.mass;
    body2.velocity.x -= impulse * nx / body2.mass;
    body2.velocity.y -= impulse * ny / body2.mass;

    // Separate bodies to prevent overlap
    const overlap = body1.radius + body2.radius - distance;
    if (overlap > 0) {
      const separationX = nx * overlap * 0.5;
      const separationY = ny * overlap * 0.5;
      body1.position.x -= separationX;
      body1.position.y -= separationY;
      body2.position.x += separationX;
      body2.position.y += separationY;
    }
  }

  /**
   * Calculate total energy of the system (for conservation checks)
   */
  calculateTotalEnergy(bodies: Body[]): { kinetic: number; potential: number; total: number } {
    let kinetic = 0;
    let potential = 0;

    for (const body of bodies) {
      kinetic += body.kineticEnergy();
    }

    // Calculate gravitational potential energy
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const dx = bodies[j].position.x - bodies[i].position.x;
        const dy = bodies[j].position.y - bodies[i].position.y;
        const distance = Math.sqrt(dx * dx + dy * dy + this.softening * this.softening);
        potential -= (this.G * bodies[i].mass * bodies[j].mass) / distance;
      }
    }

    return {
      kinetic,
      potential,
      total: kinetic + potential
    };
  }

  /**
   * Get the Barnes-Hut tree (for visualization)
   */
  getTree(): BarnesHutTree {
    return this.barnesHut;
  }

  /**
   * Set gravitational constant
   */
  setG(G: number): void {
    this.G = G;
    this.barnesHut.setG(G);
  }

  /**
   * Set Barnes-Hut theta parameter
   */
  setTheta(theta: number): void {
    this.theta = theta;
    this.barnesHut.setTheta(theta);
  }

  /**
   * Toggle collisions
   */
  setCollisions(enabled: boolean): void {
    this.collisionsEnabled = enabled;
  }

  /**
   * Toggle merge on collision
   */
  setMerge(enabled: boolean): void {
    this.mergeOnCollision = enabled;
  }
}

