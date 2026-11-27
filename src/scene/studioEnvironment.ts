import * as THREE from 'three';

/**
 * Generates a hyper-realistic procedural Porsche/Rimac automotive cyclorama studio
 * HDRI environment map via PMREMGenerator.fromScene().
 * Features overhead twin longitudinal LED light bars, lateral cove softboxes,
 * and subtle floor bounce panels so metallic clearcoat finishes exhibit crisp
 * showroom specular highlight ribbons across every curved panel.
 */
export function createShowroomStudioEnvironment(
  renderer: THREE.WebGLRenderer,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x060911);

  // Dark architectural studio dome shell
  const roomGeo = new THREE.BoxGeometry(24, 12, 24);
  const roomMat = new THREE.MeshBasicMaterial({
    color: 0x0b101b,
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

  // Overhead twin architectural LED softbox light strips (signature showroom hood reflections)
  addSoftbox(14, 1.35, 0xffffff, 5.2, [0, 5.6, -2.1], [Math.PI / 2, 0, 0]);
  addSoftbox(14, 1.35, 0xf8fafc, 5.2, [0, 5.6, 2.1], [Math.PI / 2, 0, 0]);
  // Center narrow overhead cool-white highlight spine
  addSoftbox(11, 0.45, 0xe0f2fe, 4.4, [0, 5.75, 0], [Math.PI / 2, 0, 0]);

  // Lateral architectural softbox strips (carve metallic flank & gullwing shoulder line)
  addSoftbox(13, 1.8, 0xe2e8f0, 3.2, [0, 2.35, 8.6], [0, Math.PI, 0]);
  addSoftbox(13, 1.8, 0x93c5fd, 2.8, [0, 2.35, -8.6], [0, 0, 0]);

  // Front nose key softbox + subtle warm-gold floor accent strip
  addSoftbox(7.5, 2.4, 0xf8fafc, 3.6, [-9.2, 2.7, 0], [0, Math.PI / 2, 0]);

  // Rear electric-cyan & cobalt architectural halo strip
  addSoftbox(7.5, 1.6, 0x38bdf8, 2.6, [9.2, 2.4, 0], [0, -Math.PI / 2, 0]);
  addSoftbox(6.0, 0.38, 0x84cc16, 1.9, [9.1, 0.9, 0], [0, -Math.PI / 2, 0]);

  // Subtle floor bounce strip (lifts dark rocker/diffuser chamfers cleanly)
  addSoftbox(12, 6, 0x1e293b, 0.95, [0, -4.5, 0], [-Math.PI / 2, 0, 0]);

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
