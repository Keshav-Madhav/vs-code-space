import { Body } from '../classes/Body';
import { Vector2D } from '../classes/Vector2D';
import { circularOrbitVelocity } from '../helpers/mathUtils';
import { hslToRgb, rgba } from '../helpers/colorUtils';

const G = 0.5; // Gravitational constant (should match PhysicsEngine)

/**
 * Spawn a random body near a position
 */
export function spawnRandomBody(x: number, y: number, massRange: [number, number] = [10, 200]): Body {
  const mass = massRange[0] + Math.random() * (massRange[1] - massRange[0]);
  const vx = (Math.random() - 0.5) * 2;
  const vy = (Math.random() - 0.5) * 2;
  return new Body(x, y, mass, vx, vy);
}

/**
 * Spawn a cluster of bodies
 */
export function spawnCluster(
  centerX: number,
  centerY: number,
  count: number,
  radius: number,
  massRange: [number, number] = [5, 50]
): Body[] {
  const bodies: Body[] = [];
  
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random() * radius;
    const x = centerX + Math.cos(angle) * r;
    const y = centerY + Math.sin(angle) * r;
    const mass = massRange[0] + Math.random() * (massRange[1] - massRange[0]);
    
    // Give some initial orbital velocity around center
    const speed = Math.sqrt(G * count * 20 / (r + 50)) * 0.3;
    const vx = -Math.sin(angle) * speed + (Math.random() - 0.5) * 0.5;
    const vy = Math.cos(angle) * speed + (Math.random() - 0.5) * 0.5;
    
    bodies.push(new Body(x, y, mass, vx, vy));
  }
  
  return bodies;
}

/**
 * Spawn a solar system configuration
 */
export function spawnSolarSystem(centerX: number, centerY: number): Body[] {
  const bodies: Body[] = [];
  
  // Central star
  const star = new Body(centerX, centerY, 5000, 0, 0);
  star.color = 'rgb(255, 220, 100)';
  star.glowColor = 'rgba(255, 200, 50, 0.6)';
  bodies.push(star);
  
  // Planets with orbital velocities
  const planets = [
    { distance: 80, mass: 20, hue: 200 },   // Mercury-like
    { distance: 120, mass: 45, hue: 40 },   // Venus-like
    { distance: 170, mass: 50, hue: 210 },  // Earth-like
    { distance: 230, mass: 30, hue: 15 },   // Mars-like
    { distance: 350, mass: 400, hue: 30 },  // Jupiter-like
    { distance: 450, mass: 300, hue: 45 },  // Saturn-like
  ];
  
  for (const planet of planets) {
    const angle = Math.random() * Math.PI * 2;
    const x = centerX + Math.cos(angle) * planet.distance;
    const y = centerY + Math.sin(angle) * planet.distance;
    
    // Circular orbit velocity
    const orbitSpeed = circularOrbitVelocity(G, star.mass, planet.distance);
    const vx = -Math.sin(angle) * orbitSpeed;
    const vy = Math.cos(angle) * orbitSpeed;
    
    const rgb = hslToRgb(planet.hue, 70, 55);
    const body = new Body(x, y, planet.mass, vx, vy);
    body.color = rgba(rgb.r, rgb.g, rgb.b, 1);
    body.glowColor = rgba(rgb.r, rgb.g, rgb.b, 0.4);
    bodies.push(body);
  }
  
  return bodies;
}

/**
 * Spawn a binary star system
 */
export function spawnBinarySystem(centerX: number, centerY: number): Body[] {
  const bodies: Body[] = [];
  const separation = 100;
  const starMass = 2000;
  
  // Calculate orbital velocity for binary
  const orbitSpeed = Math.sqrt(G * starMass / (separation * 2)) * 0.7;
  
  // Star 1
  const star1 = new Body(centerX - separation / 2, centerY, starMass, 0, -orbitSpeed);
  star1.color = 'rgb(255, 200, 100)';
  star1.glowColor = 'rgba(255, 180, 80, 0.5)';
  bodies.push(star1);
  
  // Star 2
  const star2 = new Body(centerX + separation / 2, centerY, starMass, 0, orbitSpeed);
  star2.color = 'rgb(150, 180, 255)';
  star2.glowColor = 'rgba(130, 160, 255, 0.5)';
  bodies.push(star2);
  
  // Add some planets in circumbinary orbit
  const planetDistances = [200, 280, 380];
  for (const dist of planetDistances) {
    const angle = Math.random() * Math.PI * 2;
    const x = centerX + Math.cos(angle) * dist;
    const y = centerY + Math.sin(angle) * dist;
    
    const orbitSpeed = circularOrbitVelocity(G, starMass * 2, dist);
    const vx = -Math.sin(angle) * orbitSpeed;
    const vy = Math.cos(angle) * orbitSpeed;
    
    const mass = 20 + Math.random() * 40;
    bodies.push(new Body(x, y, mass, vx, vy));
  }
  
  return bodies;
}

/**
 * Spawn a three-body problem configuration
 */
