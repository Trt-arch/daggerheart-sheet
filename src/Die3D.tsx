import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AmbientLight, BufferGeometry, CanvasTexture, Color, DirectionalLight, DodecahedronGeometry, EdgesGeometry, Group,
  LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry,
  Quaternion, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type DieKind = 'hope' | 'fear' | 'advantage' | 'disadvantage';

type Face = { normal: Vector3; up: Vector3; center: Vector3; number: number };
type Engine = { tumble: () => void; settle: (value: number, instant: boolean) => void; idle: () => void; dispose: () => void };

/** Reads a CSS custom property from the page so the dice follow the active theme. */
function cssVar(name: string, fallback: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function palette(kind: DieKind) {
  if (kind === 'hope') return { body: cssVar('--hope-2', '#1b3f9c'), text: cssVar('--hope-text', '#f3d99a'), edge: cssVar('--hope-edge', '#e2c78f') };
  if (kind === 'fear') return { body: cssVar('--fear-2', '#14141a'), text: cssVar('--fear-text', '#e4e8f0'), edge: cssVar('--fear-edge', '#cfd4de') };
  if (kind === 'advantage') return { body: '#1f7a43', text: '#eafff0', edge: '#8be3ab' };
  return { body: '#8f2c2c', text: '#ffeaea', edge: '#f0a0a0' };
}

function numberTexture(n: number, color: string) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 ' + (n > 9 ? 70 : 84) + 'px Georgia, "Times New Roman", serif';
  ctx.shadowColor = 'rgba(0,0,0,.55)';
  ctx.shadowBlur = 6;
  ctx.fillText(String(n), size / 2, size / 2 + 4);
  if (n === 6 || n === 9) { ctx.shadowBlur = 0; ctx.fillRect(size / 2 - 22, size / 2 + 48, 44, 7); }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Groups a polyhedron's triangles into faces and numbers them so opposite faces add up to `total`. */
function dodecaFaces(geometry: BufferGeometry): Face[] {
  const pos = geometry.getAttribute('position');
  const faces: { normal: Vector3; sum: Vector3; count: number; first: Vector3 }[] = [];
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    const normal = new Vector3().subVectors(c, b).cross(new Vector3().subVectors(a, b)).normalize();
    const centroid = new Vector3().add(a).add(b).add(c).divideScalar(3);
    if (normal.dot(centroid) < 0) normal.negate();
    const hit = faces.find((f) => f.normal.dot(normal) > 0.99);
    if (hit) { hit.sum.add(centroid); hit.count++; } else faces.push({ normal, sum: centroid.clone(), count: 1, first: a.clone() });
  }
  return numberFaces(faces.map((f) => {
    const center = f.sum.clone().divideScalar(f.count);
    const up = f.first.clone().sub(center); up.addScaledVector(f.normal, -up.dot(f.normal)).normalize();
    return { normal: f.normal, up, center, number: 0 };
  }), faces.length + 1);
}

function numberFaces(faces: Face[], total: number): Face[] {
  const done = new Set<number>();
  let next = 1;
  faces.forEach((face, i) => {
    if (done.has(i)) return;
    let opposite = -1, best = 1;
    faces.forEach((other, j) => { if (j !== i && !done.has(j)) { const d = face.normal.dot(other.normal); if (d < best) { best = d; opposite = j; } } });
    face.number = next; faces[opposite].number = total - next;
    done.add(i); done.add(opposite); next++;
  });
  return faces;
}

