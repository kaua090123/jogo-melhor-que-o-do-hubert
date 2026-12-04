import * as THREE from 'three';
import type { PixelTextureSet } from '../render/pixelTextures';
import {
  buildArticulatedNpcRig,
  buildShieldMesh,
  buildSlimeRig,
  buildWeaponMesh,
  type ArticulatedNpcRig,
  type SlimeRig,
} from '../render/proceduralModels';
import type { WorldCollider } from './worldBuilder';

export interface SmokePuff {
  mesh: THREE.Mesh;
  originX: number;
  originY: number;
  originZ: number;
  phase: number;
  speed: number;
}

export interface FountainDrop {
  mesh: THREE.Mesh;
  angle: number;
  phase: number;
  radiusMax: number;
}

export interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface VillagerWalker {
  rig: ArticulatedNpcRig;
  waypoints: [number, number][];
  wpIdx: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
}

export interface VillageHandles {
  fountainRipples: THREE.Mesh[];
  fountainDrops: FountainDrop[];
  smokePuffs: SmokePuff[];
  flagsToSway: THREE.Mesh[];
  blacksmithRig: ArticulatedNpcRig;
  forgeLight: THREE.PointLight;
  forgeSparkOrigin: THREE.Vector3;
  anvilPos: THREE.Vector3;
  guardRig: ArticulatedNpcRig;
  guardHomePos: THREE.Vector3;
  crankGroup: THREE.Group;
  gear1: THREE.Group;
  gear2: THREE.Group;
  chainLeft: THREE.Mesh;
  chainRight: THREE.Mesh;
  gateGroup: THREE.Group;
  gateCollider: WorldCollider;
  gateSlime: SlimeRig;
  villagers: VillagerWalker[];
  treesToSway: THREE.Object3D[];
}

