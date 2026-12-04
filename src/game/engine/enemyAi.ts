import * as THREE from 'three';
import type { PixelTextureSet } from '../render/pixelTextures';
import { buildEnemyRig, type EnemyRig } from '../render/proceduralModels';
import type { EnemyState, RegionId } from '../types';
import { getGroundHeight, type WorldCollider } from '../world/worldBuilder';
import { resolveCircleCollisions } from './physics';

export interface EnemyConfig {
  id: string;
  name: string;
  kind: 'errante' | 'cria_pedra' | 'espectro' | 'cavaleiro_rubro' | 'slime';
  regionId: RegionId;
  spawnX: number;
  spawnZ: number;
  maxHp: number;
  maxPoise: number;
  damage: number;
  poiseDamage: number;
  moveSpeed: number;
  aggroRange: number;
  leashRange: number;
  attackRange: number;
  windupTime: number;
  activeTime: number;
  recoveryTime: number;
  fragmentsReward: number;
  dropItemId?: string;
  dropChance?: number;
  guaranteedDrop?: boolean;
  parriable: boolean;
}

export const ENEMY_SPAWNS: EnemyConfig[] = [
  {
    id: 'errante_1',
    name: 'Errante das Cinzas',
    kind: 'errante',
    regionId: 'floresta_enraizada',
    spawnX: -4,
    spawnZ: -23.5,
    maxHp: 115,
    maxPoise: 36,
    damage: 24,
    poiseDamage: 16,
    moveSpeed: 3.1,
    aggroRange: 9.0,
    leashRange: 18,
    attackRange: 2.3,
    windupTime: 0.48,
    activeTime: 0.18,
    recoveryTime: 0.65,
    fragmentsReward: 65,
    dropItemId: 'cinza_ferro',
    dropChance: 0.55,
    parriable: true,
  },
  {
    id: 'errante_2',
    name: 'Errante das Cinzas',
    kind: 'errante',
    regionId: 'floresta_enraizada',
    spawnX: 5.5,
    spawnZ: -24.5,
    maxHp: 115,
    maxPoise: 36,
    damage: 24,
    poiseDamage: 16,
    moveSpeed: 3.1,
    aggroRange: 9.0,
    leashRange: 18,
    attackRange: 2.3,
    windupTime: 0.48,
    activeTime: 0.18,
    recoveryTime: 0.65,
    fragmentsReward: 65,
    dropItemId: 'raiz_revigorante',
    dropChance: 0.45,
    parriable: true,
  },
  {
    id: 'slime_ext_1',
    name: 'Slime dos Campos',
    kind: 'slime',
    regionId: 'vila_das_cinzas',
    spawnX: -5,
    spawnZ: 60,
    maxHp: 68,
    maxPoise: 20,
    damage: 14,
    poiseDamage: 10,
    moveSpeed: 2.5,
    aggroRange: 9.5,
    leashRange: 18,
    attackRange: 1.9,
    windupTime: 0.45,
    activeTime: 0.18,
    recoveryTime: 0.65,
    fragmentsReward: 35,
    dropItemId: 'raiz_revigorante',
    dropChance: 0.35,
    parriable: true,
  },
  {
    id: 'slime_ext_2',
    name: 'Slime dos Campos',
    kind: 'slime',
    regionId: 'vila_das_cinzas',
    spawnX: 6,
    spawnZ: 68,
    maxHp: 75,
    maxPoise: 22,
    damage: 16,
    poiseDamage: 12,
    moveSpeed: 2.6,
    aggroRange: 9.5,
    leashRange: 18,
    attackRange: 1.9,
    windupTime: 0.45,
    activeTime: 0.18,
    recoveryTime: 0.65,
    fragmentsReward: 40,
    dropItemId: 'cinza_ferro',
    dropChance: 0.35,
    parriable: true,
  },
  // 4 Crias de Pedra in Floresta Enraizada (guaranteed Almas da Natureza drops!)
  {
    id: 'cria_pedra_1',
    name: 'Cria de Pedra Enraizada',
    kind: 'cria_pedra',
    regionId: 'floresta_enraizada',
    spawnX: -9,
    spawnZ: -26,
    maxHp: 175,
    maxPoise: 62,
    damage: 34,
    poiseDamage: 28,
    moveSpeed: 2.4,
    aggroRange: 11.5,
    leashRange: 22,
    attackRange: 2.6,
    windupTime: 0.62,
    activeTime: 0.22,
    recoveryTime: 0.85,
    fragmentsReward: 125,
    dropItemId: 'alma_natureza',
    guaranteedDrop: true,
    parriable: false,
  },
  {
    id: 'cria_pedra_2',
    name: 'Cria de Pedra Enraizada',
    kind: 'cria_pedra',
    regionId: 'floresta_enraizada',
    spawnX: 10,
    spawnZ: -29,
    maxHp: 175,
    maxPoise: 62,
    damage: 34,
    poiseDamage: 28,
    moveSpeed: 2.4,
    aggroRange: 11.5,
    leashRange: 22,
    attackRange: 2.6,
    windupTime: 0.62,
    activeTime: 0.22,
    recoveryTime: 0.85,
    fragmentsReward: 125,
    dropItemId: 'alma_natureza',
    guaranteedDrop: true,
    parriable: false,
  },
  {
    id: 'cria_pedra_3',
    name: 'Cria de Pedra Enraizada',
    kind: 'cria_pedra',
    regionId: 'floresta_enraizada',
    spawnX: -7,
    spawnZ: -38,
    maxHp: 185,
    maxPoise: 65,
    damage: 36,
    poiseDamage: 30,
    moveSpeed: 2.45,
    aggroRange: 11.5,
    leashRange: 22,
    attackRange: 2.6,
    windupTime: 0.6,
    activeTime: 0.22,
    recoveryTime: 0.85,
    fragmentsReward: 135,
    dropItemId: 'alma_natureza',
    guaranteedDrop: true,
    parriable: false,
  },
  {
    id: 'cria_pedra_4',
    name: 'Cria de Pedra Ancestral',
    kind: 'cria_pedra',
    regionId: 'floresta_enraizada',
    spawnX: 8,
    spawnZ: -39,
    maxHp: 195,
    maxPoise: 68,
    damage: 38,
    poiseDamage: 32,
    moveSpeed: 2.5,
    aggroRange: 11.5,
    leashRange: 22,
    attackRange: 2.6,
    windupTime: 0.6,
    activeTime: 0.22,
    recoveryTime: 0.85,
    fragmentsReward: 145,
    dropItemId: 'alma_natureza',
    guaranteedDrop: true,
    parriable: false,
  },
  // Catacumbas do Silêncio
  {
    id: 'espectro_1',
    name: 'Espectro do Silêncio',
    kind: 'espectro',
    regionId: 'catacumbas_silencio',
    spawnX: -36,
    spawnZ: -3,
    maxHp: 170,
    maxPoise: 46,
    damage: 36,
    poiseDamage: 22,
    moveSpeed: 3.6,
    aggroRange: 12,
    leashRange: 22,
    attackRange: 2.5,
    windupTime: 0.4,
    activeTime: 0.18,
    recoveryTime: 0.6,
    fragmentsReward: 150,
    dropItemId: 'elixir_mana',
    dropChance: 0.75,
    parriable: true,
  },
  {
    id: 'espectro_2',
    name: 'Guarda das Catacumbas',
    kind: 'espectro',
    regionId: 'catacumbas_silencio',
    spawnX: -48,
    spawnZ: -1,
    maxHp: 210,
    maxPoise: 54,
    damage: 42,
    poiseDamage: 26,
    moveSpeed: 3.4,
    aggroRange: 12,
    leashRange: 22,
    attackRange: 2.6,
    windupTime: 0.42,
    activeTime: 0.2,
    recoveryTime: 0.65,
    fragmentsReward: 185,
    dropItemId: 'chave_catacumbas',
    guaranteedDrop: true,
    parriable: true,
  },
  // Fortaleza Rubra
  {
    id: 'cavaleiro_rubro_1',
    name: 'Cavaleiro da Fortaleza Rubra',
    kind: 'cavaleiro_rubro',
    regionId: 'fortaleza_rubra',
    spawnX: 38,
    spawnZ: -2,
    maxHp: 265,
    maxPoise: 78,
    damage: 48,
    poiseDamage: 34,
    moveSpeed: 3.3,
    aggroRange: 13,
    leashRange: 24,
    attackRange: 2.8,
    windupTime: 0.44,
    activeTime: 0.2,
    recoveryTime: 0.72,
    fragmentsReward: 240,
    dropItemId: 'nucleo_cristal_verde',
    dropChance: 0.7,
    parriable: true,
  },
  {
    id: 'cavaleiro_rubro_2',
    name: 'Sentinela de Basalto',
    kind: 'cavaleiro_rubro',
    regionId: 'fortaleza_rubra',
    spawnX: 48,
    spawnZ: -4,
    maxHp: 295,
    maxPoise: 85,
    damage: 52,
    poiseDamage: 38,
    moveSpeed: 3.2,
    aggroRange: 13,
    leashRange: 24,
    attackRange: 2.9,
    windupTime: 0.46,
    activeTime: 0.22,
    recoveryTime: 0.78,
    fragmentsReward: 290,
    dropItemId: 'reliquia_primeiro_selo',
    guaranteedDrop: true,
    parriable: false,
  },
];

