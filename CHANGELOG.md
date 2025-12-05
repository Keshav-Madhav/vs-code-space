# Changelog

All notable changes to the "VSCode Space" extension will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2025-12-05

### Added

#### Core Simulation
- **N-Body Gravity Simulation** using the Barnes-Hut algorithm for efficient O(n log n) force calculations
- **QuadTree spatial partitioning** for optimized collision detection and gravitational interactions
- **Leapfrog integration** for stable and accurate orbital mechanics
- **Collision detection and merging** with momentum conservation

#### Visual Features
- **Smooth body trails** with gradient fading from oldest to newest points
- **Orphaned trail fading** - trails smoothly fade when their body is destroyed
- **Background starfield** that updates only when camera moves (performance optimized)
- **Color-coded bodies** based on mass and type

#### Presets
- **Solar System** - 8-planet stable orbital system (7x time scale, 0.25x zoom)
- **Binary Stars** - Two massive stars in orbital dance
- **Three Body** - Classic chaotic three-body problem
- **Galaxy** - Spiral galaxy formation with rotation
- **Collision** - High-speed collision scenarios
- **Ring** - Saturn-like ring formation
- **Cluster** - 1000 bodies galaxy simulation (collisions/trails disabled for performance)

#### Body Spawning
- **Quick spawn menu** (+) with preset body types:
  - Asteroid (tiny, minimal mass)
  - Planet (small, light)
  - Star (medium, hot)
  - Giant (large, heavy)
  - Black Hole (massive, pitch black with red border)
- Click-to-place spawning system

#### Camera Controls
- **Pan** - Click and drag to move camera
- **Zoom** - Mouse wheel to zoom in/out
- **Follow mode** - Camera follows selected body

#### UI/UX
- **Native VS Code integration** - Lives in the Explorer sidebar
- **Play/Pause** with dynamic icon state
- **Time scale controls** (±1x, min 0.1x)
- **Preset selection** via dropdown menu
- **Real-time stats** - Body count, FPS, time scale display

### Technical Details
- WebGL-accelerated canvas rendering
- Efficient circular buffer for trail points
- Adaptive trail decimation and view culling
- Separate canvas layers for stars (static) and simulation (dynamic)

---

## [Unreleased]
