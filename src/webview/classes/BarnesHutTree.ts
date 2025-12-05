import { Body } from './Body';
import { Vector2D } from './Vector2D';
import { QuadTree, QuadTreeNode } from './QuadTree';

/**
 * Barnes-Hut tree for efficient O(n log n) gravitational force calculations
 * 
 * The algorithm works by:
 * 1. Building a QuadTree containing all bodies
 * 2. For each body, traversing the tree and approximating distant groups
 *    of bodies as single point masses
 * 
 * The theta parameter controls accuracy vs performance:
 * - theta = 0: Exact N-body calculation (no approximation)
 * - theta = 0.5: Good accuracy, reasonable performance
 * - theta = 1.0: Faster but less accurate
 */
export class BarnesHutTree {
  private tree: QuadTree;
  private theta: number;
  private G: number;
  private softening: number;

  constructor(
    theta: number = 0.7,        // Opening angle for multipole acceptance
    G: number = 0.5,            // Gravitational constant
    softening: number = 5       // Softening parameter to prevent singularities
  ) {
    this.theta = theta;
    this.G = G;
    this.softening = softening;
    this.tree = new QuadTree({ x: 0, y: 0, width: 1000, height: 1000 });
  }

  /**
   * Build the tree from an array of bodies
   */
  build(bodies: Body[]): void {
    this.tree = QuadTree.fromBodies(bodies);
  }

  /**
   * Calculate gravitational force on a body using Barnes-Hut approximation
   */
  calculateForce(body: Body): Vector2D {
    return this.calculateForceFromNode(this.tree.root, body);
  }

  /**
   * Recursively calculate force from a node (and its children)
   */
  private calculateForceFromNode(node: QuadTreeNode, body: Body): Vector2D {
    // Empty node contributes no force
    if (node.totalMass === 0) {
      return new Vector2D(0, 0);
    }

    // Don't calculate self-interaction
    if (node.isLeaf() && node.body === body) {
      return new Vector2D(0, 0);
    }

    // Vector from body to center of mass
    const dx = node.centerOfMass.x - body.position.x;
    const dy = node.centerOfMass.y - body.position.y;
    const distanceSquared = dx * dx + dy * dy;
    const distance = Math.sqrt(distanceSquared);

    // Check if we can use this node as approximation (Barnes-Hut criterion)
    // s/d < theta, where s is the node width and d is the distance
    const nodeWidth = node.bounds.width;
    const ratio = nodeWidth / distance;

    if (node.isLeaf() || ratio < this.theta) {
      // Use this node's center of mass as approximation
      return this.calculateGravitationalForce(body, node.centerOfMass, node.totalMass, distance);
    }

    // Node is too close, recurse into children
    let totalForce = new Vector2D(0, 0);
    if (node.children) {
      for (const child of node.children) {
        const childForce = this.calculateForceFromNode(child, body);
        totalForce = totalForce.add(childForce);
      }
    }

    return totalForce;
  }

  /**
   * Calculate gravitational force between a body and a point mass
   */
  private calculateGravitationalForce(
    body: Body,
    otherPosition: Vector2D,
    otherMass: number,
    distance: number
  ): Vector2D {
    // Apply softening to prevent numerical instabilities
    const softenedDistanceSquared = distance * distance + this.softening * this.softening;
    const softenedDistance = Math.sqrt(softenedDistanceSquared);

    // F = G * m1 * m2 / r^2
    // We return force per unit mass (acceleration), so F/m1 = G * m2 / r^2
    const forceMagnitude = (this.G * otherMass) / softenedDistanceSquared;

    // Direction from body to other
    const dx = otherPosition.x - body.position.x;
    const dy = otherPosition.y - body.position.y;

    // Normalize and scale by force magnitude
    if (softenedDistance === 0) {
      return new Vector2D(0, 0);
    }

    return new Vector2D(
      (dx / softenedDistance) * forceMagnitude,
      (dy / softenedDistance) * forceMagnitude
    );
  }

  /**
   * Calculate forces for all bodies (returns array of accelerations)
   */
  calculateAllForces(bodies: Body[]): Vector2D[] {
    // Build tree
    this.build(bodies);

    // Calculate force for each body
    const forces: Vector2D[] = [];
    for (const body of bodies) {
      const force = this.calculateForce(body);
      // Convert force to acceleration (a = F/m, but our force is already F/m)
      forces.push(force.multiply(body.mass)); // Actually multiply back to get true force
    }

    return forces;
  }

  /**
   * Get the underlying QuadTree (useful for visualization)
   */
  getTree(): QuadTree {
    return this.tree;
  }

  /**
   * Set the opening angle (theta)
   */
  setTheta(theta: number): void {
    this.theta = Math.max(0, Math.min(2, theta));
  }

  /**
   * Set the gravitational constant
   */
  setG(G: number): void {
    this.G = G;
  }

  /**
   * Set the softening parameter
   */
  setSoftening(softening: number): void {
    this.softening = Math.max(0.1, softening);
  }
}

