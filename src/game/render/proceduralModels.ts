import * as THREE from 'three';
import { getItemById } from '../data/items';
import type { ClassDef, RaceDef } from '../types';
import type { PixelTextureSet } from './pixelTextures';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponMount: THREE.Group;
  shieldMount: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  cloak: THREE.Mesh;
}

export function buildWeaponMesh(weaponId: string): THREE.Group {
  const item = getItemById(weaponId);
  const tint = item?.visualTint ?? '#94a3b8';
  const archetype = item?.weapon?.archetype ?? 'espada';
  const group = new THREE.Group();

  const metalMat = new THREE.MeshStandardMaterial({
    color: tint,
    roughness: 0.35,
    metalness: 0.78,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: '#3f2e21',
    roughness: 0.85,
    metalness: 0.05,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#b48a4e',
    roughness: 0.3,
    metalness: 0.85,
  });

  if (weaponId === 'martelo_coracao_enraizado') {
    // Legendary boss hammer: huge carved stone head, mossy roots, glowing green crystal core
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.45, 7), gripMat);
    shaft.position.y = 0.55;
    shaft.castShadow = true;
    group.add(shaft);

    const rootMat = new THREE.MeshStandardMaterial({ color: '#3b4d2b', roughness: 0.9, metalness: 0.05 });
    const rootWrap = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 5, 8), rootMat);
    rootWrap.position.y = 0.9;
    rootWrap.rotation.x = Math.PI / 2.4;
    group.add(rootWrap);

    const stoneMat = new THREE.MeshStandardMaterial({ color: '#50564f', roughness: 0.88, metalness: 0.1 });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.76), stoneMat);
    head.position.y = 1.28;
    head.castShadow = true;
    group.add(head);

    const crystalMat = new THREE.MeshStandardMaterial({
      color: '#4ade80',
      emissive: '#22c55e',
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.2,
    });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), crystalMat);
    core.position.set(0, 1.28, 0);
    core.scale.set(1.35, 0.9, 1.1);
    group.add(core);
    return group;
  }

  if (archetype === 'espada' || archetype === 'espadao') {
    const isGreat = archetype === 'espadao';
    const len = isGreat ? 1.55 : 1.05;
    const width = isGreat ? 0.14 : 0.08;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.28, 6), gripMat);
    grip.position.y = 0.05;
    group.add(grip);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(isGreat ? 0.44 : 0.3, 0.06, 0.08), goldMat);
    guard.position.y = 0.2;
    group.add(guard);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(width, len, 0.03), metalMat);
    blade.position.y = 0.2 + len / 2;
    blade.castShadow = true;
    group.add(blade);
  } else if (archetype === 'adaga') {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.18, 6), gripMat);
    group.add(grip);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.06), goldMat);
    guard.position.y = 0.1;
    group.add(guard);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.5, 4), metalMat);
    blade.position.y = 0.35;
    blade.castShadow = true;
    group.add(blade);
  } else if (archetype === 'machado') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.1, 6), gripMat);
    shaft.position.y = 0.45;
    group.add(shaft);
    const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.07), metalMat);
    axeHead.position.set(0.12, 0.86, 0);
    axeHead.castShadow = true;
    group.add(axeHead);
  } else if (archetype === 'martelo') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.25, 6), gripMat);
    shaft.position.y = 0.5;
    group.add(shaft);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.52), metalMat);
    head.position.y = 1.08;
    head.castShadow = true;
    group.add(head);
  } else if (archetype === 'cajado') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.55, 6), gripMat);
    shaft.position.y = 0.6;
    group.add(shaft);
    const orbMat = new THREE.MeshStandardMaterial({
      color: tint,
      emissive: tint,
      emissiveIntensity: 1.1,
      roughness: 0.2,
      metalness: 0.2,
    });
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), orbMat);
    orb.position.y = 1.46;
    group.add(orb);
  } else if (archetype === 'arco') {
    const limbMat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.65, metalness: 0.2 });
    const curve = new THREE.TorusGeometry(0.62, 0.03, 5, 10, Math.PI * 1.15);
    const bow = new THREE.Mesh(curve, limbMat);
    bow.rotation.z = -Math.PI * 0.57;
    bow.position.set(0, 0.45, 0.12);
    bow.castShadow = true;
    group.add(bow);
    const stringMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 1.18, 4),
      new THREE.MeshBasicMaterial({ color: '#e2e8f0' })
    );
    stringMesh.position.set(0, 0.45, -0.05);
    group.add(stringMesh);
  }

  return group;
}

