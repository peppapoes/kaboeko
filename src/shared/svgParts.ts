/*
 * Splitst een SVG in losse delen (bv. elke letter van een titel apart).
 */

import type { Scene } from 'phaser';

export interface SvgPart {
  key: string;
  x: number;
  y: number;
}

export interface SvgParts {
  width: number;
  height: number;
  parts: SvgPart[];
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const PADDING = 6;
const FILTER_PADDING = 30;

export async function loadSvgParts(scene: Scene, svgText: string, keyPrefix: string, resolution = 1): Promise<SvgParts> {
  const source = new DOMParser().parseFromString(svgText, 'image/svg+xml').documentElement;
  const [, , width, height] = (source.getAttribute('viewBox') ?? '0 0 0 0').split(/[\s,]+/).map(Number);
  const defs = source.querySelector('defs')?.outerHTML ?? '';

  const holder = document.createElementNS(SVG_NS, 'svg');
  holder.setAttribute('style', 'position:absolute;left:-10000px;top:0;visibility:hidden');
  holder.innerHTML = source.innerHTML;
  document.body.appendChild(holder);

  const paths = Array.from(holder.querySelectorAll('path')).filter((p) => !p.closest('defs, clipPath, mask'));

  try {
    const parts = await Promise.all(
      paths.map(async (path, i) => {
        let markup = path.outerHTML;
        let filtered = !!path.getAttribute('filter');
        for (let parent: Element | null = path.parentElement; parent && parent !== holder; parent = parent.parentElement) {
          const filter = parent.getAttribute('filter');
          if (filter) {
            markup = `<g filter="${filter}">${markup}</g>`;
            filtered = true;
          }
        }

        const padding = filtered ? FILTER_PADDING : PADDING;
        const box = path.getBBox();
        const x = box.x - padding;
        const y = box.y - padding;
        const w = box.width + padding * 2;
        const h = box.height + padding * 2;
        const key = `${keyPrefix}-${i}`;

        if (!scene.textures.exists(key)) {
          const svg =
            `<svg xmlns="${SVG_NS}" width="${w * resolution}" height="${h * resolution}" viewBox="${x} ${y} ${w} ${h}">` +
            `${defs}${markup}</svg>`;
          const image = new Image();
          image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
          await image.decode();
          if (!scene.textures.exists(key)) scene.textures.addImage(key, image);
        }

        return { key, x: x + w / 2, y: y + h / 2 };
      }),
    );
    return { width, height, parts };
  } finally {
    holder.remove();
  }
}
