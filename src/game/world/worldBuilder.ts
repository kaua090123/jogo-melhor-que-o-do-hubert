import * as THREE from 'three';
import { NPCS, WORLD_INSCRIPTIONS } from '../data/lore';
import type { PixelTextureSet } from '../render/pixelTextures';
import { buildBossAltarMesh, buildNpcMesh, buildShrineMesh } from '../render/proceduralModels';
import type { RegionId } from '../types';
import { buildWalledVillageAndBridge, type VillageHandles } from './villageBuilder';

export interface CircleCollider {
  type: 'circle';
  x: number;
  z: number;
  radius: number;
  height: number;
  blocksCamera?: boolean;
  dynamicId?: string;
}

export interface BoxCollider {
  type: 'box';
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
  blocksCamera?: boolean;
}

export type WorldCollider = CircleCollider | BoxCollider;

export interface ShrineNode {
  id: string;
  name: string;
  regionId: RegionId;
  x: number;
  z: number;
  ember: THREE.Mesh;
  light: THREE.PointLight;
}

export interface NpcNode {
  id: string;
  x: number;
  z: number;
  mesh: THREE.Group;
}

export interface ChestNode {
  id: string;
  x: number;
  z: number;
  itemId: string;
  requiresKey?: string;
  opened: boolean;
  lid: THREE.Mesh;
}

/**
 * Underlying terrain height for the ground mesh.
 * Carves a dramatic deep canyon (down to -10.5m) underneath the southern elevated bridge (z=22..51).
 */
export function getTerrainMeshHeight(x: number, z: number): number {
  // Flat boss arena in Floresta Enraizada (z around -66)
  const distArena = Math.hypot(x - 0, z + 66);
  if (distArena < 22) return 0;

  // Flat walled city Vila das Cinzas + wing corridors
  if (Math.abs(x) <= 25 && z >= -21 && z <= 21) return 0;
  if (Math.abs(x) <= 58 && z >= -20 && z <= 16) return 0;

  // Deep canyon gorge beneath the elevated Southern Bridge (z: 21..53)
  if (z > 20.5 && z < 54.0) {
    const canyonBand =
      z < 26.0
        ? THREE.MathUtils.smoothstep(z, 20.5, 26.0)
        : z > 47.0
        ? 1 - THREE.MathUtils.smoothstep(z, 47.0, 54.0)
        : 1.0;
    const ridgeFlank = THREE.MathUtils.clamp(1 - Math.max(0, Math.abs(x) - 24) / 30, 0.25, 1.0);
    const canyonDepth = -10.8 * canyonBand * ridgeFlank;
    const southSlope = z > 49 ? -2.0 * THREE.MathUtils.smoothstep(z, 49, 55) : 0;
    return Math.min(canyonDepth, southSlope);
  }

  // Southern exterior rolling hills beyond bridgehead (z >= 54)
  if (z >= 54.0) {
    const hill = Math.sin(x * 0.08) * Math.cos((z - 54) * 0.08) * 0.55;
    const roadFlat = Math.abs(x) < 4.5 ? 0 : THREE.MathUtils.clamp((Math.abs(x) - 4.5) / 8, 0, 1);
    return -2.0 + hill * roadFlat;
  }

  // Gentle natural undulation in north/flank wilds
  const wave = Math.sin(x * 0.06) * Math.cos(z * 0.06) * 0.35;
  const blend = THREE.MathUtils.clamp((distArena - 22) / 8, 0, 1);
  return wave * blend;
}

/**
 * Walkable collision height for characters/entities, including the Elevated Bridge deck!
 */
export function getGroundHeight(x: number, z: number): number {
  if (Math.abs(x) <= 3.7 && z >= 19.5 && z <= 48.5) {
    return 0;
  }
  if (Math.abs(x) <= 3.7 && z > 48.5 && z < 55.5) {
    const t = THREE.MathUtils.clamp((z - 48.5) / 7.0, 0, 1);
    return -2.0 * t;
  }
  return getTerrainMeshHeight(x, z);
}

export function getRegionAtPosition(x: number, z: number): RegionId {
  if (z < -21) return 'floresta_enraizada';
  if (x < -25) return 'catacumbas_silencio';
  if (x > 25) return 'fortaleza_rubra';
  return 'vila_das_cinzas';
}

