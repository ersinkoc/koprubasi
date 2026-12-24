import { BufferAttribute, BufferGeometry, Mesh, Vector3, type Material } from 'three';

export class LiveTube {
  mesh: Mesh;
  private pos: BufferAttribute; private nor: BufferAttribute;
  private a = new Vector3(); private b = new Vector3(); private n = new Vector3(); private bi = new Vector3();
  constructor(private seg: number, private rad: number, private r: number, mat: Material) {
    const g = new BufferGeometry(), n = (seg + 1) * (rad + 1), uv = new Float32Array(n * 2), idx: number[] = [];
    this.pos = new BufferAttribute(new Float32Array(n * 3), 3); this.nor = new BufferAttribute(new Float32Array(n * 3), 3);
    for (let i = 0; i <= seg; i++) for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j;
      uv[k * 2] = i / seg; uv[k * 2 + 1] = j / rad;
      if (i < seg && j < rad) idx.push(k, k + 1, k + rad + 1, k + 1, k + rad + 2, k + rad + 1);
    }
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  update(f: (u: number, out: Vector3) => void): void {
    const { a, b, n, bi, seg, rad, r } = this;
    for (let i = 0; i <= seg; i++) {
      f(i / seg, a); f(Math.min(1, (i + 1) / seg), b);
      if (i === seg) { f((i - 1) / seg, b); b.sub(a).negate(); } else b.sub(a);
      b.normalize(); n.set(0, 1, 0).addScaledVector(b, -b.y).normalize(); bi.crossVectors(b, n);
      for (let j = 0; j <= rad; j++) {
        const k = i * (rad + 1) + j, an = (j / rad) * Math.PI * 2, c = Math.cos(an), s = Math.sin(an);
        const x = n.x * c + bi.x * s, y = n.y * c + bi.y * s, z = n.z * c + bi.z * s;
        this.nor.setXYZ(k, x, y, z); this.pos.setXYZ(k, a.x + x * r, a.y + y * r, a.z + z * r);
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}
