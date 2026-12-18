import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { BatchScaleMode, SpoilageMetrics } from '../lib/spoilageEngine';
import { getBatchScaleMode } from '../lib/spoilageEngine';
import type { FoodCategory, StorageMethod } from '../types';
import { useAnnaSeva } from '../store/useAnnaSevaStore';
import { TRANSLATIONS, localizeFoodCategory } from '../i18n/translations';

export type TwinCameraPreset = 'counter' | 'closeup' | 'probe';

interface FoodTwin3DProps {
  metrics: SpoilageMetrics;
  covered: boolean;
  storageMethod?: StorageMethod;
  servingsCount?: number;
  foodCategory?: FoodCategory;
  batchId: string;
  deviceId: string;
  elapsedMinutes: number;
  compact?: boolean;
  isSimPlaying?: boolean;
  simSpeed?: number;
  cameraPreset?: TwinCameraPreset;
  thermalMode?: boolean;
}

// Reusable scratch colors & vectors outside render loop (zero GC in animation loop)
const _tmpColor = new THREE.Color();
const _thermalCold = new THREE.Color('#2563EB');
const _thermalMid = new THREE.Color('#F59E0B');
const _thermalHot = new THREE.Color('#FFFFFF');
const _warmEmissive = new THREE.Color('#421906');
const _smellFresh = new THREE.Color('#D4D4D8');
const _smellWarn = new THREE.Color('#A16207');
const _smellBad = new THREE.Color('#4D7C0F');
const _targetCamPos = new THREE.Vector3();
const _targetOrbitPos = new THREE.Vector3();

interface FoodVisualProfile {
  shortTag: string;
  riceTexKind: 'rice' | 'biryani' | 'curd';
  dalTexKind: 'dal' | 'curry';
  riceFresh: THREE.Color;
  riceSpoiled: THREE.Color;
  dalFresh: THREE.Color;
  dalSpoiled: THREE.Color;
  sabziFresh: THREE.Color;
  sabziSpoiled: THREE.Color;
  rotiFresh: THREE.Color;
  rotiSpoiled: THREE.Color;
  showRice: boolean;
  showDal: boolean;
  showSabzi: boolean;
  showRoti: boolean;
  riceSpreadFull: boolean;
  rotiScale: number;
}

const FOOD_VISUAL_PROFILES: Record<FoodCategory, FoodVisualProfile> = {
  'South Indian Thali (Rice, Dal, Sabzi, Roti)': {
    shortTag: 'THALI',
    riceTexKind: 'rice',
    dalTexKind: 'dal',
    riceFresh: new THREE.Color('#FBF8F1'),
    riceSpoiled: new THREE.Color('#ADA682'),
    dalFresh: new THREE.Color('#D99114'),
    dalSpoiled: new THREE.Color('#665F2D'),
    sabziFresh: new THREE.Color('#478038'),
    sabziSpoiled: new THREE.Color('#4E5337'),
    rotiFresh: new THREE.Color('#D4A36A'),
    rotiSpoiled: new THREE.Color('#86775B'),
    showRice: true,
    showDal: true,
    showSabzi: true,
    showRoti: true,
    riceSpreadFull: false,
    rotiScale: 1,
  },
  'Biryani / Pulav': {
    shortTag: 'BIRYANI',
    riceTexKind: 'biryani',
    dalTexKind: 'curry',
    riceFresh: new THREE.Color('#FCEAC0'),
    riceSpoiled: new THREE.Color('#97895A'),
    dalFresh: new THREE.Color('#BF4B16'),
    dalSpoiled: new THREE.Color('#5E4827'),
    sabziFresh: new THREE.Color('#DCE6D4'),
    sabziSpoiled: new THREE.Color('#858C74'),
    rotiFresh: new THREE.Color('#D4A36A'),
    rotiSpoiled: new THREE.Color('#86775B'),
    showRice: true,
    showDal: true,
    showSabzi: true,
    showRoti: false,
    riceSpreadFull: true,
    rotiScale: 1,
  },
  'Rice & Sambar': {
    shortTag: 'SAMBAR RICE',
    riceTexKind: 'rice',
    dalTexKind: 'dal',
    riceFresh: new THREE.Color('#FAF8F2'),
    riceSpoiled: new THREE.Color('#ADA684'),
    dalFresh: new THREE.Color('#C95514'),
    dalSpoiled: new THREE.Color('#614727'),
    sabziFresh: new THREE.Color('#528B3B'),
    sabziSpoiled: new THREE.Color('#4E5337'),
    rotiFresh: new THREE.Color('#D4A36A'),
    rotiSpoiled: new THREE.Color('#86775B'),
    showRice: true,
    showDal: true,
    showSabzi: true,
    showRoti: false,
    riceSpreadFull: true,
    rotiScale: 1,
  },
  'Non-Veg Curry & Rice': {
    shortTag: 'CURRY & RICE',
    riceTexKind: 'rice',
    dalTexKind: 'curry',
    riceFresh: new THREE.Color('#F5ECD4'),
    riceSpoiled: new THREE.Color('#A49A74'),
    dalFresh: new THREE.Color('#F5E6DC'),
    dalSpoiled: new THREE.Color('#63452E'),
    sabziFresh: new THREE.Color('#B4481E'),
    sabziSpoiled: new THREE.Color('#5E4630'),
    rotiFresh: new THREE.Color('#D8A86C'),
    rotiSpoiled: new THREE.Color('#857455'),
    showRice: true,
    showDal: true,
    showSabzi: true,
    showRoti: true,
    riceSpreadFull: false,
    rotiScale: 1.04,
  },
  'Dry Sabzi & Chapati': {
    shortTag: 'SABZI ROTI',
    riceTexKind: 'rice',
    dalTexKind: 'dal',
    riceFresh: new THREE.Color('#FAF7EE'),
    riceSpoiled: new THREE.Color('#ADA682'),
    dalFresh: new THREE.Color('#D48A12'),
    dalSpoiled: new THREE.Color('#625928'),
    sabziFresh: new THREE.Color('#62842D'),
    sabziSpoiled: new THREE.Color('#505233'),
    rotiFresh: new THREE.Color('#D6A462'),
    rotiSpoiled: new THREE.Color('#847453'),
    showRice: false,
    showDal: true,
    showSabzi: true,
    showRoti: true,
    riceSpreadFull: false,
    rotiScale: 1.15,
  },
  'Curd Rice & Sides': {
    shortTag: 'CURD RICE',
    riceTexKind: 'curd',
    dalTexKind: 'curry',
    riceFresh: new THREE.Color('#FFFFFF'),
    riceSpoiled: new THREE.Color('#BAB89D'),
    dalFresh: new THREE.Color('#CE3D18'),
    dalSpoiled: new THREE.Color('#69432A'),
    sabziFresh: new THREE.Color('#819B4A'),
    sabziSpoiled: new THREE.Color('#5C613E'),
    rotiFresh: new THREE.Color('#D4A36A'),
    rotiSpoiled: new THREE.Color('#86775B'),
    showRice: true,
    showDal: true,
    showSabzi: true,
    showRoti: false,
    riceSpreadFull: true,
    rotiScale: 1,
  },
};

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createBrushedSteelTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#D4D6DA';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y++) {
    const v = 196 + Math.round((Math.sin(y * 0.7) * 0.5 + Math.random() * 0.5) * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(0, y, 512, 1);
  }
  for (let i = 0; i < 420; i++) {
    const y = Math.random() * 512;
    const x = Math.random() * 512;
    const w = 30 + Math.random() * 140;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(90,95,102,0.1)';
    ctx.fillRect(x, y, w, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createMatTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#18181B';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#27272A';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 256; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createRiceCanvasTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F5F0E3';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 820; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const angle = Math.random() * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#ECE6D5' : '#DED6C1';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.8, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 3.5);
  return tex;
}

function createGrainBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#606060';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const angle = Math.random() * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = i % 2 === 0 ? '#EFEFEF' : '#C8C8C8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.6, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 3.5);
  return tex;
}

function createRotiCanvasTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 125);
  grad.addColorStop(0, '#E3B87B');
  grad.addColorStop(0.75, '#D29E5E');
  grad.addColorStop(1, '#A97438');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 58; i++) {
    const x = 28 + Math.random() * 200;
    const y = 28 + Math.random() * 200;
    const r = 3 + Math.random() * 9;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(72, 34, 10, 0.52)' : 'rgba(116, 62, 22, 0.36)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.72, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDalCanvasTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#DF9C18';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 110; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = i % 5 === 0 ? '#2E6B2E' : i % 3 === 0 ? '#B93E14' : '#3C2812';
    ctx.beginPath();
    ctx.arc(x, y, i % 5 === 0 ? 4.0 : 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createBiryaniCanvasTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#E2A336';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 780; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.random() * Math.PI);
    ctx.fillStyle =
      i % 5 === 0
        ? '#FFF4C8'
        : i % 4 === 0
          ? '#D96D1C'
          : i % 3 === 0
            ? '#F3BD49'
            : '#C98324';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.4, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle =
      i % 4 === 0
        ? '#2F6E2E'
        : i % 3 === 0
          ? '#5E2C12'
          : i % 5 === 0
            ? '#FCE7B2'
            : '#4C8B35';
    ctx.beginPath();
    ctx.ellipse(x, y, 4.1, 2.3, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  return tex;
}

function createCurdRiceCanvasTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F7F6F0';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 550; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#ECE9DF';
    ctx.beginPath();
    ctx.ellipse(x, y, 4.6, 2.0, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 80; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = i % 4 === 0 ? '#B91C1C' : i % 3 === 0 ? '#275E28' : '#1E1B18';
    ctx.beginPath();
    ctx.arc(x, y, i % 4 === 0 ? 3.2 : 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  return tex;
}

function createCurryCanvasTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#A83316';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 80; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = i % 4 === 0 ? '#D86320' : i % 3 === 0 ? '#326F2B' : '#7D1E0C';
    ctx.beginPath();
    ctx.arc(x, y, i % 3 === 0 ? 3.4 : 6.0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createHotboxStencilTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#E4E4E7';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, 244, 84);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ANNAPURNA · GN 1/1', 128, 42);
  ctx.fillStyle = '#A1A1AA';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('INSULATED CARRIER', 128, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftParticleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.34)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 28, 128, 128, 124);
  g.addColorStop(0, 'rgba(9, 9, 11, 0.5)');
  g.addColorStop(0.6, 'rgba(9, 9, 11, 0.18)');
  g.addColorStop(1, 'rgba(9, 9, 11, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

function createCondensationBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#404040';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 320; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1.2 + Math.random() * 4.2;
    const g = ctx.createRadialGradient(x, y, 0.2, x, y, r);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(1, '#404040');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function drawSensorOled(
  ctx: CanvasRenderingContext2D,
  metrics: SpoilageMetrics,
  batchId: string,
  deviceId: string,
  servingsCount: number,
  scaleMode: BatchScaleMode,
  foodTag: string,
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#3F3F46';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  const statusColor =
    metrics.status === 'SAFE'
      ? '#22C55E'
      : metrics.status === 'USE_NOW'
        ? '#F59E0B'
        : '#EF4444';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(10, 10, w - 20, 30);
  ctx.fillStyle = '#09090B';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${metrics.status === 'DO_NOT_SERVE' ? 'DO NOT SERVE' : metrics.status.replace('_', ' ')} · ${foodTag}`,
    w / 2,
    30,
  );

  // Small crisp semantic accent line under status header
  ctx.fillStyle = statusColor;
  ctx.fillRect(10, 40, w - 20, 3);

  const modeTag =
    scaleMode === 'sample'
      ? 'SAMPLE'
      : scaleMode === 'kitchen'
        ? 'GN 1/1'
        : scaleMode === 'catering'
          ? 'CATERING'
          : 'MEGA 250+';

  ctx.fillStyle = '#A1A1AA';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${deviceId} · ${batchId}`, 16, 62);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#E4E4E7';
  ctx.fillText(`${servingsCount} SRV · ${modeTag}`, w - 16, 62);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 28px monospace';
  ctx.fillText(`${metrics.tempC.toFixed(1)}°C`, 16, 102);

  ctx.fillStyle = '#D4D4D8';
  ctx.font = '17px monospace';
  ctx.fillText(`RH ${metrics.humidity}%`, 160, 100);

  ctx.fillStyle = metrics.gasIndex >= 65 ? '#FCA5A5' : '#E4E4E7';
  ctx.font = 'bold 17px monospace';
  ctx.fillText(`VOC ${metrics.gasIndex.toFixed(0)}/100`, 16, 136);

  ctx.fillStyle = '#D4D4D8';
  ctx.font = '16px monospace';
  ctx.fillText(`DNG ${metrics.dangerMinutes}m`, 160, 136);

  ctx.fillStyle = '#18181B';
  ctx.fillRect(12, 154, w - 24, 28);
  ctx.fillStyle = statusColor;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    metrics.safeTimeLeftMinutes > 0
      ? `SAFE WINDOW: ${metrics.safeTimeLeftMinutes} MIN (k=${metrics.effectiveK.toFixed(4)})`
      : 'SAFE WINDOW EXPIRED',
    w / 2,
    173,
  );
}

/**
 * Bevelled rounded-corner GN 1/1 Stainless Catering Chafing Tray
 */
function buildGnChafingPan(opts: {
  steelMat: THREE.Material;
  riceMat: THREE.Material;
  dalMat: THREE.Material;
  sabziMat: THREE.Material;
  rotiMat: THREE.Material;
  lidMat: THREE.Material;
  withFoodDetails: boolean;
  scaleX?: number;
  scaleZ?: number;
}): {
  group: THREE.Group;
  lidGroup: THREE.Group;
  riceBed: THREE.Mesh | null;
  dalPool: THREE.Mesh | null;
  sabziGroup: THREE.Group | null;
  rotiMeshes: THREE.Mesh[];
  mouldClusters: THREE.Group[];
} {
  const {
    steelMat,
    riceMat,
    dalMat,
    sabziMat,
    rotiMat,
    lidMat,
    withFoodDetails,
    scaleX = 1,
    scaleZ = 1,
  } = opts;
  const group = new THREE.Group();
  const pw = 2.68 * scaleX;
  const pd = 1.76 * scaleZ;
  const ph = 0.43;

  // Rounded-corner extruded steel tray perimeter + solid base
  const outerShape = createRoundedRectShape(pw, pd, 0.14);
  const innerHole = createRoundedRectShape(pw - 0.11, pd - 0.11, 0.1);
  outerShape.holes.push(innerHole);

  const wallGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: ph - 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  wallGeo.rotateX(-Math.PI / 2);
  const wallMesh = new THREE.Mesh(wallGeo, steelMat);
  wallMesh.position.y = 0.04;
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  group.add(wallMesh);

  // Rounded pan bottom
  const bottomGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(pw - 0.04, pd - 0.04, 0.12), {
    depth: 0.04,
    bevelEnabled: false,
  });
  bottomGeo.rotateX(-Math.PI / 2);
  const baseMesh = new THREE.Mesh(bottomGeo, steelMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Rolled top flange lip
  const flangeOuter = createRoundedRectShape(pw + 0.16, pd + 0.16, 0.18);
  const flangeInner = createRoundedRectShape(pw - 0.08, pd - 0.08, 0.1);
  flangeOuter.holes.push(flangeInner);
  const flangeGeo = new THREE.ExtrudeGeometry(flangeOuter, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  flangeGeo.rotateX(-Math.PI / 2);
  const flangeMesh = new THREE.Mesh(flangeGeo, steelMat);
  flangeMesh.position.y = ph;
  flangeMesh.castShadow = true;
  group.add(flangeMesh);

  // Side wire handles
  [-1, 1].forEach((side) => {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 10, 22, Math.PI), steelMat);
    handle.rotation.z = side * (Math.PI / 2);
    handle.rotation.y = Math.PI / 2;
    handle.position.set(side * (pw / 2 + 0.06), ph * 0.72, 0);
    group.add(handle);
  });

  const rotiMeshes: THREE.Mesh[] = [];
  const mouldClusters: THREE.Group[] = [];
  let riceBed: THREE.Mesh | null = null;
  let dalPool: THREE.Mesh | null = null;
  let sabziGroup: THREE.Group | null = null;

  if (withFoodDetails) {
    // Divider rib
    const divBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, ph * 0.85, pd - 0.14), steelMat);
    divBar.position.set(0.04, ph * 0.44, 0);
    group.add(divBar);

    // Horizontal bay divider on right side
    const subDiv = new THREE.Mesh(new THREE.BoxGeometry(pw * 0.46, ph * 0.78, 0.04), steelMat);
    subDiv.position.set(pw * 0.26, ph * 0.4, 0);
    group.add(subDiv);

    // 1. Steamed Rice / Biryani bed (left bay)
    const riceGeo = new THREE.BoxGeometry(pw * 0.44, 0.28, pd - 0.2, 16, 4, 14);
    const rp = riceGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      if (rp.getY(i) > 0) {
        const vx = rp.getX(i);
        const vz = rp.getZ(i);
        const dome =
          Math.cos((vx / (pw * 0.25)) * 1.1) * 0.055 +
          Math.sin(vx * 9 + vz * 8) * 0.015 +
          Math.cos(vx * 16 - vz * 14) * 0.006;
        rp.setY(i, rp.getY(i) + Math.max(-0.02, dome));
      }
    }
    riceGeo.computeVertexNormals();
    riceBed = new THREE.Mesh(riceGeo, riceMat);
    riceBed.position.set(-pw * 0.24, 0.2, 0);
    riceBed.castShadow = true;
    riceBed.receiveShadow = true;
    group.add(riceBed);

    // 2. Dal / Curry bay (top-right)
    dalPool = new THREE.Mesh(new THREE.BoxGeometry(pw * 0.42, 0.23, pd * 0.4), dalMat);
    dalPool.position.set(pw * 0.26, 0.18, -pd * 0.22);
    dalPool.receiveShadow = true;
    group.add(dalPool);

    // 3. Sabzi bay (front-right)
    sabziGroup = new THREE.Group();
    const sabziBed = new THREE.Mesh(new THREE.BoxGeometry(pw * 0.22, 0.22, pd * 0.36), sabziMat);
    sabziBed.position.set(pw * 0.15, 0.17, pd * 0.22);
    sabziGroup.add(sabziBed);

    const chunkColors = [0xd97706, 0xeab308, 0x2f7d32, 0xc2410c];
    for (let i = 0; i < 16; i++) {
      const chMat = new THREE.MeshStandardMaterial({
        color: chunkColors[i % chunkColors.length],
        roughness: 0.45,
      });
      const ch = new THREE.Mesh(
        i % 2 === 0 ? new THREE.DodecahedronGeometry(0.045, 0) : new THREE.SphereGeometry(0.042, 8, 8),
        chMat,
      );
      ch.position.set(
        pw * 0.15 + ((i % 4) - 1.5) * 0.11,
        0.29 + (i % 3) * 0.018,
        pd * 0.22 + (Math.floor(i / 4) - 1.3) * 0.12,
      );
      sabziGroup.add(ch);
    }
    group.add(sabziGroup);

    // 4. Stacked rotis
    for (let i = 0; i < 6; i++) {
      const rMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.275, 0.025, 28), rotiMat);
      rMesh.position.set(pw * 0.36 + (i % 2) * 0.012, 0.14 + i * 0.028, pd * 0.22);
      rMesh.rotation.y = i * 0.45;
      rMesh.castShadow = true;
      group.add(rMesh);
      rotiMeshes.push(rMesh);
    }

    // Spoilage mould spots (hidden when fresh)
    const mouldMat = new THREE.MeshStandardMaterial({ color: 0x5c7c48, roughness: 0.96 });
    const mouldFuzzyMat = new THREE.MeshStandardMaterial({ color: 0xc2d4b0, roughness: 1.0 });
    const spots = [
      { x: -0.75, y: 0.39, z: 0.2, s: 0.13 },
      { x: -0.45, y: 0.4, z: -0.35, s: 0.11 },
      { x: -0.92, y: 0.37, z: -0.18, s: 0.1 },
      { x: 0.55, y: 0.32, z: -0.38, s: 0.11 },
      { x: 0.85, y: 0.32, z: -0.22, s: 0.09 },
      { x: 0.38, y: 0.34, z: 0.32, s: 0.1 },
      { x: 0.95, y: 0.34, z: 0.38, s: 0.11 },
    ];
    spots.forEach((spot, idx) => {
      const cl = new THREE.Group();
      cl.position.set(spot.x * scaleX, spot.y, spot.z * scaleZ);
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(spot.s, 10, 8),
        idx % 2 === 0 ? mouldMat : mouldFuzzyMat,
      );
      b.scale.set(1.25, 0.34, 1.1);
      cl.add(b);
      cl.scale.setScalar(0.001);
      cl.visible = false;
      group.add(cl);
      mouldClusters.push(cl);
    });
  } else {
    const filler = new THREE.Mesh(new THREE.BoxGeometry(pw - 0.18, 0.26, pd - 0.18), riceMat);
    filler.position.set(0, 0.19, 0);
    group.add(filler);
  }

  // Bevelled polycarbonate GN lid
  const lidGroup = new THREE.Group();
  const lidGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(pw + 0.1, pd + 0.1, 0.16), {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  lidGeo.rotateX(-Math.PI / 2);
  const lidPlate = new THREE.Mesh(lidGeo, lidMat);
  lidPlate.position.set(0, ph + 0.022, 0);
  lidPlate.renderOrder = 10;
  lidGroup.add(lidPlate);

  const lidHandle = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.07), steelMat);
  lidHandle.position.set(0, ph + 0.075, 0);
  lidGroup.add(lidHandle);
  group.add(lidGroup);

  return { group, lidGroup, riceBed, dalPool, sabziGroup, rotiMeshes, mouldClusters };
}