export function buildShieldMesh(shieldId: string | null): THREE.Group {
  const group = new THREE.Group();
  if (!shieldId) return group;
  const item = getItemById(shieldId);
  const tint = item?.visualTint ?? '#64748b';
  const isTower = shieldId === 'escudo_torre';

  const plateMat = new THREE.MeshStandardMaterial({
    color: tint,
    roughness: 0.4,
    metalness: 0.72,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: '#b48a4e',
    roughness: 0.35,
    metalness: 0.85,
  });

  if (isTower) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.96, 0.08), plateMat);
    body.castShadow = true;
    group.add(body);
    const boss = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.12), rimMat);
    group.add(boss);
  } else {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 8), plateMat);
    disc.rotation.x = Math.PI / 2;
    disc.castShadow = true;
    group.add(disc);
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), rimMat);
    center.position.z = 0.04;
    group.add(center);
  }
  return group;
}

export function buildPlayerRig(
  race: RaceDef,
  cls: ClassDef,
  weaponId: string,
  shieldId: string | null,
  armorTint = '#4c4d52'
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: race.appearance.skinColor, roughness: 0.78, metalness: 0.04 });
  const armorMat = new THREE.MeshStandardMaterial({ color: armorTint, roughness: 0.45, metalness: 0.62 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: cls.cloakColor, roughness: 0.88, metalness: 0.05 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: race.appearance.eyeColor,
    emissive: race.appearance.eyeColor,
    emissiveIntensity: 0.9,
  });

  const bulk = race.appearance.bulkScale;
  const height = race.appearance.heightScale;

  // Legs (bottom pivot at 0)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.15 * bulk, 0.68 * height, 0);
  const legMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.2 * bulk, 0.68 * height, 0.22), armorMat);
  legMeshL.position.y = -0.34 * height;
  legMeshL.castShadow = true;
  leftLeg.add(legMeshL);
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.15 * bulk, 0.68 * height, 0);
  const legMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.2 * bulk, 0.68 * height, 0.22), armorMat);
  legMeshR.position.y = -0.34 * height;
  legMeshR.castShadow = true;
  rightLeg.add(legMeshR);
  bodyPivot.add(rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54 * bulk, 0.68 * height, 0.32 * bulk), armorMat);
  torso.position.y = 1.02 * height;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Pauldrons
  const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.22 * bulk, 0.2, 0.34 * bulk), cloakMat);
  pauldronL.position.set(-0.34 * bulk, 1.28 * height, 0);
  bodyPivot.add(pauldronL);
  const pauldronR = pauldronL.clone();
  pauldronR.position.x = 0.34 * bulk;
  bodyPivot.add(pauldronR);

  // Cloak
  const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.52 * bulk, 0.95 * height, 0.08), cloakMat);
  cloak.position.set(0, 0.85 * height, -0.22 * bulk);
  cloak.rotation.x = 0.08;
  cloak.castShadow = true;
  bodyPivot.add(cloak);

  // Armor Belt & Trim
  const beltMat = new THREE.MeshStandardMaterial({ color: race.appearance.accentColor, roughness: 0.45, metalness: 0.55 });
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.57 * bulk, 0.12, 0.35 * bulk), beltMat);
  belt.position.y = 0.72 * height;
  bodyPivot.add(belt);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.48 * height, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), skinMat);
  head.position.y = 0.1;
  head.castShadow = true;
  headGroup.add(head);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.38), cloakMat);
  hood.position.y = 0.2;
  headGroup.add(hood);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.04), eyeMat);
  eyeL.position.set(-0.08, 0.1, 0.17);
  headGroup.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;
  headGroup.add(eyeR);

  if (race.appearance.earStyle === 'pointed') {
    const earGeo = new THREE.ConeGeometry(0.045, 0.18, 4);
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.position.set(-0.22, 0.12, 0.0);
    earL.rotation.z = 1.2;
    headGroup.add(earL);
    const earR = earL.clone();
    earR.position.x = 0.22;
    earR.rotation.z = -1.2;
    headGroup.add(earR);
  } else if (race.appearance.earStyle === 'beast') {
    const earGeo = new THREE.ConeGeometry(0.06, 0.18, 4);
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.position.set(-0.14, 0.33, 0.02);
    earL.rotation.z = 0.25;
    headGroup.add(earL);
    const earR = earL.clone();
    earR.position.x = 0.14;
    earR.rotation.z = -0.25;
    headGroup.add(earR);
  }

  if (race.appearance.crystalCrown) {
    const crysMat = new THREE.MeshStandardMaterial({
      color: race.appearance.accentColor,
      emissive: race.appearance.accentColor,
      emissiveIntensity: 0.7,
      roughness: 0.2,
    });
    for (let i = -1; i <= 1; i++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), crysMat);
      shard.position.set(i * 0.1, 0.36 - Math.abs(i) * 0.04, 0.05);
      headGroup.add(shard);
    }
  }

  if (race.appearance.hasHorns) {
    const hornMat = new THREE.MeshStandardMaterial({ color: '#d6cfc2', roughness: 0.6, metalness: 0.1 });
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 5), hornMat);
    hornL.position.set(-0.16, 0.34, 0.04);
    hornL.rotation.z = 0.35;
    headGroup.add(hornL);
    const hornR = hornL.clone();
    hornR.position.x = 0.16;
    hornR.rotation.z = -0.35;
    headGroup.add(hornR);
  }
  bodyPivot.add(headGroup);

  if (race.appearance.tailStyle && race.appearance.tailStyle !== 'none') {
    const tailMat = new THREE.MeshStandardMaterial({ color: race.appearance.accentColor, roughness: 0.75 });
    const tailLen = race.appearance.tailStyle === 'dragon' ? 0.65 : 0.55;
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, tailLen, 5), tailMat);
    tail.position.set(0, 0.58 * height, -0.32 * bulk);
    tail.rotation.x = -Math.PI / 3;
    bodyPivot.add(tail);
  }

  if (race.appearance.hasWings) {
    const wingMat = new THREE.MeshStandardMaterial({
      color: race.appearance.accentColor,
      roughness: 0.5,
      metalness: 0.2,
      emissive: race.appearance.accentColor,
      emissiveIntensity: 0.2,
    });
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.65, 0.05), wingMat);
    wingL.position.set(-0.34, 1.18 * height, -0.26);
    wingL.rotation.y = -0.35;
    bodyPivot.add(wingL);
    const wingR = wingL.clone();
    wingR.position.x = 0.34;
    wingR.rotation.y = 0.35;
    bodyPivot.add(wingR);
  }

  // Arms + Weapon / Shield mounts
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.36 * bulk, 1.26 * height, 0);
  const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56 * height, 0.18), armorMat);
  lArmMesh.position.y = -0.25 * height;
  lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);
  const shieldMount = new THREE.Group();
  shieldMount.position.set(-0.1, -0.38 * height, 0.12);
  shieldMount.rotation.y = -Math.PI / 2;
  shieldMount.add(buildShieldMesh(shieldId));
  leftArm.add(shieldMount);
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.36 * bulk, 1.26 * height, 0);
  const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56 * height, 0.18), armorMat);
  rArmMesh.position.y = -0.25 * height;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.48 * height, 0.12);
  weaponMount.rotation.x = Math.PI / 2.2;
  weaponMount.add(buildWeaponMesh(weaponId));
  rightArm.add(weaponMount);
  bodyPivot.add(rightArm);

  return {
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    weaponMount,
    shieldMount,
    leftLeg,
    rightLeg,
    cloak,
  };
}