export function spawnThreeBody(centerX: number, centerY: number): Body[] {
  const bodies: Body[] = [];
  const mass = 1000;
  const distance = 100;
  
  // Figure-8 initial conditions (approximate)
  const v = 0.8;
  
  // Three equal mass bodies in triangle
  for (let i = 0; i < 3; i++) {
    const angle = (i * 2 * Math.PI / 3) - Math.PI / 2;
    const x = centerX + Math.cos(angle) * distance;
    const y = centerY + Math.sin(angle) * distance;
    
    // Velocity perpendicular to position
    const vAngle = angle + Math.PI / 2;
    const vx = Math.cos(vAngle) * v * 3;
    const vy = Math.sin(vAngle) * v * 3;
    
    const rgb = hslToRgb(i * 120, 80, 60);
    const body = new Body(x, y, mass, vx, vy);
    body.color = rgba(rgb.r, rgb.g, rgb.b, 1);
    body.glowColor = rgba(rgb.r, rgb.g, rgb.b, 0.5);
    bodies.push(body);
  }
  
  return bodies;
}

/**
 * Spawn a galaxy-like spiral structure
 */
export function spawnGalaxy(centerX: number, centerY: number, armCount: number = 2): Body[] {
  const bodies: Body[] = [];
  
  // Central black hole / massive body
  const centralMass = 10000;
  const central = new Body(centerX, centerY, centralMass, 0, 0);
  central.color = 'rgb(20, 20, 30)';
  central.glowColor = 'rgba(100, 80, 150, 0.4)';
  bodies.push(central);
  
  // Spiral arms
  const bodiesPerArm = 40;
  const maxRadius = 300;
  
  for (let arm = 0; arm < armCount; arm++) {
    const armOffset = (arm * 2 * Math.PI) / armCount;
    
    for (let i = 0; i < bodiesPerArm; i++) {
      const t = i / bodiesPerArm;
      const radius = 50 + t * maxRadius;
      const angle = armOffset + t * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      
      const x = centerX + Math.cos(angle) * radius + (Math.random() - 0.5) * 30;
      const y = centerY + Math.sin(angle) * radius + (Math.random() - 0.5) * 30;
      
      // Orbital velocity with some randomness
      const orbitSpeed = circularOrbitVelocity(G, centralMass, radius) * (0.9 + Math.random() * 0.2);
      const vx = -Math.sin(angle) * orbitSpeed;
      const vy = Math.cos(angle) * orbitSpeed;
      
      const mass = 10 + Math.random() * 30;
      
      // Color based on distance (blue core, red outer)
      const hue = 200 - t * 180;
      const rgb = hslToRgb(hue, 70, 55);
      const body = new Body(x, y, mass, vx, vy);
      body.color = rgba(rgb.r, rgb.g, rgb.b, 1);
      body.glowColor = rgba(rgb.r, rgb.g, rgb.b, 0.3);
      bodies.push(body);
    }
  }
  
  return bodies;
}

/**
 * Spawn a collision course between two clusters
 */
export function spawnCollision(centerX: number, centerY: number): Body[] {
  const bodies: Body[] = [];
  
  // Cluster 1 (left, moving right)
  const cluster1X = centerX - 200;
  for (let i = 0; i < 20; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random() * 60;
    const x = cluster1X + Math.cos(angle) * r;
    const y = centerY + Math.sin(angle) * r;
    const mass = 30 + Math.random() * 50;
    
    const rgb = hslToRgb(220, 70, 55);
    const body = new Body(x, y, mass, 1.5, (Math.random() - 0.5) * 0.5);
    body.color = rgba(rgb.r, rgb.g, rgb.b, 1);
    body.glowColor = rgba(rgb.r, rgb.g, rgb.b, 0.4);
    bodies.push(body);
  }
  
  // Cluster 2 (right, moving left)
  const cluster2X = centerX + 200;
  for (let i = 0; i < 20; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random() * 60;
    const x = cluster2X + Math.cos(angle) * r;
    const y = centerY + Math.sin(angle) * r;
    const mass = 30 + Math.random() * 50;
    
    const rgb = hslToRgb(30, 70, 55);
    const body = new Body(x, y, mass, -1.5, (Math.random() - 0.5) * 0.5);
    body.color = rgba(rgb.r, rgb.g, rgb.b, 1);
    body.glowColor = rgba(rgb.r, rgb.g, rgb.b, 0.4);
    bodies.push(body);
  }
  
  return bodies;
}

/**
 * Spawn a ring around a central body
 */
export function spawnRing(centerX: number, centerY: number): Body[] {
  const bodies: Body[] = [];
  
  // Central body
  const centralMass = 3000;
  const central = new Body(centerX, centerY, centralMass, 0, 0);
  central.color = 'rgb(255, 220, 150)';
  central.glowColor = 'rgba(255, 200, 100, 0.5)';
  bodies.push(central);
  
  // Ring particles
  const ringRadius = 150;
  const ringWidth = 40;
  const particleCount = 60;
  
  for (let i = 0; i < particleCount; i++) {
    const angle = (i / particleCount) * Math.PI * 2;
    const r = ringRadius + (Math.random() - 0.5) * ringWidth;
    const x = centerX + Math.cos(angle) * r;
    const y = centerY + Math.sin(angle) * r;
    
    const orbitSpeed = circularOrbitVelocity(G, centralMass, r);
    const vx = -Math.sin(angle) * orbitSpeed;
    const vy = Math.cos(angle) * orbitSpeed;
    
    const mass = 5 + Math.random() * 15;
    const rgb = hslToRgb(40 + Math.random() * 20, 50, 70);
    const body = new Body(x, y, mass, vx, vy);
    body.color = rgba(rgb.r, rgb.g, rgb.b, 1);
    body.glowColor = rgba(rgb.r, rgb.g, rgb.b, 0.3);
    bodies.push(body);
  }
  
  return bodies;
}

