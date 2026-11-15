// @ts-nocheck
// Canvas engine for the credit coin and plan badges, carried over from the brand
// studio file (brand-studio/credits-and-plans.html).

export type CreditState = 'idle' | 'recharge' | 'spend' | 'low';
export type PlanTier = 'free' | 'plus' | 'pro' | 'ultra';

    const creditConfig = {
      model: 'coin',           // 'coin' | 'crystal' | 'stack'
      state: 'idle',           // 'idle' | 'recharge' | 'spend' | 'low'
      theme: 'royalpurple',    // 'royalpurple' | 'cyberGold' | 'electricCyan' | 'emeraldSurge'
      extrusionDepth: 28,
      speed: 1.0,
      showSquircle: false,
      userRotY: 0,
      userRotX: 0,
      balance: 2500,
      burstTimer: 0
    };

    const planStudioConfig = {
      showSquircleBase: true,
      animate: true
    };

    const creditThemes = {
      royalpurple: {
        faceLight: '#F3E8FF',
        faceMid: '#9333EA',
        faceDark: '#1E1035',
        rimMetallic: '#C084FC',
        rimShadow: '#3B0764',
        orbitStart: '#F0ABFC',
        orbitMid: '#7C3AED',
        orbitEnd: '#2563EB',
        glow: 'rgba(168, 85, 247, 0.78)',
        particle: '#E879F9'
      },
      cyberGold: {
        faceLight: '#FEF3C7',
        faceMid: '#F59E0B',
        faceDark: '#291506',
        rimMetallic: '#FBBF24',
        rimShadow: '#78350F',
        orbitStart: '#FDE68A',
        orbitMid: '#F59E0B',
        orbitEnd: '#9333EA',
        glow: 'rgba(245, 158, 11, 0.78)',
        particle: '#FDE047'
      },
      electricCyan: {
        faceLight: '#E0F2FE',
        faceMid: '#0284C7',
        faceDark: '#081C30',
        rimMetallic: '#38BDF8',
        rimShadow: '#0C4A6E',
        orbitStart: '#A5F3FC',
        orbitMid: '#0284C7',
        orbitEnd: '#4F46E5',
        glow: 'rgba(56, 189, 248, 0.78)',
        particle: '#67E8F9'
      },
      'emerald Surge': {
        faceLight: '#D1FAE5',
        faceMid: '#10B981',
        faceDark: '#052018',
        rimMetallic: '#34D399',
        rimShadow: '#064E3B',
        orbitStart: '#A7F3D0',
        orbitMid: '#10B981',
        orbitEnd: '#0284C7',
        glow: 'rgba(16, 185, 129, 0.78)',
        particle: '#6EE7B7'
      }
    };

    const planTierConfigs = {
      free: {
        name: 'Spark Free',
        squircleTop: '#1E293B',
        squircleBottom: '#0F172A',
        underGlow: 'rgba(148, 163, 184, 0.55)',
        borderLight: '#E2E8F0',
        coreColor1: '#94A3B8',
        coreColor2: '#334155',
        orbit1: '#E2E8F0',
        orbit2: '#38BDF8',
        hExtrude: '#475569',
        ringCount: 1,
        particles: 8
      },
      plus: {
        name: 'Runner Plus',
        squircleTop: '#0C2D48',
        squircleBottom: '#071930',
        underGlow: 'rgba(56, 189, 248, 0.78)',
        borderLight: '#7DD3FC',
        coreColor1: '#38BDF8',
        coreColor2: '#1D4ED8',
        orbit1: '#A5F3FC',
        orbit2: '#2563EB',
        hExtrude: '#0284C7',
        ringCount: 2,
        particles: 16
      },
      pro: {
        name: 'Architect Pro',
        squircleTop: '#261046',
        squircleBottom: '#4C1D95',
        underGlow: 'rgba(192, 132, 252, 0.92)',
        borderLight: '#F0ABFC',
        coreColor1: '#C084FC',
        coreColor2: '#6D28D9',
        orbit1: '#F5D0FE',
        orbit2: '#7C3AED',
        hExtrude: '#9333EA',
        ringCount: 3,
        particles: 24
      },
      ultra: {
        name: 'Sovereign Ultra',
        squircleTop: '#31152B',
        squircleBottom: '#581C87',
        underGlow: 'rgba(251, 191, 36, 0.92)',
        borderLight: '#FDE68A',
        coreColor1: '#FBBF24',
        coreColor2: '#9333EA',
        orbit1: '#FEF08A',
        orbit2: '#C026D3',
        hExtrude: '#D97706',
        ringCount: 4,
        particles: 34
      }
    };

    // Floating 3D Particles Pool
    const particles3D = Array.from({ length: 36 }, (_, i) => ({
      angle: (i / 36) * Math.PI * 2,
      yOffset: (Math.random() - 0.5) * 160,
      radiusMult: 0.75 + Math.random() * 0.55,
      size: 2.2 + Math.random() * 3.8,
      speed: 0.7 + Math.random() * 0.8
    }));

    // =========================================================================
    // 2. SIGNATURE "HEQ RUN" VOLUMETRIC 3D SLANTED "H" RENDERER
    // =========================================================================
    let cachedWhiteHCanvas = null;
    let cachedExtrudeHCanvasMap = {};

    function getStampedHBuffer(colorKey) {
      if (cachedExtrudeHCanvasMap[colorKey]) return cachedExtrudeHCanvasMap[colorKey];

      const buf = document.createElement('canvas');
      buf.width = 500;
      buf.height = 500;
      const bctx = buf.getContext('2d');
      bctx.translate(250, 250);

      // Forward italic slant + subtle upward rise matching reference Image 4 & 5
      bctx.transform(1, Math.tan((-7 * Math.PI) / 180), Math.tan((-12 * Math.PI) / 180), 1, 0, 0);

      const halfW = 112;
      const halfH = 148;
      const splitHalf = 8.5;
      const capsuleR = 17.5;
      const notchDepth = 8.5;

      bctx.fillStyle = colorKey;

      // Left Pillar
      bctx.beginPath();
      bctx.moveTo(-halfW, -halfH);
      bctx.lineTo(-splitHalf, -halfH);
      bctx.lineTo(-splitHalf, halfH);
      bctx.lineTo(-halfW, halfH);
      bctx.lineTo(-halfW, halfH - 28);
      bctx.quadraticCurveTo(-halfW + notchDepth, halfH - 40, -halfW, halfH - 52);
      bctx.lineTo(-halfW, -halfH + 52);
      bctx.quadraticCurveTo(-halfW + notchDepth, -halfH + 40, -halfW, -halfH + 28);
      bctx.closePath();
      bctx.fill();

      // Right Pillar
      bctx.beginPath();
      bctx.moveTo(splitHalf, -halfH);
      bctx.lineTo(halfW, -halfH);
      bctx.lineTo(halfW, -halfH + 28);
      bctx.quadraticCurveTo(halfW - notchDepth, -halfH + 40, halfW, -halfH + 52);
      bctx.lineTo(halfW, halfH - 52);
      bctx.quadraticCurveTo(halfW - notchDepth, halfH - 40, halfW, halfH - 28);
      bctx.lineTo(halfW, halfH);
      bctx.lineTo(splitHalf, halfH);
      bctx.closePath();
      bctx.fill();

      // Bridge
      bctx.fillRect(-halfW + 8, -30, (halfW - 8) * 2, 62);

      // Carve Out Internal Pill Cutouts & Velocity Wave Channel
      bctx.globalCompositeOperation = 'destination-out';
      bctx.beginPath();
      bctx.roundRect(-capsuleR, -90, capsuleR * 2, 64, capsuleR);
      bctx.fill();

      bctx.beginPath();
      bctx.roundRect(-capsuleR, 28, capsuleR * 2, 68, capsuleR);
      bctx.fill();

      const wLen = 215;
      bctx.beginPath();
      bctx.moveTo(-wLen, 68);
      bctx.bezierCurveTo(-68, 15, 48, -20, 116, -3);
      bctx.bezierCurveTo(138, 3, 140, 26, 118, 40);
      bctx.bezierCurveTo(116, 16, 45, -2, -wLen, 82);
      bctx.closePath();
      bctx.fill();

      // Draw Sweeping Velocity Blade
      bctx.globalCompositeOperation = 'source-over';
      bctx.fillStyle = colorKey;
      bctx.beginPath();
      bctx.moveTo(-wLen * 1.05, 64);
      bctx.bezierCurveTo(-84, 6, 48, -36, 124, -12);
      bctx.bezierCurveTo(148, -3, 150, 28, 124, 42);
      bctx.bezierCurveTo(132, 16, 112, -2, 64, -3);
      bctx.bezierCurveTo(-8, -4, -95, 32, -wLen * 1.05, 64);
      bctx.closePath();
      bctx.fill();

      // Upper & Lower Speed Streamers
      bctx.beginPath();
      bctx.moveTo(-wLen * 0.78, 32);
      bctx.quadraticCurveTo(-84, -6, -18, -16);
      bctx.quadraticCurveTo(-80, 4, -wLen * 0.78, 32);
      bctx.closePath();
      bctx.fill();

      cachedExtrudeHCanvasMap[colorKey] = buf;
      return buf;
    }

    // Draws a true 3D extruded "H" mark with perspective horizontal scaling
    function drawVolumetric3DH(ctx, cx, cy, size, rotYRad, extrudeColor, faceColor = '#FFFFFF') {
      const cosY = Math.cos(rotYRad);
      const sinY = Math.sin(rotYRad);
      const scaleFactor = size / 360;

      const extrudeImg = getStampedHBuffer(extrudeColor);
      const faceImg = getStampedHBuffer(faceColor);

      ctx.save();
      ctx.translate(cx, cy);

      // Draw stacked 3D depth layers along the Z-axis
      const depthLayers = 10;
      const maxDepthOffset = sinY * 18 * scaleFactor;

      for (let i = depthLayers; i >= 1; i--) {
        const layerOffsetX = (i / depthLayers) * maxDepthOffset;
        const layerOffsetY = (i / depthLayers) * 7 * scaleFactor;
        ctx.save();
        ctx.translate(layerOffsetX, layerOffsetY);
        ctx.scale(Math.max(0.18, Math.abs(cosY)) * scaleFactor, scaleFactor);
        ctx.drawImage(extrudeImg, -250, -250);
        ctx.restore();
      }

      // Front Bright Face with Glow
      ctx.save();
      ctx.scale(Math.max(0.18, Math.abs(cosY)) * scaleFactor, scaleFactor);
      ctx.shadowColor = extrudeColor;
      ctx.shadowBlur = 24;
      ctx.drawImage(faceImg, -250, -250);
      ctx.restore();

      ctx.restore();
    }

    // =========================================================================
    // 3. TAB 1 RENDERER: 3D ANIMATED CREDIT / TOKEN BALANCE ICON
    // =========================================================================
    function render3DCreditAsset(ctx, w, h, timeSec, isMiniNavbar = false) {
      ctx.save();
      ctx.clearRect(0, 0, w, h);

      const scale = w / 1024;
      ctx.scale(scale, scale);

      // Pick active theme (or override during Recharge / Spend / Low states)
      let pal = creditThemes[creditConfig.theme] || creditThemes.royalpurple;
      if (creditConfig.state === 'recharge') {
        pal = creditThemes['emerald Surge'];
      } else if (creditConfig.state === 'spend') {
        pal = creditThemes.electricCyan;
      } else if (creditConfig.state === 'low') {
        pal = {
          faceLight: '#FEF3C7',
          faceMid: '#EF4444',
          faceDark: '#2A0808',
          rimMetallic: '#F97316',
          rimShadow: '#7F1D1D',
          orbitStart: '#FDE047',
          orbitMid: '#EF4444',
          orbitEnd: '#991B1B',
          glow: 'rgba(239, 68, 68, 0.85)',
          particle: '#FCA5A5'
        };
      }

      // Optional 3D Squircle Base behind Credit Icon
      if (creditConfig.showSquircle && !isMiniNavbar) {
        draw3DSquircleStage(ctx, 1024, 1024, '#1F1137', '#3B0764', pal.glow, '#E9D5FF');
      }

      // Speed & State Kinematics
      let speedMult = creditConfig.speed;
      if (creditConfig.state === 'recharge') speedMult *= 2.8;
      if (creditConfig.state === 'spend') speedMult *= 2.1;

      const t = timeSec * speedMult;
      const floatY = Math.sin(t * 2.2) * (creditConfig.state === 'low' ? 6 : 16);
      const wobbleZ = creditConfig.state === 'low'
        ? Math.sin(timeSec * 18) * 0.09
        : Math.sin(t * 1.4) * 0.04;

      ctx.translate(512, 512 + floatY);
      ctx.rotate(wobbleZ);

      // Ambient Volumetric Backlight
      const amb = ctx.createRadialGradient(0, 0, 40, 0, 0, 430);
      amb.addColorStop(0, pal.glow);
      amb.addColorStop(0.55, 'rgba(59, 130, 246, 0.12)');
      amb.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = amb;
      ctx.beginPath();
      ctx.arc(0, 0, 430, 0, Math.PI * 2);
      ctx.fill();

      // Recharge / Spend Shockwave Pulse Rings
      if (creditConfig.state === 'recharge' || creditConfig.state === 'spend') {
        const pulseProgress = (timeSec * 1.6) % 1;
        const ringR = 180 + pulseProgress * 260;
        ctx.save();
        ctx.strokeStyle = pal.orbitStart;
        ctx.globalAlpha = (1 - pulseProgress) * 0.75;
        ctx.lineWidth = (1 - pulseProgress) * 10;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Dispatch to Selected 3D Model
      const rotY = t * 1.35 + creditConfig.userRotY;
      if (creditConfig.model === 'coin') {
        draw3DQuantumCoinModel(ctx, rotY, t, pal);
      } else if (creditConfig.model === 'crystal') {
        draw3DEnergyCrystalModel(ctx, rotY, t, pal);
      } else {
        draw3DTokenStackModel(ctx, rotY, t, pal);
      }

      // Foreground 3D Rising / Orbiting Energy Particles
      draw3DCreditParticles(ctx, t, pal);

      ctx.restore();
    }

    // MODEL 1: True Volumetric 3D Quantum Coin with Milled Metallic Edge & Orbital Ring
    function draw3DQuantumCoinModel(ctx, rotY, t, pal) {
      const coinRadius = 235;
      const thickness = creditConfig.extrusionDepth * 1.45;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const absCos = Math.max(0.14, Math.abs(cosY));

      // 1. Back Half of 3D Orbital Energy Wave
      ctx.save();
      ctx.rotate(-0.28);
      draw3DOrbitalEnergyRibbon(ctx, 355, 76, t * 2.2, pal, 'back');
      ctx.restore();

      // 2. 3D Extruded Milled Coin Cylinder Rim (Thickness Stack)
      const rimSteps = 28;
      const halfThick = thickness * 0.5;
      const edgeDir = sinY >= 0 ? 1 : -1;

      for (let i = rimSteps; i >= 0; i--) {
        const zFrac = (i / rimSteps) * 2 - 1; // -1 to +1
        const offsetX = zFrac * sinY * halfThick;

        ctx.save();
        ctx.translate(offsetX, 0);
        ctx.scale(absCos, 1);

        ctx.beginPath();
        ctx.arc(0, 0, coinRadius, 0, Math.PI * 2);

        // Alternating milled metallic ridges along the coin rim
        if (i % 3 === 0) {
          ctx.fillStyle = pal.rimMetallic;
        } else {
          ctx.fillStyle = pal.rimShadow;
        }
        ctx.fill();
        ctx.restore();
      }

      // 3. Front Coin Face (Dark Glassmorphic Core + Glowing Neon Inner Ring + Bevel)
      const frontOffsetX = -sinY * halfThick * edgeDir * 0.85;
      ctx.save();
      ctx.translate(frontOffsetX, 0);
      ctx.scale(absCos, 1);

      // Outer Metallic Bevel Ring
      const outerGrad = ctx.createLinearGradient(-coinRadius, -coinRadius, coinRadius, coinRadius);
      outerGrad.addColorStop(0, pal.faceLight);
      outerGrad.addColorStop(0.35, pal.faceMid);
      outerGrad.addColorStop(0.75, pal.rimShadow);
      outerGrad.addColorStop(1, pal.rimMetallic);

      ctx.beginPath();
      ctx.arc(0, 0, coinRadius, 0, Math.PI * 2);
      ctx.fillStyle = outerGrad;
      ctx.fill();

      // Inner Dark Glass Core Recessed Dish
      const dishGrad = ctx.createRadialGradient(-40, -50, 15, 0, 0, coinRadius * 0.84);
      dishGrad.addColorStop(0, '#2A184A');
      dishGrad.addColorStop(0.55, pal.faceDark);
      dishGrad.addColorStop(1, '#04050B');

      ctx.beginPath();
      ctx.arc(0, 0, coinRadius * 0.84, 0, Math.PI * 2);
      ctx.fillStyle = dishGrad;
      ctx.fill();

      // Glowing Neon Energy Circuit Ring Inside Coin
      ctx.strokeStyle = pal.orbitStart;
      ctx.lineWidth = 5;
      ctx.shadowColor = pal.glow;
      ctx.shadowBlur = 20;
      ctx.setLineDash([28, 14]);
      ctx.lineDashOffset = -t * 45;
      ctx.beginPath();
      ctx.arc(0, 0, coinRadius * 0.74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Specular Glass Sheen Sweep Across Face
      const sheenX = Math.sin(t * 1.5) * coinRadius * 0.6;
      const sheenGrad = ctx.createLinearGradient(sheenX - 80, -coinRadius, sheenX + 80, coinRadius);
      sheenGrad.addColorStop(0, 'rgba(255,255,255,0)');
      sheenGrad.addColorStop(0.5, 'rgba(255,255,255,0.22)');
      sheenGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheenGrad;
      ctx.beginPath();
      ctx.arc(0, 0, coinRadius * 0.84, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // 4. Volumetric 3D Slanted "H" Embossed in Center of Coin
      drawVolumetric3DH(ctx, frontOffsetX * 1.05, 0, 225, rotY, pal.faceMid, '#FFFFFF');

      // 5. Front Half of 3D Orbital Energy Wave
      ctx.save();
      ctx.rotate(-0.28);
      draw3DOrbitalEnergyRibbon(ctx, 355, 76, t * 2.2, pal, 'front');
      ctx.restore();
    }

    // MODEL 2: 3D Floating Octahedron Energy Crystal with Internal Glowing H Core
    function draw3DEnergyCrystalModel(ctx, rotY, t, pal) {
      ctx.save();
      ctx.rotate(-0.22);
      draw3DOrbitalEnergyRibbon(ctx, 360, 70, t * 2.4, pal, 'back');
      ctx.restore();

      // 3D Rotating Octahedron / Diamond Vertices
      const topY = -270;
      const botY = 270;
      const midR = 210;
      const angles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].map(a => a + rotY);

      const ringPts = angles.map(a => ({
        x: Math.cos(a) * midR,
        y: Math.sin(a) * 48,
        z: Math.sin(a)
      }));

      // Sort faces by depth
      for (let i = 0; i < 4; i++) {
        const p1 = ringPts[i];
        const p2 = ringPts[(i + 1) % 4];
        const avgZ = (p1.z + p2.z) * 0.5;

        // Draw back faces first, then core H, then front translucent facets
        if (avgZ < 0) {
          drawCrystalFacet(ctx, { x: 0, y: topY }, p1, p2, pal.faceDark, pal.rimMetallic, 0.72);
          drawCrystalFacet(ctx, { x: 0, y: botY }, p1, p2, '#090614', pal.faceMid, 0.72);
        }
      }

      // Inner Levitating Glowing 3D "H" Core
      drawVolumetric3DH(ctx, 0, 0, 195, rotY * 0.5, pal.faceMid, '#FFFFFF');

      // Front Translucent Glass Facets
      for (let i = 0; i < 4; i++) {
        const p1 = ringPts[i];
        const p2 = ringPts[(i + 1) % 4];
        const avgZ = (p1.z + p2.z) * 0.5;
        if (avgZ >= 0) {
          drawCrystalFacet(ctx, { x: 0, y: topY }, p1, p2, pal.faceMid, pal.faceLight, 0.36);
          drawCrystalFacet(ctx, { x: 0, y: botY }, p1, p2, pal.rimShadow, pal.orbitStart, 0.42);
        }
      }

      ctx.save();
      ctx.rotate(-0.22);
      draw3DOrbitalEnergyRibbon(ctx, 360, 70, t * 2.4, pal, 'front');
      ctx.restore();
    }

    function drawCrystalFacet(ctx, apex, p1, p2, fillHex, strokeHex, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(apex.x, apex.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.closePath();
      ctx.fillStyle = fillHex;
      ctx.fill();
      ctx.globalAlpha = Math.min(1, alpha + 0.35);
      ctx.strokeStyle = strokeHex;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    }

    // MODEL 3: 3D Levitating Isometric Token Stack (3 Glass/Neon Plates)
    function draw3DTokenStackModel(ctx, rotY, t, pal) {
      const layerOffsets = [115, 0, -115];

      layerOffsets.forEach((baseY, idx) => {
        const waveY = baseY + Math.sin(t * 3 - idx * 0.9) * 14;
        ctx.save();
        ctx.translate(0, waveY);

        // Isometric 3D Squircle Plate
        ctx.scale(1, 0.52);
        ctx.rotate(rotY * 0.35 + idx * 0.08);

        const plateS = 340 - idx * 18;
        const r = 78;

        // 3D Extruded Plate Side Thickness
        for (let d = 24; d >= 1; d -= 3) {
          ctx.fillStyle = d % 6 === 0 ? pal.rimMetallic : pal.rimShadow;
          ctx.beginPath();
          ctx.roundRect(-plateS / 2, -plateS / 2 + d * 1.4, plateS, plateS, r);
          ctx.fill();
        }

        // Top Glassmorphic Plate Face
        const g = ctx.createLinearGradient(-plateS / 2, -plateS / 2, plateS / 2, plateS / 2);
        g.addColorStop(0, pal.faceMid);
        g.addColorStop(0.5, pal.faceDark);
        g.addColorStop(1, pal.orbitEnd);
        ctx.fillStyle = g;
        ctx.shadowColor = pal.glow;
        ctx.shadowBlur = 28;
        ctx.beginPath();
        ctx.roundRect(-plateS / 2, -plateS / 2, plateS, plateS, r);
        ctx.fill();

        ctx.strokeStyle = pal.faceLight;
        ctx.lineWidth = 5;
        ctx.stroke();

        // Top plate features the embossed 3D H
        if (idx === 2) {
          drawVolumetric3DH(ctx, 0, 0, 220, 0, pal.faceMid, '#FFFFFF');
        }
        ctx.restore();
      });
    }

    // Shared 3D Sinusoidal Orbital Energy Ribbon (Back or Front Pass)
    function draw3DOrbitalEnergyRibbon(ctx, radiusX, radiusY, phase, pal, pass) {
      const steps = 75;
      const startA = pass === 'back' ? Math.PI : 0;
      const endA = pass === 'back' ? Math.PI * 2 : Math.PI;
      const ribbonW = 44;

      const upper = [];
      const lower = [];

      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const a = startA + u * (endA - startA);
        const x = Math.cos(a) * radiusX;
        const wave = Math.sin(a * 2 - phase) * 32;
        const y = Math.sin(a) * radiusY + wave;

        const depthScale = pass === 'front'
          ? 0.8 + Math.sin(u * Math.PI) * 0.5
          : 0.45 + (1 - Math.sin(u * Math.PI)) * 0.35;

        const hw = (ribbonW * depthScale) * 0.5;
        upper.push({ x, y: y - hw });
        lower.push({ x, y: y + hw });
      }

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(upper[0].x, upper[0].y);
      for (let i = 1; i < upper.length; i++) ctx.lineTo(upper[i].x, upper[i].y);
      for (let i = lower.length - 1; i >= 0; i--) ctx.lineTo(lower[i].x, lower[i].y);
      ctx.closePath();

      const grad = ctx.createLinearGradient(-radiusX, 0, radiusX, 0);
      grad.addColorStop(0, pal.orbitStart);
      grad.addColorStop(0.5, pal.orbitMid);
      grad.addColorStop(1, pal.orbitEnd);

      ctx.globalAlpha = pass === 'back' ? 0.72 : 0.96;
      if (pass === 'front') {
        ctx.shadowColor = pal.glow;
        ctx.shadowBlur = 26;
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    }

    function draw3DCreditParticles(ctx, t, pal) {
      ctx.save();
      particles3D.slice(0, 18).forEach((p, idx) => {
        const a = p.angle + t * p.speed;
        const r = 290 * p.radiusMult;
        const x = Math.cos(a) * r;
        let y = Math.sin(a) * 95 + p.yOffset;

        if (creditConfig.state === 'recharge') {
          y = ((p.yOffset - t * 180) % 320 + 320) % 320 - 160;
        }

        ctx.beginPath();
        ctx.arc(x, y, p.size * 1.4, 0, Math.PI * 2);
        ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : pal.particle;
        ctx.shadowColor = pal.glow;
        ctx.shadowBlur = 14;
        ctx.fill();
      });
      ctx.restore();
    }

    // =========================================================================
    // 4. TAB 2 RENDERER: 4 DISTINCT 3D SUBSCRIPTION PLAN EMBLEMS
    // =========================================================================
    function render3DPlanBadge(ctx, w, h, tierKey, timeSec) {
      const cfg = planTierConfigs[tierKey] || planTierConfigs.pro;
      const t = planStudioConfig.animate ? timeSec : 1.25;

      ctx.save();
      ctx.clearRect(0, 0, w, h);
      const scale = w / 1024;
      ctx.scale(scale, scale);

      // 1. Optional 3D Glowing Squircle Container Base (Matches Image 1 & 5)
      if (planStudioConfig.showSquircleBase) {
        draw3DSquircleStage(ctx, 1024, 1024, cfg.squircleTop, cfg.squircleBottom, cfg.underGlow, cfg.borderLight);
      }

      const floatY = Math.sin(t * 2.0) * 12;
      ctx.translate(512, 512 + floatY);

      // 2. Back Passes of Multi-Axis 3D Gyroscopic Orbital Rings
      const ringAngles = [-0.28, 0.32, -0.65, 0.72];
      for (let r = 0; r < cfg.ringCount; r++) {
        ctx.save();
        ctx.rotate(ringAngles[r] + (r % 2 === 0 ? Math.sin(t * 0.8) * 0.06 : -Math.sin(t * 0.8) * 0.06));
        draw3DOrbitalEnergyRibbon(ctx, 315 + r * 22, 66 + r * 8, t * (1.8 + r * 0.4), {
          orbitStart: cfg.orbit1,
          orbitMid: cfg.coreColor1,
          orbitEnd: cfg.orbit2,
          glow: cfg.underGlow
        }, 'back');
        ctx.restore();
      }

      // 3. Central 3D Core Sphere / Pedestal Behind the Volumetric H
      const coreR = tierKey === 'ultra' ? 195 : 175;
      const coreGrad = ctx.createRadialGradient(-45, -55, 15, 0, 0, coreR);
      coreGrad.addColorStop(0, cfg.coreColor1);
      coreGrad.addColorStop(0.45, cfg.coreColor2);
      coreGrad.addColorStop(1, '#05060C');

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, coreR, 0, Math.PI * 2);
      ctx.fillStyle = coreGrad;
      ctx.shadowColor = cfg.underGlow;
      ctx.shadowBlur = 35;
      ctx.fill();

      // Ultra Tier Crown Prismatic Halo
      if (tierKey === 'ultra') {
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 4;
        ctx.setLineDash([18, 12]);
        ctx.lineDashOffset = t * 40;
        ctx.beginPath();
        ctx.arc(0, 0, coreR + 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      // 4. Central 3D Volumetric Slanted "H" with Velocity Wave
      const hRotY = Math.sin(t * 1.5) * 0.32;
      drawVolumetric3DH(ctx, 0, 0, 265, hRotY, cfg.hExtrude, '#FFFFFF');

      // 5. Front Passes of Multi-Axis 3D Gyroscopic Orbital Rings
      for (let r = 0; r < cfg.ringCount; r++) {
        ctx.save();
        ctx.rotate(ringAngles[r] + (r % 2 === 0 ? Math.sin(t * 0.8) * 0.06 : -Math.sin(t * 0.8) * 0.06));
        draw3DOrbitalEnergyRibbon(ctx, 315 + r * 22, 66 + r * 8, t * (1.8 + r * 0.4), {
          orbitStart: cfg.orbit1,
          orbitMid: cfg.coreColor1,
          orbitEnd: cfg.orbit2,
          glow: cfg.underGlow
        }, 'front');
        ctx.restore();
      }

      // 6. Tier-Scaled 3D Floating Particles
      ctx.save();
      particles3D.slice(0, cfg.particles).forEach((p, idx) => {
        const a = p.angle + t * p.speed;
        const x = Math.cos(a) * (260 * p.radiusMult);
        const y = Math.sin(a) * 110 + p.yOffset * 0.7;
        ctx.beginPath();
        ctx.arc(x, y, p.size * 1.25, 0, Math.PI * 2);
        ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : cfg.borderLight;
        ctx.shadowColor = cfg.underGlow;
        ctx.shadowBlur = 12;
        ctx.fill();
      });
      ctx.restore();

      ctx.restore();
    }

    // Draws the 3D Dark Glassmorphic Squircle Container with Bottom Neon Underglow
    function draw3DSquircleStage(ctx, w, h, topHex, botHex, glowRgba, rimHex) {
      ctx.save();
      const boxS = w * 0.70;
      const boxX = (w - boxS) / 2;
      const boxY = (h - boxS) / 2;
      const r = boxS * 0.24;

      // Intense Bottom Neon Underglow
      const under = ctx.createRadialGradient(w * 0.5, boxY + boxS * 0.92, 15, w * 0.5, boxY + boxS * 0.86, boxS * 0.65);
      under.addColorStop(0, rimHex);
      under.addColorStop(0.32, glowRgba);
      under.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = under;
      ctx.fillRect(0, 0, w, h);

      // 3D Extruded Bottom Rim Depth
      ctx.fillStyle = botHex;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY + 14, boxS, boxS, r);
      ctx.fill();

      // Main Squircle Glass Body
      const bg = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxS);
      bg.addColorStop(0, topHex);
      bg.addColorStop(0.55, '#090612');
      bg.addColorStop(1, botHex);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxS, boxS, r);
      ctx.fill();

      // Specular Glass Bevel Border
      const strokeG = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxS);
      strokeG.addColorStop(0, 'rgba(255,255,255,0.45)');
      strokeG.addColorStop(0.5, 'rgba(255,255,255,0.12)');
      strokeG.addColorStop(1, rimHex);
      ctx.strokeStyle = strokeG;
      ctx.lineWidth = 6.5;
      ctx.stroke();

      ctx.restore();
    }

    // =========================================================================
    // 5. 3D ROLLING ODOMETER COUNTER & LIVE BALANCE SIMULATION
    // =========================================================================

planStudioConfig.showSquircleBase = true;

export function renderCredit(ctx, size, timeSec, state: CreditState) {
  creditConfig.state = state;
  creditConfig.showSquircle = false;
  render3DCreditAsset(ctx, size, size, timeSec, true);
}

export function renderPlanBadge(ctx, size, timeSec, tier: PlanTier) {
  render3DPlanBadge(ctx, size, size, tier, timeSec);
}
