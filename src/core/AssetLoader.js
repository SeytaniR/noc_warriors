/**
 * @file AssetLoader.js
 * @description Asynchronous image asset preloader with progress reporting
 * and graceful fallback canvas placeholders if an image fails to load.
 */

/**
 * Loads and caches sprite sheets and arena artwork by logical key.
 */
export class AssetLoader {
  constructor() {
    /** @type {Map<string, HTMLImageElement | HTMLCanvasElement>} */
    this.assets = new Map();
  }

  /**
   * Load a manifest of { key: url } image entries concurrently.
   * @param {Record<string, string>} manifest - Map of logical asset names to URLs.
   * @param {(progress: number) => void} [onProgress] - Callback receiving 0..1 progress.
   * @returns {Promise<Map<string, HTMLImageElement | HTMLCanvasElement>>} Loaded asset map.
   */
  async loadAll(manifest, onProgress = null) {
    const entries = Object.entries(manifest);
    const total = entries.length || 1;
    let loaded = 0;

    await Promise.all(
      entries.map(async ([key, url]) => {
        const asset = await this._loadImageWithFallback(key, url);
        this.assets.set(key, asset);
        loaded += 1;
        if (onProgress) {
          onProgress(loaded / total);
        }
      })
    );

    return this.assets;
  }

  /**
   * Retrieve a previously loaded image asset by key.
   * @param {string} key - Logical asset identifier.
   * @returns {HTMLImageElement | HTMLCanvasElement | undefined} Cached asset.
   */
  get(key) {
    return this.assets.get(key);
  }

  /**
   * Load an individual image and substitute a safe fallback canvas on error
   * so headless tests or missing optional assets never crash rendering.
   * @param {string} key - Asset key used in fallback debug label.
   * @param {string} url - Relative asset URL.
   * @returns {Promise<HTMLImageElement | HTMLCanvasElement>} Loaded image or fallback.
   */
  _loadImageWithFallback(key, url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        resolve(this._createFallbackCanvas(key));
      };
      img.src = url;
    });
  }

  /**
   * Generate a visible 512x512 comic-ink placeholder canvas when an image is unavailable.
   * @param {string} key - Asset key label.
   * @returns {HTMLCanvasElement} Placeholder surface.
   */
  _createFallbackCanvas(key) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#1b2238';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = '#ffd400';
      ctx.lineWidth = 6;
      ctx.strokeRect(12, 12, 488, 488);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(key, 256, 256);
    }
    return canvas;
  }
}