export class EnemyInstance {
  public config: EnemyConfig;
  public rig: EnemyRig;
  public x: number;
  public y: number;
  public z: number;
  public yaw = 0;
  public hp: number;
  public poise: number;
  public state: EnemyState = 'ocioso';
  public stateTimer = 0;
  public attackId = 0;
  public hitPlayerThisSwing = false;
  public rewardGranted = false;
  public patrolAngle = 0;
  public flashTimer = 0;
  public slowTimer = 0;
  public staggerImmuneTimer = 0;
  private telegraphMesh: THREE.Mesh;

  constructor(config: EnemyConfig, scene: THREE.Scene, textures: PixelTextureSet) {
    this.config = config;
    this.x = config.spawnX;
    this.z = config.spawnZ;
    this.y = getGroundHeight(this.x, this.z);
    this.hp = config.maxHp;
    this.poise = config.maxPoise;
    this.rig = buildEnemyRig(config.kind, textures);
    this.rig.root.position.set(this.x, this.y, this.z);

    // Telegraph ring (red for unparriable, amber for parriable)
    this.telegraphMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.9, 16),
      new THREE.MeshBasicMaterial({
        color: config.parriable ? '#f59e0b' : '#ef4444',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
      })
    );
    this.telegraphMesh.rotation.x = -Math.PI / 2;
    this.telegraphMesh.position.y = 0.08;
    this.telegraphMesh.visible = false;
    this.rig.root.add(this.telegraphMesh);

    scene.add(this.rig.root);
  }

  public respawn() {
    this.x = this.config.spawnX;
    this.z = this.config.spawnZ;
    this.y = getGroundHeight(this.x, this.z);
    this.hp = this.config.maxHp;
    this.poise = this.config.maxPoise;
    this.state = 'ocioso';
    this.stateTimer = 0;
    this.rewardGranted = false;
    this.hitPlayerThisSwing = false;
    this.slowTimer = 0;
    this.rig.root.visible = true;
    this.rig.body.rotation.set(0, 0, 0);
    this.rig.root.position.set(this.x, this.y, this.z);
  }

  public takeDamage(
    amount: number,
    poiseDamage: number,
    onDeath: (enemy: EnemyInstance) => void
  ): boolean {
    if (this.state === 'morte') return false;
    this.hp = Math.max(0, this.hp - amount);
    this.flashTimer = 0.14;

    if (this.staggerImmuneTimer <= 0) {
      this.poise -= poiseDamage;
      if (this.poise <= 0 && this.hp > 0) {
        this.state = 'atordoamento';
        this.stateTimer = 1.65;
        this.poise = this.config.maxPoise;
        this.staggerImmuneTimer = 3.5; // Prevents infinite stagger lock
      }
    }

    if (this.hp <= 0) {
      this.state = 'morte';
      this.stateTimer = 1.4;
      this.telegraphMesh.visible = false;
      if (!this.rewardGranted) {
        this.rewardGranted = true;
        onDeath(this);
      }
    }
    return true;
  }

  public parryInterrupt() {
    if (this.state === 'morte') return;
    this.state = 'atordoamento';
    this.stateTimer = 2.1;
    this.poise = this.config.maxPoise;
    this.staggerImmuneTimer = 3.0;
    this.telegraphMesh.visible = false;
  }

  public update(
    dt: number,
    targetX: number,
    targetZ: number,
    targetAlive: boolean,
    colliders: WorldCollider[],
    onHitTarget: (damage: number, poiseDmg: number, parriable: boolean, attackId: number, attacker: EnemyInstance) => void
  ) {
    if (this.state === 'morte') {
      this.stateTimer -= dt;
      this.rig.body.rotation.x = Math.min(Math.PI / 2, this.rig.body.rotation.x + dt * 3.2);
      if (this.stateTimer <= 0) {
        this.rig.root.visible = false;
      }
      return;
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      this.rig.body.position.y = Math.sin(this.flashTimer * 45) * 0.05;
    } else {
      this.rig.body.position.y = 0;
    }

    if (this.slowTimer > 0) this.slowTimer -= dt;
    if (this.staggerImmuneTimer > 0) this.staggerImmuneTimer -= dt;

    const distToPlayer = Math.hypot(targetX - this.x, targetZ - this.z);
    const distFromSpawn = Math.hypot(this.x - this.config.spawnX, this.z - this.config.spawnZ);

    // Distance optimization: skip heavy logic if far away
    if (distToPlayer > 36 && this.state === 'ocioso') {
      return;
    }

    const speedMult = this.slowTimer > 0 ? 0.55 : 1.0;

    switch (this.state) {
      case 'ocioso': {
        this.rig.rightArm.rotation.x *= 0.9;
        this.patrolAngle += dt * 0.4;
        if (targetAlive && distToPlayer <= this.config.aggroRange) {
          this.state = 'perseguicao';
        } else if (distFromSpawn > 2.5) {
          this.state = 'patrulha';
        }
        break;
      }
      case 'patrulha': {
        const dx = this.config.spawnX - this.x;
        const dz = this.config.spawnZ - this.z;
        const d = Math.hypot(dx, dz);
        if (targetAlive && distToPlayer <= this.config.aggroRange) {
          this.state = 'perseguicao';
          break;
        }
        if (d < 0.8) {
          this.state = 'ocioso';
        } else {
          this.yaw = Math.atan2(dx, dz);
          const step = this.config.moveSpeed * 0.75 * dt;
          const res = resolveCircleCollisions(this.x + (dx / d) * step, this.z + (dz / d) * step, 0.55, colliders);
          this.x = res.x;
          this.z = res.z;
        }
        break;
      }
      case 'perseguicao': {
        if (!targetAlive || distFromSpawn > this.config.leashRange) {
          this.state = 'patrulha';
          break;
        }
        const dx = targetX - this.x;
        const dz = targetZ - this.z;
        this.yaw = Math.atan2(dx, dz);

        if (distToPlayer <= this.config.attackRange) {
          this.state = 'preparacao';
          this.stateTimer = this.config.windupTime;
          this.attackId += 1;
          this.hitPlayerThisSwing = false;
        } else {
          const step = this.config.moveSpeed * speedMult * dt;
          const res = resolveCircleCollisions(
            this.x + (dx / distToPlayer) * step,
            this.z + (dz / distToPlayer) * step,
            0.55,
            colliders
          );
          this.x = res.x;
          this.z = res.z;
          if (this.config.kind === 'slime') {
            const hop = Math.abs(Math.sin(performance.now() * 0.009));
            this.rig.body.position.y = hop * 0.35;
            this.rig.body.scale.set(1 + (1 - hop) * 0.14, 0.86 + hop * 0.22, 1 + (1 - hop) * 0.14);
          } else {
            this.rig.rightArm.rotation.x = Math.sin(performance.now() * 0.008) * 0.25;
          }
        }
        break;
      }
      case 'preparacao': {
        this.stateTimer -= dt;
        const dx = targetX - this.x;
        const dz = targetZ - this.z;
        this.yaw = Math.atan2(dx, dz);
        // Clear raised weapon windup telegraph
        this.rig.rightArm.rotation.x = -1.65;
        this.telegraphMesh.visible = true;
        if (this.stateTimer <= 0) {
          this.state = 'ataque';
          this.stateTimer = this.config.activeTime;
        }
        break;
      }
      case 'ataque': {
        this.stateTimer -= dt;
        this.telegraphMesh.visible = false;
        this.rig.rightArm.rotation.x = 0.95;
        if (!this.hitPlayerThisSwing && distToPlayer <= this.config.attackRange + 0.6) {
          this.hitPlayerThisSwing = true;
          onHitTarget(this.config.damage, this.config.poiseDamage, this.config.parriable, this.attackId, this);
        }
        if (this.stateTimer <= 0) {
          this.state = 'recuperacao';
          this.stateTimer = this.config.recoveryTime;
        }
        break;
      }
      case 'recuperacao': {
        this.stateTimer -= dt;
        this.rig.rightArm.rotation.x *= 0.88;
        if (this.stateTimer <= 0) {
          this.state = targetAlive ? 'perseguicao' : 'ocioso';
        }
        break;
      }
      case 'atordoamento': {
        this.stateTimer -= dt;
        this.telegraphMesh.visible = false;
        this.rig.body.rotation.x = 0.25;
        this.rig.rightArm.rotation.x = 0.4;
        if (this.stateTimer <= 0) {
          this.rig.body.rotation.x = 0;
          this.state = targetAlive ? 'perseguicao' : 'ocioso';
        }
        break;
      }
    }

    this.y = getGroundHeight(this.x, this.z);
    this.rig.root.position.set(this.x, this.y, this.z);
    this.rig.root.rotation.y = this.yaw;
  }
}
