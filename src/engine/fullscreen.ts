import { BufferAttribute, BufferGeometry, Camera, Mesh, Scene, type Material, type WebGLRenderer, type WebGLRenderTarget } from 'three';

/** Tek üçgenle tam ekran geçiş. */
export class FullScreen {
  private scene = new Scene();
  private cam = new Camera();
  private mesh: Mesh;
  constructor() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.mesh = new Mesh(g);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }
  render(r: WebGLRenderer, m: Material, target: WebGLRenderTarget | null, layer = 0): void {
    this.mesh.material = m;
    r.setRenderTarget(target, layer);
    r.render(this.scene, this.cam);
  }
}
