// Photon Studio - Image Processor

import { createCanvas, blendModes, applyBlendMode, clamp } from './utils.js';

/**
 * Main Image Processor Class
 */
export class ImageProcessor {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.width = 0;
        this.height = 0;
    }

    /**
     * Initialize with canvas
     */
    setCanvas(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d', { willReadFrequently: true });
        this.width = canvas.width;
        this.height = canvas.height;
    }

    /**
     * Create new document
     */
    createDocument(width, height, fillColor = { r: 255, g: 255, b: 255 }) {
        this.canvas.width = width;
        this.canvas.height = height;
        this.width = width;
        this.height = height;
        
        // Fill with background color
        this.ctx.fillStyle = `rgb(${fillColor.r}, ${fillColor.g}, ${fillColor.b})`;
        this.ctx.fillRect(0, 0, width, height);
        
        return this.getImageData();
    }

    /**
     * Load image into canvas
     */
    async loadImage(img) {
        this.canvas.width = img.width;
        this.canvas.height = img.height;
        this.width = img.width;
        this.height = img.height;
        
        this.ctx.drawImage(img, 0, 0);
        return this.getImageData();
    }

    /**
     * Get image data
     */
    getImageData() {
        return this.ctx.getImageData(0, 0, this.width, this.height);
    }

    /**
     * Put image data
     */
    putImageData(imageData) {
        this.ctx.putImageData(imageData, 0, 0);
    }

    /**
     * Apply Gaussian Blur
     */
    gaussianBlur(radius = 2) {
        const imageData = this.getImageData();
        const data = imageData.data;
        const kernel = this.createGaussianKernel(radius);
        const result = new Uint8ClampedArray(data.length);
        
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                let r = 0, g = 0, b = 0;
                
                for (let ky = 0; ky < kernel.size; ky++) {
                    for (let kx = 0; kx < kernel.size; kx++) {
                        const px = clamp(x + kx - radius, 0, this.width - 1);
                        const py = clamp(y + ky - radius, 0, this.height - 1);
                        const idx = (py * this.width + px) * 4;
                        
                        const weight = kernel.values[ky][kx];
                        r += data[idx] * weight;
                        g += data[idx + 1] * weight;
                        b += data[idx + 2] * weight;
                    }
                }
                
                const idx = (y * this.width + x) * 4;
                result[idx] = r;
                result[idx + 1] = g;
                result[idx + 2] = b;
                result[idx + 3] = data[idx + 3];
            }
        }
        
        imageData.data.set(result);
        this.putImageData(imageData);
    }

    /**
     * Create Gaussian Kernel
     */
    createGaussianKernel(radius) {
        const size = radius * 2 + 1;
        const kernel = { size, values: [] };
        let sum = 0;
        
        const sigma = radius / 3;
        const twoSigmaSq = 2 * sigma * sigma;
        
        for (let y = 0; y < size; y++) {
            kernel.values[y] = [];
            for (let x = 0; x < size; x++) {
                const dx = x - radius;
                const dy = y - radius;
                const value = Math.exp(-(dx * dx + dy * dy) / twoSigmaSq);
                kernel.values[y][x] = value;
                sum += value;
            }
        }
        
        // Normalize
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                kernel.values[y][x] /= sum;
            }
        }
        
        return kernel;
    }

    /**
     * Apply Sharpen filter
     */
    sharpen(amount = 1.5) {
        const imageData = this.getImageData();
        const data = imageData.data;
        const result = new Uint8ClampedArray(data.length);
        
        // Sharpen kernel
        const kernel = [
            0, -1, 0,
            -1, 5, -1,
            0, -1, 0
        ];
        
        for (let y = 1; y < this.height - 1; y++) {
            for (let x = 1; x < this.width - 1; x++) {
                let r = 0, g = 0, b = 0;
                
                for (let ky = -1; ky <= 1; ky++) {
                    for (let kx = -1; kx <= 1; kx++) {
                        const px = x + kx;
                        const py = y + ky;
                        const idx = (py * this.width + px) * 4;
                        const kIdx = (ky + 1) * 3 + (kx + 1);
                        
                        r += data[idx] * kernel[kIdx] * amount;
                        g += data[idx + 1] * kernel[kIdx] * amount;
                        b += data[idx + 2] * kernel[kIdx] * amount;
                    }
                }
                
                const idx = (y * this.width + x) * 4;
                result[idx] = clamp(r, 0, 255);
                result[idx + 1] = clamp(g, 0, 255);
                result[idx + 2] = clamp(b, 0, 255);
                result[idx + 3] = data[idx + 3];
            }
        }
        
        imageData.data.set(result);
        this.putImageData(imageData);
    }

    /**
     * Adjust brightness
     */
    adjustBrightness(value) {
        const imageData = this.getImageData();
        const data = imageData.data;
        
        for (let i = 0; i < data.length; i += 4) {
            data[i] = clamp(data[i] + value, 0, 255);
            data[i + 1] = clamp(data[i + 1] + value, 0, 255);
            data[i + 2] = clamp(data[i + 2] + value, 0, 255);
        }
        
        this.putImageData(imageData);
    }

    /**
     * Adjust contrast
     */
    adjustContrast(value) {
        const imageData = this.getImageData();
        const data = imageData.data;
        const factor = (259 * (value + 255)) / (255 * (259 - value));
        
        for (let i = 0; i < data.length; i += 4) {
            data[i] = clamp(factor * (data[i] - 128) + 128, 0, 255);
            data[i + 1] = clamp(factor * (data[i + 1] - 128) + 128, 0, 255);
            data[i + 2] = clamp(factor * (data[i + 2] - 128) + 128, 0, 255);
        }
        
        this.putImageData(imageData);
    }

    /**
     * Adjust saturation
     */
    adjustSaturation(value) {
        const imageData = this.getImageData();
        const data = imageData.data;
        const factor = 1 + value / 100;
        
        for (let i = 0; i < data.length; i += 4) {
            const gray = 0.2989 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            data[i] = clamp(gray + factor * (data[i] - gray), 0, 255);
            data[i + 1] = clamp(gray + factor * (data[i + 1] - gray), 0, 255);
            data[i + 2] = clamp(gray + factor * (data[i + 2] - gray), 0, 255);
        }
        
        this.putImageData(imageData);
    }

    /**
     * Invert colors
     */
    invert() {
        const imageData = this.getImageData();
        const data = imageData.data;
        
        for (let i = 0; i < data.length; i += 4) {
            data[i] = 255 - data[i];
            data[i + 1] = 255 - data[i + 1];
            data[i + 2] = 255 - data[i + 2];
        }
        
        this.putImageData(imageData);
    }

    /**
     * Grayscale conversion
     */
    grayscale() {
        const imageData = this.getImageData();
        const data = imageData.data;
        
        for (let i = 0; i < data.length; i += 4) {
            const gray = 0.2989 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            data[i] = gray;
            data[i + 1] = gray;
            data[i + 2] = gray;
        }
        
        this.putImageData(imageData);
    }

    /**
     * Sepia effect
     */
    sepia() {
        const imageData = this.getImageData();
        const data = imageData.data;
        
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i], g = data[i + 1], b = data[i + 2];
            data[i] = clamp(0.393 * r + 0.769 * g + 0.189 * b, 0, 255);
            data[i + 1] = clamp(0.349 * r + 0.686 * g + 0.168 * b, 0, 255);
            data[i + 2] = clamp(0.272 * r + 0.534 * g + 0.131 * b, 0, 255);
        }
        
        this.putImageData(imageData);
    }

    /**
     * Threshold effect
     */
    threshold(level = 128) {
        const imageData = this.getImageData();
        const data = imageData.data;
        
        for (let i = 0; i < data.length; i += 4) {
            const gray = 0.2989 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            const value = gray >= level ? 255 : 0;
            data[i] = value;
            data[i + 1] = value;
            data[i + 2] = value;
        }
        
        this.putImageData(imageData);
    }

    /**
     * Edge detection (Sobel)
     */
    edgeDetect() {
        const imageData = this.getImageData();
        const data = imageData.data;
        const result = new Uint8ClampedArray(data.length);
        
        const sobelX = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
        const sobelY = [-1, -2, -1, 0, 0, 0, 1, 2, 1];
        
        for (let y = 1; y < this.height - 1; y++) {
            for (let x = 1; x < this.width - 1; x++) {
                let gxR = 0, gxG = 0, gxB = 0;
                let gyR = 0, gyG = 0, gyB = 0;
                
                for (let ky = -1; ky <= 1; ky++) {
                    for (let kx = -1; kx <= 1; kx++) {
                        const px = x + kx;
                        const py = y + ky;
                        const idx = (py * this.width + px) * 4;
                        const kIdx = (ky + 1) * 3 + (kx + 1);
                        
                        gxR += data[idx] * sobelX[kIdx];
                        gxG += data[idx + 1] * sobelX[kIdx];
                        gxB += data[idx + 2] * sobelX[kIdx];
                        
                        gyR += data[idx] * sobelY[kIdx];
                        gyG += data[idx + 1] * sobelY[kIdx];
                        gyB += data[idx + 2] * sobelY[kIdx];
                    }
                }
                
                const idx = (y * this.width + x) * 4;
                result[idx] = clamp(Math.sqrt(gxR * gxR + gyR * gyR), 0, 255);
                result[idx + 1] = clamp(Math.sqrt(gxG * gxG + gyG * gyG), 0, 255);
                result[idx + 2] = clamp(Math.sqrt(gxB * gxB + gyB * gyB), 0, 255);
                result[idx + 3] = 255;
            }
        }
        
        imageData.data.set(result);
        this.putImageData(imageData);
    }

    /**
     * Resize image
     */
    resize(newWidth, newHeight, algorithm = 'bilinear') {
        const tempCanvas = createCanvas(this.width, this.height);
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.drawImage(this.canvas, 0, 0);
        
        this.canvas.width = newWidth;
        this.canvas.height = newHeight;
        this.width = newWidth;
        this.height = newHeight;
        
        if (algorithm === 'bilinear') {
            this.ctx.imageSmoothingEnabled = true;
            this.ctx.imageSmoothingQuality = 'high';
        }
        
        this.ctx.drawImage(tempCanvas, 0, 0, newWidth, newHeight);
    }

    /**
     * Crop image
     */
    crop(x, y, width, height) {
        const imageData = this.ctx.getImageData(x, y, width, height);
        
        this.canvas.width = width;
        this.canvas.height = height;
        this.width = width;
        this.height = height;
        
        this.ctx.putImageData(imageData, 0, 0);
    }

    /**
     * Rotate image
     */
    rotate(angle) {
        const radians = angle * Math.PI / 180;
        const diag = Math.sqrt(this.width * this.width + this.height * this.height);
        
        const tempCanvas = createCanvas(this.width, this.height);
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.drawImage(this.canvas, 0, 0);
        
        this.canvas.width = diag;
        this.canvas.height = diag;
        this.width = diag;
        this.height = diag;
        
        this.ctx.translate(diag / 2, diag / 2);
        this.ctx.rotate(radians);
        this.ctx.drawImage(tempCanvas, -this.width / 2, -this.height / 2);
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    }

    /**
     * Flip image
     */
    flip(horizontal = true) {
        const imageData = this.getImageData();
        const data = imageData.data;
        const result = new Uint8ClampedArray(data.length);
        
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                const srcX = horizontal ? this.width - 1 - x : x;
                const srcY = horizontal ? y : this.height - 1 - y;
                
                const srcIdx = (srcY * this.width + srcX) * 4;
                const dstIdx = (y * this.width + x) * 4;
                
                result[dstIdx] = data[srcIdx];
                result[dstIdx + 1] = data[srcIdx + 1];
                result[dstIdx + 2] = data[srcIdx + 2];
                result[dstIdx + 3] = data[srcIdx + 3];
            }
        }
        
        imageData.data.set(result);
        this.putImageData(imageData);
    }

    /**
     * Histogram calculation
     */
    getHistogram() {
        const imageData = this.getImageData();
        const data = imageData.data;
        const histogram = { r: [], g: [], b: [], luminance: [] };
        
        for (let i = 0; i < 256; i++) {
            histogram.r[i] = 0;
            histogram.g[i] = 0;
            histogram.b[i] = 0;
            histogram.luminance[i] = 0;
        }
        
        for (let i = 0; i < data.length; i += 4) {
            histogram.r[data[i]]++;
            histogram.g[data[i + 1]]++;
            histogram.b[data[i + 2]]++;
            
            const lum = Math.round(0.2989 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
            histogram.luminance[lum]++;
        }
        
        return histogram;
    }

    /**
     * Auto levels adjustment
     */
    autoLevels() {
        const histogram = this.getHistogram().luminance;
        const totalPixels = this.width * this.height;
        
        // Find min and max
        let min = 0, max = 255;
        let sum = 0;
        
        for (let i = 0; i < 256; i++) {
            sum += histogram[i];
            if (sum > totalPixels * 0.01 && min === 0) {
                min = i;
            }
            if (sum > totalPixels * 0.99 && max === 255) {
                max = i;
            }
        }
        
        // Apply levels
        const imageData = this.getImageData();
        const data = imageData.data;
        const scale = 255 / (max - min);
        
        for (let i = 0; i < data.length; i += 4) {
            data[i] = clamp((data[i] - min) * scale, 0, 255);
            data[i + 1] = clamp((data[i + 1] - min) * scale, 0, 255);
            data[i + 2] = clamp((data[i + 2] - min) * scale, 0, 255);
        }
        
        this.putImageData(imageData);
    }
}