export interface EnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  coreMesh?: THREE.Mesh;
}

export function buildEnemyRig(
  kind: 'errante' | 'cria_pedra' | 'espectro' | 'cavaleiro_rubro' | 'slime',
  textures: PixelTextureSet
): EnemyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const rightArm = new THREE.Group();
  const leftArm = new THREE.Group();

  if (kind === 'slime') {
    const slime = buildSlimeRig('#4ade80');
    body.add(slime.jellyGroup);
    return { root, body, rightArm, leftArm };
  }

  if (kind === 'cria_pedra') {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.mossRock,
      roughness: 0.9,
      metalness: 0.08,
    });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: '#4ade80',
      emissive: '#16a34a',
      emissiveIntensity: 1.3,
      roughness: 0.2,
    });
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.65, 0.34), stoneMat);
    legL.position.set(-0.26, 0.325, 0);
    legL.castShadow = true;
    body.add(legL);
    const legR = legL.clone();
    legR.position.x = 0.26;
    body.add(legR);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.85, 0.62), stoneMat);
    torso.position.y = 1.08;
    torso.castShadow = true;
    body.add(torso);

    const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), crystalMat);
    coreMesh.position.set(0, 1.12, 0.3);
    body.add(coreMesh);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.42), stoneMat);
    head.position.y = 1.68;
    body.add(head);

    const crystalSpike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 5), crystalMat);
    crystalSpike.position.set(0.24, 1.85, -0.1);
    crystalSpike.rotation.z = -0.35;
    body.add(crystalSpike);

    rightArm.position.set(0.58, 1.36, 0);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.85, 0.32), stoneMat);
    armR.position.y = -0.35;
    armR.castShadow = true;
    rightArm.add(armR);
    body.add(rightArm);

    leftArm.position.set(-0.58, 1.36, 0);
    const armL = armR.clone();
    leftArm.add(armL);
    body.add(leftArm);

    return { root, body, rightArm, leftArm, coreMesh };
  }

  const palette =
    kind === 'errante'
      ? { body: '#524f4c', trim: '#292524', eye: '#f59e0b', blade: '#78716c', scale: 1.0 }
      : kind === 'espectro'
      ? { body: '#2c3547', trim: '#1e1b4b', eye: '#38bdf8', blade: '#93c5fd', scale: 1.08 }
      : { body: '#4a1d1b', trim: '#1c1917', eye: '#fb7185', blade: '#f97316', scale: 1.2 };

  const armorMat = new THREE.MeshStandardMaterial({ color: palette.body, roughness: 0.65, metalness: 0.38 });
  const trimMat = new THREE.MeshStandardMaterial({ color: palette.trim, roughness: 0.85, metalness: 0.1 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: palette.eye,
    emissive: palette.eye,
    emissiveIntensity: 1.2,
  });

  const s = palette.scale;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.7 * s, 0.28 * s), trimMat);
  legs.position.y = 0.35 * s;
  legs.castShadow = true;
  body.add(legs);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56 * s, 0.72 * s, 0.34 * s), armorMat);
  torso.position.y = 1.04 * s;
  torso.castShadow = true;
  body.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34 * s, 0.36 * s, 0.34 * s), armorMat);
  head.position.y = 1.62 * s;
  head.castShadow = true;
  body.add(head);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.05), eyeMat);
  eyeL.position.set(-0.08 * s, 1.64 * s, 0.17 * s);
  body.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08 * s;
  body.add(eyeR);

  rightArm.position.set(0.38 * s, 1.3 * s, 0);
  const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.56 * s, 0.18 * s), armorMat);
  rMesh.position.y = -0.24 * s;
  rightArm.add(rMesh);

  const sword = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 1.05 * s, 0.04),
    new THREE.MeshStandardMaterial({ color: palette.blade, roughness: 0.35, metalness: 0.75 })
  );
  sword.position.set(0, -0.48 * s, 0.45 * s);
  sword.rotation.x = Math.PI / 2.1;
  sword.castShadow = true;
  rightArm.add(sword);
  body.add(rightArm);

  leftArm.position.set(-0.38 * s, 1.3 * s, 0);
  const lMesh = rMesh.clone();
  leftArm.add(lMesh);
  body.add(leftArm);

  return { root, body, rightArm, leftArm };
}

