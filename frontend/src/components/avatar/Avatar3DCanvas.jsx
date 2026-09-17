import React, { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import * as THREE from 'three';

const Avatar3DCanvas = forwardRef(function Avatar3DCanvas(
  { isSpeaking = false, action = 'explaining', accentColor = '#6366f1' },
  ref
) {
  const containerRef = useRef(null);
  const animStateRef = useRef({
    currentAction: action || 'explaining',
    actionTimer: 0,
    actionDuration: 4.0,
    blinkProgress: 0,
    isBlinking: false,
    nextBlinkTime: 2.5,
    mouthOpen: 0,
    mouthTarget: 0,
    mouse: { x: 0, y: 0, targetX: 0, targetY: 0 },
    lastTime: performance.now(),
    startTime: performance.now(),
  });

  // Expose playAnimation method via ref
  useImperativeHandle(ref, () => ({
    playAnimation: (actionName) => {
      if (!actionName) return;
      const normalized = String(actionName).toLowerCase().replace(/[\[\]]/g, '').trim();
      animStateRef.current.currentAction = normalized;
      animStateRef.current.actionTimer = 0;
      animStateRef.current.actionDuration = 5.0;
    },
  }));

  // Also sync action prop changes
  useEffect(() => {
    if (action) {
      const normalized = String(action).toLowerCase().replace(/[\[\]]/g, '').trim();
      animStateRef.current.currentAction = normalized;
      animStateRef.current.actionTimer = 0;
    }
  }, [action]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 380;
    const height = container.clientHeight || 440;

    // Scene & Camera
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(0, 1.4, 3.8);
    camera.lookAt(0, 1.25, 0);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // --- Lighting ---
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfff5ea, 1.6);
    keyLight.position.set(2, 3, 3);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.8);
    fillLight.position.set(-2.5, 2, 2.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xa78bfa, 2.0);
    rimLight.position.set(0, 3, -3);
    scene.add(rimLight);

    const softFloorLight = new THREE.PointLight(0x6366f1, 0.7, 5);
    softFloorLight.position.set(0, -0.5, 1);
    scene.add(softFloorLight);

    // --- Materials ---
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xf3c59a,
      roughness: 0.55,
      metalness: 0.05,
    });

    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x2e1e12,
      roughness: 0.7,
      metalness: 0.1,
    });

    const suitMat = new THREE.MeshStandardMaterial({
      color: 0x1e2238, // Navy professor blazer
      roughness: 0.65,
      metalness: 0.1,
    });

    const shirtMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.5,
      metalness: 0.05,
    });

    const tieMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b, // Crimson academic tie
      roughness: 0.4,
      metalness: 0.2,
    });

    const glassesRimMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37, // Golden vintage frames
      roughness: 0.3,
      metalness: 0.85,
    });

    const glassesLensMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transmission: 0.9,
      opacity: 0.35,
      transparent: true,
      roughness: 0.1,
      ior: 1.5,
    });

    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const irisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const mouthInteriorMat = new THREE.MeshBasicMaterial({ color: 0x581c1c });
    const teethMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // --- Character Hierarchy ---
    const rootGroup = new THREE.Group();
    rootGroup.position.set(0, 0, 0);
    scene.add(rootGroup);

    // Torso / Chest
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.6, 0);
    rootGroup.add(torsoGroup);

    // Blazer Body
    const bodyGeo = new THREE.CylinderGeometry(0.48, 0.44, 0.9, 16);
    const bodyMesh = new THREE.Mesh(bodyGeo, suitMat);
    bodyMesh.position.y = 0.2;
    torsoGroup.add(bodyMesh);

    // Shirt insert
    const shirtGeo = new THREE.BoxGeometry(0.24, 0.7, 0.1);
    const shirtMesh = new THREE.Mesh(shirtGeo, shirtMat);
    shirtMesh.position.set(0, 0.3, 0.23);
    torsoGroup.add(shirtMesh);

    // Tie
    const tieGeo = new THREE.BoxGeometry(0.08, 0.45, 0.05);
    const tieMesh = new THREE.Mesh(tieGeo, tieMat);
    tieMesh.position.set(0, 0.24, 0.27);
    tieMesh.rotation.x = 0.08;
    torsoGroup.add(tieMesh);

    // Blazer Lapels
    const lapelLeftGeo = new THREE.BoxGeometry(0.12, 0.55, 0.06);
    const lapelLeft = new THREE.Mesh(lapelLeftGeo, suitMat);
    lapelLeft.position.set(-0.16, 0.3, 0.26);
    lapelLeft.rotation.z = -0.15;
    torsoGroup.add(lapelLeft);

    const lapelRightGeo = new THREE.BoxGeometry(0.12, 0.55, 0.06);
    const lapelRight = new THREE.Mesh(lapelRightGeo, suitMat);
    lapelRight.position.set(0.16, 0.3, 0.26);
    lapelRight.rotation.z = 0.15;
    torsoGroup.add(lapelRight);

    // Neck
    const neckGeo = new THREE.CylinderGeometry(0.13, 0.15, 0.25, 16);
    const neckMesh = new THREE.Mesh(neckGeo, skinMat);
    neckMesh.position.set(0, 0.75, 0.02);
    torsoGroup.add(neckMesh);

    // Shirt collar
    const collarGeo = new THREE.TorusGeometry(0.16, 0.04, 8, 16);
    const collarMesh = new THREE.Mesh(collarGeo, shirtMat);
    collarMesh.rotation.x = Math.PI / 2;
    collarMesh.position.set(0, 0.72, 0.02);
    torsoGroup.add(collarMesh);

    // Head Group (pivot at base of skull)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.88, 0.02);
    torsoGroup.add(headGroup);

    // Head Skull
    const skullGeo = new THREE.SphereGeometry(0.34, 32, 24);
    skullGeo.scale(0.92, 1.05, 0.98);
    const skullMesh = new THREE.Mesh(skullGeo, skinMat);
    skullMesh.position.set(0, 0.28, 0);
    headGroup.add(skullMesh);

    // Chin / Jawline contour
    const chinGeo = new THREE.SphereGeometry(0.2, 16, 16);
    chinGeo.scale(0.85, 0.75, 0.8);
    const chinMesh = new THREE.Mesh(chinGeo, skinMat);
    chinMesh.position.set(0, 0.1, 0.12);
    headGroup.add(chinMesh);

    // Nose
    const noseGeo = new THREE.ConeGeometry(0.05, 0.12, 16);
    const noseMesh = new THREE.Mesh(noseGeo, skinMat);
    noseMesh.position.set(0, 0.26, 0.35);
    noseMesh.rotation.x = 0.15;
    headGroup.add(noseMesh);

    // Hair
    const hairBaseGeo = new THREE.SphereGeometry(0.36, 24, 20);
    hairBaseGeo.scale(0.96, 1.05, 1.02);
    const hairBaseMesh = new THREE.Mesh(hairBaseGeo, hairMat);
    hairBaseMesh.position.set(0, 0.34, -0.04);
    headGroup.add(hairBaseMesh);

    // Hair bangs / front swoop
    const hairSwoopGeo = new THREE.CylinderGeometry(0.35, 0.36, 0.14, 16, 1, false, 0, Math.PI);
    const hairSwoop = new THREE.Mesh(hairSwoopGeo, hairMat);
    hairSwoop.position.set(0, 0.52, 0.12);
    hairSwoop.rotation.x = 0.35;
    headGroup.add(hairSwoop);

    // Ears
    const earGeo = new THREE.SphereGeometry(0.07, 12, 12);
    earGeo.scale(0.4, 1.0, 0.6);
    const leftEar = new THREE.Mesh(earGeo, skinMat);
    leftEar.position.set(-0.33, 0.26, 0.02);
    headGroup.add(leftEar);

    const rightEar = new THREE.Mesh(earGeo, skinMat);
    rightEar.position.set(0.33, 0.26, 0.02);
    headGroup.add(rightEar);

    // Eyes
    const createEye = (isRight) => {
      const eyePivot = new THREE.Group();
      const posX = isRight ? 0.11 : -0.11;
      eyePivot.position.set(posX, 0.3, 0.27);

      const scleraGeo = new THREE.SphereGeometry(0.065, 16, 16);
      scleraGeo.scale(1, 0.85, 0.7);
      const sclera = new THREE.Mesh(scleraGeo, eyeWhiteMat);
      eyePivot.add(sclera);

      const irisGeo = new THREE.CircleGeometry(0.035, 16);
      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.position.set(0, 0, 0.048);
      eyePivot.add(iris);

      const pupilGeo = new THREE.CircleGeometry(0.018, 16);
      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(0, 0, 0.049);
      eyePivot.add(pupil);

      // Catchlight shine
      const shineGeo = new THREE.CircleGeometry(0.007, 8);
      const shine = new THREE.Mesh(shineGeo, eyeWhiteMat);
      shine.position.set(0.012, 0.012, 0.05);
      eyePivot.add(shine);

      // Eyelid for blinking
      const eyelidGeo = new THREE.SphereGeometry(0.07, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      eyelidGeo.scale(1.02, 0.88, 0.75);
      const eyelid = new THREE.Mesh(eyelidGeo, skinMat);
      eyelid.rotation.x = -Math.PI / 2;
      eyelid.position.set(0, 0.01, 0);
      eyelid.scale.set(1, 0.01, 1); // open by default
      eyePivot.add(eyelid);

      return { group: eyePivot, eyelid };
    };

    const leftEye = createEye(false);
    const rightEye = createEye(true);
    headGroup.add(leftEye.group);
    headGroup.add(rightEye.group);

    // Eyebrows
    const browGeo = new THREE.BoxGeometry(0.09, 0.02, 0.02);
    const leftBrow = new THREE.Mesh(browGeo, hairMat);
    leftBrow.position.set(-0.11, 0.38, 0.31);
    leftBrow.rotation.z = -0.05;
    headGroup.add(leftBrow);

    const rightBrow = new THREE.Mesh(browGeo, hairMat);
    rightBrow.position.set(0.11, 0.38, 0.31);
    rightBrow.rotation.z = 0.05;
    headGroup.add(rightBrow);

    // Spectacles / Glasses
    const glassesGroup = new THREE.Group();
    glassesGroup.position.set(0, 0.3, 0.34);

    const rimGeo = new THREE.TorusGeometry(0.075, 0.008, 8, 24);
    const leftRim = new THREE.Mesh(rimGeo, glassesRimMat);
    leftRim.position.x = -0.11;
    glassesGroup.add(leftRim);

    const rightRim = new THREE.Mesh(rimGeo, glassesRimMat);
    rightRim.position.x = 0.11;
    glassesGroup.add(rightRim);

    const lensGeo = new THREE.CircleGeometry(0.072, 24);
    const leftLens = new THREE.Mesh(lensGeo, glassesLensMat);
    leftLens.position.set(-0.11, 0, 0.002);
    glassesGroup.add(leftLens);

    const rightLens = new THREE.Mesh(lensGeo, glassesLensMat);
    rightLens.position.set(0.11, 0, 0.002);
    glassesGroup.add(rightLens);

    // Bridge
    const bridgeGeo = new THREE.BoxGeometry(0.06, 0.008, 0.008);
    const bridge = new THREE.Mesh(bridgeGeo, glassesRimMat);
    bridge.position.set(0, 0.02, 0);
    glassesGroup.add(bridge);

    headGroup.add(glassesGroup);

    // Mouth / Talking Lip-Sync
    const mouthGroup = new THREE.Group();
    mouthGroup.position.set(0, 0.16, 0.32);
    headGroup.add(mouthGroup);

    // Mouth cavity
    const cavityGeo = new THREE.SphereGeometry(0.05, 16, 12);
    cavityGeo.scale(1.2, 0.5, 0.4);
    const cavity = new THREE.Mesh(cavityGeo, mouthInteriorMat);
    mouthGroup.add(cavity);

    // Teeth
    const teethGeo = new THREE.BoxGeometry(0.06, 0.015, 0.01);
    const topTeeth = new THREE.Mesh(teethGeo, teethMat);
    topTeeth.position.set(0, 0.012, 0.01);
    mouthGroup.add(topTeeth);

    // Upper Lip
    const lipUpperGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.015, 12);
    lipUpperGeo.scale(1.1, 0.4, 0.8);
    const lipUpper = new THREE.Mesh(lipUpperGeo, skinMat);
    lipUpper.rotation.z = Math.PI / 2;
    lipUpper.position.y = 0.022;
    mouthGroup.add(lipUpper);

    // Lower Lip / Jaw
    const lipLowerGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.015, 12);
    lipLowerGeo.scale(1.0, 0.4, 0.8);
    const lipLower = new THREE.Mesh(lipLowerGeo, skinMat);
    lipLower.rotation.z = Math.PI / 2;
    lipLower.position.y = -0.022;
    mouthGroup.add(lipLower);

    // --- Arms and Hands Hierarchy ---
    // Right Arm (student's right / viewer's left)
    const rightShoulder = new THREE.Group();
    rightShoulder.position.set(0.52, 0.52, 0.05);
    torsoGroup.add(rightShoulder);

    const rightUpperArmGeo = new THREE.CylinderGeometry(0.1, 0.09, 0.38, 12);
    rightUpperArmGeo.translate(0, -0.19, 0);
    const rightUpperArm = new THREE.Mesh(rightUpperArmGeo, suitMat);
    rightShoulder.add(rightUpperArm);

    const rightElbow = new THREE.Group();
    rightElbow.position.set(0, -0.38, 0);
    rightShoulder.add(rightElbow);

    const rightForearmGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.34, 12);
    rightForearmGeo.translate(0, -0.17, 0);
    const rightForearm = new THREE.Mesh(rightForearmGeo, suitMat);
    rightElbow.add(rightForearm);

    const rightWrist = new THREE.Group();
    rightWrist.position.set(0, -0.34, 0);
    rightElbow.add(rightWrist);

    const rightHandGeo = new THREE.SphereGeometry(0.07, 12, 12);
    rightHandGeo.scale(0.8, 1.2, 0.5);
    const rightHand = new THREE.Mesh(rightHandGeo, skinMat);
    rightHand.position.set(0, -0.06, 0);
    rightWrist.add(rightHand);

    // Pointing finger index mesh
    const fingerGeo = new THREE.CylinderGeometry(0.018, 0.014, 0.12, 8);
    fingerGeo.translate(0, 0.06, 0);
    const rightIndexFinger = new THREE.Mesh(fingerGeo, skinMat);
    rightIndexFinger.position.set(0.03, -0.04, 0.03);
    rightWrist.add(rightIndexFinger);

    // Left Arm (student's left / viewer's right)
    const leftShoulder = new THREE.Group();
    leftShoulder.position.set(-0.52, 0.52, 0.05);
    torsoGroup.add(leftShoulder);

    const leftUpperArmGeo = new THREE.CylinderGeometry(0.1, 0.09, 0.38, 12);
    leftUpperArmGeo.translate(0, -0.19, 0);
    const leftUpperArm = new THREE.Mesh(leftUpperArmGeo, suitMat);
    leftShoulder.add(leftUpperArm);

    const leftElbow = new THREE.Group();
    leftElbow.position.set(0, -0.38, 0);
    leftShoulder.add(leftElbow);

    const leftForearmGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.34, 12);
    leftForearmGeo.translate(0, -0.17, 0);
    const leftForearm = new THREE.Mesh(leftForearmGeo, suitMat);
    leftElbow.add(leftForearm);

    const leftWrist = new THREE.Group();
    leftWrist.position.set(0, -0.34, 0);
    leftElbow.add(leftWrist);

    const leftHandGeo = new THREE.SphereGeometry(0.07, 12, 12);
    leftHandGeo.scale(0.8, 1.2, 0.5);
    const leftHand = new THREE.Mesh(leftHandGeo, skinMat);
    leftHand.position.set(0, -0.06, 0);
    leftWrist.add(leftHand);

    // Subtle ambient podium glow
    const podiumGeo = new THREE.CylinderGeometry(0.9, 1.1, 0.08, 32);
    const podiumMat = new THREE.MeshStandardMaterial({
      color: 0x111322,
      roughness: 0.4,
      metalness: 0.6,
    });
    const podium = new THREE.Mesh(podiumGeo, podiumMat);
    podium.position.y = 0.04;
    scene.add(podium);

    const haloRingGeo = new THREE.RingGeometry(0.95, 1.05, 32);
    const haloRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(accentColor),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.5,
    });
    const haloRing = new THREE.Mesh(haloRingGeo, haloRingMat);
    haloRing.rotation.x = -Math.PI / 2;
    haloRing.position.y = 0.085;
    scene.add(haloRing);

    // --- Mouse Parallax Tracker ---
    const handleMouseMove = (e) => {
      const rect = container.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      animStateRef.current.mouse.targetX = THREE.MathUtils.clamp(x, -1, 1);
      animStateRef.current.mouse.targetY = THREE.MathUtils.clamp(y, -1, 1);
    };

    window.addEventListener('mousemove', handleMouseMove);

    // --- Animation Loop ---
    let reqId;
    const animate = () => {
      reqId = requestAnimationFrame(animate);

      const state = animStateRef.current;
      const now = performance.now();
      const delta = Math.min((now - state.lastTime) / 1000, 0.1);
      state.lastTime = now;
      const elapsedTime = (now - state.startTime) / 1000;

      state.actionTimer += delta;

      // 1. Mouse Lerp for head gaze
      state.mouse.x = THREE.MathUtils.lerp(state.mouse.x, state.mouse.targetX, 0.05);
      state.mouse.y = THREE.MathUtils.lerp(state.mouse.y, state.mouse.targetY, 0.05);

      // 2. Idle Breathing
      const breath = Math.sin(elapsedTime * 2.2) * 0.015;
      torsoGroup.position.y = 0.6 + breath;
      torsoGroup.scale.set(1 + breath * 0.5, 1 + breath, 1 + breath * 0.5);

      // 3. Eye Blinking Loop
      if (!state.isBlinking && elapsedTime > state.nextBlinkTime) {
        state.isBlinking = true;
        state.blinkProgress = 0;
        state.nextBlinkTime = elapsedTime + 2.5 + Math.random() * 3.5;
      }
      if (state.isBlinking) {
        state.blinkProgress += delta * 12; // Fast snap
        if (state.blinkProgress >= Math.PI) {
          state.isBlinking = false;
          leftEye.eyelid.scale.y = 0.01;
          rightEye.eyelid.scale.y = 0.01;
        } else {
          const blinkScale = Math.sin(state.blinkProgress);
          leftEye.eyelid.scale.y = THREE.MathUtils.lerp(0.01, 1.0, blinkScale);
          rightEye.eyelid.scale.y = THREE.MathUtils.lerp(0.01, 1.0, blinkScale);
        }
      }

      // 4. Talking Mouth Animation
      if (isSpeaking) {
        // Syllable rhythm simulator
        const talkFreq = Math.sin(elapsedTime * 18) * 0.5 + 0.5;
        const talkAccent = Math.cos(elapsedTime * 9) * 0.3;
        state.mouthTarget = THREE.MathUtils.clamp(talkFreq + talkAccent, 0.15, 0.95);
      } else {
        state.mouthTarget = 0.05; // rested
      }
      state.mouthOpen = THREE.MathUtils.lerp(state.mouthOpen, state.mouthTarget, 0.25);

      mouthGroup.scale.y = 0.3 + state.mouthOpen * 0.85;
      mouthGroup.scale.x = 1.0 - state.mouthOpen * 0.15;
      lipLower.position.y = -0.022 - state.mouthOpen * 0.035;

      // 5. Actions / Gestures Rigging
      const act = state.currentAction.toLowerCase();

      // Reset targets
      let targetHeadRotX = -state.mouse.y * 0.18;
      let targetHeadRotY = state.mouse.x * 0.25;
      let targetHeadRotZ = 0;

      let rShoulderRotX = 0.1;
      let rShoulderRotY = 0;
      let rShoulderRotZ = -0.2;
      let rElbowRotX = -0.4;
      let rElbowRotY = 0;
      let rElbowRotZ = 0;

      let lShoulderRotX = 0.1;
      let lShoulderRotY = 0;
      let lShoulderRotZ = 0.2;
      let lElbowRotX = -0.4;
      let lElbowRotY = 0;
      let lElbowRotZ = 0;

      if (act.includes('point_to_board') || act.includes('pointing') || act.includes('point')) {
        // Point toward the whiteboard on the right (+X)
        const pointWave = Math.sin(elapsedTime * 3) * 0.05;
        targetHeadRotY = 0.22 + state.mouse.x * 0.15; // turn towards board
        targetHeadRotX = -0.05;

        // Right arm extends and points to board
        rShoulderRotX = -1.2 + pointWave;
        rShoulderRotY = 0.6;
        rShoulderRotZ = 0.7;
        rElbowRotX = -0.3;
        rElbowRotY = 0.2;
        rElbowRotZ = 0.3;

        // Left arm relaxed
        lShoulderRotX = 0.15;
        lShoulderRotZ = 0.2;
      } else if (act.includes('warm_greeting') || act.includes('smile') || act.includes('greeting') || act.includes('wave')) {
        // Friendly hand wave
        const waveAngle = Math.sin(elapsedTime * 6) * 0.35;
        targetHeadRotZ = 0.08; // friendly tilt
        targetHeadRotY = state.mouse.x * 0.2;

        rShoulderRotX = -1.5;
        rShoulderRotY = -0.2;
        rShoulderRotZ = 0.6;
        rElbowRotX = -1.2;
        rElbowRotZ = waveAngle;

        lShoulderRotX = 0.1;
        lShoulderRotZ = 0.15;
      } else if (act.includes('thoughtful_nod') || act.includes('question') || act.includes('think') || act.includes('thoughtful')) {
        // Hand to chin contemplation + nod
        const nod = Math.sin(elapsedTime * 2.5) * 0.1;
        targetHeadRotX = 0.12 + nod;
        targetHeadRotY = -0.15;

        // Right hand to chin
        rShoulderRotX = -1.2;
        rShoulderRotY = -0.5;
        rShoulderRotZ = 0.3;
        rElbowRotX = -1.8;
        rElbowRotY = 0.4;
        rElbowRotZ = 0.2;

        leftBrow.position.y = 0.39;
        rightBrow.position.y = 0.41; // inquisitive raised eyebrow
      } else if (act.includes('celebrat') || act.includes('cheer')) {
        // Both hands celebrating
        const cheerWave = Math.sin(elapsedTime * 5) * 0.15;
        targetHeadRotX = -0.1 + cheerWave * 0.5;

        rShoulderRotX = -1.6 + cheerWave;
        rShoulderRotZ = 0.7;
        rElbowRotX = -0.8;

        lShoulderRotX = -1.6 + cheerWave;
        lShoulderRotZ = -0.7;
        lElbowRotX = -0.8;
      } else {
        // Default explaining / conversational gestures
        const talkPulse = isSpeaking ? Math.sin(elapsedTime * 3.5) * 0.18 : 0;
        const altPulse = isSpeaking ? Math.cos(elapsedTime * 3.5) * 0.15 : 0;

        rShoulderRotX = -0.6 + talkPulse;
        rShoulderRotY = -0.2;
        rShoulderRotZ = 0.25;
        rElbowRotX = -1.1 + talkPulse * 0.8;

        lShoulderRotX = -0.5 - altPulse;
        lShoulderRotY = 0.2;
        lShoulderRotZ = -0.25;
        lElbowRotX = -1.0 - altPulse * 0.8;

        targetHeadRotX = isSpeaking ? Math.sin(elapsedTime * 2.5) * 0.05 - state.mouse.y * 0.15 : -state.mouse.y * 0.15;
      }

      // Smooth interpolation to targets
      headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, targetHeadRotX, 0.08);
      headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, targetHeadRotY, 0.08);
      headGroup.rotation.z = THREE.MathUtils.lerp(headGroup.rotation.z, targetHeadRotZ, 0.08);

      rightShoulder.rotation.x = THREE.MathUtils.lerp(rightShoulder.rotation.x, rShoulderRotX, 0.08);
      rightShoulder.rotation.y = THREE.MathUtils.lerp(rightShoulder.rotation.y, rShoulderRotY, 0.08);
      rightShoulder.rotation.z = THREE.MathUtils.lerp(rightShoulder.rotation.z, rShoulderRotZ, 0.08);

      rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, rElbowRotX, 0.08);
      rightElbow.rotation.y = THREE.MathUtils.lerp(rightElbow.rotation.y, rElbowRotY, 0.08);
      rightElbow.rotation.z = THREE.MathUtils.lerp(rightElbow.rotation.z, rElbowRotZ, 0.08);

      leftShoulder.rotation.x = THREE.MathUtils.lerp(leftShoulder.rotation.x, lShoulderRotX, 0.08);
      leftShoulder.rotation.y = THREE.MathUtils.lerp(leftShoulder.rotation.y, lShoulderRotY, 0.08);
      leftShoulder.rotation.z = THREE.MathUtils.lerp(leftShoulder.rotation.z, lShoulderRotZ, 0.08);

      leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, lElbowRotX, 0.08);
      leftElbow.rotation.y = THREE.MathUtils.lerp(leftElbow.rotation.y, lElbowRotY, 0.08);
      leftElbow.rotation.z = THREE.MathUtils.lerp(leftElbow.rotation.z, lElbowRotZ, 0.08);

      renderer.render(scene, camera);
    };

    animate();

    // Handle Resize
    const handleResize = () => {
      if (!container) return;
      const newW = container.clientWidth;
      const newH = container.clientHeight;
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(reqId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      if (container && renderer.domElement) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [accentColor]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        minHeight: '380px',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    />
  );
});

export default Avatar3DCanvas;