function buildThermalHotBox(opts: {
  bodyMat: THREE.Material;
  steelMat: THREE.Material;
  stencilMat: THREE.Material;
  width?: number;
  height?: number;
  depth?: number;
}): THREE.Group {
  const { bodyMat, steelMat, stencilMat, width = 1.65, height = 0.85, depth = 1.15 } = opts;
  const box = new THREE.Group();

  const shell = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), bodyMat);
  shell.position.y = height / 2;
  shell.castShadow = true;
  shell.receiveShadow = true;
  box.add(shell);

  const topLid = new THREE.Mesh(new THREE.BoxGeometry(width + 0.05, 0.12, depth + 0.05), bodyMat);
  topLid.position.y = height - 0.04;
  topLid.castShadow = true;
  box.add(topLid);

  [-width * 0.28, width * 0.28].forEach((lx) => {
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.05), steelMat);
    latch.position.set(lx, height - 0.12, depth / 2 + 0.025);
    box.add(latch);
  });

  const plate = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.52, height * 0.34), stencilMat);
  plate.position.set(0, height * 0.45, depth / 2 + 0.01);
  box.add(plate);

  return box;
}

export const FoodTwin3D: React.FC<FoodTwin3DProps> = ({
  metrics,
  covered,
  storageMethod,
  servingsCount = 40,
  foodCategory = 'South Indian Thali (Rice, Dal, Sabzi, Roti)',
  batchId,
  deviceId,
  elapsedMinutes,
  compact = false,
  isSimPlaying = false,
  simSpeed = 60,
  cameraPreset = 'counter',
  thermalMode = false,
}) => {
  const { state } = useAnnaSeva();
  const t = TRANSLATIONS[state.language];
  const containerRef = useRef<HTMLDivElement | null>(null);

  const effectiveStorage: StorageMethod =
    storageMethod ?? (covered ? 'covered' : 'uncovered');
  const scaleMode = getBatchScaleMode(servingsCount);

  const propsRef = useRef({
    metrics,
    covered,
    storageMethod: effectiveStorage,
    servingsCount,
    scaleMode,
    foodCategory,
    batchId,
    deviceId,
    elapsedMinutes,
    isSimPlaying,
    simSpeed,
    cameraPreset,
    thermalMode,
  });
  propsRef.current = {
    metrics,
    covered,
    storageMethod: effectiveStorage,
    servingsCount,
    scaleMode,
    foodCategory,
    batchId,
    deviceId,
    elapsedMinutes,
    isSimPlaying,
    simSpeed,
    cameraPreset,
    thermalMode,
  };

  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(300, mount.clientWidth);
    const height = Math.max(260, mount.clientHeight);
    renderer.setSize(width, height);
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Clean high-key warm linen studio backdrop
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F2EDE4');
    scene.fog = new THREE.Fog('#F2EDE4', 14, 30);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 80);
    camera.position.set(0.45, 4.2, 5.9);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.15, 0.4, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.0;
    controls.maxDistance = 20.0;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.update();

    let userDragging = false;
    let cameraPresetGoal: TwinCameraPreset | null = null;
    const onControlStart = () => {
      userDragging = true;
      cameraPresetGoal = null;
    };
    const onControlEnd = () => {
      userDragging = false;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    // Studio warm key + cool architectural fill + crisp rim light
    const hemi = new THREE.HemisphereLight(0xffffff, 0xcbd0d6, 0.78);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ec, 1.75);
    keyLight.position.set(5.0, 9.0, 4.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe4e8ee, 0.98);
    rimLight.position.set(-5.2, 4.8, -4.6);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Grounded Commercial Stainless Kitchen Prep Counter + Matte Black Prep Mat
    const brushedTex = createBrushedSteelTexture();
    brushedTex.anisotropy = maxAniso;
    const matTex = createMatTexture();
    matTex.anisotropy = maxAniso;

    const benchGroup = new THREE.Group();
    const benchTop = new THREE.Mesh(
      new THREE.BoxGeometry(19, 0.24, 11.5),
      new THREE.MeshStandardMaterial({
        map: brushedTex,
        color: 0xd8dce0,
        metalness: 0.65,
        roughness: 0.36,
      }),
    );
    benchTop.position.set(0, -0.12, -1.5);
    benchTop.receiveShadow = true;
    benchGroup.add(benchTop);

    // Matte black anti-slip silicone prep mat centered under inspection zone
    const prepMat = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.02, 4.4),
      new THREE.MeshStandardMaterial({
        map: matTex,
        color: 0x18181b,
        roughness: 0.88,
        metalness: 0.04,
      }),
    );
    prepMat.position.set(0.1, 0.01, -0.2);
    prepMat.receiveShadow = true;
    benchGroup.add(prepMat);

    // Rear stainless backsplash rail
    const backsplash = new THREE.Mesh(
      new THREE.BoxGeometry(19, 0.48, 0.14),
      new THREE.MeshStandardMaterial({
        map: brushedTex,
        color: 0xcfd4da,
        metalness: 0.72,
        roughness: 0.32,
      }),
    );
    backsplash.position.set(0, 0.24, -5.6);
    backsplash.receiveShadow = true;
    benchGroup.add(backsplash);
    scene.add(benchGroup);

    const contactTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 5.2),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(-0.2, 0.024, 0);
    scene.add(shadowPlane);

    // Shared PBR textures & food materials
    const riceTex = createRiceCanvasTexture();
    riceTex.anisotropy = maxAniso;
    const grainBumpTex = createGrainBumpTexture();
    grainBumpTex.anisotropy = maxAniso;
    const biryaniTex = createBiryaniCanvasTexture();
    biryaniTex.anisotropy = maxAniso;
    const curdTex = createCurdRiceCanvasTexture();
    curdTex.anisotropy = maxAniso;
    const rotiTex = createRotiCanvasTexture();
    rotiTex.anisotropy = maxAniso;
    const dalTex = createDalCanvasTexture();
    dalTex.anisotropy = maxAniso;
    const curryTex = createCurryCanvasTexture();
    curryTex.anisotropy = maxAniso;
    const stencilTex = createHotboxStencilTexture();
    stencilTex.anisotropy = maxAniso;
    const condensationTex = createCondensationBumpTexture();

    const initialProfile =
      FOOD_VISUAL_PROFILES[propsRef.current.foodCategory] ??
      FOOD_VISUAL_PROFILES['South Indian Thali (Rice, Dal, Sabzi, Roti)'];

    const steelMat = new THREE.MeshPhysicalMaterial({
      color: 0xd0d4d9,
      metalness: 0.9,
      roughness: 0.24,
      anisotropy: 0.65,
      clearcoat: 0.25,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.95,
    });

    const riceMat = new THREE.MeshStandardMaterial({
      color: initialProfile.riceFresh.clone(),
      map:
        initialProfile.riceTexKind === 'biryani'
          ? biryaniTex
          : initialProfile.riceTexKind === 'curd'
            ? curdTex
            : riceTex,
      bumpMap: grainBumpTex,
      bumpScale: 0.024,
      roughness: 0.7,
      metalness: 0.0,
      emissive: _warmEmissive.clone(),
      emissiveIntensity: 0.06,
    });

    const dalSurfaceMat = new THREE.MeshPhysicalMaterial({
      color: initialProfile.dalFresh.clone(),
      map: initialProfile.dalTexKind === 'curry' ? curryTex : dalTex,
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 0.78,
      clearcoatRoughness: 0.16,
      emissive: _warmEmissive.clone(),
      emissiveIntensity: 0.08,
    });

    const sabziBaseMat = new THREE.MeshStandardMaterial({
      color: initialProfile.sabziFresh.clone(),
      bumpMap: grainBumpTex,
      bumpScale: 0.015,
      roughness: 0.42,
      metalness: 0.0,
      emissive: _warmEmissive.clone(),
      emissiveIntensity: 0.04,
    });

    const rotiMat = new THREE.MeshStandardMaterial({
      color: initialProfile.rotiFresh.clone(),
      map: rotiTex,
      bumpMap: rotiTex,
      bumpScale: 0.012,
      roughness: 0.78,
      metalness: 0.0,
    });

    const domeMat = new THREE.MeshPhysicalMaterial({
      color: 0xeaf0f2,
      roughness: 0.14,
      metalness: 0.04,
      bumpMap: condensationTex,
      bumpScale: 0.012,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const hotboxPolymerMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.54,
      metalness: 0.12,
    });

    const stencilMat = new THREE.MeshBasicMaterial({ map: stencilTex });

    const allRotiMeshes: THREE.Mesh[] = [];
    const allMouldClusters: THREE.Group[] = [];

    // =========================================================================
    // TIER 1: SAMPLE THALI PLATE (1–5 servings)
    // =========================================================================
    const thaliGroup = new THREE.Group();
    thaliGroup.position.set(-0.45, 0.02, 0);
    scene.add(thaliGroup);

    const thaliPoints = [
      new THREE.Vector2(0.0, 0.02),
      new THREE.Vector2(1.48, 0.02),
      new THREE.Vector2(1.64, 0.06),
      new THREE.Vector2(1.74, 0.22),
      new THREE.Vector2(1.81, 0.24),
      new THREE.Vector2(1.78, 0.17),
      new THREE.Vector2(1.62, 0.0),
      new THREE.Vector2(0.0, 0.0),
    ];
    const thaliMesh = new THREE.Mesh(new THREE.LatheGeometry(thaliPoints, 64), steelMat);
    thaliMesh.castShadow = true;
    thaliMesh.receiveShadow = true;
    thaliGroup.add(thaliMesh);

    const riceGeo = new THREE.SphereGeometry(0.66, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const rPos = riceGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const vx = rPos.getX(i);
      const vy = rPos.getY(i);
      const vz = rPos.getZ(i);
      const noise = Math.sin(vx * 11) * Math.cos(vz * 11) * 0.022;
      rPos.setXYZ(i, vx * 1.15, vy * 0.58 + Math.max(0, noise), vz * 0.92);
    }
    riceGeo.computeVertexNormals();
    const riceMesh = new THREE.Mesh(riceGeo, riceMat);
    riceMesh.position.set(-0.52, 0.03, 0.36);
    riceMesh.castShadow = true;
    riceMesh.receiveShadow = true;
    thaliGroup.add(riceMesh);

    const katoriPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.32, 0.0),
      new THREE.Vector2(0.46, 0.14),
      new THREE.Vector2(0.5, 0.32),
      new THREE.Vector2(0.53, 0.33),
      new THREE.Vector2(0.47, 0.31),
      new THREE.Vector2(0.42, 0.14),
      new THREE.Vector2(0.3, 0.03),
      new THREE.Vector2(0.0, 0.03),
    ];
    const katoriGeo = new THREE.LatheGeometry(katoriPts, 36);

    const dalGroup = new THREE.Group();
    dalGroup.position.set(-0.56, 0.025, -0.68);
    const dalBowl = new THREE.Mesh(katoriGeo, steelMat);
    dalBowl.castShadow = true;
    dalGroup.add(dalBowl);
    const dalFill = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.34, 0.23, 32), dalSurfaceMat);
    dalFill.position.y = 0.15;
    dalGroup.add(dalFill);
    thaliGroup.add(dalGroup);

    const sabziGroup = new THREE.Group();
    sabziGroup.position.set(0.54, 0.025, -0.66);
    const sabziBowl = new THREE.Mesh(katoriGeo, steelMat);
    sabziBowl.castShadow = true;
    sabziGroup.add(sabziBowl);
    const sabziBase = new THREE.Mesh(
      new THREE.SphereGeometry(0.43, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      sabziBaseMat,
    );
    sabziBase.scale.set(1, 0.52, 1);
    sabziBase.position.y = 0.16;
    sabziGroup.add(sabziBase);

    const chunkColors = [0xd97706, 0xeab308, 0x2f7d32, 0xc2410c];
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + (i % 3) * 0.25;
      const rad = 0.08 + ((i * 37) % 10) * 0.03;
      const chunk = new THREE.Mesh(
        i % 3 === 0 ? new THREE.SphereGeometry(0.052, 8, 8) : new THREE.DodecahedronGeometry(0.05, 0),
        new THREE.MeshStandardMaterial({ color: chunkColors[i % chunkColors.length], roughness: 0.45 }),
      );
      chunk.position.set(Math.cos(ang) * rad, 0.26 + (i % 4) * 0.025, Math.sin(ang) * rad);
      chunk.rotation.set(i * 0.5, i * 0.8, 0.2);
      sabziGroup.add(chunk);
    }
    thaliGroup.add(sabziGroup);

    const rotiGroup = new THREE.Group();
    rotiGroup.position.set(0.62, 0.03, 0.44);
    for (let i = 0; i < 3; i++) {
      const rMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.59, 0.032, 32), rotiMat);
      rMesh.position.set(i * 0.04 - 0.04, 0.02 + i * 0.036, -i * 0.03);
      rMesh.rotation.set(0.02 * (i - 1), i * 0.65, 0.03 * (1 - i));
      rMesh.castShadow = true;
      rotiGroup.add(rMesh);
      allRotiMeshes.push(rMesh);
    }
    thaliGroup.add(rotiGroup);

    const sampleCoverGroup = new THREE.Group();
    const domeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.74, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.5),
      domeMat,
    );
    domeMesh.scale.set(1, 0.62, 1);
    domeMesh.position.y = 0.21;
    domeMesh.renderOrder = 10;
    sampleCoverGroup.add(domeMesh);
    const knobMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.16, 20), steelMat);
    knobMesh.position.y = 1.34;
    sampleCoverGroup.add(knobMesh);
    thaliGroup.add(sampleCoverGroup);

    const sampleMouldSpots = [
      { x: -0.58, y: 0.36, z: 0.32, s: 0.12 },
      { x: -0.34, y: 0.31, z: 0.48, s: 0.09 },
      { x: -0.45, y: 0.28, z: -0.58, s: 0.085 },
      { x: 0.66, y: 0.145, z: 0.38, s: 0.11 },
      { x: 0.58, y: 0.34, z: -0.62, s: 0.08 },
    ];
    const mouldMat = new THREE.MeshStandardMaterial({ color: 0x5c7c48, roughness: 0.96 });
    const mouldFuzzyMat = new THREE.MeshStandardMaterial({ color: 0xc2d4b0, roughness: 1.0 });
    sampleMouldSpots.forEach((spot, idx) => {
      const cluster = new THREE.Group();
      cluster.position.set(spot.x, spot.y, spot.z);
      const base = new THREE.Mesh(
        new THREE.SphereGeometry(spot.s, 10, 8),
        idx % 2 === 0 ? mouldMat : mouldFuzzyMat,
      );
      base.scale.set(1.2, 0.36, 1.1);
      cluster.add(base);
      cluster.scale.setScalar(0.001);
      cluster.visible = false;
      thaliGroup.add(cluster);
      allMouldClusters.push(cluster);
    });

    // =========================================================================
    // TIER 2 & 3: KITCHEN BULK GN CHAFING PAN + HANDI + SERVING LADLE
    // =========================================================================
    const bulkGroup = new THREE.Group();
    bulkGroup.position.set(-0.55, 0.02, 0.08);
    scene.add(bulkGroup);

    const deckBase = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.06, 2.12), steelMat);
    deckBase.position.set(0, 0.11, 0);
    deckBase.castShadow = true;
    deckBase.receiveShadow = true;
    bulkGroup.add(deckBase);

    [
      [-1.44, -0.92],
      [1.44, -0.92],
      [-1.44, 0.92],
      [1.44, 0.92],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.11, 16), steelMat);
      leg.position.set(lx, 0.055, lz);
      bulkGroup.add(leg);
    });

    const heroPan = buildGnChafingPan({
      steelMat,
      riceMat,
      dalMat: dalSurfaceMat,
      sabziMat: sabziBaseMat,
      rotiMat,
      lidMat: domeMat,
      withFoodDetails: true,
    });
    heroPan.group.position.set(0, 0.14, 0);
    bulkGroup.add(heroPan.group);
    allRotiMeshes.push(...heroPan.rotiMeshes);
    allMouldClusters.push(...heroPan.mouldClusters);

    // Kitchen Stainless Serving Ladle resting cleanly beside the pan
    const ladleGroup = new THREE.Group();
    ladleGroup.position.set(0.35, 0.035, 1.32);
    ladleGroup.rotation.y = 0.14;
    const ladleStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 1.25, 12), steelMat);
    ladleStem.rotation.z = Math.PI / 2;
    ladleGroup.add(ladleStem);
    const ladleCup = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 18, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
      steelMat,
    );
    ladleCup.position.set(-0.66, 0.08, 0);
    ladleGroup.add(ladleCup);
    bulkGroup.add(ladleGroup);

    // Thermal insulated hot-box sleeve
    const heroHotboxSleeve = new THREE.Group();
    const hbBack = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.42, 0.12), hotboxPolymerMat);
    hbBack.position.set(0, 0.35, -0.96);
    heroHotboxSleeve.add(hbBack);
    const hbLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 1.98), hotboxPolymerMat);
    hbLeft.position.set(-1.38, 0.35, 0);
    heroHotboxSleeve.add(hbLeft);
    const hbRight = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 1.98), hotboxPolymerMat);
    hbRight.position.set(1.38, 0.35, 0);
    heroHotboxSleeve.add(hbRight);
    const hbFrontSign = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.28), stencilMat);
    hbFrontSign.position.set(0, 0.3, 0.91);
    heroHotboxSleeve.add(hbFrontSign);
    bulkGroup.add(heroHotboxSleeve);

    // Secondary Handi vessel
    const handiGroup = new THREE.Group();
    handiGroup.position.set(-2.15, 0.0, -0.45);
    const handiPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.55, 0),
      new THREE.Vector2(0.76, 0.28),
      new THREE.Vector2(0.72, 0.68),
      new THREE.Vector2(0.58, 0.86),
      new THREE.Vector2(0.66, 0.92),
      new THREE.Vector2(0.55, 0.92),
      new THREE.Vector2(0.52, 0.84),
      new THREE.Vector2(0.0, 0.84),
    ];
    const handiMesh = new THREE.Mesh(new THREE.LatheGeometry(handiPts, 36), steelMat);
    handiMesh.castShadow = true;
    handiGroup.add(handiMesh);
    const handiDal = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.08, 28), dalSurfaceMat);
    handiDal.position.y = 0.78;
    handiGroup.add(handiDal);
    const handiLid = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.66, 0.05, 28), domeMat);
    handiLid.position.y = 0.95;
    handiGroup.add(handiLid);
    bulkGroup.add(handiGroup);

    // Catering fleet pans & insulated hotboxes
    const fleetPan2 = buildGnChafingPan({
      steelMat,
      riceMat,
      dalMat: dalSurfaceMat,
      sabziMat: sabziBaseMat,
      rotiMat,
      lidMat: domeMat,
      withFoodDetails: false,
      scaleX: 0.86,
      scaleZ: 0.86,
    });
    fleetPan2.group.position.set(-0.75, 0.14, -2.05);
    bulkGroup.add(fleetPan2.group);

    const fleetPan3 = buildGnChafingPan({
      steelMat,
      riceMat,
      dalMat: dalSurfaceMat,
      sabziMat: sabziBaseMat,
      rotiMat,
      lidMat: domeMat,
      withFoodDetails: false,
      scaleX: 0.86,
      scaleZ: 0.86,
    });
    fleetPan3.group.position.set(1.75, 0.14, -2.05);
    bulkGroup.add(fleetPan3.group);

    const hotbox1 = buildThermalHotBox({ bodyMat: hotboxPolymerMat, steelMat, stencilMat });
    hotbox1.position.set(-2.55, 0.0, -2.05);
    bulkGroup.add(hotbox1);
    const hotbox2 = buildThermalHotBox({ bodyMat: hotboxPolymerMat, steelMat, stencilMat });
    hotbox2.position.set(-2.55, 0.85, -2.05);
    hotbox2.rotation.y = 0.04;
    bulkGroup.add(hotbox2);
    const hotbox3 = buildThermalHotBox({ bodyMat: hotboxPolymerMat, steelMat, stencilMat });
    hotbox3.position.set(-2.55, 1.7, -2.05);
    hotbox3.rotation.y = -0.03;
    bulkGroup.add(hotbox3);

    // =========================================================================
    // TIER 4: MEGA ANNADANA & BANQUET DEPOT (220+ servings)
    // Twin steam-jacketed copper-base cauldrons, 3-tier rolling GN rack,
    // 2x2 insulated depot hot-box bank & double-wide banquet chafer
    // =========================================================================
    const megaGroup = new THREE.Group();
    megaGroup.position.set(-0.2, 0.02, 0.1);
    scene.add(megaGroup);

    const copperMat = new THREE.MeshPhysicalMaterial({
      color: 0xb87333,
      metalness: 0.86,
      roughness: 0.26,
      clearcoat: 0.22,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.95,
    });
    const wheelRubberMat = new THREE.MeshStandardMaterial({
      color: 0x1e2024,
      roughness: 0.85,
      metalness: 0.08,
    });

    // Helper for Steam-Jacketed Jumbo Annadana Cauldron ("Mega Deg")
    const buildMegaCauldron = (fillType: 'rice' | 'dal') => {
      const cauldron = new THREE.Group();

      // Bolted stainless base ring + 4 heavy legs resting at y=0
      const baseRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.74, 0.08, 32),
        steelMat,
      );
      baseRing.position.y = 0.04;
      baseRing.castShadow = true;
      baseRing.receiveShadow = true;
      cauldron.add(baseRing);

      // Copper thermal jacket lower band
      const copperBandPts = [
        new THREE.Vector2(0.0, 0.08),
        new THREE.Vector2(0.76, 0.08),
        new THREE.Vector2(0.92, 0.28),
        new THREE.Vector2(0.94, 0.56),
        new THREE.Vector2(0.88, 0.56),
        new THREE.Vector2(0.88, 0.12),
        new THREE.Vector2(0.0, 0.12),
      ];
      const copperJacket = new THREE.Mesh(
        new THREE.LatheGeometry(copperBandPts, 40),
        copperMat,
      );
      copperJacket.castShadow = true;
      cauldron.add(copperJacket);

      // Tall brushed stainless upper cauldron wall & rolled flange
      const drumPts = [
        new THREE.Vector2(0.92, 0.55),
        new THREE.Vector2(0.93, 1.18),
        new THREE.Vector2(0.99, 1.24),
        new THREE.Vector2(1.01, 1.29),
        new THREE.Vector2(0.9, 1.29),
        new THREE.Vector2(0.86, 1.18),
        new THREE.Vector2(0.85, 0.55),
        new THREE.Vector2(0.0, 0.55),
      ];
      const drumMesh = new THREE.Mesh(new THREE.LatheGeometry(drumPts, 40), steelMat);
      drumMesh.castShadow = true;
      drumMesh.receiveShadow = true;
      cauldron.add(drumMesh);

      // Twin heavy welded side grab handles
      [-1, 1].forEach((side) => {
        const grab = new THREE.Mesh(
          new THREE.TorusGeometry(0.18, 0.028, 12, 24, Math.PI),
          steelMat,
        );
        grab.rotation.z = side * (Math.PI / 2);
        grab.rotation.y = Math.PI / 2;
        grab.position.set(side * 0.96, 1.0, 0);
        cauldron.add(grab);
      });

      // Front steam-jacket dial thermometer + drain valve spigot
      const gaugeNeck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 0.12, 12),
        steelMat,
      );
      gaugeNeck.rotation.x = Math.PI / 2;
      gaugeNeck.position.set(0, 0.78, 0.96);
      cauldron.add(gaugeNeck);

      const gaugeDial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.04, 20),
        steelMat,
      );
      gaugeDial.rotation.x = Math.PI / 2;
      gaugeDial.position.set(0, 0.78, 1.02);
      cauldron.add(gaugeDial);

      const drainValve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.22, 12),
        copperMat,
      );
      drainValve.rotation.x = Math.PI / 2;
      drainValve.position.set(0, 0.22, 0.95);
      cauldron.add(drainValve);

      // Interior food fill (rice mound or rich sambar/dal pool)
      if (fillType === 'rice') {
        const fillGeo = new THREE.SphereGeometry(0.84, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.48);
        const fPos = fillGeo.attributes.position;
        for (let i = 0; i < fPos.count; i++) {
          const vx = fPos.getX(i);
          const vy = fPos.getY(i);
          const vz = fPos.getZ(i);
          const ripple = Math.sin(vx * 9) * Math.cos(vz * 9) * 0.025;
          fPos.setXYZ(i, vx, vy * 0.34 + Math.max(0, ripple), vz);
        }
        fillGeo.computeVertexNormals();
        const fillMesh = new THREE.Mesh(fillGeo, riceMat);
        fillMesh.position.y = 1.08;
        fillMesh.castShadow = true;
        fillMesh.receiveShadow = true;
        cauldron.add(fillMesh);
      } else {
        const dalDisc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.84, 0.82, 0.16, 36),
          dalSurfaceMat,
        );
        dalDisc.position.y = 1.12;
        dalDisc.receiveShadow = true;
        cauldron.add(dalDisc);
      }

      // Spoilage mould spots on mega cauldron surface
      const cSpots = [
        { x: -0.28, y: 1.24, z: 0.2, s: 0.15 },
        { x: 0.32, y: 1.22, z: -0.24, s: 0.13 },
        { x: 0.05, y: 1.25, z: -0.4, s: 0.12 },
      ];
      cSpots.forEach((spot, idx) => {
        const cl = new THREE.Group();
        cl.position.set(spot.x, spot.y, spot.z);
        const blob = new THREE.Mesh(
          new THREE.SphereGeometry(spot.s, 10, 8),
          idx % 2 === 0 ? mouldMat : mouldFuzzyMat,
        );
        blob.scale.set(1.3, 0.35, 1.15);
        cl.add(blob);
        cl.scale.setScalar(0.001);
        cl.visible = false;
        cauldron.add(cl);
        allMouldClusters.push(cl);
      });

      // Liftable domed polycarbonate + stainless lid
      const lidGroup = new THREE.Group();
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.44),
        domeMat,
      );
      dome.scale.set(1, 0.38, 1);
      dome.position.y = 1.27;
      dome.renderOrder = 10;
      lidGroup.add(dome);

      const lidRim = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.025, 10, 36), steelMat);
      lidRim.rotation.x = Math.PI / 2;
      lidRim.position.y = 1.3;
      lidGroup.add(lidRim);

      const lidArch = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.07), steelMat);
      lidArch.position.y = 1.66;
      lidGroup.add(lidArch);

      cauldron.add(lidGroup);
      return { cauldron, lidGroup };
    };

    const megaCauldronRice = buildMegaCauldron('rice');
    megaCauldronRice.cauldron.position.set(-2.35, 0, 0.55);
    megaGroup.add(megaCauldronRice.cauldron);

    const megaCauldronDal = buildMegaCauldron('dal');
    megaCauldronDal.cauldron.position.set(-0.35, 0, -0.58);
    megaGroup.add(megaCauldronDal.cauldron);

    // Commercial long-handled Annadana stir paddle beside cauldron
    const paddleGroup = new THREE.Group();
    paddleGroup.position.set(-1.35, 0.04, 1.48);
    paddleGroup.rotation.y = 0.22;
    const paddleShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.028, 1.85, 12),
      steelMat,
    );
    paddleShaft.rotation.z = Math.PI / 2;
    paddleGroup.add(paddleShaft);
    const paddleBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.025, 0.22),
      steelMat,
    );
    paddleBlade.position.set(-0.96, 0, 0);
    paddleGroup.add(paddleBlade);
    megaGroup.add(paddleGroup);

    // Double-Wide Banquet GN Serving Deck (right-front)
    const megaDeck = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.08, 2.3), steelMat);
    megaDeck.position.set(1.25, 0.14, 0.65);
    megaDeck.castShadow = true;
    megaDeck.receiveShadow = true;
    megaGroup.add(megaDeck);

    [
      [-0.35, -0.38],
      [2.85, -0.38],
      [-0.35, 1.68],
      [2.85, 1.68],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.14, 16), steelMat);
      leg.position.set(lx, 0.07, lz);
      megaGroup.add(leg);
    });

    const megaPan = buildGnChafingPan({
      steelMat,
      riceMat,
      dalMat: dalSurfaceMat,
      sabziMat: sabziBaseMat,
      rotiMat,
      lidMat: domeMat,
      withFoodDetails: true,
      scaleX: 1.14,
      scaleZ: 1.12,
    });
    megaPan.group.position.set(1.25, 0.18, 0.65);
    megaGroup.add(megaPan.group);
    allRotiMeshes.push(...megaPan.rotiMeshes);
    allMouldClusters.push(...megaPan.mouldClusters);

    // Wrap-around hot-box thermal shroud for mega deck
    const megaHotboxSleeve = new THREE.Group();
    megaHotboxSleeve.position.set(1.25, 0.04, 0.65);
    const mHbBack = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.44, 0.12), hotboxPolymerMat);
    mHbBack.position.set(0, 0.35, -1.08);
    megaHotboxSleeve.add(mHbBack);
    const mHbLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 2.2), hotboxPolymerMat);
    mHbLeft.position.set(-1.58, 0.35, 0);
    megaHotboxSleeve.add(mHbLeft);
    const mHbRight = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 2.2), hotboxPolymerMat);
    mHbRight.position.set(1.58, 0.35, 0);
    megaHotboxSleeve.add(mHbRight);
    const mHbSign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.3), stencilMat);
    mHbSign.position.set(0, 0.32, 1.04);
    megaHotboxSleeve.add(mHbSign);
    megaGroup.add(megaHotboxSleeve);

    // 3-Tier Stainless Rolling GN Depot Trolley Rack (left-rear)
    const rackGroup = new THREE.Group();
    rackGroup.position.set(-2.95, 0, -2.55);
    megaGroup.add(rackGroup);

    const rackW = 2.5;
    const rackD = 1.45;
    const rackH = 2.38;

    // 4 heavy-duty caster wheels flush at y=0
    [
      [-rackW / 2 + 0.14, -rackD / 2 + 0.14],
      [rackW / 2 - 0.14, -rackD / 2 + 0.14],
      [-rackW / 2 + 0.14, rackD / 2 - 0.14],
      [rackW / 2 - 0.14, rackD / 2 - 0.14],
    ].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.06, 18),
        wheelRubberMat,
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.08, wz);
      wheel.castShadow = true;
      rackGroup.add(wheel);

      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, rackH, 12),
        steelMat,
      );
      post.position.set(wx, 0.16 + rackH / 2, wz);
      post.castShadow = true;
      rackGroup.add(post);
    });

    // Push rail handle on left side of rack
    const pushRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, rackD - 0.24, 12),
      steelMat,
    );
    pushRail.rotation.x = Math.PI / 2;
    pushRail.position.set(-rackW / 2 - 0.14, 1.38, 0);
    rackGroup.add(pushRail);

    // 3 shelves each holding 2 bulk steel catering trays
    const megaRackLids: THREE.Group[] = [];
    [0.24, 1.04, 1.84].forEach((sy) => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(rackW, 0.05, rackD), steelMat);
      shelf.position.set(0, sy, 0);
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      rackGroup.add(shelf);

      [-0.58, 0.58].forEach((tx) => {
        const tray = buildGnChafingPan({
          steelMat,
          riceMat,
          dalMat: dalSurfaceMat,
          sabziMat: sabziBaseMat,
          rotiMat,
          lidMat: domeMat,
          withFoodDetails: false,
          scaleX: 0.38,
          scaleZ: 0.64,
        });
        tray.group.position.set(tx, sy + 0.025, 0);
        rackGroup.add(tray.group);
        megaRackLids.push(tray.lidGroup);
      });
    });

    // 2x2 Stack of Jumbo Insulated Hot-Boxes (rear-right)
    const megaHotboxes: THREE.Group[] = [];
    [
      { x: 0.45, y: 0, z: -2.65, rot: 0.02 },
      { x: 2.3, y: 0, z: -2.65, rot: -0.02 },
      { x: 0.45, y: 0.9, z: -2.65, rot: -0.01 },
      { x: 2.3, y: 0.9, z: -2.65, rot: 0.03 },
    ].forEach((hb) => {
      const box = buildThermalHotBox({
        bodyMat: hotboxPolymerMat,
        steelMat,
        stencilMat,
        width: 1.75,
        height: 0.9,
        depth: 1.25,
      });
      box.position.set(hb.x, hb.y, hb.z);
      box.rotation.y = hb.rot;
      megaGroup.add(box);
      megaHotboxes.push(box);
    });

    // =========================================================================
    // 2. MATTE-BLACK DIGITAL HACCP CONSOLE + CURVED THERMOCOUPLE PROBE
    // =========================================================================
    const sensorGroup = new THREE.Group();
    sensorGroup.position.set(2.05, 0.02, 0.5);
    sensorGroup.rotation.y = -0.42;
    scene.add(sensorGroup);

    const anodizedMat = new THREE.MeshStandardMaterial({
      color: 0x111113,
      roughness: 0.34,
      metalness: 0.65,
    });
    const baseFoot = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.1, 0.74), anodizedMat);
    baseFoot.position.y = 0.05;
    baseFoot.castShadow = true;
    sensorGroup.add(baseFoot);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.86, 0.4), anodizedMat);
    chassis.position.set(0, 0.5, -0.03);
    chassis.rotation.x = -0.22;
    chassis.castShadow = true;
    sensorGroup.add(chassis);

    const trimBezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.7, 0.02),
      steelMat,
    );
    trimBezel.position.set(0, 0.02, 0.205);
    chassis.add(trimBezel);

    const oledCanvas = document.createElement('canvas');
    oledCanvas.width = 280;
    oledCanvas.height = 196;
    const oledCtx = oledCanvas.getContext('2d')!;
    drawSensorOled(
      oledCtx,
      propsRef.current.metrics,
      propsRef.current.batchId,
      propsRef.current.deviceId,
      propsRef.current.servingsCount,
      propsRef.current.scaleMode,
      initialProfile.shortTag,
    );
    const oledTex = new THREE.CanvasTexture(oledCanvas);
    oledTex.colorSpace = THREE.SRGBColorSpace;
    oledTex.anisotropy = maxAniso;

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.62),
      new THREE.MeshBasicMaterial({ map: oledTex }),
    );
    screenMesh.position.set(0, 0.02, 0.218);
    chassis.add(screenMesh);

    // Flexible curved braided stainless thermocouple cable (CatmullRomCurve3 + TubeGeometry)
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.52, 0.44, -0.05),
      new THREE.Vector3(-0.88, 0.36, -0.08),
      new THREE.Vector3(-1.26, 0.48, -0.14),
      new THREE.Vector3(-1.62, 0.66, -0.22),
      new THREE.Vector3(-1.85, 0.56, -0.26),
    ]);
    const cableGeo = new THREE.TubeGeometry(cableCurve, 28, 0.02, 10, false);
    const cableMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.45,
      metalness: 0.55,
    });
    const probeCable = new THREE.Mesh(cableGeo, cableMat);
    probeCable.castShadow = true;
    sensorGroup.add(probeCable);

    // Food-grade stainless needle probe dipped into tray
    const probeNeedleGroup = new THREE.Group();
    probeNeedleGroup.position.set(-1.85, 0.42, -0.26);
    const probeCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.032, 0.14, 14),
      anodizedMat,
    );
    probeCollar.position.y = 0.12;
    probeNeedleGroup.add(probeCollar);
    const probeShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.012, 0.28, 12),
      steelMat,
    );
    probeShaft.position.y = -0.06;
    probeNeedleGroup.add(probeShaft);
    sensorGroup.add(probeNeedleGroup);

    const ledHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.07, 20), steelMat);
    ledHousing.position.set(0.34, 0.94, -0.13);
    sensorGroup.add(ledHousing);

    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const ledBulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 16), ledMat);
    ledBulb.position.set(0.34, 1.0, -0.13);
    sensorGroup.add(ledBulb);

    const ledPointLight = new THREE.PointLight(0x22c55e, 0.45, 2.0);
    ledPointLight.position.set(0.34, 1.12, -0.13);
    sensorGroup.add(ledPointLight);

    // =========================================================================
    // 3. STEAM & VOC PARTICLE SYSTEMS
    // =========================================================================
    const particleTex = createSoftParticleTexture();

    const STEAM_COUNT = 56;
    const steamPos = new Float32Array(STEAM_COUNT * 3);
    const steamPhase = new Float32Array(STEAM_COUNT);
    for (let i = 0; i < STEAM_COUNT; i++) {
      steamPhase[i] = Math.random();
    }
    const steamGeo = new THREE.BufferGeometry();
    steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
    const steamMat = new THREE.PointsMaterial({
      map: particleTex,
      color: 0xffffff,
      size: 0.42,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
    const steamPoints = new THREE.Points(steamGeo, steamMat);
    scene.add(steamPoints);

    const SMELL_COUNT = 64;
    const smellPos = new Float32Array(SMELL_COUNT * 3);
    const smellPhase = new Float32Array(SMELL_COUNT);
    for (let i = 0; i < SMELL_COUNT; i++) {
      smellPhase[i] = Math.random();
    }
    const smellGeo = new THREE.BufferGeometry();
    smellGeo.setAttribute('position', new THREE.BufferAttribute(smellPos, 3));
    const smellMat = new THREE.PointsMaterial({
      map: particleTex,
      color: _smellFresh.clone(),
      size: 0.24,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const smellPoints = new THREE.Points(smellGeo, smellMat);
    scene.add(smellPoints);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // =========================================================================
    // 4. ANIMATION LOOP (with Software-WebGL afterDraw pacing)
    // =========================================================================
    let frameId = 0;
    let disposed = false;
    let lastOledSig = '';
    let lastScaleMode: BatchScaleMode | null = null;
    let lastFoodCategory: FoodCategory | null = null;
    let lastCameraPreset: TwinCameraPreset = propsRef.current.cameraPreset ?? 'counter';
    let lidClosedLerp = 1;
    let hotboxLerp = 0;
    const startTimeMs = performance.now();
    let prevTimeMs = startTimeMs;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min(0.1, Math.max(0.001, (nowMs - prevTimeMs) / 1000));
      prevTimeMs = nowMs;
      const elapsedSec = (nowMs - startTimeMs) / 1000;
      const {
        metrics: m,
        covered: isCov,
        storageMethod: stMethod,
        servingsCount: srv,
        scaleMode: mode,
        foodCategory: fCat,
        batchId: bId,
        deviceId: dId,
        isSimPlaying: simPlaying,
        cameraPreset: camPreset = 'counter',
        thermalMode: isThermal = false,
      } = propsRef.current;

      const foodProfile =
        FOOD_VISUAL_PROFILES[fCat] ??
        FOOD_VISUAL_PROFILES['South Indian Thali (Rice, Dal, Sabzi, Roti)'];

      if (lastFoodCategory !== fCat) {
        lastFoodCategory = fCat;
        riceMat.map =
          foodProfile.riceTexKind === 'biryani'
            ? biryaniTex
            : foodProfile.riceTexKind === 'curd'
              ? curdTex
              : riceTex;
        riceMat.needsUpdate = true;

        dalSurfaceMat.map = foodProfile.dalTexKind === 'curry' ? curryTex : dalTex;
        dalSurfaceMat.needsUpdate = true;

        riceMesh.visible = foodProfile.showRice;
        dalGroup.visible = foodProfile.showDal;
        sabziGroup.visible = foodProfile.showSabzi;
        rotiGroup.visible = foodProfile.showRoti;
        rotiGroup.scale.setScalar(foodProfile.rotiScale);

        if (foodProfile.riceSpreadFull) {
          riceMesh.scale.set(1.28, 1.08, 1.18);
          riceMesh.position.set(-0.08, 0.03, 0.42);
        } else {
          riceMesh.scale.set(1, 1, 1);
          riceMesh.position.set(-0.52, 0.03, 0.36);
        }

        if (heroPan.riceBed) {
          heroPan.riceBed.visible = foodProfile.showRice;
          heroPan.riceBed.scale.set(foodProfile.showRoti ? 1 : 1.06, foodProfile.showRoti ? 1 : 1.08, 1);
        }
        if (heroPan.dalPool) heroPan.dalPool.visible = foodProfile.showDal;
        if (heroPan.sabziGroup) {
          heroPan.sabziGroup.visible = foodProfile.showSabzi;
          heroPan.sabziGroup.position.set(foodProfile.showRoti ? 0 : 0.25, 0, 0);
        }
        heroPan.rotiMeshes.forEach((rm) => {
          rm.visible = foodProfile.showRoti;
          rm.scale.setScalar(foodProfile.rotiScale);
        });

        if (megaPan.riceBed) {
          megaPan.riceBed.visible = foodProfile.showRice;
          megaPan.riceBed.scale.set(foodProfile.showRoti ? 1 : 1.06, foodProfile.showRoti ? 1 : 1.08, 1);
        }
        if (megaPan.dalPool) megaPan.dalPool.visible = foodProfile.showDal;
        if (megaPan.sabziGroup) {
          megaPan.sabziGroup.visible = foodProfile.showSabzi;
          megaPan.sabziGroup.position.set(foodProfile.showRoti ? 0 : 0.25, 0, 0);
        }
        megaPan.rotiMeshes.forEach((rm) => {
          rm.visible = foodProfile.showRoti;
          rm.scale.setScalar(foodProfile.rotiScale);
        });
      }

      const isSample = mode === 'sample';
      const isKitchen = mode === 'kitchen';
      const isCatering = mode === 'catering';
      const isMega = mode === 'mega';

      thaliGroup.visible = isSample;
      bulkGroup.visible = isKitchen || isCatering;
      megaGroup.visible = isMega;

      if (lastCameraPreset !== camPreset) {
        lastCameraPreset = camPreset;
        cameraPresetGoal = camPreset;
      }

      if (lastScaleMode !== mode) {
        lastScaleMode = mode;
        cameraPresetGoal = camPreset;
        if (isSample) {
          sensorGroup.position.set(1.95, 0.02, 0.35);
          shadowPlane.scale.set(0.75, 0.75, 1);
          prepMat.scale.set(1, 1, 1);
        } else if (isKitchen) {
          sensorGroup.position.set(2.05, 0.02, 0.5);
          shadowPlane.scale.set(0.95, 0.95, 1);
          prepMat.scale.set(1, 1, 1);
        } else if (isCatering) {
          sensorGroup.position.set(2.3, 0.02, 0.65);
          shadowPlane.scale.set(1.25, 1.25, 1);
          prepMat.scale.set(1, 1, 1);
        } else {
          sensorGroup.position.set(3.25, 0.02, 0.95);
          shadowPlane.scale.set(1.65, 1.55, 1);
          prepMat.scale.set(1.42, 1, 1.38);
        }
      }

      // Smooth damped camera preset transitions
      if (cameraPresetGoal && !userDragging) {
        if (cameraPresetGoal === 'closeup') {
          if (isMega) {
            _targetCamPos.set(-0.35, 3.65, 3.35);
            _targetOrbitPos.set(-0.55, 0.9, 0.15);
          } else {
            _targetCamPos.set(-0.45, 2.75, 2.25);
            _targetOrbitPos.set(-0.45, 0.38, 0.05);
          }
        } else if (cameraPresetGoal === 'probe') {
          if (isMega) {
            _targetCamPos.set(3.0, 1.95, 3.25);
            _targetOrbitPos.set(2.4, 0.48, 0.75);
          } else {
            _targetCamPos.set(1.85, 1.65, 2.55);
            _targetOrbitPos.set(1.35, 0.45, 0.35);
          }
        } else {
          if (isSample) {
            _targetCamPos.set(0.45, 3.9, 5.0);
            _targetOrbitPos.set(0.3, 0.35, 0);
          } else if (isKitchen) {
            _targetCamPos.set(0.4, 4.3, 6.0);
            _targetOrbitPos.set(0.1, 0.42, -0.05);
          } else if (isCatering) {
            _targetCamPos.set(1.15, 5.8, 8.2);
            _targetOrbitPos.set(-0.25, 0.65, -0.65);
          } else {
            _targetCamPos.set(1.5, 6.9, 10.8);
            _targetOrbitPos.set(-0.2, 0.85, -0.5);
          }
        }
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 7, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetOrbitPos.x, 7, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetOrbitPos.y, 7, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetOrbitPos.z, 7, dt);
        if (
          camera.position.distanceTo(_targetCamPos) < 0.03 &&
          controls.target.distanceTo(_targetOrbitPos) < 0.03
        ) {
          cameraPresetGoal = null;
        }
      }

      // Smooth lid & hotbox animation
      const showCovered = stMethod !== 'uncovered' && isCov;
      const isHotbox = stMethod === 'insulated-hotbox';

      lidClosedLerp = THREE.MathUtils.damp(lidClosedLerp, showCovered ? 1 : 0, 7, dt);
      hotboxLerp = THREE.MathUtils.damp(hotboxLerp, isHotbox ? 1 : 0, 7, dt);

      const lidVisible = lidClosedLerp > 0.03;
      const lidLift = (1 - lidClosedLerp) * 0.62;
      const lidSlideZ = -(1 - lidClosedLerp) * 0.45;
      domeMat.opacity = lidClosedLerp * (0.22 + m.steamIntensity * 0.24);

      sampleCoverGroup.visible = lidVisible;
      sampleCoverGroup.position.set(0, lidLift, lidSlideZ);
      heroPan.lidGroup.visible = lidVisible;
      heroPan.lidGroup.position.set(0, lidLift, lidSlideZ);

      heroHotboxSleeve.visible = hotboxLerp > 0.03;
      heroHotboxSleeve.position.set(0, -(1 - hotboxLerp) * 0.52, 0);

      handiGroup.visible = isCatering || (isKitchen && srv >= 25);
      handiLid.visible = lidVisible;
      handiLid.position.y = 0.95 + lidLift * 0.8;
      fleetPan2.group.visible = isCatering;
      fleetPan2.lidGroup.visible = lidVisible;
      fleetPan2.lidGroup.position.set(0, lidLift, lidSlideZ);
      fleetPan3.group.visible = isCatering && srv >= 120;
      fleetPan3.lidGroup.visible = lidVisible;
      fleetPan3.lidGroup.position.set(0, lidLift, lidSlideZ);
      hotbox1.visible = isCatering;
      hotbox2.visible = isCatering && (srv >= 100 || isHotbox);
      hotbox3.visible = isCatering && srv >= 180;

      // Mega tier lid & shroud animation
      megaCauldronRice.lidGroup.visible = lidVisible;
      megaCauldronRice.lidGroup.position.set(0, lidLift * 0.85, lidSlideZ * 0.65);
      megaCauldronDal.lidGroup.visible = lidVisible;
      megaCauldronDal.lidGroup.position.set(0, lidLift * 0.85, lidSlideZ * 0.65);
      megaPan.lidGroup.visible = lidVisible;
      megaPan.lidGroup.position.set(0, lidLift, lidSlideZ);
      megaRackLids.forEach((rl) => {
        rl.visible = lidVisible;
        rl.position.set(0, lidLift * 0.32, lidSlideZ * 0.2);
      });
      megaHotboxSleeve.visible = hotboxLerp > 0.03;
      megaHotboxSleeve.position.set(1.25, 0.04 - (1 - hotboxLerp) * 0.52, 0.65);
      megaHotboxes.forEach((hb, idx) => {
        hb.visible = isMega && (idx < 2 || srv >= 320 || isHotbox);
      });

      probeNeedleGroup.position.y = 0.42 + Math.sin(elapsedSec * (simPlaying ? 4.0 : 1.4)) * 0.008;

      // Update food material warmth or optional Thermal Camera signature
      const sp = m.spoilageVisualProgress;
      const hotWarmth = Math.max(0, Math.min(1, (m.tempC - 25) / 60));

      if (isThermal) {
        if (hotWarmth < 0.5) {
          _tmpColor.copy(_thermalCold).lerp(_thermalMid, hotWarmth / 0.5);
        } else {
          _tmpColor.copy(_thermalMid).lerp(_thermalHot, (hotWarmth - 0.5) / 0.5);
        }
        riceMat.color.copy(_tmpColor);
        riceMat.emissive.copy(_tmpColor);
        riceMat.emissiveIntensity = 0.38;
        dalSurfaceMat.color.copy(_tmpColor);
        dalSurfaceMat.emissive.copy(_tmpColor);
        dalSurfaceMat.emissiveIntensity = 0.44;
        sabziBaseMat.color.copy(_tmpColor);
        sabziBaseMat.emissive.copy(_tmpColor);
        sabziBaseMat.emissiveIntensity = 0.32;
        rotiMat.color.copy(_tmpColor);
      } else {
        riceMat.emissive.copy(_warmEmissive);
        dalSurfaceMat.emissive.copy(_warmEmissive);
        sabziBaseMat.emissive.copy(_warmEmissive);

        _tmpColor.copy(foodProfile.riceFresh).lerp(foodProfile.riceSpoiled, sp);
        riceMat.color.copy(_tmpColor);
        riceMat.roughness = 0.68 + sp * 0.3;
        riceMat.emissiveIntensity = Math.max(0, (m.tempC - 45) / 40) * 0.14 * (1 - sp);

        _tmpColor.copy(foodProfile.dalFresh).lerp(foodProfile.dalSpoiled, sp);
        dalSurfaceMat.color.copy(_tmpColor);
        dalSurfaceMat.roughness = 0.14 + sp * 0.78;
        dalSurfaceMat.clearcoat = Math.max(0, 0.78 * (1 - sp * 1.15));
        dalSurfaceMat.emissiveIntensity = Math.max(0, (m.tempC - 45) / 40) * 0.18 * (1 - sp);

        _tmpColor.copy(foodProfile.sabziFresh).lerp(foodProfile.sabziSpoiled, sp);
        sabziBaseMat.color.copy(_tmpColor);
        sabziBaseMat.roughness = 0.38 + sp * 0.56;
        sabziBaseMat.emissiveIntensity = Math.max(0, (m.tempC - 45) / 40) * 0.1 * (1 - sp);

        _tmpColor.copy(foodProfile.rotiFresh).lerp(foodProfile.rotiSpoiled, sp);
        rotiMat.color.copy(_tmpColor);
        rotiMat.roughness = 0.74 + sp * 0.25;
      }

      allRotiMeshes.forEach((rm, idx) => {
        rm.rotation.z = (0.02 + sp * 0.08) * (idx % 2 === 0 ? 1 : -1);
      });

      const mp = m.mouldProgress;
      allMouldClusters.forEach((cluster, idx) => {
        const threshold = (idx % 6) * 0.09;
        const local = Math.max(0, Math.min(1, (mp - threshold) / (1 - threshold + 0.01)));
        if (local > 0.01) {
          cluster.visible = true;
          cluster.scale.setScalar(0.25 + local * 1.15);
        } else {
          cluster.visible = false;
        }
      });

      const plumeScale = isSample ? 0.95 : isKitchen ? 1.45 : isCatering ? 2.15 : 2.85;
      const centerX = isSample ? -0.45 : isCatering ? -0.4 : isMega ? -0.55 : -0.55;
      const centerZ = isCatering ? -0.55 : isMega ? -0.05 : 0.05;
      const steamFactor =
        m.steamIntensity * (isHotbox ? 0.14 : showCovered ? 0.34 : 1.0);
      steamMat.opacity = Math.min(0.6, steamFactor * 0.56);
      steamMat.size = 0.34 + steamFactor * 0.2;
      steamPoints.visible = steamFactor > 0.025;
      if (steamPoints.visible) {
        const arr = steamGeo.attributes.position.array as Float32Array;
        const climbRate = (simPlaying ? 0.36 : 0.24) + steamFactor * 0.24;
        for (let i = 0; i < STEAM_COUNT; i++) {
          steamPhase[i] = (steamPhase[i] + dt * climbRate) % 1;
          const p = steamPhase[i];
          const baseAng = i * 2.399;
          const curl = Math.sin(elapsedSec * 1.3 + i * 0.7 + p * 4.5) * 0.14 * p;
          const r = (0.14 + (i % 7) * 0.13) * plumeScale + p * 0.34;
          arr[i * 3] = centerX + Math.cos(baseAng + elapsedSec * 0.45) * r + curl;
          arr[i * 3 + 1] =
            (isSample ? 0.34 : isMega ? 0.92 : 0.54) +
            p * (isMega ? 2.65 : isCatering ? 2.15 : 1.65);
          arr[i * 3 + 2] = centerZ + Math.sin(baseAng + elapsedSec * 0.45) * (r * 0.75);
        }
        steamGeo.attributes.position.needsUpdate = true;
      }

      const vocNorm = Math.max(0, Math.min(1, (m.gasIndex - 15) / 70));
      const gasColorMix = Math.max(0, Math.min(1, m.gasIndex / 85));
      if (gasColorMix < 0.45) {
        _tmpColor.copy(_smellFresh).lerp(_smellWarn, gasColorMix / 0.45);
      } else {
        _tmpColor.copy(_smellWarn).lerp(_smellBad, (gasColorMix - 0.45) / 0.55);
      }
      smellMat.color.copy(_tmpColor);
      smellMat.opacity = vocNorm * 0.7;
      smellMat.size = 0.18 + vocNorm * 0.18;
      smellPoints.visible = vocNorm > 0.02;

      if (smellPoints.visible) {
        const sArr = smellGeo.attributes.position.array as Float32Array;
        const vocSpeed = (simPlaying ? 0.22 : 0.14) + vocNorm * 0.18;
        for (let i = 0; i < SMELL_COUNT; i++) {
          smellPhase[i] = (smellPhase[i] + dt * vocSpeed) % 1;
          const p = smellPhase[i];
          const ang = i * 1.7 + elapsedSec * (0.38 + vocNorm * 0.35);
          const rad = (0.35 + (i % 9) * 0.11) * plumeScale + Math.sin(p * Math.PI) * 0.35;
          sArr[i * 3] = centerX + Math.cos(ang) * rad;
          sArr[i * 3 + 1] =
            (isSample ? 0.26 : isMega ? 0.82 : 0.45) +
            p * (isMega ? 2.75 : isCatering ? 2.25 : 1.85);
          sArr[i * 3 + 2] = centerZ + Math.sin(ang) * (rad * 0.8);
        }
        smellGeo.attributes.position.needsUpdate = true;
      }

      if (m.status === 'SAFE') {
        ledMat.color.setHex(0x22c55e);
        ledMat.emissive.setHex(0x22c55e);
        ledMat.emissiveIntensity = 1.4;
        ledPointLight.color.setHex(0x22c55e);
        ledPointLight.intensity = 0.45;
      } else if (m.status === 'USE_NOW') {
        ledMat.color.setHex(0xf59e0b);
        ledMat.emissive.setHex(0xf59e0b);
        ledMat.emissiveIntensity = 1.6;
        ledPointLight.color.setHex(0xf59e0b);
        ledPointLight.intensity = 0.6;
      } else {
        const flashOn = Math.sin(elapsedSec * 12) > 0;
        ledMat.color.setHex(flashOn ? 0xff2b2b : 0x550808);
        ledMat.emissive.setHex(0xff1e1e);
        ledMat.emissiveIntensity = flashOn ? 3.0 : 0.2;
        ledPointLight.color.setHex(0xff1e1e);
        ledPointLight.intensity = flashOn ? 2.0 : 0.1;
      }

      const sig = `${bId}|${dId}|${srv}|${mode}|${foodProfile.shortTag}|${m.tempC}|${m.humidity}|${m.gasIndex}|${m.dangerMinutes}|${m.safeTimeLeftMinutes}|${m.status}|${m.effectiveK}`;
      if (sig !== lastOledSig) {
        lastOledSig = sig;
        drawSensorOled(oledCtx, m, bId, dId, srv, mode, foodProfile.shortTag);
        oledTex.needsUpdate = true;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    const resizeObs = new ResizeObserver(() => {
      if (!mount || disposed) return;
      const w = Math.max(260, mount.clientWidth);
      const h = Math.max(240, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(mount);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((mt) => mt.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      brushedTex.dispose();
      matTex.dispose();
      riceTex.dispose();
      grainBumpTex.dispose();
      biryaniTex.dispose();
      curdTex.dispose();
      rotiTex.dispose();
      dalTex.dispose();
      curryTex.dispose();
      stencilTex.dispose();
      condensationTex.dispose();
      oledTex.dispose();
      particleTex.dispose();
      contactTex.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-full min-h-[340px] bg-[#F2EDE4] rounded-xl border border-[#EAE6DD] flex flex-col items-center justify-center p-6 text-center">
        <p className="font-display text-lg font-semibold text-[#154334]">
          {t.foodTwin.webglPaused}
        </p>
        <p className="text-sm text-[#4C5D54] mt-1 max-w-md">
          {t.foodTwin.telemetryActiveBelow}
        </p>
      </div>
    );
  }

  const scaleBadge =
    scaleMode === 'sample'
      ? t.foodTwin.scaleSample
      : scaleMode === 'kitchen'
        ? t.foodTwin.scaleKitchen
        : scaleMode === 'catering'
          ? t.foodTwin.scaleCatering
          : t.foodTwin.scaleMega;

  const storageLabel =
    effectiveStorage === 'insulated-hotbox'
      ? t.foodTwin.hotbox
      : covered
        ? t.foodTwin.covered
        : t.foodTwin.uncovered;

  const elapsedRounded = Math.round(elapsedMinutes);
  const simHours = Math.floor(elapsedRounded / 60);
  const simMins = elapsedRounded % 60;
  const elapsedLabel = simHours > 0 ? `${simHours}h ${simMins}m` : `${simMins}m`;

  return (
    <div
      className={`relative w-full rounded-lg overflow-hidden border border-[#EAE6DD] bg-[#F2EDE4] ${
        compact ? 'h-[260px] sm:h-[285px]' : 'h-[360px] sm:h-[420px] lg:h-[460px]'
      }`}
    >
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top HUD Row */}
      <div className="pointer-events-none absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-2">
        <div className="bg-[#154334]/95 text-white px-2.5 py-1 rounded-md text-[11px] font-medium shrink-0 whitespace-nowrap">
          {compact ? t.foodTwin.orbitHintShort : t.foodTwin.orbitHint}
        </div>
        <div className="min-w-0 truncate bg-white/95 border border-[#EAE6DD] text-[#2A2F38] px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold tabular-nums">
          {servingsCount} {t.common.servShort} · {scaleBadge}
          {thermalMode ? ' · THERMAL' : ''}
        </div>
      </div>

      {/* Bottom HUD Row */}
      <div className="pointer-events-none absolute bottom-2.5 inset-x-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0 truncate bg-white/95 border border-[#EAE6DD] text-[#2A2F38] px-2.5 py-1 rounded-md text-[11px] flex items-center gap-1.5 tabular-nums">
          <span className="font-semibold truncate text-[#154334]">
            {localizeFoodCategory(foodCategory, state.language)}
          </span>
          <span aria-hidden="true" className="shrink-0 text-[#6B7280]">·</span>
          <span className="shrink-0 text-[#4C5D54]">
            {storageLabel} (k={metrics.effectiveK.toFixed(4)})
          </span>
        </div>

        <div className="shrink-0 bg-white/95 border border-[#EAE6DD] text-[#154334] px-2.5 py-1 rounded-md text-[11px] font-mono font-bold tabular-nums whitespace-nowrap">
          {isSimPlaying ? `${simSpeed}x · ` : ''}
          {elapsedLabel} · {metrics.tempC.toFixed(1)}°C
        </div>
      </div>
    </div>
  );
};