export interface BuiltWorld {
  group: THREE.Group;
  colliders: WorldCollider[];
  shrines: ShrineNode[];
  npcs: NpcNode[];
  chests: ChestNode[];
  altar: { x: number; z: number; orbs: THREE.Mesh[]; light: THREE.PointLight };
  ashParticles: THREE.Points;
  treesToSway: THREE.Object3D[];
  tempBossMeshes: THREE.Object3D[];
  village: VillageHandles;
}

export function buildWorld(scene: THREE.Scene, textures: PixelTextureSet): BuiltWorld {
  const group = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const shrines: ShrineNode[] = [];
  const npcs: NpcNode[] = [];
  const chests: ChestNode[] = [];
  const treesToSway: THREE.Object3D[] = [];
  const tempBossMeshes: THREE.Object3D[] = [];

  // Extended terrain beyond playable perimeter (no floating void box!)
  const terrainGeo = new THREE.PlaneGeometry(250, 250, 84, 84);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, getTerrainMeshHeight(vx, vz));
  }
  terrainGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.ashGround,
    roughness: 0.94,
    metalness: 0.04,
  });
  const terrain = new THREE.Mesh(terrainGeo, groundMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // Region ground overlays (offset Y >= 0.03 to avoid Z-fighting)
  const forestFloor = new THREE.Mesh(
    new THREE.CircleGeometry(38, 28),
    new THREE.MeshStandardMaterial({ map: textures.forestGround, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  forestFloor.rotation.x = -Math.PI / 2;
  forestFloor.position.set(0, 0.04, -58);
  forestFloor.receiveShadow = true;
  group.add(forestFloor);

  const cryptFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 36),
    new THREE.MeshStandardMaterial({ map: textures.cryptStone, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  cryptFloor.rotation.x = -Math.PI / 2;
  cryptFloor.position.set(-42, 0.04, -2);
  cryptFloor.receiveShadow = true;
  group.add(cryptFloor);

  const fortFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 36),
    new THREE.MeshStandardMaterial({ map: textures.basaltStone, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  fortFloor.rotation.x = -Math.PI / 2;
  fortFloor.position.set(42, 0.04, -2);
  fortFloor.receiveShadow = true;
  group.add(fortFloor);

  const ruinMat = new THREE.MeshStandardMaterial({ map: textures.ruinBrick, roughness: 0.88, metalness: 0.08 });
  const darkRockMat = new THREE.MeshStandardMaterial({ map: textures.mossRock, roughness: 0.92, metalness: 0.06 });
  const basaltMat = new THREE.MeshStandardMaterial({ map: textures.basaltStone, roughness: 0.86, metalness: 0.14 });
  const barkMat = new THREE.MeshStandardMaterial({ map: textures.bark, roughness: 0.95 });

  const addBoxWall = (x: number, z: number, w: number, h: number, d: number, mat = ruinMat, blocksCamera = true) => {
    const gy = getGroundHeight(x, z);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, gy + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    colliders.push({ type: 'box', x, z, halfW: w / 2 + 0.35, halfD: d / 2 + 0.35, height: h, blocksCamera });
  };

  const addPillar = (x: number, z: number, r: number, h: number, mat = ruinMat) => {
    const gy = getGroundHeight(x, z);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 1.05, h, 8), mat);
    mesh.position.set(x, gy + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    colliders.push({ type: 'circle', x, z, radius: r + 0.35, height: h, blocksCamera: true });
  };

  // === VILA DAS CINZAS RECONSTRUÍDA (Muralha, Casas, Forja, Mercado, Taberna, Fonte, Portão & Ponte) ===
  const village = buildWalledVillageAndBridge(group, colliders, textures, getGroundHeight);
  treesToSway.push(...village.treesToSway);

  // === FLORESTA ENRAIZADA (Corrupted trees + standing stones + Arena perimeter) ===
  const foliageMat = new THREE.MeshStandardMaterial({ color: '#273a29', roughness: 0.92 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#4ade80',
    emissive: '#16a34a',
    emissiveIntensity: 0.95,
    roughness: 0.22,
  });

  const addCorruptedTree = (x: number, z: number, scale = 1.0) => {
    const gy = getGroundHeight(x, z);
    const tree = new THREE.Group();
    tree.position.set(x, gy, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.55 * scale, 4.2 * scale, 6), barkMat);
    trunk.position.y = 2.1 * scale;
    trunk.castShadow = true;
    tree.add(trunk);

    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7 * scale, 0), foliageMat);
    canopy.position.y = 4.5 * scale;
    canopy.castShadow = true;
    tree.add(canopy);

    if (Math.abs(x + z) % 2 < 1) {
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.26 * scale, 0), crystalMat);
      crystal.position.set(0.42 * scale, 1.1 * scale, 0.25 * scale);
      tree.add(crystal);
    }

    group.add(tree);
    treesToSway.push(tree);
    colliders.push({ type: 'circle', x, z, radius: 0.75 * scale, height: 4.5 * scale, blocksCamera: true });
  };

  const treeCoords: [number, number, number][] = [
    [-12, -26, 1.1], [12, -26, 1.0], [-16, -34, 1.2], [16, -35, 1.15],
    [-10, -44, 0.95], [11, -43, 1.05], [-22, -52, 1.3], [22, -52, 1.25],
    [-26, -66, 1.35], [26, -66, 1.35], [-20, -82, 1.25], [20, -82, 1.25],
    [-8, -88, 1.3], [8, -88, 1.3], [0, -92, 1.4],
  ];
  for (const [tx, tz, ts] of treeCoords) addCorruptedTree(tx, tz, ts);

  // Natural arena perimeter stones around (0, -66) radius ~21
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    if (Math.sin(a) > 0.72) continue;
    const ax = Math.cos(a) * 21.5;
    const az = -66 + Math.sin(a) * 21.5;
    addPillar(ax, az, 1.35, 3.8 + (i % 3) * 0.9, darkRockMat);
  }

  // === CATACUMBAS DO SILÊNCIO (West wing: x -26..-58) ===
  addBoxWall(-26, -13, 2, 4.2, 10);
  addBoxWall(-26, 9, 2, 4.2, 10);
  addBoxWall(-58, -2, 2.5, 4.8, 36);
  addBoxWall(-42, -20, 32, 4.5, 2.5);
  addBoxWall(-42, 16, 32, 4.5, 2.5);
  addPillar(-34, -8, 0.85, 4.6, ruinMat);
  addPillar(-34, 4, 0.85, 4.6, ruinMat);
  addPillar(-48, -8, 0.85, 4.6, ruinMat);
  addPillar(-48, 4, 0.85, 4.6, ruinMat);

  // === FORTALEZA RUBRA (East wing: x 26..58) ===
  addBoxWall(26, -13, 2, 4.2, 10, basaltMat);
  addBoxWall(26, 9, 2, 4.2, 10, basaltMat);
  addBoxWall(58, -2, 2.5, 5.2, 36, basaltMat);
  addBoxWall(42, -20, 32, 4.8, 2.5, basaltMat);
  addBoxWall(42, 16, 32, 4.8, 2.5, basaltMat);
  addPillar(35, -9, 1.0, 4.8, basaltMat);
  addPillar(35, 5, 1.0, 4.8, basaltMat);
  const emberLight = new THREE.PointLight('#f97316', 3.5, 22, 1.6);
  emberLight.position.set(44, 3.2, -2);
  group.add(emberLight);

  // === SANTUÁRIOS ===
  const shrineConfigs: { id: string; name: string; regionId: RegionId; x: number; z: number }[] = [
    { id: 'santuario_vila', name: 'Santuário da Vila das Cinzas', regionId: 'vila_das_cinzas', x: -6.5, z: -6.5 },
    { id: 'santuario_floresta', name: 'Santuário da Raiz Antiga', regionId: 'floresta_enraizada', x: -8, z: -28 },
  ];
  for (const sc of shrineConfigs) {
    const built = buildShrineMesh();
    const gy = getGroundHeight(sc.x, sc.z);
    built.group.position.set(sc.x, gy, sc.z);
    group.add(built.group);
    colliders.push({ type: 'circle', x: sc.x, z: sc.z, radius: 1.15, height: 2.5, blocksCamera: false });
    shrines.push({ ...sc, ember: built.ember, light: built.light });
  }

  // === ALTAR DO VIGIA ===
  const altarPos = { x: 0, z: -43 };
  const builtAltar = buildBossAltarMesh();
  builtAltar.group.position.set(altarPos.x, getGroundHeight(altarPos.x, altarPos.z), altarPos.z);
  group.add(builtAltar.group);
  colliders.push({ type: 'circle', x: altarPos.x, z: altarPos.z, radius: 1.75, height: 2.2, blocksCamera: false });

  // === NPCS IN VILA DAS CINZAS (Forge, Market Stalls, Tavern) ===
  const npcPlacements: { id: string; x: number; z: number; color: string; lookX: number; lookZ: number; skipMesh?: boolean }[] = [
    { id: 'ferreiro_cinzas', x: -10.2, z: 8.2, color: '#475569', lookX: -12, lookZ: 8.2, skipMesh: true },
    { id: 'mercador_cinzas', x: 11.4, z: 6.5, color: '#7f1d1d', lookX: 8, lookZ: 6.5 },
    { id: 'herbalista_cinzas', x: 11.4, z: 0.5, color: '#365314', lookX: 8, lookZ: 0.5 },
    { id: 'comerciante_reliquias', x: 11.4, z: -5.5, color: '#4c1d95', lookX: 8, lookZ: -5.5 },
    { id: 'taberneiro_cinzas', x: -13.2, z: -10.5, color: '#78350f', lookX: -9, lookZ: -10.5 },
  ];
  for (const np of npcPlacements) {
    if (!NPCS[np.id]) continue;
    if (np.skipMesh) {
      npcs.push({ id: np.id, x: np.x, z: np.z, mesh: village.blacksmithRig.root });
      continue;
    }
    const mesh = buildNpcMesh(np.color);
    mesh.position.set(np.x, getGroundHeight(np.x, np.z), np.z);
    mesh.lookAt(np.lookX, mesh.position.y, np.lookZ);
    group.add(mesh);
    colliders.push({ type: 'circle', x: np.x, z: np.z, radius: 0.65, height: 1.8, blocksCamera: false });
    npcs.push({ id: np.id, x: np.x, z: np.z, mesh });
  }

  // === INSCRIPTION STELAE ===
  const stelaMat = new THREE.MeshStandardMaterial({ map: textures.runeStone, roughness: 0.85, emissive: '#14532d', emissiveIntensity: 0.25 });
  for (const ins of WORLD_INSCRIPTIONS) {
    const gy = getGroundHeight(ins.x, ins.z);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.8, 0.35), stelaMat);
    slab.position.set(ins.x, gy + 0.9, ins.z);
    slab.castShadow = true;
    group.add(slab);
    colliders.push({ type: 'circle', x: ins.x, z: ins.z, radius: 0.65, height: 1.8, blocksCamera: false });
  }

  // === HIDDEN CHESTS (Catacumbas & Fortaleza Rubra) ===
  const chestConfigs = [
    { id: 'bau_catacumbas', x: -52, z: -2, itemId: 'lamina_silencio', requiresKey: 'chave_catacumbas' },
    { id: 'bau_fortaleza', x: 52, z: -8, itemId: 'armadura_rubra' },
    { id: 'bau_fortaleza_arco', x: 50, z: 8, itemId: 'arco_rubro' },
  ];
  const chestBodyMat = new THREE.MeshStandardMaterial({ color: '#452b1a', roughness: 0.75, metalness: 0.25 });
  const chestTrimMat = new THREE.MeshStandardMaterial({ color: '#d4a359', roughness: 0.35, metalness: 0.8 });
  for (const cc of chestConfigs) {
    const gy = getGroundHeight(cc.x, cc.z);
    const cGroup = new THREE.Group();
    cGroup.position.set(cc.x, gy, cc.z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.72), chestBodyMat);
    base.position.y = 0.275;
    base.castShadow = true;
    cGroup.add(base);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.24, 0.76), chestTrimMat);
    lid.position.y = 0.65;
    cGroup.add(lid);
    group.add(cGroup);
    chests.push({ ...cc, opened: false, lid });
  }

  // === ASH / ATMOSPHERIC PARTICLES (Capped at 260 for optimal performance) ===
  const particleCount = 260;
  const pPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 95;
    pPos[i * 3 + 1] = 0.4 + Math.random() * 14;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 140 - 10;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: '#d6cfc4',
    size: 0.16,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const ashParticles = new THREE.Points(pGeo, pMat);
  group.add(ashParticles);

  scene.add(group);

  return {
    group,
    colliders,
    shrines,
    npcs,
    chests,
    altar: { x: altarPos.x, z: altarPos.z, orbs: builtAltar.orbs, light: builtAltar.light },
    ashParticles,
    treesToSway,
    tempBossMeshes,
    village,
  };
}

