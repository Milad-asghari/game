import * as THREE from 'three';

interface Tracer {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface ShellCasing {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

interface BlastVisual {
  fireball: THREE.Mesh;
  shockwave: THREE.Mesh;
  life: number;
  maxLife: number;
}

export class EffectsManager {
  private scene: THREE.Scene;
  private tracers: Tracer[] = [];
  private particles: Particle[] = [];
  private casings: ShellCasing[] = [];
  private blasts: BlastVisual[] = [];

  private tracerGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 5);
  private sparkGeo = new THREE.BoxGeometry(0.045, 0.045, 0.045);
  private dustGeo = new THREE.DodecahedronGeometry(0.09, 0);
  private smokeGeo = new THREE.DodecahedronGeometry(0.18, 1);
  private fireballGeo = new THREE.SphereGeometry(1, 14, 10);
  private ringGeo = new THREE.RingGeometry(0.65, 1.0, 24);
  private casingGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.028, 6);
  private casingMat = new THREE.MeshStandardMaterial({
    color: 0xd9a841,
    metalness: 0.9,
    roughness: 0.25,
  });

  private upAxis = new THREE.Vector3(0, 1, 0);
  private tmpDir = new THREE.Vector3();
  private tmpMid = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex = 0xffd27a) {
    const dist = start.distanceTo(end);
    if (dist < 0.2) return;

    const len = Math.min(dist, 22);
    this.tmpDir.subVectors(end, start).normalize();
    this.tmpMid.copy(start).addScaledVector(this.tmpDir, dist * 0.5);
    this.tmpQuat.setFromUnitVectors(this.upAxis, this.tmpDir);

    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(this.tracerGeo, mat);
    mesh.position.copy(this.tmpMid);
    mesh.quaternion.copy(this.tmpQuat);
    mesh.scale.set(1, len, 1);

    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.065, maxLife: 0.065 });
  }

  public spawnImpact(point: THREE.Vector3, normal: THREE.Vector3, kind: 'metal' | 'concrete' | 'wood' | 'blood') {
    const count = kind === 'metal' ? 7 : 6;
    for (let i = 0; i < count; i++) {
      const isSpark = kind === 'metal' || kind === 'blood';
      const color =
        kind === 'metal'
          ? 0xffbd4a
          : kind === 'blood'
            ? 0xdc2626
            : kind === 'wood'
              ? 0xb68d5c
              : 0xb5b9c0;

      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(isSpark ? this.sparkGeo : this.dustGeo, mat);
      mesh.position.copy(point).addScaledVector(normal, 0.04);

      const speed = isSpark ? 3.5 + Math.random() * 4.5 : 1.5 + Math.random() * 2.6;
      const vel = new THREE.Vector3(
        normal.x + (Math.random() - 0.5) * 1.4,
        normal.y + Math.random() * 0.9,
        normal.z + (Math.random() - 0.5) * 1.4,
      )
        .normalize()
        .multiplyScalar(speed);

      const maxLife = isSpark ? 0.24 + Math.random() * 0.14 : 0.34 + Math.random() * 0.2;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel,
        life: maxLife,
        maxLife,
        gravity: isSpark ? 14 : 5,
      });
    }
  }

  public spawnShellCasing(origin: THREE.Vector3, rightDir: THREE.Vector3, upDir: THREE.Vector3) {
    if (this.casings.length > 24) {
      const oldest = this.casings.shift()!;
      this.scene.remove(oldest.mesh);
    }

    const mesh = new THREE.Mesh(this.casingGeo, this.casingMat);
    mesh.position.copy(origin);
    const vel = new THREE.Vector3()
      .copy(rightDir)
      .multiplyScalar(2.1 + Math.random() * 0.9)
      .addScaledVector(upDir, 1.5 + Math.random() * 0.8);
    const rotVel = new THREE.Vector3(
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 18,
    );

    this.scene.add(mesh);
    this.casings.push({ mesh, vel, rotVel, life: 0.85 });
  }

  public spawnSmokeTrail(pos: THREE.Vector3) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd4d4d8,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.smokeGeo, mat);
    mesh.position.copy(pos);
    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 1.4,
      0.5 + Math.random() * 0.9,
      (Math.random() - 0.5) * 1.4,
    );
    this.scene.add(mesh);
    this.particles.push({ mesh, vel, life: 0.65, maxLife: 0.65, gravity: -0.6 });
  }

  public spawnExplosion(center: THREE.Vector3) {
    const fireMat = new THREE.MeshBasicMaterial({
      color: 0xff7b1a,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fireball = new THREE.Mesh(this.fireballGeo, fireMat);
    fireball.position.copy(center);
    fireball.scale.setScalar(0.5);
    this.scene.add(fireball);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shockwave = new THREE.Mesh(this.ringGeo, ringMat);
    shockwave.position.set(center.x, Math.max(0.15, center.y), center.z);
    shockwave.rotation.x = -Math.PI / 2;
    shockwave.scale.setScalar(0.4);
    this.scene.add(shockwave);

    this.blasts.push({ fireball, shockwave, life: 0.55, maxLife: 0.55 });

    for (let i = 0; i < 20; i++) {
      const isSpark = i < 12;
      const mat = new THREE.MeshBasicMaterial({
        color: isSpark ? (i % 2 === 0 ? 0xff9e2c : 0xfef08a) : 0x52525b,
        transparent: true,
        opacity: 0.92,
      });
      const mesh = new THREE.Mesh(isSpark ? this.sparkGeo : this.smokeGeo, mat);
      mesh.position.copy(center);
      const speed = isSpark ? 8 + Math.random() * 12 : 3 + Math.random() * 5;
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 1.4 + 0.2,
        (Math.random() - 0.5) * 2,
      )
        .normalize()
        .multiplyScalar(speed);
      const maxLife = isSpark ? 0.55 + Math.random() * 0.25 : 0.75 + Math.random() * 0.35;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel,
        life: maxLife,
        maxLife,
        gravity: isSpark ? 14 : 2.5,
      });
    }
  }

  public update(delta: number) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= delta;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        (t.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      } else {
        (t.mesh.material as THREE.MeshBasicMaterial).opacity = (t.life / t.maxLife) * 0.85;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= delta;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      } else {
        p.vel.y -= p.gravity * delta;
        p.mesh.position.addScaledVector(p.vel, delta);
        const s = Math.max(0.15, p.life / p.maxLife);
        p.mesh.scale.setScalar(s);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = s * 0.9;
      }
    }

    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.life -= delta;
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        this.casings.splice(i, 1);
      } else {
        c.vel.y -= 9.8 * delta;
        c.mesh.position.addScaledVector(c.vel, delta);
        c.mesh.rotation.x += c.rotVel.x * delta;
        c.mesh.rotation.y += c.rotVel.y * delta;
        c.mesh.rotation.z += c.rotVel.z * delta;
        if (c.mesh.position.y < 0.02) {
          c.mesh.position.y = 0.02;
          c.vel.y *= -0.35;
          c.vel.x *= 0.6;
          c.vel.z *= 0.6;
        }
      }
    }

    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i];
      b.life -= delta;
      if (b.life <= 0) {
        this.scene.remove(b.fireball);
        this.scene.remove(b.shockwave);
        (b.fireball.material as THREE.Material).dispose();
        (b.shockwave.material as THREE.Material).dispose();
        this.blasts.splice(i, 1);
      } else {
        const t = 1 - b.life / b.maxLife;
        const fireScale = 0.6 + t * 4.8;
        b.fireball.scale.setScalar(fireScale);
        (b.fireball.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.88;

        const ringScale = 0.5 + t * 6.8;
        b.shockwave.scale.setScalar(ringScale);
        (b.shockwave.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.82;
      }
    }
  }

  public dispose() {
    for (const t of this.tracers) {
      this.scene.remove(t.mesh);
      (t.mesh.material as THREE.Material).dispose();
    }
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    for (const c of this.casings) {
      this.scene.remove(c.mesh);
    }
    for (const b of this.blasts) {
      this.scene.remove(b.fireball);
      this.scene.remove(b.shockwave);
      (b.fireball.material as THREE.Material).dispose();
      (b.shockwave.material as THREE.Material).dispose();
    }
    this.tracers = [];
    this.particles = [];
    this.casings = [];
    this.blasts = [];
    this.tracerGeo.dispose();
    this.sparkGeo.dispose();
    this.dustGeo.dispose();
    this.smokeGeo.dispose();
    this.fireballGeo.dispose();
    this.ringGeo.dispose();
    this.casingGeo.dispose();
    this.casingMat.dispose();
  }
}