export interface BossVigiaRig {
  root: THREE.Group;
  legsGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  hammerGroup: THREE.Group;
  coreMesh: THREE.Mesh;
  coreLight: THREE.PointLight;
  crystals: THREE.Mesh[];
  roots: THREE.Mesh[];
  leftShoulder: THREE.Mesh;
  rightShoulder: THREE.Mesh;
}

export function buildVigiaBossRig(textures: PixelTextureSet): BossVigiaRig {
  const root = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.mossRock,
    roughness: 0.92,
    metalness: 0.08,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: '#343836',
    roughness: 0.88,
    metalness: 0.14,
  });
  const rootMat = new THREE.MeshStandardMaterial({
    map: textures.bark,
    color: '#4b5c3b',
    roughness: 0.92,
    metalness: 0.04,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#4ade80',
    emissive: '#16a34a',
    emissiveIntensity: 0.25,
    roughness: 0.22,
    metalness: 0.25,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: '#86efac',
    emissive: '#22c55e',
    emissiveIntensity: 0.15,
    roughness: 0.15,
    metalness: 0.2,
  });

  // Legs
  const legsGroup = new THREE.Group();
  const legL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 1.15), darkStoneMat);
  legL.position.set(-0.95, 1.1, 0);
  legL.castShadow = true;
  legsGroup.add(legL);
  const legR = legL.clone();
  legR.position.x = 0.95;
  legsGroup.add(legR);
  root.add(legsGroup);

  // Torso
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 2.2, 0);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.5, 1.85), stoneMat);
  torso.position.y = 1.25;
  torso.castShadow = true;
  torso.receiveShadow = true;
  torsoGroup.add(torso);

  // Glowing chest energy core
  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), coreMat);
  coreMesh.position.set(0, 1.35, 0.96);
  torsoGroup.add(coreMesh);

  const coreLight = new THREE.PointLight('#4ade80', 0.2, 14, 2);
  coreLight.position.set(0, 1.35, 1.4);
  torsoGroup.add(coreLight);

  // Shoulders
  const leftShoulder = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.15, 1.35), stoneMat);
  leftShoulder.position.set(-2.05, 2.1, 0);
  leftShoulder.castShadow = true;
  torsoGroup.add(leftShoulder);
  const rightShoulder = leftShoulder.clone();
  rightShoulder.position.x = 2.05;
  torsoGroup.add(rightShoulder);

  // Crystals & Roots
  const crystals: THREE.Mesh[] = [];
  const crystalPositions: [number, number, number, number][] = [
    [-2.1, 2.95, -0.2, 0.25],
    [2.15, 2.95, -0.1, -0.25],
    [-0.9, 2.7, -0.8, 0.15],
    [0.95, 2.7, -0.8, -0.15],
  ];
  for (const [cx, cy, cz, rz] of crystalPositions) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.05, 5), crystalMat);
    c.position.set(cx, cy, cz);
    c.rotation.z = rz;
    torsoGroup.add(c);
    crystals.push(c);
  }

  const roots: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.8 + i * 0.15, 0.11, 5, 10, Math.PI), rootMat);
    r.position.set(i % 2 === 0 ? -0.9 : 0.9, 0.8 + i * 0.45, 0.65);
    r.rotation.z = i % 2 === 0 ? 0.5 : -0.5;
    torsoGroup.add(r);
    roots.push(r);
  }

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.65, 0.15);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.15, 1.15), darkStoneMat);
  head.position.y = 0.55;
  head.castShadow = true;
  headGroup.add(head);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.1), crystalMat);
  eyeL.position.set(-0.28, 0.6, 0.58);
  headGroup.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.28;
  headGroup.add(eyeR);
  torsoGroup.add(headGroup);

  // Left arm
  const leftArm = new THREE.Group();
  leftArm.position.set(-2.25, 1.85, 0);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.3, 0.9), darkStoneMat);
  armL.position.y = -1.1;
  armL.castShadow = true;
  leftArm.add(armL);
  torsoGroup.add(leftArm);

  // Right arm + Colossal Stone Hammer
  const rightArm = new THREE.Group();
  rightArm.position.set(2.25, 1.85, 0);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.3, 0.95), darkStoneMat);
  armR.position.y = -1.1;
  armR.castShadow = true;
  rightArm.add(armR);

  const hammerGroup = new THREE.Group();
  hammerGroup.position.set(0, -2.15, 0.45);
  hammerGroup.rotation.x = Math.PI / 2.2;
  const hShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 4.4, 7), rootMat);
  hShaft.position.y = 1.6;
  hammerGroup.add(hShaft);

  const hHead = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.35, 2.35), stoneMat);
  hHead.position.y = 3.7;
  hHead.castShadow = true;
  hammerGroup.add(hHead);

  const hRune = new THREE.Mesh(
    new THREE.BoxGeometry(1.46, 0.45, 0.45),
    crystalMat
  );
  hRune.position.y = 3.7;
  hammerGroup.add(hRune);
  rightArm.add(hammerGroup);
  torsoGroup.add(rightArm);

  root.add(torsoGroup);

  return {
    root,
    legsGroup,
    torsoGroup,
    headGroup,
    leftArm,
    rightArm,
    hammerGroup,
    coreMesh,
    coreLight,
    crystals,
    roots,
    leftShoulder,
    rightShoulder,
  };
}

