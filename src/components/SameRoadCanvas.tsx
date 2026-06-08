/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect } from 'react';
import { ambientAudio } from './AudioEngine';

export enum Scene {
  BEGINNING = 'BEGINNING',
  TOGETHER = 'TOGETHER',
  CROSSROADS = 'CROSSROADS',
  SEPARATION = 'SEPARATION',
  COSMIC_REVEAL = 'COSMIC_REVEAL',
  EPILOGUE = 'EPILOGUE'
}

interface Star {
  x: number;
  y: number;
  size: number;
  color: string;
  twinklePhase: number;
  twinkleSpeed: number;
  parallax: number;
}

interface ScreenStar {
  xPct: number;
  yPct: number;
  size: number;
  color: string;
  twinklePhase: number;
  twinkleSpeed: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  opacity: number;
  life: number;
  maxLife: number;
}

interface TrailPoint {
  x: number;
  y: number;
}

interface SameRoadCanvasProps {
  currentScene: Scene;
  xProgress: number;     // Master progress: 0 -> 2500
  setActualDistance: (d: number) => void;
  audioEnabled: boolean;
}

export const SameRoadCanvas: React.FC<SameRoadCanvasProps> = ({
  currentScene,
  xProgress,
  setActualDistance,
  audioEnabled
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // Physics assets
  const starsRef = useRef<Star[]>([]);
  const screenStarsRef = useRef<ScreenStar[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const orb1TrailRef = useRef<TrailPoint[]>([]);
  const orb2TrailRef = useRef<TrailPoint[]>([]);
  
  // Mouse Vertical Target reference
  const centerY = 500;
  const targetWorldYRef = useRef<number>(centerY);
  const lastTargetY = useRef<number>(centerY);
  const o1yRef = useRef<number>(centerY);
  const contactCooldownRef = useRef<number>(0);

  // Frame values
  const currentXProgressRef = useRef<number>(0);
  const cameraXRef = useRef<number>(0);
  const cameraYRef = useRef<number>(0);
  const cameraZoomRef = useRef<number>(1.2);
  const pulseRadiusRef = useRef<number>(0);
  const pulseOpacityRef = useRef<number>(0);
  const spiralDeltaRef = useRef<number>(0);

  // 1. Initialize environment mapping once
  useEffect(() => {
    const colors = [
      'rgba(255, 255, 255, 0.85)',     // White
      'rgba(203, 245, 255, 0.75)',     // Dim Cyan
      'rgba(255, 215, 0, 0.70)',       // Gold
      'rgba(173, 216, 230, 0.55)'      // Light Blue
    ];

    // Layers of World Space stars (Parallax background depth covering the entire giant zoomed-out cosmic space!)
    const stars: Star[] = [];
    for (let i = 0; i < 2200; i++) {
      stars.push({
        x: Math.random() * 55000 - 25000,
        y: Math.random() * 55000 - 25000,
        size: Math.random() * 1.7 + 0.3,
        color: colors[Math.floor(Math.random() * colors.length)],
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: Math.random() * 0.02 + 0.005,
        parallax: Math.random() * 0.45 + 0.1
      });
    }

    // Dense decorative cluster mapped exactly around the spiral core (constellation reveal)
    const galaxyCenterX = 1200;
    const galaxyCenterY = centerY;
    for (let i = 0; i < 400; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 150 + Math.pow(Math.random(), 1.6) * 1800;
      stars.push({
        x: galaxyCenterX + radius * Math.cos(angle),
        y: galaxyCenterY + radius * Math.sin(angle),
        size: Math.random() * 1.4 + 0.5,
        color: Math.random() > 0.45 ? 'rgba(255, 215, 0, 0.85)' : 'rgba(0, 255, 255, 0.85)',
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: Math.random() * 0.03 + 0.008,
        parallax: 0.12
      });
    }
    starsRef.current = stars;

    // Viewport-fixed Screen Stars (Always fills the screen uniformly regardless of camera zoom out!)
    const sStars: ScreenStar[] = [];
    for (let i = 0; i < 550; i++) {
      sStars.push({
        xPct: Math.random(),
        yPct: Math.random(),
        size: Math.random() * 1.5 + 0.3,
        color: colors[Math.floor(Math.random() * colors.length)],
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: Math.random() * 0.025 + 0.006
      });
    }
    screenStarsRef.current = sStars;
  }, []);

  // 2. Track mouse coordinates and map onto world grid centerY baseline offsets
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const relativeY = e.clientY - rect.top;
      const clientH = rect.height || 1;
      const pct = relativeY / clientH;
      // Map vertical drag to +/- 280 pixels around centerY
      targetWorldYRef.current = centerY + (pct - 0.5) * 560;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const relativeY = e.touches[0].clientY - rect.top;
        const clientH = rect.height || 1;
        const pct = relativeY / clientH;
        targetWorldYRef.current = centerY + (pct - 0.5) * 560;
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, []);

  // Update target progress locally with smoothing
  useEffect(() => {
    currentXProgressRef.current = xProgress;
    setActualDistance(xProgress);
  }, [xProgress, setActualDistance]);

  // Main high Performance rendering loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Reset trails and physics variables if we start over
    if (currentScene === Scene.BEGINNING) {
      orb1TrailRef.current = [];
      orb2TrailRef.current = [];
      particlesRef.current = [];
      pulseRadiusRef.current = 0;
      pulseOpacityRef.current = 0;
      spiralDeltaRef.current = 0;
      o1yRef.current = centerY;
      // Fade backing violin group on start
      if (audioEnabled) {
        ambientAudio.updateStereoSeparation(0);
      }
    }

    let animId: number;
    let lastTime = performance.now();

    // Smooth values for visual fluidity
    let smoothedCameraX = 0;
    let smoothedCameraY = centerY;
    let smoothedZoom = 1.25;

    const render = () => {
      const now = performance.now();
      const dt = (now - lastTime) / 16.666; // Standardize delta time around 60fps
      lastTime = now;

      // Adjust contact cooldown frame decay
      if (contactCooldownRef.current > 0) {
        contactCooldownRef.current -= dt;
      }

      const width = canvas.clientWidth || (canvas.width / (window.devicePixelRatio || 1));
      const height = canvas.clientHeight || (canvas.height / (window.devicePixelRatio || 1));

      // Coordinate dynamics
      const x = currentXProgressRef.current;
      
      let o1x = 0;
      let o1y = centerY;
      let o2x = 0;
      let o2y = centerY;
      let orb2Visible = false;

      // Vertical movement speed check to modulate ambient violin filters live!
      const verticalSpeed = Math.abs(targetWorldYRef.current - lastTargetY.current) / 6.0;
      lastTargetY.current = targetWorldYRef.current;
      const speedPct = Math.min(1.0, verticalSpeed);

      if (audioEnabled) {
        ambientAudio.modulateViolinCore(speedPct);
      }

      // SCENE 1: BEGINNING - Single star following cursor vertically and moving right
      if (x <= 400) {
        o1x = x;
        
        // Glide smoothly to vertical target (cursor height)
        o1yRef.current += (targetWorldYRef.current - o1yRef.current) * 0.05 * dt;
        o1y = o1yRef.current;

        cameraXRef.current = o1x + 100;
        cameraYRef.current = centerY;
        cameraZoomRef.current = 1.35;
      }
      
      // SCENE 2: TOGETHER - Second star orbits awkwardly, periodically intersecting
      else if (x > 400 && x <= 950) {
        orb2Visible = true;
        o1x = x;
        o1yRef.current += (targetWorldYRef.current - o1yRef.current) * 0.05 * dt;
        o1y = o1yRef.current;

        // Irregular orbit formulation around Gold
        // Orbit speed modulated by offset oscillator for organic stutter
        const orbitAngle = now * 0.0019 + Math.sin(now * 0.0008) * 1.8;
        
        // Varying radius mimicking orbital deceleration and contraction
        // Sweeps between near 0 (touch/contact!) and 45 world units
        const orbitRadiusMod = Math.sin(now * 0.0017) + 0.42; 
        const orbitRadius = 40 * Math.max(0, orbitRadiusMod);

        o2x = o1x + orbitRadius * Math.cos(orbitAngle);
        o2y = o1y + orbitRadius * Math.sin(orbitAngle);

        cameraXRef.current = (o1x + o2x) / 2 + 120;
        cameraYRef.current = centerY;
        cameraZoomRef.current = 1.15;

        // Dynamic Interactive Violin chord triggers whenever stars touch in alignment!
        if (audioEnabled && orbitRadius < 4.5 && contactCooldownRef.current <= 0) {
          // Map height (300 to 700) to clean warm pentatonic scale solo bowing
          const heightPercent = 1.0 - Math.max(0, Math.min(1, (o1y - 250) / 500));
          // String pitch: G3 to D5 violin range frequencies
          const stringPitches = [196.00, 220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 587.33];
          const pitchVal = stringPitches[Math.floor(heightPercent * (stringPitches.length - 1))];
          
          // Bow beautiful legato strings
          ambientAudio.playStringLegato('left', pitchVal, 4.0);
          contactCooldownRef.current = 150; // Prevent overlap chatter
        }
      }

      // SCENE 3: CROSSROADS - Approaching the fork
      else if (x > 950 && x <= 1200) {
        orb2Visible = true;
        o1x = x;
        // Slide smoothly back to centerlinecenterY preparing for structural fork
        o1yRef.current += (centerY - o1yRef.current) * 0.045 * dt;
        o1y = o1yRef.current;

        const approachRatio = Math.max(0, 1 - (x - 950) / 250); // goes to 0 at fork
        const orbitAngle = now * 0.0012;
        const orbitRadius = 35 * approachRatio;

        o2x = o1x + orbitRadius * Math.cos(orbitAngle) - 10 * approachRatio;
        o2y = o1y + orbitRadius * Math.sin(orbitAngle);

        cameraXRef.current = 1100 + (x - 950) * 0.3;
        cameraYRef.current = centerY;
        cameraZoomRef.current = 1.0;
      }

      // SCENE 4 & 5: SEPARATION / COSMIC SHOW Zoom-out
      else if (x > 1200) {
        orb2Visible = true;
        const dxBase = x - 1200;

        // Continuous progress on the spiral:
        // We accumulate spiralDeltaRef.current so they never stop moving on the spiral curves!
        // Increment rate is slightly faster: 4.8 units per normalized frame
        spiralDeltaRef.current += 4.8 * dt;
        const dx = dxBase + spiralDeltaRef.current;

        // Elegant double spiral formation from fork
        const radius = dx * 0.72; 
        const theta = dx * 0.0054; // spiral wrap momentum

        o1x = 1200 + radius * Math.cos(theta);
        o1y = centerY - radius * Math.sin(theta);

        o2x = 1200 + radius * Math.cos(theta + Math.PI);
        o2y = centerY - radius * Math.sin(theta + Math.PI);

        const distance = Math.hypot(o1x - o2x, o1y - o2y);

        if (currentScene === Scene.SEPARATION) {
          cameraXRef.current = 1200 + dx * 0.05;
          cameraYRef.current = centerY;
          const targetZoom = Math.max(0.25, 600 / (distance + 480));
          cameraZoomRef.current = targetZoom;

          // Propagate stereo spatial separation
          if (audioEnabled) {
            const normalizedSep = Math.min(1.0, distance / 850);
            ambientAudio.updateStereoSeparation(normalizedSep);

            // Staggered slow automatic sliding violin duet as they drift
            if (contactCooldownRef.current <= 0 && Math.random() < 0.015) {
              const notesLeft = [233.08, 293.66, 349.23, 392.00]; // Bb3, D4, F4, G4 legato roots
              const notesRight = [440.00, 523.25, 587.33, 659.25, 783.99]; // A4, C5, D5, E5, G5 fifths
              
              if (Math.random() > 0.5) {
                ambientAudio.playStringLegato('left', notesLeft[Math.floor(Math.random() * notesLeft.length)], 4.0);
              } else {
                ambientAudio.playStringLegato('right', notesRight[Math.floor(Math.random() * notesRight.length)], 4.5);
              }
              contactCooldownRef.current = 180;
            }
          }
        } else if (currentScene === Scene.COSMIC_REVEAL || currentScene === Scene.EPILOGUE) {
          cameraXRef.current = 1240;
          cameraYRef.current = centerY;
          cameraZoomRef.current = 0.07; // Zoom out to reveal the colossal double-spiral galaxy
          
          if (audioEnabled) {
            ambientAudio.updateStereoSeparation(1.0);
          }
        }
      }

      // Record trails for golden stardust trail
      if (orb1TrailRef.current.length === 0 || 
          Math.hypot(orb1TrailRef.current[orb1TrailRef.current.length-1].x - o1x, orb1TrailRef.current[orb1TrailRef.current.length-1].y - o1y) > 2) {
        orb1TrailRef.current.push({ x: o1x, y: o1y });
        if (orb1TrailRef.current.length > 1200) {
          orb1TrailRef.current.shift();
        }
      }

      if (orb2Visible) {
        if (orb2TrailRef.current.length === 0 || 
            Math.hypot(orb2TrailRef.current[orb2TrailRef.current.length-1].x - o2x, orb2TrailRef.current[orb2TrailRef.current.length-1].y - o2y) > 2) {
          orb2TrailRef.current.push({ x: o2x, y: o2y });
          if (orb2TrailRef.current.length > 1200) {
            orb2TrailRef.current.shift();
          }
        }
      }

      // Lerp camera
      smoothedCameraX += (cameraXRef.current - smoothedCameraX) * 0.075 * dt;
      smoothedCameraY += (cameraYRef.current - smoothedCameraY) * 0.075 * dt;
      smoothedZoom += (cameraZoomRef.current - smoothedZoom) * 0.045 * dt;

      // Clear Frame
      ctx.fillStyle = '#02020a';
      ctx.fillRect(0, 0, width, height);

      // Deep space radial core gradient
      const skyGrad = ctx.createRadialGradient(
        width / 2, height / 2, 50,
        width / 2, height / 2, Math.max(width, height)
      );
      skyGrad.addColorStop(0, '#04041a');
      skyGrad.addColorStop(0.5, '#01020e');
      skyGrad.addColorStop(1, '#000000');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Render cosmic nebula dust in deep zoom situations
      if (smoothedZoom < 0.25) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        
        const nebCenterX = width / 2 + (1240 - smoothedCameraX) * smoothedZoom;
        const nebCenterY = height / 2 + (centerY - smoothedCameraY) * smoothedZoom;
        const nebRadius1 = 1100 * smoothedZoom;
        
        if (nebRadius1 > 4) {
          const goldNebula = ctx.createRadialGradient(
            nebCenterX, nebCenterY, 0,
            nebCenterX, nebCenterY, nebRadius1
          );
          goldNebula.addColorStop(0, 'rgba(255, 185, 30, 0.09)');
          goldNebula.addColorStop(0.5, 'rgba(218, 165, 32, 0.04)');
          goldNebula.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = goldNebula;
          ctx.beginPath();
          ctx.arc(nebCenterX, nebCenterY, nebRadius1, 0, Math.PI * 2);
          ctx.fill();

          const nebRadius2 = 2400 * smoothedZoom;
          const cyanNebula = ctx.createRadialGradient(
            nebCenterX, nebCenterY, nebRadius1 * 0.5,
            nebCenterX, nebCenterY, nebRadius2
          );
          cyanNebula.addColorStop(0, 'rgba(0, 240, 255, 0.06)');
          cyanNebula.addColorStop(0.6, 'rgba(12, 38, 105, 0.03)');
          cyanNebula.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = cyanNebula;
          ctx.beginPath();
          ctx.arc(nebCenterX, nebCenterY, nebRadius2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      const toScreen = (wx: number, wy: number) => {
        return {
          sx: width / 2 + (wx - smoothedCameraX) * smoothedZoom,
          sy: height / 2 + (wy - smoothedCameraY) * smoothedZoom
        };
      };

      // == LAYER A: Viewport-Screen Stars (ALWAYS present uniformly in full aspect ratio) ==
      screenStarsRef.current.forEach(star => {
        const twinkle = Math.sin(now * star.twinkleSpeed + star.twinklePhase);
        const br = Math.max(0.18, (twinkle + 1) / 2);
        
        ctx.fillStyle = star.color;
        ctx.globalAlpha = br * 0.85;
        ctx.beginPath();
        // Plot directly responsive across whole grid
        ctx.arc(star.xPct * width, star.yPct * height, star.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1.0;

      // == LAYER B: Parallax World-space Stars ==
      starsRef.current.forEach(star => {
        const worldX = star.x - (smoothedCameraX * star.parallax);
        const worldY = star.y - ((smoothedCameraY - centerY) * star.parallax);
        const { sx, sy } = toScreen(worldX, worldY);

        if (sx >= 0 && sx <= width && sy >= 0 && sy <= height) {
          const twinkle = Math.sin(now * star.twinkleSpeed + star.twinklePhase);
          const br = Math.max(0.2, (twinkle + 1) / 2);
          
          ctx.fillStyle = star.color;
          ctx.globalAlpha = br;
          ctx.beginPath();
          ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.globalAlpha = 1.0;

      // Draw structural splitting faint line representation
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      if (x > 800) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.lineWidth = Math.max(0.5, 1.4 * smoothedZoom);
        
        // Upper spiral line
        for (let d = 0; d < 1800; d += 25) {
          const r = d * 0.72;
          const th = d * 0.0054;
          const px = 1200 + r * Math.cos(th);
          const py = centerY - r * Math.sin(th);
          const pt = toScreen(px, py);
          if (d === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.stroke();

        // Lower spiral line
        ctx.beginPath();
        for (let d = 0; d < 1800; d += 25) {
          const r = d * 0.72;
          const th = d * 0.0054 + Math.PI;
          const px = 1200 + r * Math.cos(th);
          const py = centerY - r * Math.sin(th);
          const pt = toScreen(px, py);
          if (d === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.stroke();
      }
      ctx.restore();

      // DRAW LUMINOUS STAR TRAILS
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      if (orb1TrailRef.current.length > 2) {
        ctx.beginPath();
        const pStart = toScreen(orb1TrailRef.current[0].x, orb1TrailRef.current[0].y);
        ctx.moveTo(pStart.sx, pStart.sy);
        
        for (let i = 1; i < orb1TrailRef.current.length; i++) {
          const pt = toScreen(orb1TrailRef.current[i].x, orb1TrailRef.current[i].y);
          ctx.lineTo(pt.sx, pt.sy);
        }
        
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.4)';
        ctx.lineWidth = Math.max(1, 2.5 * smoothedZoom);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = Math.max(0.5, 0.8 * smoothedZoom);
        ctx.stroke();
      }

      if (orb2Visible && orb2TrailRef.current.length > 2) {
        ctx.beginPath();
        const pStart = toScreen(orb2TrailRef.current[0].x, orb2TrailRef.current[0].y);
        ctx.moveTo(pStart.sx, pStart.sy);
        
        for (let i = 1; i < orb2TrailRef.current.length; i++) {
          const pt = toScreen(orb2TrailRef.current[i].x, orb2TrailRef.current[i].y);
          ctx.lineTo(pt.sx, pt.sy);
        }
        
        ctx.strokeStyle = 'rgba(0, 255, 255, 0.35)';
        ctx.lineWidth = Math.max(1, 2.5 * smoothedZoom);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = Math.max(0.5, 0.8 * smoothedZoom);
        ctx.stroke();
      }
      ctx.restore();

      // Separate Stretching connection
      if (currentScene === Scene.SEPARATION && orb2Visible) {
        const dist = Math.hypot(o1x - o2x, o1y - o2y);
        const filamentOpacity = Math.max(0, 1.0 - dist / 700);
        
        if (filamentOpacity > 0.02) {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          
          const s1 = toScreen(o1x, o1y);
          const s2 = toScreen(o2x, o2y);
          
          ctx.beginPath();
          ctx.moveTo(s1.sx, s1.sy);
          ctx.lineTo(s2.sx, s2.sy);
          
          ctx.strokeStyle = `rgba(255, 255, 255, ${filamentOpacity * 0.12})`;
          ctx.lineWidth = Math.max(1, 3 * smoothedZoom);
          ctx.stroke();

          const linearGlow = ctx.createLinearGradient(s1.sx, s1.sy, s2.sx, s2.sy);
          linearGlow.addColorStop(0, `rgba(255, 215, 0, ${filamentOpacity * 0.65})`);
          linearGlow.addColorStop(0.5, `rgba(255, 255, 255, ${filamentOpacity * 0.75})`);
          linearGlow.addColorStop(1, `rgba(0, 255, 255, ${filamentOpacity * 0.65})`);
          
          ctx.strokeStyle = linearGlow;
          ctx.lineWidth = Math.max(0.5, 1.5 * smoothedZoom);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Separate Pulse shockwave ring at 1200 fork
      if (x > 1180 && x < 1250) {
        if (pulseRadiusRef.current === 0) {
          pulseRadiusRef.current = 5;
          pulseOpacityRef.current = 0.85;
          if (audioEnabled) {
            ambientAudio.playStringLegato('left', 261.63, 4.0); // G-minor string swell
          }
        }
        
        pulseRadiusRef.current += 3.2 * dt;
        pulseOpacityRef.current -= 0.016 * dt;

        if (pulseOpacityRef.current > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          const forkPt = toScreen(1200, centerY);
          const drawRadius = pulseRadiusRef.current * smoothedZoom;

          ctx.strokeStyle = `rgba(255, 215, 0, ${pulseOpacityRef.current * 0.4})`;
          ctx.lineWidth = Math.max(1, 2.5 * smoothedZoom);
          ctx.beginPath();
          ctx.arc(forkPt.sx, forkPt.sy, drawRadius, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(0, 255, 255, ${pulseOpacityRef.current * 0.3})`;
          ctx.lineWidth = Math.max(0.5, 1.2 * smoothedZoom);
          ctx.beginPath();
          ctx.arc(forkPt.sx, forkPt.sy, drawRadius + 14 * smoothedZoom, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Spawn star sparks particles - persistent beautiful tail flow for BOTH stars
      for (let i = 0; i < 2; i++) {
        // Gold Star trail particles
        particlesRef.current.push({
          x: o1x + (Math.random() - 0.5) * 1.5,
          y: o1y + (Math.random() - 0.5) * 1.5,
          vx: (Math.random() - 0.7) * 0.8,
          vy: (Math.random() - 0.5) * 0.6,
          size: Math.random() * 2.2 + 0.6,
          color: Math.random() > 0.3 ? '#ffd700' : '#ffffff',
          opacity: 0.95,
          life: 0,
          maxLife: Math.random() * 45 + 20
        });

        // Blue Star trail particles
        if (orb2Visible) {
          particlesRef.current.push({
            x: o2x + (Math.random() - 0.5) * 1.5,
            y: o2y + (Math.random() - 0.5) * 1.5,
            vx: (Math.random() - 0.3) * 0.8,
            vy: (Math.random() - 0.5) * 0.6,
            size: Math.random() * 2.2 + 0.6,
            color: Math.random() > 0.3 ? '#00ffff' : '#ffffff',
            opacity: 0.95,
            life: 0,
            maxLife: Math.random() * 45 + 20
          });
        }
      }

      // Draw active sparks
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const survivingParticles: Particle[] = [];

      particlesRef.current.forEach(p => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life += dt;
        p.opacity = 1.0 - (p.life / p.maxLife);

        if (p.life < p.maxLife) {
          survivingParticles.push(p);

          const { sx, sy } = toScreen(p.x, p.y);
          if (sx >= 0 && sx <= width && sy >= 0 && sy <= height) {
            ctx.fillStyle = p.color;
            ctx.globalAlpha = Math.max(0, p.opacity);
            ctx.beginPath();
            ctx.arc(sx, sy, p.size * smoothedZoom, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
      particlesRef.current = survivingParticles;
      ctx.restore();

      // DRAW GOLD ORB 1
      const sO1 = toScreen(o1x, o1y);
      const drawSize1 = Math.max(4.5, 8.5 * smoothedZoom);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      
      const grad1 = ctx.createRadialGradient(sO1.sx, sO1.sy, 1, sO1.sx, sO1.sy, drawSize1 * 3.6);
      grad1.addColorStop(0, 'rgba(255, 215, 0, 0.45)');
      grad1.addColorStop(0.3, 'rgba(255, 215, 0, 0.18)');
      grad1.addColorStop(1, 'rgba(255, 215, 0, 0)');
      
      ctx.fillStyle = grad1;
      ctx.beginPath();
      ctx.arc(sO1.sx, sO1.sy, drawSize1 * 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sO1.sx, sO1.sy, drawSize1 * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // DRAW BLUE ORB 2
      if (orb2Visible) {
        const sO2 = toScreen(o2x, o2y);
        const drawSize2 = Math.max(4.5, 8.5 * smoothedZoom);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        const grad2 = ctx.createRadialGradient(sO2.sx, sO2.sy, 1, sO2.sx, sO2.sy, drawSize2 * 3.6);
        grad2.addColorStop(0, 'rgba(0, 255, 255, 0.45)');
        grad2.addColorStop(0.3, 'rgba(0, 255, 255, 0.18)');
        grad2.addColorStop(1, 'rgba(0, 255, 255, 0)');

        ctx.fillStyle = grad2;
        ctx.beginPath();
        ctx.arc(sO2.sx, sO2.sy, drawSize2 * 3.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sO2.sx, sO2.sy, drawSize2 * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [currentScene, audioEnabled, centerY]);

  // Handle canvas resize cleanly
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <canvas 
      ref={canvasRef} 
      className="absolute top-0 left-0 w-full h-full block z-0 cursor-default"
      style={{ touchAction: 'none' }}
    />
  );
};
