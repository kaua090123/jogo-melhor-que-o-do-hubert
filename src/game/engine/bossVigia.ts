import * as THREE from 'three';
import type { PixelTextureSet } from '../render/pixelTextures';
import { buildVigiaBossRig, type BossVigiaRig } from '../render/proceduralModels';
import type { BossPhase } from '../types';
import type { WorldCollider } from '../world/worldBuilder';
import { soundEngine } from './audio';
import { resolveCircleCollisions } from './physics';

export interface BossAttackDef {
  id: string;
  name: string;
  windup: number;
  active: number;
  recovery: number;
  damage: number;
  poiseDamage: number;
  radius: number;
  range: number;
  isFeint?: boolean;
  spawnsPillar?: boolean;
  spawnsMeteors?: boolean;
  isRootTrap?: boolean;
  exposesCore?: boolean;
}

const PHASE1_ATTACKS: BossAttackDef[] = [
  { id: 'martelo_sismico', name: 'Martelo Sísmico', windup: 0.95, active: 0.25, recovery: 0.95, damage: 46, poiseDamage: 40, radius: 4.5, range: 5.5 },
  { id: 'varredura_colossal', name: 'Varredura Colossal', windup: 0.78, active: 0.28, recovery: 0.85, damage: 38, poiseDamage: 30, radius: 5.8, range: 6.0 },
  { id: 'investida_basalto', name: 'Investida de Basalto', windup: 0.85, active: 0.55, recovery: 1.0, damage: 42, poiseDamage: 36, radius: 3.2, range: 13.0 },
  { id: 'chuva_fragmentos', name: 'Chuva de Fragmentos', windup: 0.9, active: 0.4, recovery: 0.85, damage: 32, poiseDamage: 24, radius: 3.0, range: 18.0, spawnsMeteors: true },
  { id: 'punho_enterrado', name: 'Punho Enterrado', windup: 0.85, active: 0.25, recovery: 1.05, damage: 44, poiseDamage: 42, radius: 4.2, range: 6.0 },
  { id: 'finta_pedra', name: 'Finta de Pedra', windup: 1.15, active: 0.22, recovery: 0.9, damage: 40, poiseDamage: 34, radius: 4.6, range: 5.5, isFeint: true },
];

const PHASE2_ATTACKS: BossAttackDef[] = [
  { id: 'prisao_raizes', name: 'Prisão de Raízes', windup: 0.85, active: 0.4, recovery: 0.8, damage: 34, poiseDamage: 30, radius: 3.6, range: 16.0, isRootTrap: true },
  { id: 'combo_tres', name: 'Combo de Três Impactos', windup: 0.72, active: 0.9, recovery: 1.15, damage: 34, poiseDamage: 28, radius: 5.0, range: 6.5 },
  { id: 'pilares_instaveis', name: 'Pilares Instáveis', windup: 0.95, active: 0.3, recovery: 0.85, damage: 40, poiseDamage: 34, radius: 3.0, range: 14.0, spawnsPillar: true },
  { id: 'grito_ancestral', name: 'Grito Ancestral', windup: 0.9, active: 0.35, recovery: 0.85, damage: 30, poiseDamage: 48, radius: 8.5, range: 9.0 },
  { id: 'investida_finta', name: 'Investida com Finta', windup: 1.05, active: 0.55, recovery: 0.95, damage: 44, poiseDamage: 38, radius: 3.4, range: 14.0, isFeint: true },
  { id: 'quebra_guarda', name: 'Quebra-Guarda', windup: 0.88, active: 0.22, recovery: 1.05, damage: 52, poiseDamage: 90, radius: 4.2, range: 5.4 },
];

const PHASE3_ATTACKS: BossAttackDef[] = [
  { id: 'ruptura_circular', name: 'Ruptura Circular', windup: 0.95, active: 0.3, recovery: 0.9, damage: 52, poiseDamage: 48, radius: 9.0, range: 10.0 },
  { id: 'chuva_meteoritos', name: 'Chuva de Meteoritos de Pedra', windup: 0.88, active: 0.45, recovery: 0.85, damage: 38, poiseDamage: 30, radius: 3.3, range: 20.0, spawnsMeteors: true },
  { id: 'cacada_guardiao', name: 'Caçada do Guardião', windup: 0.7, active: 0.65, recovery: 0.95, damage: 48, poiseDamage: 40, radius: 3.5, range: 16.0 },
  { id: 'nucleo_exposto', name: 'Núcleo Exposto', windup: 1.0, active: 0.28, recovery: 1.85, damage: 56, poiseDamage: 52, radius: 6.2, range: 8.0, exposesCore: true },
  { id: 'colapso_arena', name: 'Colapso da Arena', windup: 1.05, active: 0.35, recovery: 1.05, damage: 54, poiseDamage: 46, radius: 7.5, range: 14.0, spawnsPillar: true },
  { id: 'execucao_sismica', name: 'Execução Sísmica', windup: 1.1, active: 0.25, recovery: 1.35, damage: 64, poiseDamage: 65, radius: 5.2, range: 6.5 },
];

