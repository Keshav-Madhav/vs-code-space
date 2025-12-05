import { Body } from './Body';
import { Vector2D } from './Vector2D';

/**
 * Bounding box for QuadTree nodes
 */
export interface Bounds {
  x: number;      // Left edge
  y: number;      // Top edge
  width: number;
  height: number;
}

/**
 * QuadTree node for Barnes-Hut algorithm
 * Each node represents a region of space and can contain:
 * - A single body (leaf node)
 * - Four child quadrants (internal node)
 * - Nothing (empty node)
 */
export class QuadTreeNode {
  public bounds: Bounds;
  public body: Body | null = null;
  public children: QuadTreeNode[] | null = null;
  
  // Center of mass for Barnes-Hut approximation
  public totalMass: number = 0;
  public centerOfMass: Vector2D = new Vector2D(0, 0);
  public bodyCount: number = 0;

  constructor(bounds: Bounds) {
    this.bounds = bounds;
  }

  /**
   * Check if this node is a leaf (no children)
   */
  isLeaf(): boolean {
    return this.children === null;
  }

  /**
   * Check if this node is empty
   */
  isEmpty(): boolean {
    return this.body === null && this.children === null;
  }

  /**
   * Check if a point is within this node's bounds
   */
  contains(x: number, y: number): boolean {
    return (
      x >= this.bounds.x &&
      x < this.bounds.x + this.bounds.width &&
      y >= this.bounds.y &&
      y < this.bounds.y + this.bounds.height
    );
  }

  /**
   * Get the quadrant index for a point (0=NW, 1=NE, 2=SW, 3=SE)
   */
  getQuadrantIndex(x: number, y: number): number {
    const midX = this.bounds.x + this.bounds.width / 2;
    const midY = this.bounds.y + this.bounds.height / 2;
    
    if (y < midY) {
      return x < midX ? 0 : 1; // NW : NE
    } else {
      return x < midX ? 2 : 3; // SW : SE
    }
  }

  /**
   * Subdivide this node into four quadrants
   */
  subdivide(): void {
    const halfWidth = this.bounds.width / 2;
    const halfHeight = this.bounds.height / 2;
    const x = this.bounds.x;
    const y = this.bounds.y;

    this.children = [
      new QuadTreeNode({ x: x, y: y, width: halfWidth, height: halfHeight }),                     // NW
      new QuadTreeNode({ x: x + halfWidth, y: y, width: halfWidth, height: halfHeight }),         // NE
      new QuadTreeNode({ x: x, y: y + halfHeight, width: halfWidth, height: halfHeight }),        // SW
      new QuadTreeNode({ x: x + halfWidth, y: y + halfHeight, width: halfWidth, height: halfHeight }) // SE
    ];
  }

  /**
   * Insert a body into this node
   */
  insert(body: Body): void {
    // Update center of mass
    const newTotalMass = this.totalMass + body.mass;
    this.centerOfMass = new Vector2D(
      (this.centerOfMass.x * this.totalMass + body.position.x * body.mass) / newTotalMass,
      (this.centerOfMass.y * this.totalMass + body.position.y * body.mass) / newTotalMass
    );
    this.totalMass = newTotalMass;
    this.bodyCount++;

    // If this is an empty leaf, store the body here
    if (this.isEmpty()) {
      this.body = body;
      return;
    }

    // If this is a leaf with a body, subdivide and redistribute
    if (this.isLeaf() && this.body !== null) {
      const existingBody = this.body;
      this.body = null;
      this.subdivide();
      
      // Insert existing body into appropriate quadrant
      const existingQuadrant = this.getQuadrantIndex(
        existingBody.position.x,
        existingBody.position.y
      );
      this.children![existingQuadrant].insert(existingBody);
    }

    // Insert new body into appropriate quadrant
    if (this.children) {
      const quadrant = this.getQuadrantIndex(body.position.x, body.position.y);
      this.children[quadrant].insert(body);
    }
  }
}

/**
 * QuadTree for spatial partitioning and Barnes-Hut algorithm
 */
export class QuadTree {
  public root: QuadTreeNode;

  constructor(bounds: Bounds) {
    this.root = new QuadTreeNode(bounds);
  }

  /**
   * Insert a body into the tree
   */
  insert(body: Body): void {
    // Only insert if within bounds
    if (this.root.contains(body.position.x, body.position.y)) {
      this.root.insert(body);
    }
  }

  /**
   * Build tree from array of bodies
   */
  static fromBodies(bodies: Body[]): QuadTree {
    if (bodies.length === 0) {
      return new QuadTree({ x: 0, y: 0, width: 1000, height: 1000 });
    }

    // Find bounds that contain all bodies with padding
    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;

    for (const body of bodies) {
      minX = Math.min(minX, body.position.x);
      minY = Math.min(minY, body.position.y);
      maxX = Math.max(maxX, body.position.x);
      maxY = Math.max(maxY, body.position.y);
    }

    // Add padding and make square
    const padding = 100;
    const width = maxX - minX + padding * 2;
    const height = maxY - minY + padding * 2;
    const size = Math.max(width, height);

    const tree = new QuadTree({
      x: minX - padding,
      y: minY - padding,
      width: size,
      height: size
    });

    for (const body of bodies) {
      tree.insert(body);
    }

    return tree;
  }

  /**
   * Clear the tree
   */
  clear(): void {
    this.root = new QuadTreeNode(this.root.bounds);
  }
}