export function buildSummonRig(kind: 'lobo_espectral' | 'sentinela_cinzas'): THREE.Group {
  const root = new THREE.Group();
  const color = kind === 'lobo_espectral' ? '#5eead4' : '#c084fc';
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.75,
    transparent: true,
    opacity: 0.85,
    roughness: 0.3,
  });

  if (kind === 'lobo_espectral') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.95), mat);
    body.position.y = 0.55;
    root.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.42), mat);
    head.position.set(0, 0.75, 0.55);
    root.add(head);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 5), mat);
    tail.position.set(0, 0.65, -0.58);
    tail.rotation.x = -Math.PI / 3;
    root.add(tail);
  } else {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.2, 1.3, 7), mat);
    base.position.y = 0.85;
    root.add(base);
    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mat);
    head.position.y = 1.72;
    root.add(head);
  }
  return root;
}

export function buildNpcMesh(color: string): THREE.Group {
  const group = new THREE.Group();
  const robeMat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.08 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#c4a48b', roughness: 0.78 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d4a359', roughness: 0.35, metalness: 0.7 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.28, 7), robeMat);
  body.position.y = 0.64;
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), skinMat);
  head.position.y = 1.46;
  head.castShadow = true;
  group.add(head);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 5, 8), goldMat);
  collar.position.y = 1.28;
  collar.rotation.x = Math.PI / 2;
  group.add(collar);

  return group;
}