interface TempPillar {
  mesh: THREE.Mesh;
  collider: WorldCollider;
  ttl: number;
}

interface DangerZone {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  radius: number;
  timer: number;
  maxTimer: number;
  damage: number;
  poiseDamage: number;
  isRoot?: boolean;
  hitDone: boolean;
}

export class VigiaBossController {
  public readonly name = 'VIGIA DE PEDRA';
  public readonly subtitle = 'O GUARDIÃO QUE DORMIA SOB AS RAÍZES';
  public readonly arenaCenter = { x: 0, z: -66 };
  public rig: BossVigiaRig;
  public x = 0;
  public z = -72;
  public yaw = 0;
  public maxHp = 1850;
  public hp = 1850;
  public maxPoise = 160;
  public poise = 160;
  public phase: BossPhase = 'dormente';

  private cutsceneTimer = 0;
  private attackCooldown = 1.2;
  private currentAttack: BossAttackDef | null = null;
  private attackStage: 'idle' | 'windup' | 'active' | 'recovery' = 'idle';
  private stageTimer = 0;
  private hitThisStage = false;
  private comboSubHit = 0;
  private lastAttackId = '';
  private staggerImmuneTimer = 0;
  private flashTimer = 0;

  private dangerRings: DangerZone[] = [];
  private pillars: TempPillar[] = [];
  private telegraphRing: THREE.Mesh;
  private scene: THREE.Scene;
  private colliders: WorldCollider[];

