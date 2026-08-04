// Photon Studio - Utility Functions

/**
 * Generate a unique ID
 */
export function generateId() {
    return 'id_' + Math.random().toString(36).substr(2, 9);
}

/**
 * Clamp a value between min and max
 */
export function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

/**
 * Convert RGB to Hex
 */
export function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => {
        const hex = x.toString(16);
        return hex.length === 1 ? '0' + hex : hex;
    }).join('');
}

/**
 * Convert Hex to RGB
 */
export function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : { r: 0, g: 0, b: 0 };
}

/**
 * Convert RGB to CMYK
 */
export function rgbToCmyk(r, g, b) {
    let c = 0, m = 0, y = 0, k = 0;
    
    if (r === 0 && g === 0 && b === 0) {
        k = 1;
    } else {
        c = 1 - (r / 255);
        m = 1 - (g / 255);
        y = 1 - (b / 255);
        
        const min = Math.min(c, m, y);
        c = (c - min) / (1 - min);
        m = (m - min) / (1 - min);
        y = (y - min) / (1 - min);
        k = min;
    }
    
    return {
        c: Math.round(c * 100),
        m: Math.round(m * 100),
        y: Math.round(y * 100),
        k: Math.round(k * 100)
    };
}

/**
 * Get pixel data from canvas at position
 */
export function getPixelData(canvas, x, y) {
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(x, y, 1, 1);
    const data = imageData.data;
    return {
        r: data[0],
        g: data[1],
        b: data[2],
        a: data[3]
    };
}

/**
 * Calculate distance between two points
 */
export function distance(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Linear interpolation
 */
export function lerp(start, end, t) {
    return start + (end - start) * t;
}

/**
 * Debounce function
 */
export function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

/**
 * Throttle function
 */
export function throttle(func, limit) {
    let inThrottle;
    return function(...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

/**
 * Format bytes to human readable
 */
export function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Create a canvas element
 */
export function createCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
}

/**
 * Download canvas as image
 */
export function downloadCanvas(canvas, filename = 'image.png', format = 'image/png', quality = 1.0) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL(format, quality);
    link.click();
}

/**
 * Load image from file
 */
export function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = e.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

/**
 * Blend modes implementation
 */
export const blendModes = {
    normal: (base, blend) => blend,
    
    multiply: (base, blend) => (base * blend) / 255,
    
    screen: (base, blend) => 255 - ((255 - base) * (255 - blend)) / 255,
    
    overlay: (base, blend) => base < 128 
        ? (2 * base * blend) / 255 
        : 255 - (2 * (255 - base) * (255 - blend)) / 255,
    
    darken: (base, blend) => Math.min(base, blend),
    
    lighten: (base, blend) => Math.max(base, blend),
    
    'color-dodge': (base, blend) => {
        if (blend === 255) return 255;
        return Math.min(255, (base * 255) / (255 - blend));
    },
    
    'color-burn': (base, blend) => {
        if (blend === 0) return 0;
        return Math.max(0, 255 - ((255 - base) * 255) / blend);
    },
    
    'hard-light': (base, blend) => blend < 128
        ? (2 * base * blend) / 255
        : 255 - (2 * (255 - base) * (255 - blend)) / 255,
    
    'soft-light': (base, blend) => {
        const f = blend / 255;
        return base * (2 * f - 1) * (base / 255 - 1) + base;
    },
    
    difference: (base, blend) => Math.abs(base - blend),
    
    exclusion: (base, blend) => base + blend - (2 * base * blend) / 255
};

/**
 * Apply blend mode to pixel
 */
export function applyBlendMode(baseR, baseG, baseB, blendR, blendG, blendB, mode, opacity = 1) {
    const blendFunc = blendModes[mode] || blendModes.normal;
    
    const resultR = blendFunc(baseR, blendR);
    const resultG = blendFunc(baseG, blendG);
    const resultB = blendFunc(baseB, blendB);
    
    return {
        r: Math.round(lerp(baseR, resultR, opacity)),
        g: Math.round(lerp(baseG, resultG, opacity)),
        b: Math.round(lerp(baseB, resultB, opacity))
    };
}

/**
 * Performance monitoring
 */
export class PerformanceMonitor {
    constructor() {
        this.frames = 0;
        this.lastTime = performance.now();
        this.fps = 60;
        this.latency = 0;
    }
    
    tick() {
        this.frames++;
        const now = performance.now();
        const delta = now - this.lastTime;
        
        if (delta >= 1000) {
            this.fps = Math.round((this.frames * 1000) / delta);
            this.frames = 0;
            this.lastTime = now;
        }
        
        return this.fps;
    }
    
    measureLatency(startTime) {
        this.latency = Math.round(performance.now() - startTime);
        return this.latency;
    }
    
    getStats() {
        return { fps: this.fps, latency: this.latency };
    }
}

/**
 * Memory monitoring
 */
export function getMemoryUsage() {
    if (performance.memory) {
        return Math.round(performance.memory.usedJSHeapSize / (1024 * 1024));
    }
    return 0;
}