export function buildShrineMesh(): { group: THREE.Group; ember: THREE.Mesh; light: THREE.PointLight } {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#444246', roughness: 0.85, metalness: 0.12 });
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 0.55, 8), stoneMat);
  ped.position.y = 0.275;
  ped.castShadow = true;
  ped.receiveShadow = true;
  group.add(ped);

  const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 1.75, 6), stoneMat);
  obelisk.position.y = 1.25;
  obelisk.castShadow = true;
  group.add(obelisk);

  const emberMat = new THREE.MeshStandardMaterial({
    color: '#fb923c',
    emissive: '#f97316',
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const ember = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), emberMat);
  ember.position.y = 2.45;
  group.add(ember);

  const light = new THREE.PointLight('#fb923c', 2.4, 15, 1.8);
  light.position.y = 2.5;
  group.add(light);

  return { group, ember, light };
}

export function buildBossAltarMesh(): { group: THREE.Group; orbs: THREE.Mesh[]; light: THREE.PointLight } {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#393e39', roughness: 0.9, metalness: 0.1 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 0.7, 8), stoneMat);
  base.position.y = 0.35;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 1.1), stoneMat);
  pillar.position.y = 1.2;
  pillar.castShadow = true;
  group.add(pillar);

  const orbs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshStandardMaterial({
        color: '#22c55e',
        emissive: '#16a34a',
        emissiveIntensity: 0.25,
      })
    );
    orb.position.set(Math.cos(angle) * 0.65, 2.05, Math.sin(angle) * 0.65);
    group.add(orb);
    orbs.push(orb);
  }

  const light = new THREE.PointLight('#4ade80', 0.6, 12, 2);
  light.position.y = 2.2;
  group.add(light);

  return { group, orbs, light };
}

export interface SlimeRig {
  root: THREE.Group;
  jellyGroup: THREE.Group;
}

export function buildSlimeRig(color = '#4ade80'): SlimeRig {
  const root = new THREE.Group();
  const jellyGroup = new THREE.Group();
  root.add(jellyGroup);

  const outerMat = new THREE.MeshStandardMaterial({
    color,
    emissive: '#15803d',
    emissiveIntensity: 0.28,
    roughness: 0.25,
    metalness: 0.05,
    transparent: true,
    opacity: 0.84,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: '#166534',
    roughness: 0.4,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });

  // Outer pixel-block dome
  const dome = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.95), outerMat);
  dome.position.y = 0.36;
  dome.castShadow = true;
  jellyGroup.add(dome);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.2, 0.72), outerMat);
  cap.position.y = 0.78;
  jellyGroup.add(cap);

  const core = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.38, 0.45), coreMat);
  core.position.y = 0.32;
  jellyGroup.add(core);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.06), eyeMat);
  eyeL.position.set(-0.2, 0.42, 0.47);
  jellyGroup.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.2;
  jellyGroup.add(eyeR);

  return { root, jellyGroup };
}

