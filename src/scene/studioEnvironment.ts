import * as THREE from 'three';

export type StudioEnvVariant = 'dark' | 'pavilion';

/**
 * Generates hyper-realistic procedural automotive studio HDRI environment maps via PMREMGenerator.fromScene().
 * - 'dark': Obsidian Cyclorama / Midnight Tunnel with high-contrast architectural overhead LED softbox strips
 *   so metallic clearcoat finishes exhibit crisp showroom specular ribbons across every sculpted curve.
 * - 'pavilion': Architectural Daylight Pavilion (Polestar/Porsche museum concrete-and-glass gallery) with warm
 *   sunlight skylight diffusers, tall sunlit glass bay windows, and bright architectural bounce planes.
 */
export function createShowroomStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  variant: StudioEnvVariant = 'dark',
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const isPavilion = variant === 'pavilion';
  envScene.background = new THREE.Color(isPavilion ? 0xdbe2ec : 0x05080f);

  const roomGeo = new THREE.BoxGeometry(26, 13, 26);
  const roomMat = new THREE.MeshBasicMaterial({
    color: isPavilion ? 0xe6e3dc : 0x090e18,
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(roomGeo, roomMat));

  const addSoftbox = (
    w: number,
    h: number,
    colorHex: number,
    intensity: number,
    pos: [number, number, number],
    rot: [number, number, number],
  ) => {
    const color = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    envScene.add(mesh);
  };

  if (isPavilion) {
    // Warm sunlit architectural glass roof skylight louvers
    addSoftbox(18, 2.6, 0xfff8eb, 4.4, [0, 6.2, -3.2], [Math.PI / 2, 0, 0]);
    addSoftbox(18, 2.6, 0xf8fbff, 4.2, [0, 6.2, 3.2], [Math.PI / 2, 0, 0]);
    addSoftbox(16, 1.4, 0xffffff, 5.2, [0, 6.3, 0], [Math.PI / 2, 0, 0]);

    // Warm golden key sun wall (Polestar/Porsche museum south glass facade)
    addSoftbox(14, 5.5, 0xfff3d6, 3.4, [-10.5, 3.0, 2.8], [0, Math.PI / 2, 0]);

    // Cool Nordic sky glass gallery walls (carves crisp horizon reflections along sculpted flanks)
    addSoftbox(16, 4.4, 0xe0f2fe, 2.8, [0, 2.8, 10.5], [0, Math.PI, 0]);
    addSoftbox(16, 4.4, 0xf1f5f9, 2.4, [0, 2.8, -10.5], [0, 0, 0]);

    // Architectural dark concrete horizon mullion bands (creates liquid-chrome contrast line on flanks!)
    addSoftbox(22, 1.15, 0x2d3748, 0.85, [0, 0.7, 10.2], [0, Math.PI, 0]);
    addSoftbox(22, 1.15, 0x2d3748, 0.85, [0, 0.7, -10.2], [0, 0, 0]);

    // Rear concrete gallery cove bounce
    addSoftbox(10, 3.4, 0xedf2f7, 2.3, [10.5, 2.6, 0], [0, -Math.PI / 2, 0]);

    // Bright polished concrete floor bounce (lifts lower sculpted Venturi rocker reflections)
    addSoftbox(18, 12, 0xcbd5e1, 1.35, [0, -5.2, 0], [-Math.PI / 2, 0, 0]);
  } else {
    // Overhead twin architectural LED softbox diffuser panels (signature showroom hood & canopy ribbons)
    addSoftbox(15, 1.45, 0xffffff, 5.8, [0, 5.7, -2.15], [Math.PI / 2, 0, 0]);
    addSoftbox(15, 1.45, 0xf8fafc, 5.8, [0, 5.7, 2.15], [Math.PI / 2, 0, 0]);
    // Center narrow overhead cool-white specular highlight spine
    addSoftbox(12.5, 0.48, 0xe0f2fe, 4.9, [0, 5.85, 0], [Math.PI / 2, 0, 0]);

    // Lateral architectural cove light strips (carve wasp-waist coke-bottle flank & rear haunch muscle)
    addSoftbox(14.5, 1.65, 0xf1f5f9, 3.5, [0, 2.35, 9.2], [0, Math.PI, 0]);
    addSoftbox(14.5, 1.65, 0x93c5fd, 3.0, [0, 2.35, -9.2], [0, 0, 0]);
    // Dark studio contrast horizon strip below cove lights for razor-sharp metallic horizon reflections
    addSoftbox(20, 1.3, 0x05070c, 0.4, [0, 0.65, 8.9], [0, Math.PI, 0]);
    addSoftbox(20, 1.3, 0x05070c, 0.4, [0, 0.65, -8.9], [0, 0, 0]);

    // Front nose key softbox + crisp sculpted hood highlight
    addSoftbox(8.5, 2.5, 0xffffff, 4.0, [-9.6, 2.75, 0], [0, Math.PI / 2, 0]);

    // Rear electric-cyan & cobalt architectural halo strips
    addSoftbox(8.2, 1.75, 0x38bdf8, 2.8, [9.6, 2.4, 0], [0, -Math.PI / 2, 0]);
    addSoftbox(6.4, 0.36, 0x84cc16, 2.0, [9.5, 0.9, 0], [0, -Math.PI / 2, 0]);

    // Subtle floor bounce panel (lifts dark carbon splitter & diffuser chamfers cleanly)
    addSoftbox(14, 7, 0x1e293b, 1.05, [0, -4.6, 0], [-Math.PI / 2, 0, 0]);
  }

  const rt = pmrem.fromScene(envScene, 0.032);
  const texture = rt.texture;

  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  pmrem.dispose();

  return texture;
}
