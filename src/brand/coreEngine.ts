// @ts-nocheck
// Canvas engine for the HEQ Run core, carried over from the brand studio file
// (brand-studio/core-and-logo.html). Each orb owns its own state.

export type CoreMode = 'idle' | 'thinking' | 'generating' | 'listening' | 'success' | 'static';

    const palettes = {
      astrowave: {
        leftCrest: '#D8B4FE',
        midLeft: '#7C3AED',
        centerFront: '#2563EB',
        rightWing: '#1E1B4B',
        rimGlow: '#6366F1',
        eyeColor: '#FFFFFF',
        eyeGlow: 'rgba(168, 85, 247, 0.7)',
        particle: '#C084FC'
      },
      neonviolet: {
        leftCrest: '#F5D0FE',
        midLeft: '#C026D3',
        centerFront: '#7E22CE',
        rightWing: '#2E1065',
        rimGlow: '#D946EF',
        eyeColor: '#FFFFFF',
        eyeGlow: 'rgba(232, 121, 249, 0.85)',
        particle: '#F0ABFC'
      },
      cybercyan: {
        leftCrest: '#A5F3FC',
        midLeft: '#0284C7',
        centerFront: '#2563EB',
        rightWing: '#0F172A',
        rimGlow: '#38BDF8',
        eyeColor: '#FFFFFF',
        eyeGlow: 'rgba(56, 189, 248, 0.85)',
        particle: '#7DD3FC'
      },
      monowhite: {
        leftCrest: '#FFFFFF',
        midLeft: '#CBD5E1',
        centerFront: '#94A3B8',
        rightWing: '#1E293B',
        rimGlow: '#E2E8F0',
        eyeColor: '#FFFFFF',
        eyeGlow: 'rgba(255, 255, 255, 0.6)',
        particle: '#FFFFFF'
      }
    };