export interface ArticulatedNpcRig {
  root: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

export function buildArticulatedNpcRig(
  role: 'guard' | 'blacksmith' | 'innkeeper' | 'villager',
  tunicColor = '#64748b'
): ArticulatedNpcRig {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: '#cfa98c', roughness: 0.8 });
  const tunicMat = new THREE.MeshStandardMaterial({
    color:
      role === 'guard'
        ? '#475569'
        : role === 'blacksmith'
        ? '#3f2e24'
        : role === 'innkeeper'
        ? '#78350f'
        : tunicColor,
    roughness: 0.75,
    metalness: role === 'guard' ? 0.55 : 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: role === 'guard' ? '#94a3b8' : '#b48a4e',
    roughness: 0.45,
    metalness: 0.65,
  });

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.66, 0);
  const ll = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.66, 0.2), tunicMat);
  ll.position.y = -0.33;
  ll.castShadow = true;
  leftLeg.add(ll);
  root.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.66, 0);
  const rl = ll.clone();
  rightLeg.add(rl);
  root.add(rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.66, 0.3), tunicMat);
  torso.position.y = 1.0;
  torso.castShadow = true;
  root.add(torso);

  if (role === 'blacksmith') {
    // Leather apron
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.74, 0.05),
      new THREE.MeshStandardMaterial({ color: '#5c3d28', roughness: 0.9 })
    );
    apron.position.set(0, 0.84, 0.16);
    root.add(apron);
  } else if (role === 'guard') {
    // Shoulder plates & shield emblem
    const plateL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.34), trimMat);
    plateL.position.set(-0.32, 1.26, 0);
    root.add(plateL);
    const plateR = plateL.clone();
    plateR.position.x = 0.32;
    root.add(plateR);
  }

  const head = new THREE.Group();
  head.position.set(0, 1.44, 0);
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), skinMat);
  headBox.position.y = 0.12;
  headBox.castShadow = true;
  head.add(headBox);

  const eyeMat = new THREE.MeshBasicMaterial({ color: '#1e293b' });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.04), eyeMat);
  eyeL.position.set(-0.07, 0.13, 0.16);
  head.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.07;
  head.add(eyeR);

  if (role === 'guard') {
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.36), trimMat);
    helm.position.y = 0.2;
    head.add(helm);
  } else if (role === 'blacksmith') {
    const hair = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.14, 0.34),
      new THREE.MeshStandardMaterial({ color: '#2b2420', roughness: 0.9 })
    );
    hair.position.y = 0.25;
    head.add(hair);
  }
  root.add(head);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 1.24, 0);
  const la = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.54, 0.16), tunicMat);
  la.position.y = -0.24;
  la.castShadow = true;
  leftArm.add(la);
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.24, 0);
  const ra = la.clone();
  rightArm.add(ra);

  if (role === 'blacksmith') {
    // Small smithing hammer held in right hand
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.028, 0.45, 5),
      new THREE.MeshStandardMaterial({ color: '#4a3222', roughness: 0.85 })
    );
    handle.position.set(0, -0.46, 0.18);
    handle.rotation.x = Math.PI / 2;
    rightArm.add(handle);
    const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.22), trimMat);
    hHead.position.set(0, -0.46, 0.42);
    rightArm.add(hHead);
  } else if (role === 'guard') {
    // Halberd / spear held upright
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 2.0, 5),
      new THREE.MeshStandardMaterial({ color: '#4a3222', roughness: 0.8 })
    );
    pole.position.set(0, -0.05, 0.16);
    rightArm.add(pole);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 4), trimMat);
    tip.position.set(0, 0.98, 0.16);
    rightArm.add(tip);
  }

  root.add(rightArm);

  return { root, head, leftArm, rightArm, leftLeg, rightLeg };
}

