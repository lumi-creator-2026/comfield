import * as THREE from 'three'
import * as T from './textures'

// Matériaux partagés, créés une seule fois (moins de shaders, moins de mémoire).
let M = null

export function mats() {
  if (M) return M
  const std = (o) => new THREE.MeshStandardMaterial(o)
  M = {
    black: std({ color: '#07080b', roughness: 0.55, metalness: 0.3 }),
    blackGloss: std({ color: '#050609', roughness: 0.18, metalness: 0.6 }),
    metal: std({ color: '#2a2d33', roughness: 0.35, metalness: 0.9 }),
    chrome: std({ color: '#d9dde3', roughness: 0.08, metalness: 1 }),
    brass: std({ color: '#b8873b', roughness: 0.25, metalness: 1 }),
    darkWood: std({ color: '#3a1f12', roughness: 0.42, metalness: 0.05, map: T.woodFloor([0.6, 0.6]) }),
    barTop: std({ color: '#5a2b17', roughness: 0.16, metalness: 0.1, map: T.woodFloor([0.4, 2]) }),
    chairWood: std({ color: '#4a2714', roughness: 0.45 }),
    tableTop: std({ color: '#2b2f2c', roughness: 0.32, metalness: 0.1 }),
    leather: std({ color: '#1b1d22', roughness: 0.5, metalness: 0.05 }),
    plaster: std({ map: T.plaster(24, 62, 30, 'orange', [3, 1]), roughness: 0.92 }),
    wallpaper: std({ map: T.plaster(30, 55, 22, 'paper', [2, 1]), roughness: 0.9 }),
    ceiling: std({ map: T.ceiling([3, 6]), roughness: 0.95 }),
    floor: std({ map: T.woodFloor([3, 8]), roughnessMap: T.woodFloor([3, 8], true), roughness: 0.55, metalness: 0.05, envMapIntensity: 0.7 }),
    deck: std({ map: T.woodFloor([3, 4]), color: '#c9a088', roughness: 0.6 }),
    facade: std({ map: T.facadePlaster([2, 1]), roughness: 0.9 }),
    neighbor: std({ map: T.facadePlaster([2, 1]), color: '#4a505a', roughness: 0.95 }),
    brick: std({ map: T.brick([4, 2]), roughness: 0.95 }),
    paving: std({ map: T.paving([12, 2]), roughnessMap: T.puddles([4, 1]), roughness: 1, metalness: 0.1, envMapIntensity: 1.4 }),
    curb: std({ color: '#3b3f47', roughness: 0.7 }),
    awning: std({ map: T.awningFabric(), roughness: 0.85, side: THREE.DoubleSide, emissive: '#1e3c8a', emissiveIntensity: 0.55, emissiveMap: T.awningFabric() }),
    glass: new THREE.MeshStandardMaterial({ color: '#7aa0c8', roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.18, envMapIntensity: 2.2, depthWrite: false }),
    glassInterior: new THREE.MeshStandardMaterial({ color: '#cfd8e0', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.12, envMapIntensity: 1.5, depthWrite: false }),
    drinkGlass: new THREE.MeshStandardMaterial({ color: '#e8eef5', roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.14, envMapIntensity: 3, depthWrite: false }),
    bottleGlass: new THREE.MeshStandardMaterial({ roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.85, envMapIntensity: 2.5 }),
    gingham: std({ map: T.gingham([3, 6]), roughness: 0.85 }),
    paper: std({ color: '#efe8dc', roughness: 0.9 }),
    plate: std({ color: '#f4f1ea', roughness: 0.25, metalness: 0 }),
    plant: std({ color: '#1d3a22', roughness: 0.8 }),
    pot: std({ color: '#2a2622', roughness: 0.7 }),
    // Émissifs (déclenchent le bloom)
    neonRed: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a4a').multiplyScalar(5), toneMapped: false }),
    neonBlue: new THREE.MeshBasicMaterial({ color: new THREE.Color('#5aa8ff').multiplyScalar(3), toneMapped: false }),
    signLetters: new THREE.MeshBasicMaterial({ color: new THREE.Color('#dff0ff').multiplyScalar(2.2), toneMapped: false }),
    bulb: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc58a').multiplyScalar(6), toneMapped: false }),
    bulbRed: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3b2b').multiplyScalar(5), toneMapped: false }),
    bulbYellow: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb52e').multiplyScalar(5), toneMapped: false }),
    shadeInner: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff8a2a').multiplyScalar(2.4), toneMapped: false, side: THREE.BackSide }),
    shadeOuter: std({ color: '#ff7a1a', emissive: '#ff6a10', emissiveIntensity: 1.1, roughness: 0.35 }),
    backlight: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb070').multiplyScalar(2), toneMapped: false }),
    windowRed: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2c48').multiplyScalar(0.9), toneMapped: false }),
  }
  return M
}