export const createCore = () => {
  const coreState = {
    mode: 'idle' as CoreMode,
    palette: 'astrowave',
    tiltDeg: -15,
    speed: 1.0,
    waveAmpScale: 1.0,
    eyeScale: 1.0,
    showVisorSlash: true,
    mouseX: 0,
    mouseY: 0,
    blinkProgress: 0,
    eyesClosed: false,
    nextBlinkTime: 2.5,
    particles: Array.from({ length: 24 }, (_, i) => ({
      phase: (i / 24) * Math.PI * 2,
      radiusOffset: (Math.random() - 0.5) * 34,
      size: Math.random() * 3.5 + 1.5,
      speedOffset: Math.random() * 0.4 + 0.8,
    })),
  };

    function renderAICoreFrame(ctx, width, height, timeSec) {
      ctx.save();
      ctx.clearRect(0, 0, width, height);

      const scale = width / 1024;
      ctx.scale(scale, scale);

      const pal = palettes[coreState.palette];
      const isStatic = coreState.mode === 'static';
      const t = isStatic ? 1.45 : timeSec * coreState.speed;

      // Compute Floating & State Motion Offsets
      let floatY = 0;
      let floatX = 0;
      let sphereScale = 0.88;
      let dynamicTiltDeg = coreState.tiltDeg;

      if (coreState.mode === 'idle') {
        floatY = Math.sin(t * 2.0) * 14;
        dynamicTiltDeg += Math.sin(t * 1.2) * 2.2;
      } else if (coreState.mode === 'thinking') {
        floatY = Math.sin(t * 3.5) * 8;
        floatX = Math.cos(t * 2.2) * 6;
        dynamicTiltDeg += Math.sin(t * 3.0) * 3.5;
      } else if (coreState.mode === 'generating') {
        floatY = Math.sin(t * 6.0) * 6;
        sphereScale *= 1 + Math.sin(t * 8.0) * 0.025;
      } else if (coreState.mode === 'listening') {
        floatY = Math.sin(t * 2.5) * 10;
      } else if (coreState.mode === 'success') {
        floatY = -Math.abs(Math.sin(t * 3.2)) * 22;
        sphereScale *= 1 + Math.sin(t * 6.4) * 0.03;
      }

      ctx.translate(512 + floatX, 512 + floatY);
      ctx.scale(sphereScale, sphereScale);

      const tiltRad = (dynamicTiltDeg * Math.PI) / 180;
      const sphereRadius = 265;

      // Ambient Back Glow Behind Sphere
      const backGlow = ctx.createRadialGradient(0, 20, sphereRadius * 0.3, 0, 20, sphereRadius * 1.85);
      backGlow.addColorStop(0, pal.eyeGlow);
      backGlow.addColorStop(0.45, 'rgba(59, 130, 246, 0.18)');
      backGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = backGlow;
      ctx.beginPath();
      ctx.arc(0, 0, sphereRadius * 1.85, 0, Math.PI * 2);
      ctx.fill();

      // -----------------------------------------------------------------------
      // LAYER A: BACK HALF OF THE 3D SINUSOIDAL ORBITAL WAVE (Image 3 style)
      // -----------------------------------------------------------------------
      ctx.save();
      ctx.rotate(tiltRad);
      drawOrbitalWaveHalf(ctx, sphereRadius, t, pal, 'back');
      ctx.restore();

      // -----------------------------------------------------------------------
      // LAYER B: 3D MATTE BLACK SPHERE WITH SOFT TOP HIGHLIGHT & RIM LIGHT
      // -----------------------------------------------------------------------
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, sphereRadius, 0, Math.PI * 2);
      ctx.closePath();

      // Matte Charcoal-to-Jet-Black Radial Shading (Matches Image 3 sphere)
      const sphereGrad = ctx.createRadialGradient(
        -sphereRadius * 0.22,
        -sphereRadius * 0.38,
        sphereRadius * 0.05,
        0,
        sphereRadius * 0.1,
        sphereRadius * 1.05
      );
      sphereGrad.addColorStop(0, '#464850');
      sphereGrad.addColorStop(0.32, '#22242A');
      sphereGrad.addColorStop(0.72, '#0A0B0E');
      sphereGrad.addColorStop(1, '#030406');
      ctx.fillStyle = sphereGrad;
      ctx.fill();

      // Subtle Rim Reflection Along Bottom-Left & Right from the Wave Ribbon
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.28)';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();

      // -----------------------------------------------------------------------
      // LAYER C: CYBERNETIC DIAGONAL SLASH CUT & EXPRESSIVE EYES (Image 2 Fusion)
      // -----------------------------------------------------------------------
      ctx.save();
      ctx.rotate(tiltRad);

      // Compute Eye Look Offset based on Mode + Mouse Interaction
      let lookX = coreState.mouseX * 26;
      let lookY = coreState.mouseY * 14;

      if (coreState.mode === 'thinking') {
        // Scanning lines of code left to right rapidly
        lookX = Math.sin(t * 4.8) * 38;
        lookY = Math.cos(t * 2.4) * 8;
      } else if (coreState.mode === 'generating') {
        lookX = Math.sin(t * 9.0) * 8;
        lookY = -6;
      }

      const eyeY = -42;
      const leftEyeX = -62 + lookX * 0.65;
      const rightEyeX = 68 + lookX * 0.65;
      const baseEyeR = 27 * coreState.eyeScale;

      // 1. Draw Sharp Diagonal Negative-Space Visor Slash (Inspired by Image 2)
      if (coreState.showVisorSlash) {
        ctx.save();
        // Left sharp wedge cut into the sphere towards the left eye
        const slashGrad = ctx.createLinearGradient(-sphereRadius * 1.08, eyeY, sphereRadius * 1.08, eyeY);
        slashGrad.addColorStop(0, 'rgba(192, 132, 252, 0.92)');
        slashGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.95)');
        slashGrad.addColorStop(0.5, 'rgba(59, 130, 246, 0.35)');
        slashGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.95)');
        slashGrad.addColorStop(1, 'rgba(147, 51, 234, 0.92)');

        ctx.fillStyle = slashGrad;
        ctx.shadowColor = pal.eyeGlow;
        ctx.shadowBlur = 18;

        // Left Wing Slash Wedge (From left rim into left eye)
        ctx.beginPath();
        ctx.moveTo(-sphereRadius * 1.06, eyeY + 26);
        ctx.lineTo(leftEyeX - baseEyeR * 0.4, eyeY - 4);
        ctx.lineTo(leftEyeX - baseEyeR * 0.4, eyeY + 8);
        ctx.lineTo(-sphereRadius * 1.02, eyeY + 52);
        ctx.closePath();
        ctx.fill();

        // Right Wing Slash Extension (From right eye out to right rim tip)
        ctx.beginPath();
        ctx.moveTo(rightEyeX + baseEyeR * 0.4, eyeY - 5);
        ctx.lineTo(sphereRadius * 1.09, eyeY - 12);
        ctx.quadraticCurveTo(sphereRadius * 1.15, eyeY + 4, sphereRadius * 1.02, eyeY + 18);
        ctx.lineTo(rightEyeX + baseEyeR * 0.4, eyeY + 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 2. Draw the Two Circular Eyes
      drawCyberEye(ctx, leftEyeX, eyeY + lookY * 0.5, baseEyeR, t, pal);
      drawCyberEye(ctx, rightEyeX, eyeY + lookY * 0.5, baseEyeR, t, pal);

      ctx.restore();

      // -----------------------------------------------------------------------
      // LAYER D: FRONT HALF OF THE 3D SINUSOIDAL ORBITAL WAVE + PARTICLES
      // -----------------------------------------------------------------------
      ctx.save();
      ctx.rotate(tiltRad);
      drawOrbitalWaveHalf(ctx, sphereRadius, t, pal, 'front');
      drawOrbitalParticles(ctx, sphereRadius, t, pal);
      ctx.restore();

      ctx.restore();
    }

    // Draws either the back or front segment of the sculptural 3D Astrowave ribbon
    function drawOrbitalWaveHalf(ctx, sphereRadius, t, pal, pass) {
      const amp = 68 * coreState.waveAmpScale;
      const ribbonThickness = 64 * coreState.waveAmpScale;
      const orbitW = sphereRadius * 1.62;
      const orbitTiltH = 78 * coreState.waveAmpScale;

      // Wave frequency & phase modulation per state
      let wavePhase = t * 2.4;
      let extraFreq = 1.0;
      if (coreState.mode === 'generating') {
        wavePhase = t * 6.2;
        extraFreq = 1.8;
      } else if (coreState.mode === 'listening') {
        wavePhase = t * 4.0;
        extraFreq = 2.6;
      } else if (coreState.mode === 'static') {
        wavePhase = 0.85;
      }

      const steps = 90;
      const startAngle = pass === 'back' ? Math.PI : 0;
      const endAngle = pass === 'back' ? Math.PI * 2 : Math.PI;

      const upperPoints = [];
      const lowerPoints = [];

      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const theta = startAngle + u * (endAngle - startAngle);

        const x = Math.cos(theta) * orbitW;
        // S-curve wave undulation matching Astrowaves reference
        const waveS = Math.sin(theta * 2 * extraFreq - wavePhase) * amp * 0.55
                    + Math.cos(theta - 0.6) * amp * 0.45;

        const baseY = Math.sin(theta) * orbitTiltH + waveS + 28;

        // Perspective taper: thicker on outer wings and front center
        const depthFactor = pass === 'front'
          ? 0.85 + Math.sin(u * Math.PI) * 0.45
          : 0.48 + (1 - Math.sin(u * Math.PI)) * 0.35;

        const halfThick = (ribbonThickness * depthFactor) * 0.5;

        upperPoints.push({ x, y: baseY - halfThick });
        lowerPoints.push({ x, y: baseY + halfThick });
      }

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(upperPoints[0].x, upperPoints[0].y);
      for (let i = 1; i < upperPoints.length; i++) {
        ctx.lineTo(upperPoints[i].x, upperPoints[i].y);
      }
      for (let i = lowerPoints.length - 1; i >= 0; i--) {
        ctx.lineTo(lowerPoints[i].x, lowerPoints[i].y);
      }
      ctx.closePath();

      // Rich Multi-Stop Gradient Matching Image 3 (Lavender Left -> Electric Blue Front -> Deep Indigo Right)
      const grad = ctx.createLinearGradient(-orbitW, -40, orbitW, 80);
      if (pass === 'back') {
        grad.addColorStop(0, pal.leftCrest);
        grad.addColorStop(0.5, pal.midLeft);
        grad.addColorStop(1, pal.rightWing);
        ctx.globalAlpha = 0.88;
      } else {
        grad.addColorStop(0, pal.leftCrest);
        grad.addColorStop(0.26, pal.midLeft);
        grad.addColorStop(0.56, pal.centerFront);
        grad.addColorStop(0.85, '#1E1B4B');
        grad.addColorStop(1, pal.rightWing);
        ctx.shadowColor = pal.rimGlow;
        ctx.shadowBlur = coreState.mode === 'generating' ? 38 : 24;
      }

      ctx.fillStyle = grad;
      ctx.fill();

      // Luminous Specular Crest Highlight Line along Upper Ribbon Edge (Front Pass)
      if (pass === 'front') {
        ctx.beginPath();
        ctx.moveTo(upperPoints[4].x, upperPoints[4].y);
        for (let i = 5; i < upperPoints.length - 4; i++) {
          ctx.lineTo(upperPoints[i].x, upperPoints[i].y);
        }
        const crestGrad = ctx.createLinearGradient(-orbitW * 0.8, 0, orbitW * 0.8, 0);
        crestGrad.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
        crestGrad.addColorStop(0.5, 'rgba(147, 197, 253, 0.95)');
        crestGrad.addColorStop(1, 'rgba(168, 85, 247, 0.15)');
        ctx.strokeStyle = crestGrad;
        ctx.lineWidth = 3.5;
        ctx.stroke();
      }

      ctx.restore();
    }

    // Draws the expressive circular cybernetic eyes
    function drawCyberEye(ctx, cx, cy, radius, t, pal) {
      ctx.save();
      ctx.translate(cx, cy);

      // Compute vertical eye openness (Blink or Expression)
      let scaleY = 1.0 - coreState.blinkProgress * 0.92;
      let scaleX = 1.0 + coreState.blinkProgress * 0.15;

      if (coreState.mode === 'generating') {
        const pulse = 1 + Math.sin(t * 10) * 0.08;
        scaleX *= pulse;
        scaleY *= pulse;
      } else if (coreState.mode === 'listening') {
        scaleY *= 1 + Math.abs(Math.sin(t * 7)) * 0.22;
      }

      ctx.scale(scaleX, scaleY);

      ctx.shadowColor = pal.eyeGlow;
      ctx.shadowBlur = 22;
      ctx.fillStyle = pal.eyeColor;

      if (coreState.mode === 'success') {
        // Happy upward arc expression (^ ^)
        ctx.strokeStyle = pal.eyeColor;
        ctx.lineWidth = radius * 0.48;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, radius * 0.25, radius * 0.78, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else {
        // Crisp circular eye dot (Matches Image 2)
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // Draws glowing neural energy particles flowing along the orbital wave
    function drawOrbitalParticles(ctx, sphereRadius, t, pal) {
      if (coreState.mode === 'static') return;
      const orbitW = sphereRadius * 1.58;
      const speedMult = coreState.mode === 'generating' ? 2.6 : coreState.mode === 'thinking' ? 1.8 : 0.9;

      ctx.save();
      coreState.particles.forEach((p, idx) => {
        const angle = (p.phase + t * speedMult * p.speedOffset) % (Math.PI * 2);
        // Only draw particles on the front hemisphere or outer wings
        if (Math.sin(angle) < -0.25 && Math.abs(Math.cos(angle)) < 0.75) return;

        const x = Math.cos(angle) * orbitW;
        const y = Math.sin(angle) * 75 + p.radiusOffset + 24;

        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : pal.particle;
        ctx.shadowColor = pal.particle;
        ctx.shadowBlur = 12;
        ctx.globalAlpha = 0.75;
        ctx.fill();
      });
      ctx.restore();
    }

  const updateBlink = (timeSec: number) => {
    if (coreState.eyesClosed) {
      coreState.blinkProgress = Math.min(coreState.blinkProgress + 0.14, 1);
    } else if (coreState.mode === 'static' || coreState.mode === 'success') {
      coreState.blinkProgress = 0;
    } else if (timeSec > coreState.nextBlinkTime) {
      const elapsed = timeSec - coreState.nextBlinkTime;
      const duration = 0.18;
      if (elapsed < duration) {
        coreState.blinkProgress = Math.sin((elapsed / duration) * Math.PI);
      } else {
        coreState.blinkProgress = 0;
        coreState.nextBlinkTime = timeSec + 2.4 + Math.random() * 2.5;
      }
    }
  };

  return { state: coreState, updateBlink, render: renderAICoreFrame };
};