  constructor(scene: THREE.Scene, textures: PixelTextureSet, colliders: WorldCollider[]) {
    this.scene = scene;
    this.colliders = colliders;
    this.rig = buildVigiaBossRig(textures);
    this.setDormantPose();
    this.rig.root.position.set(this.x, 0, this.z);

    this.telegraphRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.0, 28),
      new THREE.MeshBasicMaterial({
        color: '#ef4444',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.68,
      })
    );
    this.telegraphRing.rotation.x = -Math.PI / 2;
    this.telegraphRing.position.y = 0.09;
    this.telegraphRing.visible = false;
    scene.add(this.telegraphRing);

    scene.add(this.rig.root);
  }

  public setDormantPose() {
    this.phase = 'dormente';
    this.hp = this.maxHp;
    this.poise = this.maxPoise;
    this.rig.root.visible = true;
    this.rig.torsoGroup.position.y = 1.1; // Sunken into roots
    this.rig.leftArm.position.y = 0.9;
    this.rig.rightArm.position.y = 0.9;
    this.rig.headGroup.position.y = 1.9;
    this.rig.coreLight.intensity = 0.1;
  }

  public markDefeatedAlready() {
    this.phase = 'derrotado';
    this.hp = 0;
    this.rig.root.visible = false;
    this.cleanupArenaHazards();
  }

  public startAwakeningCutscene() {
    if (this.phase !== 'dormente') return;
    this.phase = 'despertando';
    this.cutsceneTimer = 0;
    this.hp = this.maxHp;
    this.poise = this.maxPoise;
    soundEngine.playBossRoar();
  }

  public skipCutscene() {
    if (this.phase !== 'despertando') return;
    this.rig.torsoGroup.position.y = 2.2;
    this.rig.leftArm.position.y = 1.85;
    this.rig.rightArm.position.y = 1.85;
    this.rig.headGroup.position.y = 2.65;
    this.rig.coreLight.intensity = 2.8;
    this.phase = 'fase1';
    this.attackCooldown = 1.2;
  }

  public getCutsceneInfo(elapsed: number): { caption: string; cameraPos: THREE.Vector3; lookAt: THREE.Vector3 } {
    const t = Math.min(1, elapsed / 4.8);
    // Rise stones & light core
    this.rig.torsoGroup.position.y = THREE.MathUtils.lerp(1.1, 2.2, t);
    this.rig.leftArm.position.y = THREE.MathUtils.lerp(0.9, 1.85, t);
    this.rig.rightArm.position.y = THREE.MathUtils.lerp(0.9, 1.85, t);
    this.rig.headGroup.position.y = THREE.MathUtils.lerp(1.9, 2.65, t);
    this.rig.coreLight.intensity = THREE.MathUtils.lerp(0.15, 3.2, t);
    this.rig.rightArm.rotation.x = t > 0.65 ? -Math.sin((t - 0.65) * 8) * 0.9 : 0;

    let caption = 'As runas despertam sob o altar...';
    if (t > 0.3) caption = 'As pedras antigas e raízes voltam a se unir.';
    if (t > 0.65) caption = 'O núcleo do primeiro guardião acende em fúria.';

    const angle = -0.35 + t * 0.7;
    const cameraPos = new THREE.Vector3(
      this.x + Math.sin(angle) * 12,
      3.5 + t * 2.2,
      this.z + Math.cos(angle) * 12
    );
    const lookAt = new THREE.Vector3(this.x, 2.8 + t * 0.8, this.z);
    return { caption, cameraPos, lookAt };
  }

  public getCurrentAttackLabel(): string {
    if (this.phase === 'atordoado') return 'Núcleo Vulnerável!';
    return this.currentAttack?.name ?? '';
  }

  public takeDamage(amount: number, poiseDamage: number, onDefeated: () => void): boolean {
    if (this.phase === 'dormente' || this.phase === 'despertando' || this.phase === 'derrotado') {
      return false;
    }
    const mult = this.currentAttack?.exposesCore && this.attackStage === 'recovery' ? 1.45 : this.phase === 'atordoado' ? 1.35 : 1.0;
    const finalDmg = Math.round(amount * mult);
    this.hp = Math.max(0, this.hp - finalDmg);
    this.flashTimer = 0.12;

    if (this.staggerImmuneTimer <= 0 && this.phase !== 'atordoado') {
      this.poise -= poiseDamage;
      if (this.poise <= 0 && this.hp > 0) {
        this.phase = 'atordoado';
        this.stageTimer = 2.6;
        this.attackStage = 'idle';
        this.currentAttack = null;
        this.telegraphRing.visible = false;
        this.poise = this.maxPoise;
        this.staggerImmuneTimer = 7.5;
      }
    }

    if (this.hp <= 0) {
      this.phase = 'derrotado';
      this.attackStage = 'idle';
      this.currentAttack = null;
      this.telegraphRing.visible = false;
      this.cleanupArenaHazards();
      this.rig.root.visible = false;
      soundEngine.playBossRoar();
      onDefeated();
    }
    return true;
  }

  public cleanupArenaHazards() {
    for (const p of this.pillars) {
      this.scene.remove(p.mesh);
      const idx = this.colliders.indexOf(p.collider);
      if (idx >= 0) this.colliders.splice(idx, 1);
    }
    this.pillars = [];
    for (const d of this.dangerRings) {
      this.scene.remove(d.mesh);
    }
    this.dangerRings = [];
    this.telegraphRing.visible = false;
  }

  public resetEncounterIfPlayerDied() {
    if (this.phase === 'derrotado' || this.phase === 'dormente') return;
    this.cleanupArenaHazards();
    this.hp = this.maxHp;
    this.poise = this.maxPoise;
    this.phase = 'fase1';
    this.x = 0;
    this.z = -72;
    this.attackStage = 'idle';
    this.currentAttack = null;
    this.attackCooldown = 1.4;
    this.rig.root.position.set(this.x, 0, this.z);
  }

  private spawnDangerZone(x: number, z: number, radius: number, delay: number, damage: number, poiseDamage: number, isRoot = false) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.2, radius, 20),
      new THREE.MeshBasicMaterial({
        color: isRoot ? '#22c55e' : '#f97316',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.09, z);
    this.scene.add(mesh);
    this.dangerRings.push({
      mesh,
      x,
      z,
      radius,
      timer: delay,
      maxTimer: delay,
      damage,
      poiseDamage,
      isRoot,
      hitDone: false,
    });
  }

  private spawnTempPillar(x: number, z: number) {
    if (this.pillars.length >= 4) return;
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.35, 3.6, 7),
      new THREE.MeshStandardMaterial({ color: '#454a44', roughness: 0.92 })
    );
    mesh.position.set(x, 1.8, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    const collider: WorldCollider = { type: 'circle', x, z, radius: 1.5, height: 3.6, blocksCamera: true };
    this.colliders.push(collider);
    this.pillars.push({ mesh, collider, ttl: 14 });
  }

  private pickAttack(dist: number): BossAttackDef {
    const ratio = this.hp / this.maxHp;
    const pool = ratio > 0.7 ? PHASE1_ATTACKS : ratio > 0.4 ? PHASE2_ATTACKS : PHASE3_ATTACKS;
    const filtered = pool.filter((a) => {
      if (a.id === this.lastAttackId) return false;
      if (dist > 8 && a.range < 7) return false;
      return true;
    });
    const candidates = filtered.length > 0 ? filtered : pool;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    this.lastAttackId = chosen.id;
    return chosen;
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerAlive: boolean,
    onHitPlayer: (damage: number, poiseDmg: number, parriable: boolean, isSlowRoot?: boolean) => void
  ): { cutsceneFinished?: boolean } {
    if (this.phase === 'dormente' || this.phase === 'derrotado') {
      return {};
    }

    if (this.phase === 'despertando') {
      this.cutsceneTimer += dt;
      if (this.cutsceneTimer >= 4.8) {
        this.skipCutscene();
        return { cutsceneFinished: true };
      }
      return {};
    }

    // Update phase thresholds smoothly
    const ratio = this.hp / this.maxHp;
    if (this.phase !== 'atordoado') {
      const targetPhase: BossPhase = ratio > 0.7 ? 'fase1' : ratio > 0.4 ? 'fase2' : 'fase3';
      if (targetPhase !== this.phase) {
        this.phase = targetPhase;
        soundEngine.playBossRoar();
      }
    }

    if (this.staggerImmuneTimer > 0) this.staggerImmuneTimer -= dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;

    // Update temporary arena pillars
    for (let i = this.pillars.length - 1; i >= 0; i--) {
      this.pillars[i].ttl -= dt;
      if (this.pillars[i].ttl <= 0) {
        this.scene.remove(this.pillars[i].mesh);
        const idx = this.colliders.indexOf(this.pillars[i].collider);
        if (idx >= 0) this.colliders.splice(idx, 1);
        this.pillars.splice(i, 1);
      }
    }

    // Update telegraphed meteor/root danger zones
    for (let i = this.dangerRings.length - 1; i >= 0; i--) {
      const dz = this.dangerRings[i];
      dz.timer -= dt;
      const scale = 0.4 + 0.6 * (1 - Math.max(0, dz.timer) / dz.maxTimer);
      dz.mesh.scale.set(scale, scale, 1);
      if (dz.timer <= 0 && !dz.hitDone) {
        dz.hitDone = true;
        soundEngine.playBossSlam();
        if (playerAlive && Math.hypot(playerX - dz.x, playerZ - dz.z) <= dz.radius) {
          onHitPlayer(dz.damage, dz.poiseDamage, false, dz.isRoot);
        }
        this.scene.remove(dz.mesh);
        this.dangerRings.splice(i, 1);
      }
    }

    if (this.phase === 'atordoado') {
      this.stageTimer -= dt;
      this.rig.torsoGroup.rotation.x = 0.32;
      this.rig.coreLight.intensity = 4.2;
      if (this.stageTimer <= 0) {
        this.rig.torsoGroup.rotation.x = 0;
        this.phase = ratio > 0.7 ? 'fase1' : ratio > 0.4 ? 'fase2' : 'fase3';
      }
      return {};
    }

    if (!playerAlive) return {};

    // Face player when not locked in active slam
    const dx = playerX - this.x;
    const dz = playerZ - this.z;
    const dist = Math.hypot(dx, dz);

    if (this.attackStage === 'idle') {
      this.yaw = Math.atan2(dx, dz);
      this.rig.rightArm.rotation.x *= 0.88;
      this.rig.torsoGroup.rotation.x *= 0.88;

      if (dist > 4.6) {
        const speed = this.phase === 'fase3' ? 4.4 : 3.4;
        const next = resolveCircleCollisions(
          this.x + (dx / dist) * speed * dt,
          this.z + (dz / dist) * speed * dt,
          1.9,
          this.colliders
        );
        // Keep inside natural arena radius
        const arenaD = Math.hypot(next.x - this.arenaCenter.x, next.z - this.arenaCenter.z);
        if (arenaD < 18.5) {
          this.x = next.x;
          this.z = next.z;
        }
      }

      this.attackCooldown -= dt;
      if (this.attackCooldown <= 0) {
        const chosen = this.pickAttack(dist);
        this.currentAttack = chosen;
        this.attackStage = 'windup';
        this.stageTimer = chosen.windup;
        this.hitThisStage = false;
        this.comboSubHit = 0;

        if (chosen.spawnsMeteors) {
          for (let m = 0; m < 3; m++) {
            const ox = playerX + (Math.random() - 0.5) * 6;
            const oz = playerZ + (Math.random() - 0.5) * 6;
            this.spawnDangerZone(ox, oz, chosen.radius, chosen.windup + m * 0.25, chosen.damage, chosen.poiseDamage);
          }
        } else if (chosen.isRootTrap) {
          this.spawnDangerZone(playerX, playerZ, chosen.radius, chosen.windup, chosen.damage, chosen.poiseDamage, true);
        }
      }
    } else if (this.attackStage === 'windup' && this.currentAttack) {
      this.stageTimer -= dt;
      this.yaw = Math.atan2(dx, dz);
      // Distinct feint hesitation
      if (this.currentAttack.isFeint && this.stageTimer < this.currentAttack.windup * 0.45) {
        this.rig.rightArm.rotation.x = -2.25;
      } else {
        this.rig.rightArm.rotation.x = -1.85;
      }
      this.telegraphRing.visible = true;
      this.telegraphRing.position.set(this.x, 0.09, this.z);
      this.telegraphRing.scale.set(this.currentAttack.radius, this.currentAttack.radius, 1);

      if (this.stageTimer <= 0) {
        this.attackStage = 'active';
        this.stageTimer = this.currentAttack.active;
        this.telegraphRing.visible = false;
        soundEngine.playBossSlam();
      }
    } else if (this.attackStage === 'active' && this.currentAttack) {
      this.stageTimer -= dt;
      const atk = this.currentAttack;
      this.rig.rightArm.rotation.x = 1.05;

      // Charge forward on rush attacks
      if (atk.id.includes('investida') || atk.id === 'cacada_guardiao') {
        const dashSpeed = 12.5;
        const nx = this.x + Math.sin(this.yaw) * dashSpeed * dt;
        const nz = this.z + Math.cos(this.yaw) * dashSpeed * dt;
        if (Math.hypot(nx - this.arenaCenter.x, nz - this.arenaCenter.z) < 18.5) {
          this.x = nx;
          this.z = nz;
        }
      }

      if (atk.id === 'combo_tres') {
        const subStep = Math.floor((1 - this.stageTimer / atk.active) * 3);
        if (subStep >= this.comboSubHit && this.comboSubHit < 3) {
          this.comboSubHit += 1;
          soundEngine.playBossSlam();
          if (dist <= atk.radius) {
            onHitPlayer(atk.damage * 0.72, atk.poiseDamage, false);
          }
        }
      } else if (!this.hitThisStage) {
        this.hitThisStage = true;
        if (atk.spawnsPillar) {
          const px = THREE.MathUtils.clamp(playerX + (Math.random() - 0.5) * 4, -14, 14);
          const pz = THREE.MathUtils.clamp(playerZ + (Math.random() - 0.5) * 4, -80, -52);
          this.spawnTempPillar(px, pz);
        }
        if (!atk.spawnsMeteors && !atk.isRootTrap && dist <= atk.radius) {
          onHitPlayer(atk.damage, atk.poiseDamage, false);
        }
      }

      if (this.stageTimer <= 0) {
        this.attackStage = 'recovery';
        this.stageTimer = atk.recovery;
      }
    } else if (this.attackStage === 'recovery') {
      this.stageTimer -= dt;
      this.rig.rightArm.rotation.x *= 0.9;
      if (this.currentAttack?.exposesCore) {
        this.rig.coreLight.intensity = 4.6;
        this.rig.torsoGroup.rotation.x = 0.28;
      }
      if (this.stageTimer <= 0) {
        this.rig.torsoGroup.rotation.x = 0;
        this.rig.coreLight.intensity = 2.4;
        this.attackStage = 'idle';
        this.currentAttack = null;
        this.attackCooldown = this.phase === 'fase3' ? 0.65 : this.phase === 'fase2' ? 0.95 : 1.25;
      }
    }

    this.rig.root.position.set(this.x, 0, this.z);
    this.rig.root.rotation.y = this.yaw;
    this.rig.coreMesh.rotation.y += dt * 1.4;
    return {};
  }
}
