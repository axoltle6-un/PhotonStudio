// Photon Studio - Filters System

import { clamp } from './utils.js';

/**
 * Filters Manager - Classical image processing algorithms
 * No AI/ML - All deterministic algorithms
 */
export class FiltersManager {
    constructor(app) {
        this.app = app;
    }

    /**
     * Get current image data
     */
    getImageData() {
        if (this.app.layerManager && this.app.layerManager.activeLayer) {
            return this.app.layerManager.activeLayer.ctx.getImageData(
                0, 0, 
                this.app.layerManager.activeLayer.canvas.width,
                this.app.layerManager.activeLayer.canvas.height
            );
        }
        return this.app.ctx.getImageData(0, 0, this.app.canvas.width, this.app.canvas.height);
    }

    /**
     * Put image data back
     */
    putImageData(imageData) {
        if (this.app.layerManager && this.app.layerManager.activeLayer) {
            this.app.layerManager.activeLayer.ctx.putImageData(imageData, 0, 0);
        } else {
            this.app.ctx.putImageData(imageData, 0, 0);
        }
        this.app.render();
    }

    /**
     * Apply Gaussian Blur (classical convolution)
     */
    applyGaussianBlur(radius = 3) {
        const imageData = this.getImageData();
        const data = imageData.data;
        const width = imageData.width;
        const height = imageData.height;
        
        // Create kernel
        const size = radius * 2 + 1;
        const kernel = [];
        let sum = 0;
        const sigma = radius / 3;
        
        for (let y = 0; y < size; y++) {
            kernel[y] = [];
            for (let x = 0; x < size; x++) {
                const dx = x - radius;
                const dy = y - radius;
                const value = Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma));
                kernel[y][x] = value;
                sum += value;
            }
        }
        
        // Normalize kernel
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                kernel[y][x] /= sum;
            }
        }
        
        // Apply convolution
        const result = new Uint8ClampedArray(data.length);
        
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let r = 0, g = 0, b = 0;
                
                for (let ky = 0; ky < size; ky++) {
                    for (let kx = 0; kx < size; kx++) {
                        const px = clamp(x + kx - radius, 0, width - 1);
                        const py = clamp(y + ky - radius, 0, height - 1);
                        const idx = (py * width + px) * 4;
                        
                        const weight = kernel[ky][kx];
                        r += data[idx] * weight;
                        g += data[idx + 1] * weight;
                        b += data[idx + 2] * weight;
                    }
                }
                
                const idx = (y * width + x) * 4;
                result[idx] = r;
                result[idx + 1] = g;
                result[idx + 2] = b;
                result[idx + 3] = data[idx + 3];
            }
        }
        
        imageData.data.set(result);
        this.putImageData(imageData);
        this.app.history?.saveState('Gaussian Blur');
    }

    /**
     * Apply Sharpen filter
     */
    applySharpen(amount = 1.5) {
        const imageData = this.getImageData();
        const data = imageData.data;
        const width = imageData.width;
        const height = imageData.height;
        
        const kernel = [
            0, -1, 0,
            -1, 5, -1,
            0, -1, 0
        ];
        
        const result = new Uint8ClampedArray(data.length);
        
        for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
                let r = 0, g = 0, b = 0;
                
                for (let ky = -1; ky <= 1; ky++) {
                    for (let kx = -1; kx <= 1; kx++) {
                        const px = x + kx;
                        const py = y + ky;
                        const idx = (py * width + px) * 4;
                        const kIdx = (ky + 1) * 3 + (kx + 1);
                        
                        r += data[idx] * kernel[kIdx] * amount;
                        g += data[idx + 1] * kernel[kIdx] * amount;
                        b += data[idx + 2] * kernel[kIdx] * amount;
                    }
                }
                
                const idx = (y * width + x) * 4;
                result[idx] = clamp(r, 0, 255);
                result[idx + 1] = clamp(g, 0, 255);
                result[idx + 2] = clamp(b, 0, 255);
                result[idx + 3] = data[idx + 3];
            }
        }
        
        imageData.data.set(result);
        this.putImageData(imageData);
        this.app.history?.saveState('Sharpen');
    }

    /**
     * Apply Noise reduction (median filter)
     */
    applyMedianFilter(radius = 1) {
        const imageData = this.getImageData();
        const data = imageData.data;
        const width = imageData.width;
        const height = imageData.height;
        
        const result = new Uint8ClampedArray(data.length);
        const size = radius * 2 + 1;
        const values = [];
        
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                values.length = 0;
                
                for (let ky = -radius; ky <= radius; ky++) {
                    for (let kx = -radius; kx <= radius; kx++) {
                        const px = clamp(x + kx, 0, width - 1);
                        const py = clamp(y + ky, 0, height - 1);
                        const idx = (py * width + px) * 4;
                        values.push(data[idx], data[idx + 1], data[idx + 2]);
                    }
                }
                
                values.sort((a, b) => a - b);
                const medianIdx = Math.floor(values.length / 2);
                
                const idx = (y * width + x) * 4;
                result[idx] = values[medianIdx];
                result[idx + 1] = values[medianIdx + 1];
                result[idx + 2] = values[medianIdx + 2];
                result[idx + 3] = data[idx + 3];
            }
        }
        
        imageData.data.set(result);
        this.putImageData(imageData);
        this.app.history?.saveState('Noise Reduction');
    }

    /**
     * Apply Edge Detection (Sobel operator)
     */
    applyEdgeDetection() {
        const imageData = this.getImageData();
        const data = imageData.data;
        const width = imageData.width;
        const height = imageData.height;
        
        const sobelX = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
        const sobelY = [-1, -2, -1, 0, 0, 0, 1, 2, 1];
        
        const result = new Uint8ClampedArray(data.length);
        
        for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
                let gxR = 0, gxG = 0, gxB = 0;
                let gyR = 0, gyG = 0, gyB = 0;
                
                for (let ky = -1; ky <= 1; ky++) {
                    for (let kx = -1; kx <= 1; kx++) {
                        const px = x + kx;
                        const py = y + ky;
                        const idx = (py * width + px) * 4;
                        const kIdx = (ky + 1) * 3 + (kx + 1);
                        
                        gxR += data[idx] * sobelX[kIdx];
                        gxG += data[idx + 1] * sobelX[kIdx];
                        gxB += data[idx + 2] * sobelX[kIdx];
                        
                        gyR += data[idx] * sobelY[kIdx];
                        gyG += data[idx + 1] * sobelY[kIdx];
                        gyB += data[idx + 2] * sobelY[kIdx];
                    }
                }
                
                const idx = (y * width + x) * 4;
                result[idx] = clamp(Math.sqrt(gxR * gxR + gyR * gyR), 0, 255);
                result[idx + 1] = clamp(Math.sqrt(gxG * gxG + gyG * gyG), 0, 255);
                result[idx + 2] = clamp(Math.sqrt(gxB * gxB + gyB * gyB), 0, 255);
                result[idx + 3] = 255;
            }
        }
        
        imageData.data.set(result);
        this.putImageData(imageData);
        this.app.history?.saveState('Edge Detection');
    }

    /**
     * Apply Emboss effect
     */
    applyEmboss() {
        const imageData = this.getImageData();
        const data = imageData.data;
        const width = imageData.width;
        const height = imageData.height;
        
        const kernel = [
            -2, -1, 0,
            -1, 1, 1,
            0, 1, 2
        ];
        
        const result = new Uint8ClampedArray(data.length);
        
        for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
                let gray = 0;
                
                for (let ky = -1; ky <= 1; ky++) {
                    for (let kx = -1; kx <= 1; kx++) {
                        const px = x + kx;
                        const py = y + ky;
                        const idx = (py * width + px) * 4;
                        const kIdx = (ky + 1) * 3 + (kx + 1);
                        
                        const pixelGray = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
                        gray += pixelGray * kernel[kIdx];
                    }
                }
                
                const idx = (y * width + x) * 4;
                const value = clamp(gray + 128, 0, 255);
                result[idx] = value;
                result[idx + 1] = value;
                result[idx + 2] = value;
                result[idx + 3] = 255;
            }
        }
        
        imageData.data.set(result);
        this.putImageData(imageData);
        this.app.history?.saveState('Emboss');
    }

    /**
     * Apply Pixelate effect
     */
    applyPixelate(size = 10) {
        const imageData = this.getImageData();
        const data = imageData.data;
        const width = imageData.width;
        const height = imageData.height;
        
        for (let y = 0; y < height; y += size) {
            for (let x = 0; x < width; x += size) {
                let r = 0, g = 0, b = 0, count = 0;
                
                // Calculate average color in block
                for (let py = 0; py < size && y + py < height; py++) {
                    for (let px = 0; px < size && x + px < width; px++) {
                        const idx = ((y + py) * width + (x + px)) * 4;
                        r += data[idx];
                        g += data[idx + 1];
                        b += data[idx + 2];
                        count++;
                    }
                }
                
                r = Math.round(r / count);
                g = Math.round(g / count);
                b = Math.round(b / count);
                
                // Fill block with average color
                for (let py = 0; py < size && y + py < height; py++) {
                    for (let px = 0; px < size && x + px < width; px++) {
                        const idx = ((y + py) * width + (x + px)) * 4;
                        data[idx] = r;
                        data[idx + 1] = g;
                        data[idx + 2] = b;
                    }
                }
            }
        }
        
        this.putImageData(imageData);
        this.app.history?.saveState('Pixelate');
    }

    /**
     * Apply Vignette effect
     */
    applyVignette(intensity = 0.5) {
        const imageData = this.getImageData();
        const data = imageData.data;
        const width = imageData.width;
        const height = imageData.height;
        
        const centerX = width / 2;
        const centerY = height / 2;
        const maxDist = Math.sqrt(centerX * centerX + centerY * centerY);
        
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const dx = x - centerX;
                const dy = y - centerY;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const factor = 1 - (dist / maxDist) * intensity;
                
                const idx = (y * width + x) * 4;
                data[idx] = clamp(data[idx] * factor, 0, 255);
                data[idx + 1] = clamp(data[idx + 1] * factor, 0, 255);
                data[idx + 2] = clamp(data[idx + 2] * factor, 0, 255);
            }
        }
        
        this.putImageData(imageData);
        this.app.history?.saveState('Vignette');
    }

    /**
     * Apply Chromatic Aberration
     */
    applyChromaticAberration(offset = 5) {
        const imageData = this.getImageData();
        const data = imageData.data;
        const width = imageData.width;
        const height = imageData.height;
        
        const result = new Uint8ClampedArray(data.length);
        
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const idx = (y * width + x) * 4;
                
                // Red channel shifted left
                const redX = clamp(x - offset, 0, width - 1);
                const redIdx = (y * width + redX) * 4;
                result[idx] = data[redIdx];
                
                // Green channel stays
                result[idx + 1] = data[idx + 1];
                
                // Blue channel shifted right
                const blueX = clamp(x + offset, 0, width - 1);
                const blueIdx = (y * width + blueX) * 4;
                result[idx + 2] = data[blueIdx + 2];
                
                result[idx + 3] = data[idx + 3];
            }
        }
        
        imageData.data.set(result);
        this.putImageData(imageData);
        this.app.history?.saveState('Chromatic Aberration');
    }

    /**
     * Apply HDR-like tone mapping
     */
    applyHDR() {
        const imageData = this.getImageData();
        const data = imageData.data;
        
        for (let i = 0; i < data.length; i += 4) {
            // Apply sigmoid-like curve
            for (let j = 0; j < 3; j++) {
                const normalized = data[i + j] / 255;
                const toned = normalized / (normalized + (1 - normalized) * 0.3);
                data[i + j] = clamp(Math.round(toned * 255), 0, 255);
            }
        }
        
        this.putImageData(imageData);
        this.app.history?.saveState('HDR Tone Mapping');
    }

    /**
     * Apply Color Balance adjustment
     */
    applyColorBalance(shadows, midtones, highlights) {
        const imageData = this.getImageData();
        const data = imageData.data;
        
        for (let i = 0; i < data.length; i += 4) {
            const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
            
            let adjustment;
            if (brightness < 85) {
                adjustment = shadows;
            } else if (brightness < 170) {
                adjustment = midtones;
            } else {
                adjustment = highlights;
            }
            
            data[i] = clamp(data[i] + adjustment.r, 0, 255);
            data[i + 1] = clamp(data[i + 1] + adjustment.g, 0, 255);
            data[i + 2] = clamp(data[i + 2] + adjustment.b, 0, 255);
        }
        
        this.putImageData(imageData);
        this.app.history?.saveState('Color Balance');
    }
}