export function buildWalledVillageAndBridge(
  group: THREE.Group,
  colliders: WorldCollider[],
  textures: PixelTextureSet,
  getGroundHeight: (x: number, z: number) => number
): VillageHandles {
  const smokePuffs: SmokePuff[] = [];
  const flagsToSway: THREE.Mesh[] = [];
  const fountainRipples: THREE.Mesh[] = [];
  const fountainDrops: FountainDrop[] = [];
  const treesToSway: THREE.Object3D[] = [];
  const villagers: VillagerWalker[] = [];

  // Shared materials
  const stoneBrickMat = new THREE.MeshStandardMaterial({
    map: textures.ruinBrick,
    roughness: 0.85,
    metalness: 0.08,
  });
  const cobbleMat = new THREE.MeshStandardMaterial({
    map: textures.cobbleStreet,
    roughness: 0.9,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mossStoneMat = new THREE.MeshStandardMaterial({
    map: textures.mossRock,
    roughness: 0.9,
    metalness: 0.06,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.plasterWall,
    roughness: 0.88,
    metalness: 0.02,
  });
  const warmPlasterMat = new THREE.MeshStandardMaterial({
    map: textures.plasterWall,
    color: '#d9c8b4',
    roughness: 0.88,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.timberWood,
    roughness: 0.86,
    metalness: 0.05,
  });
  const roofTerraMat = new THREE.MeshStandardMaterial({
    map: textures.roofTerracotta,
    roughness: 0.82,
    metalness: 0.06,
  });
  const roofSlateMat = new THREE.MeshStandardMaterial({
    map: textures.roofSlate,
    roughness: 0.8,
    metalness: 0.1,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: '#32363d',
    roughness: 0.45,
    metalness: 0.78,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: '#c99a49',
    roughness: 0.35,
    metalness: 0.75,
  });
  const windowLitMat = new THREE.MeshStandardMaterial({
    map: textures.litWindow,
    emissive: '#f59e0b',
    emissiveIntensity: 0.65,
    roughness: 0.4,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    map: textures.waterSurface,
    color: '#7dd3fc',
    emissive: '#0284c7',
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.15,
    transparent: true,
    opacity: 0.88,
  });
  const smokeMat = new THREE.MeshBasicMaterial({
    color: '#cbd5e1',
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: textures.bannerCloth,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });

  const addSmokeStack = (x: number, y: number, z: number, count = 4) => {
    for (let i = 0; i < count; i++) {
      const puff = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.42), smokeMat);
      puff.position.set(x, y + i * 0.9, z);
      group.add(puff);
      smokePuffs.push({
        mesh: puff,
        originX: x,
        originY: y,
        originZ: z,
        phase: (i / count) * Math.PI * 2 + Math.abs(x + z) * 0.2,
        speed: 0.95 + (i % 2) * 0.25,
      });
    }
  };

  const addLanternPost = (x: number, z: number, withLight = false) => {
    const gy = getGroundHeight(x, z);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.7, 0.16), darkIronMat);
    pole.position.set(x, gy + 1.35, z);
    pole.castShadow = true;
    group.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.1), darkIronMat);
    arm.position.set(x + 0.18, gy + 2.65, z);
    group.add(arm);

    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.32, 0.24),
      new THREE.MeshStandardMaterial({
        color: '#fde68a',
        emissive: '#f59e0b',
        emissiveIntensity: 1.5,
      })
    );
    lamp.position.set(x + 0.35, gy + 2.45, z);
    group.add(lamp);

    if (withLight) {
      const pt = new THREE.PointLight('#fbbf24', 1.7, 13, 1.8);
      pt.position.set(x + 0.35, gy + 2.35, z);
      group.add(pt);
    }
    colliders.push({ type: 'circle', x, z, radius: 0.28, height: 2.7, blocksCamera: false });
  };

  // =========================================================================
  // 1. COBBLESTONE STREETS, PLAZA FLOOR & ALLEYS
  // =========================================================================
  const addCobbleStrip = (x: number, z: number, w: number, d: number, rx: number, ry: number) => {
    const mat = cobbleMat.clone();
    const tex = textures.cobbleStreet.clone();
    tex.repeat.set(rx, ry);
    tex.needsUpdate = true;
    mat.map = tex;
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(x, 0.035, z);
    strip.receiveShadow = true;
    group.add(strip);
  };

  // Central Plaza Cobblestone Square
  addCobbleStrip(0, 0, 17.5, 17.5, 6, 6);
  // North-South Main Avenue (South Gate z=20 -> North Archway z=-20)
  addCobbleStrip(0, 0, 6.2, 41, 2.5, 14);
  // East-West Avenue (West Catacumbas Arch x=-24 -> East Fortaleza Arch x=+24)
  addCobbleStrip(0, 0, 49, 5.8, 16, 2.2);
  // Forge side lane (SW)
  addCobbleStrip(-7.5, 8.2, 9.5, 3.8, 3.2, 1.5);
  // Tavern side lane (NW)
  addCobbleStrip(-7.8, -10.0, 9.5, 3.8, 3.2, 1.5);
  // Market Avenue (East)
  addCobbleStrip(9.8, 1.0, 4.6, 17.5, 1.8, 6);

  // Exterior grass meadow overlay south & flanking the city
  const extGrassMat = new THREE.MeshStandardMaterial({
    map: textures.grassExterior,
    roughness: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const extTerrainPatch = new THREE.Mesh(new THREE.PlaneGeometry(130, 66), extGrassMat);
  extTerrainPatch.rotation.x = -Math.PI / 2;
  extTerrainPatch.position.set(0, -1.96, 82);
  extTerrainPatch.receiveShadow = true;
  group.add(extTerrainPatch);

  // Exterior dirt road extending southward from the elevated bridge (z=50..90)
  const dirtRoadMat = new THREE.MeshStandardMaterial({
    color: '#6e5a44',
    roughness: 0.96,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const extRoad = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 38), dirtRoadMat);
  extRoad.rotation.x = -Math.PI / 2;
  extRoad.position.set(0, -1.92, 69);
  extRoad.receiveShadow = true;
  group.add(extRoad);

  // =========================================================================
  // 2. MONUMENTAL CENTRAL FOUNTAIN AT (0, 0) + BENCHES + LANTERNS
  // =========================================================================
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0, 0);

  // Stepped octagonal plinth base
  const fStep1 = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.4, 0.28, 8), mossStoneMat);
  fStep1.position.y = 0.14;
  fStep1.receiveShadow = true;
  fountainGroup.add(fStep1);

  // Lower outer basin rim (hollow ring built from 8 stone segments for sculptural authenticity)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.68, 0.42), stoneBrickMat);
    seg.position.set(Math.sin(a) * 2.55, 0.56, Math.cos(a) * 2.55);
    seg.rotation.y = a;
    seg.castShadow = true;
    seg.receiveShadow = true;
    fountainGroup.add(seg);
  }

  // Lower pool water surface
  const lowerPool = new THREE.Mesh(new THREE.CylinderGeometry(2.42, 2.42, 0.12, 16), waterMat);
  lowerPool.position.y = 0.72;
  fountainGroup.add(lowerPool);

  // Expanding water ripple rings on lower pool
  for (let i = 0; i < 2; i++) {
    const ripple = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.62, 16),
      new THREE.MeshBasicMaterial({
        color: '#e0f2fe',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      })
    );
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.y = 0.8;
    fountainGroup.add(ripple);
    fountainRipples.push(ripple);
  }

  // Central carved pedestal & upper tier bowl
  const fPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.92, 1.85, 8), mossStoneMat);
  fPillar.position.y = 1.15;
  fPillar.castShadow = true;
  fountainGroup.add(fPillar);

  const midBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 0.75, 0.45, 8), stoneBrickMat);
  midBowl.position.y = 2.05;
  midBowl.castShadow = true;
  fountainGroup.add(midBowl);

  const upperPool = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.08, 12), waterMat);
  upperPool.position.y = 2.26;
  fountainGroup.add(upperPool);

  // Sculptural top spire / guardian chalice finial
  const topSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 1.35, 8), mossStoneMat);
  topSpire.position.y = 2.9;
  topSpire.castShadow = true;
  fountainGroup.add(topSpire);

  const spireCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), goldTrimMat);
  spireCrest.position.y = 3.8;
  fountainGroup.add(spireCrest);

  // Animated water jet droplets arcing from top chalice & upper bowl
  const dropGeo = new THREE.BoxGeometry(0.11, 0.16, 0.11);
  const dropMat = new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.82 });
  for (let i = 0; i < 24; i++) {
    const drop = new THREE.Mesh(dropGeo, dropMat);
    fountainGroup.add(drop);
    fountainDrops.push({
      mesh: drop,
      angle: (i / 24) * Math.PI * 2 * 3,
      phase: (i / 24) * Math.PI * 2,
      radiusMax: i % 2 === 0 ? 1.15 : 2.15,
    });
  }

  group.add(fountainGroup);
  colliders.push({ type: 'circle', x: 0, z: 0, radius: 2.95, height: 3.8, blocksCamera: false });

  // Stone benches & lanterns around Central Plaza
  const benchOffsets: [number, number, number][] = [
    [-4.8, 3.6, -Math.PI / 4],
    [4.8, 3.6, Math.PI / 4],
    [-4.8, -3.6, -Math.PI * 0.75],
    [4.8, -3.6, Math.PI * 0.75],
  ];
  for (const [bx, bz, rot] of benchOffsets) {
    const bench = new THREE.Group();
    bench.position.set(bx, 0, bz);
    bench.rotation.y = rot;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 0.58), timberMat);
    seat.position.y = 0.45;
    seat.castShadow = true;
    bench.add(seat);
    for (const sx of [-0.65, 0.65]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.52), stoneBrickMat);
      leg.position.set(sx, 0.22, 0);
      bench.add(leg);
    }
    group.add(bench);
    colliders.push({ type: 'circle', x: bx, z: bz, radius: 0.72, height: 0.6, blocksCamera: false });
  }

  addLanternPost(-5.8, 6.2, true);
  addLanternPost(5.8, 6.2, false);
  addLanternPost(-5.8, -6.2, false);
  addLanternPost(5.8, -6.2, true);

  // =========================================================================
  // 3. DISTRICT A: BLACKSMITH FORGE (SW: x=-14.5, z=8.2)
  // =========================================================================
  const forgeGroup = new THREE.Group();
  forgeGroup.position.set(-14.5, 0, 8.2);

  // Stone floor platform
  const forgeFloor = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.24, 6.6), stoneBrickMat);
  forgeFloor.position.set(0.8, 0.12, 0);
  forgeFloor.receiveShadow = true;
  forgeGroup.add(forgeFloor);

  // Back & side stone/timber walls (open East toward street!)
  const forgeBack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.6, 6.4), stoneBrickMat);
  forgeBack.position.set(-2.5, 1.8, 0);
  forgeBack.castShadow = true;
  forgeGroup.add(forgeBack);

  const forgeSouthWall = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.4, 0.5), plasterMat);
  forgeSouthWall.position.set(0.6, 1.7, 3.0);
  forgeSouthWall.castShadow = true;
  forgeGroup.add(forgeSouthWall);

  // Timber columns supporting open front roof overhang
  for (const pz of [-2.9, 2.9]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.6, 0.34), timberMat);
    post.position.set(4.1, 1.8, pz);
    post.castShadow = true;
    forgeGroup.add(post);
  }

  // Pitched Slate Roof + Tall Chimney
  const forgeRoofL = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.3, 4.1), roofSlateMat);
  forgeRoofL.position.set(0.8, 4.35, -1.65);
  forgeRoofL.rotation.x = -0.45;
  forgeRoofL.castShadow = true;
  forgeGroup.add(forgeRoofL);

  const forgeRoofR = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.3, 4.1), roofSlateMat);
  forgeRoofR.position.set(0.8, 4.35, 1.65);
  forgeRoofR.rotation.x = 0.45;
  forgeRoofR.castShadow = true;
  forgeGroup.add(forgeRoofR);

  // Glowing Hearth Furnace & Chimney
  const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.3, 2.0), stoneBrickMat);
  hearth.position.set(-1.3, 1.15, -1.5);
  hearth.castShadow = true;
  forgeGroup.add(hearth);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.05, 4.0, 1.05), stoneBrickMat);
  chimney.position.set(-1.3, 4.2, -1.5);
  chimney.castShadow = true;
  forgeGroup.add(chimney);

  const embers = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.6, 0.8),
    new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#ea580c', emissiveIntensity: 2.2 })
  );
  embers.position.set(-0.55, 0.85, -1.5);
  forgeGroup.add(embers);

  const forgeLight = new THREE.PointLight('#fb923c', 3.4, 14, 1.7);
  forgeLight.position.set(-14.2, 1.5, 6.7);
  group.add(forgeLight);

  // Heavy Anvil inside open front
  const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.5), darkIronMat);
  anvilBase.position.set(2.9, 0.46, 0.0);
  forgeGroup.add(anvilBase);
  const anvilTop = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.32, 0.42), darkIronMat);
  anvilTop.position.set(2.9, 0.82, 0.0);
  anvilTop.castShadow = true;
  forgeGroup.add(anvilTop);

  // Quench Barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.85, 8), timberMat);
  barrel.position.set(2.1, 0.62, -1.7);
  forgeGroup.add(barrel);

  // Weapon & Shield Display Rack
  const rackFrame = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.5, 2.2), timberMat);
  rackFrame.position.set(1.2, 0.95, 2.25);
  forgeGroup.add(rackFrame);

  const dispSword = buildWeaponMesh('espadão_basalto');
  dispSword.scale.setScalar(0.8);
  dispSword.position.set(1.3, 0.35, 1.7);
  forgeGroup.add(dispSword);

  const dispAxe = buildWeaponMesh('machado_ferro');
  dispAxe.scale.setScalar(0.85);
  dispAxe.position.set(1.3, 0.35, 2.5);
  forgeGroup.add(dispAxe);

  const dispShield = buildShieldMesh('escudo_torre');
  dispShield.scale.setScalar(0.75);
  dispShield.position.set(3.5, 1.0, 2.45);
  forgeGroup.add(dispShield);

  group.add(forgeGroup);
  addSmokeStack(-15.8, 6.4, 6.7, 5);
  colliders.push({ type: 'box', x: -14.0, z: 8.2, halfW: 3.8, halfD: 3.4, height: 4.5, blocksCamera: true });

  // Animated Blacksmith Bramm beside the anvil (aligned with NPCS.ferreiro_cinzas interaction!)
  const blacksmithRig = buildArticulatedNpcRig('blacksmith');
  blacksmithRig.root.position.set(-10.2, 0, 8.2);
  blacksmithRig.root.rotation.y = -Math.PI / 2;
  group.add(blacksmithRig.root);
  colliders.push({ type: 'circle', x: -10.2, z: 8.2, radius: 0.65, height: 1.8, blocksCamera: false });

  // =========================================================================
  // 4. DISTRICT B: MARKET DISTRICT (East Avenue: x=12..15, z=-7..+8)
  // =========================================================================
  const buildMarketStall = (x: number, z: number, canopyColor: string, hasPotionBottles = false) => {
    const stall = new THREE.Group();
    stall.position.set(x, 0, z);
    stall.rotation.y = -Math.PI / 2; // Face West toward Market Street

    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.95, 1.15), timberMat);
    counter.position.set(0, 0.48, 0.55);
    counter.castShadow = true;
    stall.add(counter);

    for (const px of [-1.55, 1.55]) {
      for (const pz of [-0.85, 0.95]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.65, 0.16), timberMat);
        post.position.set(px, 1.32, pz);
        post.castShadow = true;
        stall.add(post);
      }
    }

    const canopyMat = new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.85 });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.18, 2.45), canopyMat);
    canopy.position.set(0, 2.68, 0.08);
    canopy.rotation.x = 0.16;
    canopy.castShadow = true;
    stall.add(canopy);

    // Decorative wares on counter
    if (hasPotionBottles) {
      const potColors = ['#4ade80', '#38bdf8', '#f59e0b'];
      for (let i = 0; i < 3; i++) {
        const bot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.12, 0.3, 6),
          new THREE.MeshStandardMaterial({
            color: potColors[i],
            emissive: potColors[i],
            emissiveIntensity: 0.45,
          })
        );
        bot.position.set(-0.8 + i * 0.6, 1.1, 0.55);
        stall.add(bot);
      }
    } else {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.55), timberMat);
      crate.position.set(-0.9, 1.16, 0.55);
      stall.add(crate);
      const relicBox = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 0.35), goldTrimMat);
      relicBox.position.set(0.6, 1.08, 0.55);
      stall.add(relicBox);
    }

    // Side crates & barrel behind stall
    const sideCrate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 0.75), timberMat);
    sideCrate.position.set(-1.1, 0.36, -0.5);
    stall.add(sideCrate);
    const sideBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.82, 8), timberMat);
    sideBarrel.position.set(1.0, 0.41, -0.5);
    stall.add(sideBarrel);

    group.add(stall);
    colliders.push({ type: 'box', x, z, halfW: 1.25, halfD: 1.95, height: 2.8, blocksCamera: false });
  };

  buildMarketStall(13.2, 6.5, '#7f1d1d', false);
  buildMarketStall(13.2, 0.5, '#365314', true);
  buildMarketStall(13.2, -5.5, '#4c1d95', false);

  // Market handcart near southern market entrance
  const cartGroup = new THREE.Group();
  cartGroup.position.set(8.6, 0, 8.8);
  cartGroup.rotation.y = 0.35;
  const cartBed = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.42, 2.0), timberMat);
  cartBed.position.y = 0.55;
  cartBed.castShadow = true;
  cartGroup.add(cartBed);
  for (const wx of [-0.78, 0.78]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 10), timberMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.42, 0);
    cartGroup.add(wheel);
  }
  group.add(cartGroup);
  colliders.push({ type: 'circle', x: 8.6, z: 8.8, radius: 1.15, height: 1.0, blocksCamera: false });

  // =========================================================================
  // 5. DISTRICT C: TAVERN "O ÚLTIMO BRASEIRO" (NW: x=-15.2, z=-10.5)
  // =========================================================================
  const tavernGroup = new THREE.Group();
  tavernGroup.position.set(-15.2, 0, -10.5);

  // Stone foundation & ground floor walls (open East facade!)
  const tavBase = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.3, 8.4), stoneBrickMat);
  tavBase.position.y = 0.15;
  tavBase.receiveShadow = true;
  tavernGroup.add(tavBase);

  const tavBack = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.2, 8.0), stoneBrickMat);
  tavBack.position.set(-3.8, 1.7, 0);
  tavBack.castShadow = true;
  tavernGroup.add(tavBack);

  const tavNorth = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.2, 0.55), warmPlasterMat);
  tavNorth.position.set(0, 1.7, -3.75);
  tavNorth.castShadow = true;
  tavernGroup.add(tavNorth);

  const tavSouth = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.2, 0.55), warmPlasterMat);
  tavSouth.position.set(0, 1.7, 3.75);
  tavSouth.castShadow = true;
  tavernGroup.add(tavSouth);

  // Front timber columns framing open tavern interior
  for (const tz of [-3.6, -1.3, 1.3, 3.6]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.3, 0.32), timberMat);
    col.position.set(3.85, 1.7, tz);
    col.castShadow = true;
    tavernGroup.add(col);
  }

  // Overhanging upper story (timber + plaster)
  const tavUpper = new THREE.Mesh(new THREE.BoxGeometry(8.6, 2.7, 8.4), warmPlasterMat);
  tavUpper.position.set(0.15, 4.55, 0);
  tavUpper.castShadow = true;
  tavernGroup.add(tavUpper);

  // Timber beams across upper story
  for (const bz of [-4.22, 4.22]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.25, 0.18), timberMat);
    beam.position.set(0.15, 3.35, bz);
    tavernGroup.add(beam);
  }

  // Lit Windows on upper & side walls
  const addWindow = (parent: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.14), windowLitMat);
    w.position.set(x, y, z);
    w.rotation.y = ry;
    parent.add(w);
  };
  addWindow(tavernGroup, 4.48, 4.6, -2.0, Math.PI / 2);
  addWindow(tavernGroup, 4.48, 4.6, 2.0, Math.PI / 2);
  addWindow(tavernGroup, 0.5, 4.6, 4.24, 0);
  addWindow(tavernGroup, 0.5, 1.8, 4.05, 0);

  // Pitched Slate Roof + Tavern Chimney
  const tavRoofL = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.32, 5.1), roofSlateMat);
  tavRoofL.position.set(0.15, 7.05, -2.1);
  tavRoofL.rotation.x = -0.52;
  tavRoofL.castShadow = true;
  tavernGroup.add(tavRoofL);

  const tavRoofR = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.32, 5.1), roofSlateMat);
  tavRoofR.position.set(0.15, 7.05, 2.1);
  tavRoofR.rotation.x = 0.52;
  tavRoofR.castShadow = true;
  tavernGroup.add(tavRoofR);

  const tavChimney = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.4, 1.0), stoneBrickMat);
  tavChimney.position.set(-2.5, 7.6, -2.2);
  tavernGroup.add(tavChimney);

  // Hanging Wooden Mug Tavern Sign overhanging East entrance
  const signArm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.12), darkIronMat);
  signArm.position.set(4.55, 3.05, 0);
  tavernGroup.add(signArm);
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.78, 1.1), timberMat);
  signBoard.position.set(5.0, 2.52, 0);
  tavernGroup.add(signBoard);
  const signMug = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.32, 6), goldTrimMat);
  signMug.position.set(5.05, 2.52, 0);
  tavernGroup.add(signMug);

  // Visible Interior: Bar Counter, Kegs, Fireplace Hearth, Tables & Patrons!
  const barCounter = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 3.4), timberMat);
  barCounter.position.set(-1.7, 0.65, -1.6);
  tavernGroup.add(barCounter);

  const tavHearthGlow = new THREE.PointLight('#fb923c', 2.8, 13, 1.7);
  tavHearthGlow.position.set(-15.5, 1.8, -10.5);
  group.add(tavHearthGlow);

  for (const [tx, tz] of [[1.4, -1.4], [1.4, 1.7]]) {
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 1.3), timberMat);
    table.position.set(tx, 0.85, tz);
    tavernGroup.add(table);
    const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.72, 6), timberMat);
    tLeg.position.set(tx, 0.45, tz);
    tavernGroup.add(tLeg);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 6), goldTrimMat);
    mug.position.set(tx + 0.25, 0.99, tz - 0.15);
    tavernGroup.add(mug);
  }

  group.add(tavernGroup);
  addSmokeStack(-17.7, 9.5, -12.7, 5);
  colliders.push({ type: 'box', x: -15.4, z: -10.5, halfW: 4.1, halfD: 4.3, height: 6.5, blocksCamera: true });

  // =========================================================================
  // 6. RESIDENTIAL MEDIEVAL HOUSES (6 Varied Houses + Streets/Alleys)
  // =========================================================================
  interface HouseSpec {
    x: number;
    z: number;
    w: number;
    d: number;
    h1: number;
    stories: 1 | 2;
    yaw: number;
    roof: 'terra' | 'slate';
    wall: 'plaster' | 'warm' | 'brick';
    hasBalcony?: boolean;
    hasChimney?: boolean;
    hasFence?: boolean;
  }

  const buildMedievalHouse = (spec: HouseSpec) => {
    const hGroup = new THREE.Group();
    hGroup.position.set(spec.x, 0, spec.z);
    hGroup.rotation.y = spec.yaw;

    const wallMat = spec.wall === 'brick' ? stoneBrickMat : spec.wall === 'warm' ? warmPlasterMat : plasterMat;
    const roofMat = spec.roof === 'terra' ? roofTerraMat : roofSlateMat;

    // Stone foundation
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.35, 0.45, spec.d + 0.35), stoneBrickMat);
    plinth.position.y = 0.22;
    plinth.receiveShadow = true;
    hGroup.add(plinth);

    // Ground story
    const body1 = new THREE.Mesh(new THREE.BoxGeometry(spec.w, spec.h1, spec.d), wallMat);
    body1.position.y = 0.45 + spec.h1 / 2;
    body1.castShadow = true;
    body1.receiveShadow = true;
    hGroup.add(body1);

    // Timber corner posts
    for (const cx of [-spec.w / 2, spec.w / 2]) {
      for (const cz of [-spec.d / 2, spec.d / 2]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, spec.h1, 0.22), timberMat);
        beam.position.set(cx, 0.45 + spec.h1 / 2, cz);
        hGroup.add(beam);
      }
    }

    // Front Door & Overhang on +Z face
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.9, 0.14), timberMat);
    door.position.set(0, 1.35, spec.d / 2 + 0.04);
    hGroup.add(door);

    const doorStep = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 0.6), stoneBrickMat);
    doorStep.position.set(0, 0.11, spec.d / 2 + 0.35);
    hGroup.add(doorStep);

    // Lit front & side windows
    addWindow(hGroup, -spec.w * 0.28, 1.65, spec.d / 2 + 0.05, 0);
    addWindow(hGroup, spec.w * 0.28, 1.65, spec.d / 2 + 0.05, 0);
    addWindow(hGroup, spec.w / 2 + 0.05, 1.65, 0, Math.PI / 2);

    let roofBaseY = 0.45 + spec.h1;
    let roofW = spec.w + 0.7;
    let roofD = spec.d + 0.7;

    if (spec.stories === 2) {
      const h2 = 2.45;
      const body2 = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.4, h2, spec.d + 0.4), warmPlasterMat);
      body2.position.y = roofBaseY + h2 / 2;
      body2.castShadow = true;
      hGroup.add(body2);

      // Horizontal timber divide
      const trim = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.55, 0.22, spec.d + 0.55), timberMat);
      trim.position.y = roofBaseY;
      hGroup.add(trim);

      addWindow(hGroup, -spec.w * 0.24, roofBaseY + 1.25, (spec.d + 0.4) / 2 + 0.05, 0);
      addWindow(hGroup, spec.w * 0.24, roofBaseY + 1.25, (spec.d + 0.4) / 2 + 0.05, 0);

      if (spec.hasBalcony) {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 1.0), timberMat);
        deck.position.set(0, roofBaseY + 0.1, (spec.d + 0.4) / 2 + 0.48);
        hGroup.add(deck);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 0.1), timberMat);
        rail.position.set(0, roofBaseY + 0.45, (spec.d + 0.4) / 2 + 0.92);
        hGroup.add(rail);
      }

      roofBaseY += h2;
      roofW += 0.45;
      roofD += 0.45;
    }

    // Pitched roof slopes
    const slopeDepth = roofD * 0.62;
    const slopeL = new THREE.Mesh(new THREE.BoxGeometry(roofW, 0.24, slopeDepth), roofMat);
    slopeL.position.set(0, roofBaseY + 0.88, -roofD * 0.24);
    slopeL.rotation.x = -0.58;
    slopeL.castShadow = true;
    hGroup.add(slopeL);

    const slopeR = new THREE.Mesh(new THREE.BoxGeometry(roofW, 0.24, slopeDepth), roofMat);
    slopeR.position.set(0, roofBaseY + 0.88, roofD * 0.24);
    slopeR.rotation.x = 0.58;
    slopeR.castShadow = true;
    hGroup.add(slopeR);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.15, 0.24, 0.34), timberMat);
    ridge.position.set(0, roofBaseY + 1.72, 0);
    hGroup.add(ridge);

    if (spec.hasChimney) {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.2, 0.72), stoneBrickMat);
      ch.position.set(spec.w * 0.28, roofBaseY + 1.4, -spec.d * 0.18);
      hGroup.add(ch);
      const worldOffset = new THREE.Vector3(spec.w * 0.28, roofBaseY + 2.65, -spec.d * 0.18).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        spec.yaw
      );
      addSmokeStack(spec.x + worldOffset.x, worldOffset.y, spec.z + worldOffset.z, 4);
    }

    if (spec.hasFence) {
      const fenceL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.75, 1.8), timberMat);
      fenceL.position.set(-spec.w / 2 - 0.5, 0.38, spec.d / 2 + 0.9);
      hGroup.add(fenceL);
    }

    group.add(hGroup);
    const radiusBound = Math.max(spec.w, spec.d) * 0.5 + 0.35;
    colliders.push({
      type: 'box',
      x: spec.x,
      z: spec.z,
      halfW: Math.abs(Math.cos(spec.yaw)) > 0.6 ? spec.w / 2 + 0.35 : spec.d / 2 + 0.35,
      halfD: Math.abs(Math.cos(spec.yaw)) > 0.6 ? spec.d / 2 + 0.35 : spec.w / 2 + 0.35,
      height: roofBaseY + 1.5,
      blocksCamera: true,
    });
    void radiusBound;
  };

  buildMedievalHouse({
    x: -18.0,
    z: -1.5,
    w: 5.0,
    d: 5.4,
    h1: 2.8,
    stories: 2,
    yaw: Math.PI / 2,
    roof: 'terra',
    wall: 'plaster',
    hasBalcony: true,
    hasChimney: true,
  });
  buildMedievalHouse({
    x: -6.8,
    z: -15.4,
    w: 5.8,
    d: 4.8,
    h1: 2.6,
    stories: 1,
    yaw: 0,
    roof: 'slate',
    wall: 'brick',
    hasChimney: true,
    hasFence: true,
  });
  buildMedievalHouse({
    x: 6.8,
    z: -15.4,
    w: 5.4,
    d: 5.2,
    h1: 2.9,
    stories: 2,
    yaw: 0.08,
    roof: 'terra',
    wall: 'warm',
    hasBalcony: false,
    hasChimney: true,
  });
  buildMedievalHouse({
    x: 18.2,
    z: -13.2,
    w: 5.2,
    d: 5.4,
    h1: 2.7,
    stories: 2,
    yaw: -Math.PI / 2,
    roof: 'slate',
    wall: 'plaster',
    hasBalcony: true,
  });
  buildMedievalHouse({
    x: 18.0,
    z: 13.8,
    w: 5.8,
    d: 5.0,
    h1: 2.7,
    stories: 2,
    yaw: Math.PI,
    roof: 'terra',
    wall: 'brick',
    hasChimney: true,
  });
  buildMedievalHouse({
    x: -17.5,
    z: 15.2,
    w: 5.6,
    d: 4.8,
    h1: 2.5,
    stories: 1,
    yaw: Math.PI,
    roof: 'slate',
    wall: 'warm',
    hasFence: true,
  });

  // =========================================================================
  // 7. FORTIFICATIONS: SEGMENTED PERIMETER WALL, WATCHTOWERS, BANNERS
  // =========================================================================
  const addWallSegment = (x: number, z: number, w: number, h: number, d: number, merlonsAlongX = true) => {
    const gy = getGroundHeight(x, z);
    // Extend foundation deep (-3m) into terrain so exterior slopes never expose wall bottoms
    const totalH = h + 3.0;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, totalH, d), stoneBrickMat);
    wall.position.set(x, gy + h / 2 - 1.5, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    // Timber walkway & parapet ledge
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.28, d + 0.3), timberMat);
    ledge.position.set(x, gy + h - 0.15, z);
    group.add(ledge);

    // Stone battlements / merlons along top
    const span = merlonsAlongX ? w : d;
    const count = Math.max(2, Math.floor(span / 2.4));
    for (let i = 0; i < count; i++) {
      const offset = -span / 2 + 1.1 + i * (span / count);
      const merlon = new THREE.Mesh(
        new THREE.BoxGeometry(merlonsAlongX ? 1.15 : 0.6, 0.95, merlonsAlongX ? 0.6 : 1.15),
        stoneBrickMat
      );
      merlon.position.set(
        merlonsAlongX ? x + offset : x + (x < 0 ? -d / 2 + 0.35 : d / 2 - 0.35),
        gy + h + 0.45,
        merlonsAlongX ? z + (z < 0 ? -d / 2 + 0.35 : d / 2 - 0.35) : z + offset
      );
      merlon.castShadow = true;
      group.add(merlon);
    }

    colliders.push({ type: 'box', x, z, halfW: w / 2 + 0.3, halfD: d / 2 + 0.3, height: h + 1, blocksCamera: true });
  };

  const addWatchtower = (x: number, z: number, height = 8.8, withBanner = false) => {
    const gy = getGroundHeight(x, z);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.8, height + 4.0, 3.8), stoneBrickMat);
    tower.position.set(x, gy + height / 2 - 2.0, z);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.7, 4.3), timberMat);
    crown.position.set(x, gy + height + 0.2, z);
    group.add(crown);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.8, 4), roofSlateMat);
    roof.position.set(x, gy + height + 1.9, z);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);

    if (withBanner) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 5), darkIronMat);
      pole.position.set(x, gy + height + 3.8, z);
      group.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.1, 1, 2), bannerMat);
      flag.position.set(x + 0.72, gy + height + 3.6, z);
      group.add(flag);
      flagsToSway.push(flag);
    }

    colliders.push({ type: 'box', x, z, halfW: 2.1, halfD: 2.1, height: height + 1, blocksCamera: true });
  };

  // North Perimeter Wall (opening x: -4.2..+4.2 -> road to Floresta Enraizada)
  addWallSegment(-14.0, -20.0, 19.6, 5.4, 2.1, true);
  addWallSegment(14.0, -20.0, 19.6, 5.4, 2.1, true);
  const northArchLintel = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.5, 2.3), stoneBrickMat);
  northArchLintel.position.set(0, 5.1, -20.0);
  northArchLintel.castShadow = true;
  group.add(northArchLintel);

  // West Perimeter Wall (opening z: -4.2..+4.2 -> road to Catacumbas)
  addWallSegment(-24.0, -12.0, 2.1, 5.4, 15.6, false);
  addWallSegment(-24.0, 12.0, 2.1, 5.4, 15.6, false);
  const westArchLintel = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 9.2), stoneBrickMat);
  westArchLintel.position.set(-24.0, 5.1, 0);
  westArchLintel.castShadow = true;
  group.add(westArchLintel);

  // East Perimeter Wall (opening z: -4.2..+4.2 -> road to Fortaleza Rubra)
  addWallSegment(24.0, -12.0, 2.1, 5.4, 15.6, false);
  addWallSegment(24.0, 12.0, 2.1, 5.4, 15.6, false);
  const eastArchLintel = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 9.2), stoneBrickMat);
  eastArchLintel.position.set(24.0, 5.1, 0);
  eastArchLintel.castShadow = true;
  group.add(eastArchLintel);

  // South Perimeter Wall (flanking Monumental Gatehouse opening x: -3.3..+3.3 at z=+20)
  addWallSegment(-14.6, 20.0, 18.8, 5.8, 2.4, true);
  addWallSegment(14.6, 20.0, 18.8, 5.8, 2.4, true);

  // Corner & South Gatehouse Watchtowers
  addWatchtower(-24.0, -20.0, 8.6, true);
  addWatchtower(24.0, -20.0, 8.6, true);
  addWatchtower(-24.0, 20.0, 8.8, true);
  addWatchtower(24.0, 20.0, 8.8, true);
  addWatchtower(-4.9, 20.0, 9.8, true);
  addWatchtower(4.9, 20.0, 9.8, true);

  // =========================================================================
  // 8. MONUMENTAL SOUTH GATE, ANIMATED PORTCULLIS, CRANK, GEARS, GUARD & SLIME
  // =========================================================================
  // Tall stone lintel & gatehouse parapet spanning above the South Gate
  const gateArchTop = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.3, 2.6), stoneBrickMat);
  gateArchTop.position.set(0, 6.2, 20.0);
  gateArchTop.castShadow = true;
  group.add(gateArchTop);

  // Stone side grooves for the sliding portcullis
  for (const gx of [-3.1, 3.1]) {
    const groove = new THREE.Mesh(new THREE.BoxGeometry(0.42, 5.2, 0.72), darkIronMat);
    groove.position.set(gx, 2.6, 20.0);
    group.add(groove);
  }

  // Heavy Oak + Iron Portcullis Gate (bottom sits flush at local y=0 when group.position.y = 0)
  const gateGroup = new THREE.Group();
  gateGroup.position.set(0, 4.5, 20.0); // Starts raised before Cutscene 2 drops it to y=0!

  const gateWoodPanel = new THREE.Mesh(new THREE.BoxGeometry(5.8, 4.4, 0.34), timberMat);
  gateWoodPanel.position.y = 2.2;
  gateWoodPanel.castShadow = true;
  gateWoodPanel.receiveShadow = true;
  gateGroup.add(gateWoodPanel);

  // Vertical iron spikes & horizontal reinforced bars
  for (let i = -3; i <= 3; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.5, 0.44), darkIronMat);
    bar.position.set(i * 0.8, 2.25, 0);
    gateGroup.add(bar);
  }
  for (const by of [0.35, 1.5, 2.8, 4.05]) {
    const hbar = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.22, 0.46), darkIronMat);
    hbar.position.set(0, by, 0);
    gateGroup.add(hbar);
  }
  group.add(gateGroup);

  // Dynamic collider for the South Gate (height=0 when raised/open, 4.5 when closed)
  const gateCollider: WorldCollider = {
    type: 'box',
    x: 0,
    z: 20.0,
    halfW: 3.1,
    halfD: 0.7,
    height: 0,
    blocksCamera: true,
  };
  colliders.push(gateCollider);

  // Winch / Crank Mechanism beside inner South Gatehouse (x=3.4, z=18.3)
  const winchStand = new THREE.Group();
  winchStand.position.set(3.4, 0, 18.3);

  const standPost = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.65, 0.65), timberMat);
  standPost.position.y = 0.82;
  standPost.castShadow = true;
  winchStand.add(standPost);

  // Rotating Crank Wheel + Handle
  const crankGroup = new THREE.Group();
  crankGroup.position.set(-0.38, 1.25, 0);
  const crankHub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.3, 8), darkIronMat);
  crankHub.rotation.z = Math.PI / 2;
  crankGroup.add(crankHub);
  const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.14), darkIronMat);
  crankArm.position.set(-0.1, 0.25, 0);
  crankGroup.add(crankArm);
  const crankGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 6), timberMat);
  crankGrip.rotation.z = Math.PI / 2;
  crankGrip.position.set(-0.24, 0.52, 0);
  crankGroup.add(crankGrip);
  winchStand.add(crankGroup);

  // Meshing Cogged Gears
  const makeGear = (radius: number) => {
    const g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.14, 10), darkIronMat);
    disc.rotation.x = Math.PI / 2;
    g.add(disc);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.16), goldTrimMat);
      tooth.position.set(Math.cos(a) * (radius + 0.05), Math.sin(a) * (radius + 0.05), 0);
      tooth.rotation.z = a;
      g.add(tooth);
    }
    return g;
  };
  const gear1 = makeGear(0.34);
  gear1.position.set(0, 1.38, 0.38);
  winchStand.add(gear1);

  const gear2 = makeGear(0.24);
  gear2.position.set(0.42, 1.85, 0.38);
  winchStand.add(gear2);

  group.add(winchStand);
  colliders.push({ type: 'circle', x: 3.4, z: 18.3, radius: 0.65, height: 1.7, blocksCamera: false });

  // Hanging Iron Chains above Gate tracking gate descent
  const chainLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6), darkIronMat);
  chainLeft.position.set(-2.1, 5.0, 19.65);
  group.add(chainLeft);
  const chainRight = chainLeft.clone();
  chainRight.position.x = 2.1;
  group.add(chainRight);

  // Gate Guard NPC (Halberdier)
  const guardHomePos = new THREE.Vector3(2.0, 0, 18.0);
  const guardRig = buildArticulatedNpcRig('guard');
  guardRig.root.position.copy(guardHomePos);
  guardRig.root.rotation.y = Math.PI;
  group.add(guardRig.root);
  colliders.push({ type: 'circle', x: 2.0, z: 18.0, radius: 0.55, height: 1.8, blocksCamera: false });

  // Gate Slime outside on the bridge approach (for Cutscene 2!)
  const gateSlime = buildSlimeRig('#4ade80');
  gateSlime.root.position.set(0, 0, 23.6);
  gateSlime.root.rotation.y = Math.PI;
  group.add(gateSlime.root);

  // =========================================================================
  // 9. EXTREMELY ELEVATED STONE ARCH BRIDGE (z=20.5..50) + DEEP GORGE + EXTERIOR
  // =========================================================================
  const bridgeGroup = new THREE.Group();

  // Bridge roadway deck (y=0 across z=20.5..48.5)
  const deckGeo = new THREE.BoxGeometry(6.8, 1.4, 29.0);
  const deck = new THREE.Mesh(deckGeo, stoneBrickMat);
  deck.position.set(0, -0.7, 34.5);
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridgeGroup.add(deck);

  // Bridge cobblestone surface
  const bridgeCobble = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 29.0), cobbleMat);
  bridgeCobble.rotation.x = -Math.PI / 2;
  bridgeCobble.position.set(0, 0.03, 34.5);
  bridgeCobble.receiveShadow = true;
  bridgeGroup.add(bridgeCobble);

  // Southern bridge ramp descending cleanly onto exterior ridge (z=48.5..55.5)
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.4, 7.6), stoneBrickMat);
  ramp.position.set(0, -1.65, 52.0);
  ramp.rotation.x = 0.27;
  ramp.receiveShadow = true;
  bridgeGroup.add(ramp);

  // Parapet stone walls & pillars along bridge sides (colliders keep player from falling)
  for (const bx of [-3.55, 3.55]) {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.15, 29.5), stoneBrickMat);
    parapet.position.set(bx, 0.55, 34.5);
    parapet.castShadow = true;
    bridgeGroup.add(parapet);
    colliders.push({ type: 'box', x: bx, z: 36.0, halfW: 0.45, halfD: 16.5, height: 1.5, blocksCamera: false });

    // Torch posts along the elevated bridge
    for (const tz of [25, 34, 43]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.8, 0.68), stoneBrickMat);
      post.position.set(bx, 0.9, tz);
      bridgeGroup.add(post);
      const torch = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshStandardMaterial({ color: '#fb923c', emissive: '#f97316', emissiveIntensity: 1.7 })
      );
      torch.position.set(bx, 2.0, tz);
      bridgeGroup.add(torch);
    }
  }

  // Massive Vertical Bridge Piers descending deep into the rocky chasm (y=-12.5..0)
  for (const pz of [24.0, 32.0, 40.0, 48.0]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(6.2, 13.0, 2.4), stoneBrickMat);
    pier.position.set(0, -6.9, pz);
    pier.castShadow = true;
    pier.receiveShadow = true;
    bridgeGroup.add(pier);
  }

  // Stone Arch Spans under the bridge between piers
  for (const az of [28.0, 36.0, 44.0]) {
    const archSpan = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 5.8, 10, 1, false, 0, Math.PI), mossStoneMat);
    archSpan.rotation.z = Math.PI / 2;
    archSpan.rotation.y = Math.PI / 2;
    archSpan.position.set(0, -3.4, az);
    bridgeGroup.add(archSpan);
  }

  group.add(bridgeGroup);

  // Exterior Countryside Trees, Rocks, & Grass Clusters (visible from bridge & walls!)
  const extFoliageMat = new THREE.MeshStandardMaterial({ color: '#3b5733', roughness: 0.9 });
  const barkMat = new THREE.MeshStandardMaterial({ map: textures.bark, roughness: 0.94 });
  const addExteriorTree = (x: number, z: number, scale = 1.0) => {
    const gy = getGroundHeight(x, z);
    const tree = new THREE.Group();
    tree.position.set(x, gy, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.48 * scale, 3.6 * scale, 6), barkMat);
    trunk.position.y = 1.8 * scale;
    trunk.castShadow = true;
    tree.add(trunk);

    const crown1 = new THREE.Mesh(new THREE.ConeGeometry(1.7 * scale, 3.0 * scale, 6), extFoliageMat);
    crown1.position.y = 4.0 * scale;
    crown1.castShadow = true;
    tree.add(crown1);

    const crown2 = new THREE.Mesh(new THREE.ConeGeometry(1.25 * scale, 2.4 * scale, 6), extFoliageMat);
    crown2.position.y = 5.4 * scale;
    tree.add(crown2);

    group.add(tree);
    treesToSway.push(tree);
    colliders.push({ type: 'circle', x, z, radius: 0.65 * scale, height: 4.5, blocksCamera: true });
  };

  const exteriorTreeCoords: [number, number, number][] = [
    [-16, 56, 1.15], [16, 56, 1.1], [-24, 62, 1.3], [24, 64, 1.25],
    [-11, 66, 1.0], [11, 67, 1.05], [-20, 76, 1.25], [20, 76, 1.3],
    [-8, 80, 1.1], [9, 82, 1.15], [-32, 34, 1.2], [32, 38, 1.25],
    [-34, 48, 1.15], [34, 50, 1.15],
  ];
  for (const [tx, tz, ts] of exteriorTreeCoords) addExteriorTree(tx, tz, ts);

  // Exterior mossy boulders along gorge & road
  const rockCoords: [number, number, number][] = [
    [-8, 54, 1.2], [8.5, 55, 1.3], [-14, 61, 1.0], [15, 63, 1.15],
    [-6, 72, 0.9], [7, 74, 1.1], [-18, 28, 1.4], [19, 30, 1.5],
  ];
  for (const [rx, rz, rs] of rockCoords) {
    const gy = getGroundHeight(rx, rz);
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 0), mossStoneMat);
    boulder.position.set(rx, gy + rs * 0.55, rz);
    boulder.castShadow = true;
    group.add(boulder);
    colliders.push({ type: 'circle', x: rx, z: rz, radius: rs * 0.85, height: rs * 1.3, blocksCamera: false });
  }

  // =========================================================================
  // 10. LIVING VILLAGERS (Tavernkeeper, Patrons, Strolling Townsfolk)
  // =========================================================================
  // Seated/standing Tavern patrons
  const patron1 = buildArticulatedNpcRig('villager', '#475569');
  patron1.root.position.set(-13.8, 0, -12.6);
  patron1.root.rotation.y = Math.PI / 2;
  group.add(patron1.root);

  const patron2 = buildArticulatedNpcRig('villager', '#3f6212');
  patron2.root.position.set(-13.8, 0, -8.2);
  patron2.root.rotation.y = -Math.PI / 2;
  group.add(patron2.root);

  // Strolling Townsfolk in Plaza & Market Street
  const walkerSpecs: { color: string; waypoints: [number, number][]; speed: number }[] = [
    {
      color: '#6b4c35',
      waypoints: [[7.8, 7.5], [7.8, -6.5], [4.5, -5.5], [4.8, 6.0]],
      speed: 1.45,
    },
    {
      color: '#4338ca',
      waypoints: [[-5.2, 4.8], [-5.2, -3.5], [3.5, -4.5], [3.5, 4.8]],
      speed: 1.3,
    },
    {
      color: '#7c2d12',
      waypoints: [[-2.5, 11.5], [-8.0, 9.5], [-3.0, 6.2], [2.5, 10.5]],
      speed: 1.35,
    },
  ];
  for (const ws of walkerSpecs) {
    const rig = buildArticulatedNpcRig('villager', ws.color);
    const [sx, sz] = ws.waypoints[0];
    rig.root.position.set(sx, 0, sz);
    group.add(rig.root);
    villagers.push({
      rig,
      waypoints: ws.waypoints,
      wpIdx: 1,
      x: sx,
      z: sz,
      yaw: 0,
      speed: ws.speed,
    });
  }

  return {
    fountainRipples,
    fountainDrops,
    smokePuffs,
    flagsToSway,
    blacksmithRig,
    forgeLight,
    forgeSparkOrigin: new THREE.Vector3(-15.0, 1.0, 6.7),
    anvilPos: new THREE.Vector3(-11.6, 1.0, 8.2),
    guardRig,
    guardHomePos,
    crankGroup,
    gear1,
    gear2,
    chainLeft,
    chainRight,
    gateGroup,
    gateCollider,
    gateSlime,
    villagers,
    treesToSway,
  };
}