function cubeFaces(): Face[] {
  const dirs: [number[], number[]][] = [[[0, 0, 1], [0, 1, 0]], [[0, 0, -1], [0, 1, 0]], [[1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [0, 0, -1]], [[0, -1, 0], [0, 0, 1]]];
  return numberFaces(dirs.map(([n, u]) => ({ normal: new Vector3(...n), up: new Vector3(...u), center: new Vector3(...n).multiplyScalar(0.625), number: 0 })), 7);
}

function build(canvas: HTMLCanvasElement, sides: 12 | 6, kind: DieKind, size: number): Engine {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(size, size, false);
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(0, 0, 4.8);
  scene.add(new AmbientLight(0xffffff, 0.75));
  const key = new DirectionalLight(0xffffff, 2.3); key.position.set(2, 3, 4); scene.add(key);
  const rim = new DirectionalLight(0xbfd2ff, 0.9); rim.position.set(-3, -1, 2); scene.add(rim);

  const colors = palette(kind);
  const geometry: BufferGeometry = sides === 12 ? new DodecahedronGeometry(1) : new RoundedBoxGeometry(1.25, 1.25, 1.25, 4, 0.14);
  const faces = sides === 12 ? dodecaFaces(geometry) : cubeFaces();
  const die = new Group();
  const body = new Mesh(geometry, new MeshStandardMaterial({ color: new Color(colors.body), roughness: 0.34, metalness: 0.3, flatShading: sides === 12 }));
  die.add(body);
  const disposables: { dispose: () => void }[] = [geometry, body.material as MeshStandardMaterial];
  if (sides === 12) {
    const edges = new LineSegments(new EdgesGeometry(geometry, 1), new LineBasicMaterial({ color: new Color(colors.edge) }));
    die.add(edges); disposables.push(edges.geometry, edges.material as LineBasicMaterial);
  }
  const plane = new PlaneGeometry(sides === 12 ? 0.62 : 0.8, sides === 12 ? 0.62 : 0.8);
  disposables.push(plane);
  const frame = new Map<number, Quaternion>();
  faces.forEach((face) => {
    const texture = numberTexture(face.number, colors.text);
    const material = new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
    disposables.push(texture, material);
    const mark = new Mesh(plane, material);
    const right = new Vector3().crossVectors(face.up, face.normal).normalize();
    const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, face.up, face.normal));
    mark.quaternion.copy(q);
    mark.position.copy(face.center).addScaledVector(face.normal, 0.004);
    die.add(mark);
    frame.set(face.number, q);
  });
  const scale = sides === 12 ? 0.8 : 0.84;
  die.scale.setScalar(scale);
  scene.add(die);

  // A slight tilt so the settled die still reads as a solid and not a flat sticker.
  const view = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.32).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.34));
  const target = (value: number) => view.clone().multiply((frame.get(value) ?? new Quaternion()).clone().invert());
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  type Mode = 'idle' | 'tumble' | 'settle';
  let mode: Mode = 'idle';
  let raf = 0, last = 0, t0 = 0, omega = 0, from = new Quaternion(), to = new Quaternion();
  const axis = new Vector3(1, 0.4, 0.2).normalize();
  die.quaternion.copy(target(sides === 12 ? 12 : 6));

  const draw = () => renderer.render(scene, camera);
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = (now - t0) / 1000;
    if (mode === 'tumble') {
      omega = 17 * Math.exp(-t * 0.85);
      axis.x += (Math.random() - 0.5) * 0.4; axis.y += (Math.random() - 0.5) * 0.4; axis.z += (Math.random() - 0.5) * 0.4; axis.normalize();
      die.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis, omega * dt));
      die.position.y = Math.abs(Math.sin(t * 8.5)) * 0.28 * Math.exp(-t * 1.9);
    } else if (mode === 'settle') {
      const p = Math.min(1, t / 0.45), e = 1 - Math.pow(1 - p, 3);
      die.quaternion.copy(from).slerp(to, e);
      die.position.y = Math.sin(p * Math.PI) * 0.07;
      if (p >= 1) { mode = 'idle'; die.position.y = 0; }
    }
    draw();
    raf = mode === 'idle' ? 0 : requestAnimationFrame(loop);
  };
  const start = (next: Mode) => {
    mode = next; t0 = performance.now(); last = t0;
    if (!raf) raf = requestAnimationFrame(loop);
  };
  draw();
  return {
    tumble: () => { if (reduced) return; omega = 17; start('tumble'); },
    settle: (value, instant) => {
      to = target(value);
      if (instant || reduced) { die.quaternion.copy(to); die.position.y = 0; mode = 'idle'; draw(); return; }
      from = die.quaternion.clone(); start('settle');
    },
    idle: () => { mode = 'idle'; draw(); },
    dispose: () => { cancelAnimationFrame(raf); disposables.forEach((d) => d.dispose()); renderer.dispose(); renderer.forceContextLoss(); },
  };
}

/**
 * A 3D die rendered with three.js. It tumbles while `rolling`, then turns to show `value` on the face towards you.
 * If WebGL is unavailable the `fallback` (the flat die) is shown instead.
 */
export default function Die3D({ sides, kind, value, rolling, crit, fallback }: { sides: 12 | 6; kind: DieKind; value: number; rolling: boolean; crit?: boolean; fallback: ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const rolled = useRef(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // A fresh canvas per build: a canvas whose context was released cannot be given a new one (React may run this effect twice).
    const canvas = document.createElement('canvas');
    canvas.className = 'die-canvas';
    canvas.setAttribute('role', 'img');
    host.appendChild(canvas);
    try { engine.current = build(canvas, sides, kind, 96); setReady(true); } catch { setFailed(true); }
    return () => { engine.current?.dispose(); engine.current = null; canvas.remove(); setReady(false); };
  }, [sides, kind]);

  // Start tumbling once when the roll begins (the faces shown meanwhile are random and must not restart it).
  useEffect(() => {
    if (rolling && ready) { rolled.current = true; engine.current?.tumble(); }
  }, [rolling, ready]);
  // When the roll ends, turn the die to the rolled value.
  useEffect(() => {
    const e = engine.current;
    if (!e || !ready || rolling) return;
    if (value > 0) e.settle(value, !rolled.current); else e.idle();
  }, [rolling, value, ready]);

  if (failed) return <>{fallback}</>;
  return <div className={`die die-3d die-${kind}${crit && !rolling ? ' crit' : ''}`}><div ref={hostRef} className="die-host" aria-label={value ? `${kind} die showing ${value}` : `${kind} die`} role="img" /></div>;
}
