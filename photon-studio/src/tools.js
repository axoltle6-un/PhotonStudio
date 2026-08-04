// Photon Studio - Tools System

import { distance, clamp } from './utils.js';

/**
 * Base Tool Class
 */
class Tool {
    constructor(app) {
        this.app = app;
        this.canvas = app.canvas;
        this.ctx = app.ctx;
        this.isDrawing = false;
        this.lastX = 0;
        this.lastY = 0;
        this.startX = 0;
        this.startY = 0;
    }

    onStart(x, y, event) {
        this.isDrawing = true;
        this.lastX = x;
        this.lastY = y;
        this.startX = x;
        this.startY = y;
    }

    onMove(x, y, event) {
        if (!this.isDrawing) return;
        this.lastX = x;
        this.lastY = y;
    }

    onEnd(x, y, event) {
        this.isDrawing = false;
    }

    onCancel() {
        this.isDrawing = false;
    }

    getCursorStyle() {
        return 'default';
    }
}

/**
 * Move Tool
 */
class MoveTool extends Tool {
    constructor(app) {
        super(app);
        this.offsetX = 0;
        this.offsetY = 0;
    }

    onStart(x, y, event) {
        super.onStart(x, y, event);
        this.offsetX = x;
        this.offsetY = y;
    }

    onMove(x, y, event) {
        if (!this.isDrawing) return;
        
        const dx = x - this.offsetX;
        const dy = y - this.offsetY;
        
        // Move active layer
        if (this.app.layerManager && this.app.layerManager.activeLayer) {
            this.app.layerManager.moveLayer(dx, dy);
        }
        
        this.offsetX = x;
        this.offsetY = y;
        this.app.render();
    }

    getCursorStyle() {
        return 'move';
    }
}

/**
 * Brush Tool
 */
class BrushTool extends Tool {
    onStart(x, y, event) {
        super.onStart(x, y, event);
        this.paint(x, y);
    }

    onMove(x, y, event) {
        if (!this.isDrawing) return;
        
        // Interpolate between points for smooth strokes
        const dist = distance(this.lastX, this.lastY, x, y);
        const steps = Math.max(1, Math.ceil(dist / 2));
        
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const ix = this.lastX + (x - this.lastX) * t;
            const iy = this.lastY + (y - this.lastY) * t;
            this.paint(ix, iy);
        }
        
        this.lastX = x;
        this.lastY = y;
    }

    paint(x, y) {
        const layer = this.app.layerManager?.activeLayer;
        if (!layer) return;

        const ctx = layer.ctx;
        const size = this.app.brushSize;
        const opacity = this.app.brushOpacity / 100;
        const hardness = this.app.brushHardness / 100;
        const color = this.app.fgColor;

        ctx.save();
        ctx.globalAlpha = opacity;
        
        if (hardness < 1) {
            // Soft brush
            const gradient = ctx.createRadialGradient(x, y, 0, x, y, size / 2);
            gradient.addColorStop(0, color);
            gradient.addColorStop(hardness, color);
            gradient.addColorStop(1, 'transparent');
            ctx.fillStyle = gradient;
        } else {
            ctx.fillStyle = color;
        }

        ctx.beginPath();
        ctx.arc(x, y, size / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        this.app.history?.saveState();
    }

    getCursorStyle() {
        return 'crosshair';
    }
}

/**
 * Pencil Tool
 */
class PencilTool extends Tool {
    onStart(x, y, event) {
        super.onStart(x, y, event);
        this.paint(x, y);
    }

    onMove(x, y, event) {
        if (!this.isDrawing) return;
        this.paint(x, y);
        this.lastX = x;
        this.lastY = y;
    }

    paint(x, y) {
        const layer = this.app.layerManager?.activeLayer;
        if (!layer) return;

        const ctx = layer.ctx;
        const size = this.app.brushSize;
        const color = this.app.fgColor;

        ctx.save();
        ctx.fillStyle = color;
        ctx.fillRect(Math.floor(x - size / 4), Math.floor(y - size / 4), 
                     Math.floor(size / 2), Math.floor(size / 2));
        ctx.restore();

        this.app.history?.saveState();
    }

    getCursorStyle() {
        return 'crosshair';
    }
}

/**
 * Eraser Tool
 */
class EraserTool extends Tool {
    onStart(x, y, event) {
        super.onStart(x, y, event);
        this.erase(x, y);
    }

    onMove(x, y, event) {
        if (!this.isDrawing) return;
        
        const dist = distance(this.lastX, this.lastY, x, y);
        const steps = Math.max(1, Math.ceil(dist / 2));
        
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const ix = this.lastX + (x - this.lastX) * t;
            const iy = this.lastY + (y - this.lastY) * t;
            this.erase(ix, iy);
        }
        
        this.lastX = x;
        this.lastY = y;
    }

    erase(x, y) {
        const layer = this.app.layerManager?.activeLayer;
        if (!layer) return;

        const ctx = layer.ctx;
        const size = this.app.brushSize;

        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(x, y, size / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        this.app.history?.saveState();
    }

    getCursorStyle() {
        return 'cell';
    }
}

/**
 * Paint Bucket Tool
 */
class PaintBucketTool extends Tool {
    onStart(x, y, event) {
        super.onStart(x, y, event);
        this.floodFill(Math.floor(x), Math.floor(y));
    }

    floodFill(startX, startY) {
        const layer = this.app.layerManager?.activeLayer;
        if (!layer) return;

        const ctx = layer.ctx;
        const imageData = ctx.getImageData(0, 0, layer.canvas.width, layer.canvas.height);
        const data = imageData.data;
        
        const startPos = (startY * layer.canvas.width + startX) * 4;
        const startR = data[startPos];
        const startG = data[startPos + 1];
        const startB = data[startPos + 2];
        const startA = data[startPos + 3];

        const color = this.app.hexToRgb(this.app.fgColor);
        
        // Don't fill if same color
        if (startR === color.r && startG === color.g && startB === color.b && startA === 255) {
            return;
        }

        const stack = [[startX, startY]];
        const visited = new Set();

        while (stack.length > 0) {
            const [x, y] = stack.pop();
            const key = `${x},${y}`;
            
            if (visited.has(key)) continue;
            if (x < 0 || x >= layer.canvas.width || y < 0 || y >= layer.canvas.height) continue;

            const pos = (y * layer.canvas.width + x) * 4;
            
            // Check if color matches
            if (Math.abs(data[pos] - startR) > 10 ||
                Math.abs(data[pos + 1] - startG) > 10 ||
                Math.abs(data[pos + 2] - startB) > 10) {
                continue;
            }

            visited.add(key);
            
            // Fill pixel
            data[pos] = color.r;
            data[pos + 1] = color.g;
            data[pos + 2] = color.b;
            data[pos + 3] = 255;

            // Add neighbors
            stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
        }

        ctx.putImageData(imageData, 0, 0);
        this.app.history?.saveState();
    }

    getCursorStyle() {
        return 'crosshair';
    }
}

/**
 * Gradient Tool
 */
class GradientTool extends Tool {
    onStart(x, y, event) {
        super.onStart(x, y, event);
    }

    onMove(x, y, event) {
        if (!this.isDrawing) return;
        
        // Show preview line
        this.app.showGradientPreview(this.startX, this.startY, x, y);
    }

    onEnd(x, y, event) {
        super.onEnd(x, y, event);
        this.applyGradient(this.startX, this.startY, x, y);
    }

    applyGradient(x1, y1, x2, y2) {
        const layer = this.app.layerManager?.activeLayer;
        if (!layer) return;

        const ctx = layer.ctx;
        const fgColor = this.app.fgColor;
        const bgColor = this.app.bgColor;

        const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
        gradient.addColorStop(0, fgColor);
        gradient.addColorStop(1, bgColor);

        ctx.save();
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, layer.canvas.width, layer.canvas.height);
        ctx.restore();

        this.app.history?.saveState();
    }

    getCursorStyle() {
        return 'crosshair';
    }
}

/**
 * Eyedropper Tool
 */
class EyedropperTool extends Tool {
    onStart(x, y, event) {
        super.onStart(x, y, event);
        this.pickColor(x, y);
    }

    pickColor(x, y) {
        const pixel = this.app.getPixelData(Math.floor(x), Math.floor(y));
        
        if (event?.shiftKey) {
            this.app.bgColor = this.app.rgbToHex(pixel.r, pixel.g, pixel.b);
        } else {
            this.app.fgColor = this.app.rgbToHex(pixel.r, pixel.g, pixel.b);
        }
        
        this.app.updateColorPickers();
    }

    getCursorStyle() {
        return 'copy';
    }
}

/**
 * Rectangular Selection Tool
 */
class RectSelectTool extends Tool {
    onStart(x, y, event) {
        super.onStart(x, y, event);
        this.app.clearSelection();
    }

    onMove(x, y, event) {
        if (!this.isDrawing) return;
        
        const x1 = Math.min(this.startX, x);
        const y1 = Math.min(this.startY, y);
        const width = Math.abs(x - this.startX);
        const height = Math.abs(y - this.startY);
        
        this.app.showSelection(x1, y1, width, height);
    }

    onEnd(x, y, event) {
        super.onEnd(x, y, event);
        
        const x1 = Math.min(this.startX, x);
        const y1 = Math.min(this.startY, y);
        const width = Math.abs(x - this.startX);
        const height = Math.abs(y - this.startY);
        
        if (width > 2 && height > 2) {
            this.app.setSelection(x1, y1, width, height);
        }
    }

    getCursorStyle() {
        return 'crosshair';
    }
}

/**
 * Crop Tool
 */
class CropTool extends Tool {
    onStart(x, y, event) {
        super.onStart(x, y, event);
        this.app.clearCropOverlay();
    }

    onMove(x, y, event) {
        if (!this.isDrawing) return;
        
        const x1 = Math.min(this.startX, x);
        const y1 = Math.min(this.startY, y);
        const width = Math.abs(x - this.startX);
        const height = Math.abs(y - this.startY);
        
        this.app.showCropOverlay(x1, y1, width, height);
    }

    onEnd(x, y, event) {
        super.onEnd(x, y, event);
        
        const x1 = Math.min(this.startX, x);
        const y1 = Math.min(this.startY, y);
        const width = Math.abs(x - this.startX);
        const height = Math.abs(y - this.startY);
        
        if (width > 10 && height > 10) {
            this.app.applyCrop(x1, y1, width, height);
        }
    }

    getCursorStyle() {
        return 'crosshair';
    }
}

/**
 * Text Tool
 */
class TextTool extends Tool {
    onStart(x, y, event) {
        super.onStart(x, y, event);
        this.showTextDialog(x, y);
    }

    showTextDialog(x, y) {
        const text = prompt('Enter text:', 'Sample Text');
        if (text) {
            this.drawText(x, y, text);
        }
    }

    drawText(x, y, text) {
        const layer = this.app.layerManager?.activeLayer;
        if (!layer) return;

        const ctx = layer.ctx;
        const fontSize = this.app.brushSize;
        const color = this.app.fgColor;

        ctx.save();
        ctx.font = `${fontSize}px Arial`;
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
        ctx.restore();

        this.app.history?.saveState();
    }

    getCursorStyle() {
        return 'text';
    }
}

/**
 * Clone Stamp Tool
 */
class CloneStampTool extends Tool {
    constructor(app) {
        super(app);
        this.sourceX = null;
        this.sourceY = null;
        this.needsSource = true;
    }

    onStart(x, y, event) {
        if (event?.altKey) {
            this.sourceX = x;
            this.sourceY = y;
            this.needsSource = false;
            this.app.setStatus(`Clone source set at (${Math.round(x)}, ${Math.round(y)})`);
        } else {
            super.onStart(x, y, event);
            if (!this.needsSource) {
                this.clone(x, y);
            }
        }
    }

    onMove(x, y, event) {
        if (!this.isDrawing || this.needsSource) return;
        
        const dx = x - this.lastX;
        const dy = y - this.lastY;
        
        this.sourceX += dx;
        this.sourceY += dy;
        
        this.clone(x, y);
        this.lastX = x;
        this.lastY = y;
    }

    clone(x, y) {
        if (this.sourceX === null || this.sourceY === null) return;

        const layer = this.app.layerManager?.activeLayer;
        if (!layer) return;

        const ctx = layer.ctx;
        const size = this.app.brushSize;
        const offsetX = this.sourceX - x;
        const offsetY = this.sourceY - y;

        // Sample from source
        const sourceData = ctx.getImageData(
            Math.floor(this.sourceX - size / 2),
            Math.floor(this.sourceY - size / 2),
            Math.floor(size),
            Math.floor(size)
        );

        // Paint at destination
        ctx.putImageData(sourceData, 
            Math.floor(x - size / 2),
            Math.floor(y - size / 2)
        );

        this.app.history?.saveState();
    }

    getCursorStyle() {
        return 'crosshair';
    }
}

/**
 * Blur/Sharpen Tool
 */
class BlurTool extends Tool {
    onStart(x, y, event) {
        super.onStart(x, y, event);
        this.applyEffect(x, y);
    }

    onMove(x, y, event) {
        if (!this.isDrawing) return;
        this.applyEffect(x, y);
        this.lastX = x;
        this.lastY = y;
    }

    applyEffect(x, y) {
        const layer = this.app.layerManager?.activeLayer;
        if (!layer) return;

        const ctx = layer.ctx;
        const size = this.app.brushSize;
        const radius = Math.floor(size / 4);

        const imageData = ctx.getImageData(
            Math.floor(x - size),
            Math.floor(y - size),
            Math.floor(size * 2),
            Math.floor(size * 2)
        );

        const data = imageData.data;
        const result = new Uint8ClampedArray(data.length);

        // Simple box blur
        for (let py = 0; py < imageData.height; py++) {
            for (let px = 0; px < imageData.width; px++) {
                let r = 0, g = 0, b = 0, count = 0;

                for (let ky = -radius; ky <= radius; ky++) {
                    for (let kx = -radius; kx <= radius; kx++) {
                        const nx = px + kx;
                        const ny = py + ky;
                        
                        if (nx >= 0 && nx < imageData.width && ny >= 0 && ny < imageData.height) {
                            const idx = (ny * imageData.width + nx) * 4;
                            r += data[idx];
                            g += data[idx + 1];
                            b += data[idx + 2];
                            count++;
                        }
                    }
                }

                const idx = (py * imageData.width + px) * 4;
                result[idx] = r / count;
                result[idx + 1] = g / count;
                result[idx + 2] = b / count;
                result[idx + 3] = data[idx + 3];
            }
        }

        imageData.data.set(result);
        ctx.putImageData(imageData, Math.floor(x - size), Math.floor(y - size));
        this.app.history?.saveState();
    }

    getCursorStyle() {
        return 'crosshair';
    }
}

/**
 * Tool Manager
 */
export class ToolManager {
    constructor(app) {
        this.app = app;
        this.currentTool = null;
        this.tools = {};
        
        this.registerTool('move', MoveTool);
        this.registerTool('brush', BrushTool);
        this.registerTool('pencil', PencilTool);
        this.registerTool('eraser', EraserTool);
        this.registerTool('paint-bucket', PaintBucketTool);
        this.registerTool('gradient', GradientTool);
        this.registerTool('eyedropper', EyedropperTool);
        this.registerTool('rect-select', RectSelectTool);
        this.registerTool('crop', CropTool);
        this.registerTool('text', TextTool);
        this.registerTool('clone', CloneStampTool);
        this.registerTool('blur', BlurTool);
    }

    registerTool(name, ToolClass) {
        this.tools[name] = new ToolClass(this.app);
    }

    selectTool(name) {
        if (this.tools[name]) {
            this.currentTool = this.tools[name];
            this.app.canvas.style.cursor = this.currentTool.getCursorStyle();
            return true;
        }
        return false;
    }

    getCurrentTool() {
        return this.currentTool;
    }

    handleMouseDown(x, y, event) {
        if (this.currentTool) {
            this.currentTool.onStart(x, y, event);
        }
    }

    handleMouseMove(x, y, event) {
        if (this.currentTool) {
            this.currentTool.onMove(x, y, event);
        }
    }

    handleMouseUp(x, y, event) {
        if (this.currentTool) {
            this.currentTool.onEnd(x, y, event);
        }
    }

    handleKeyDown(event) {
        // Keyboard shortcuts for tools
        const shortcuts = {
            'v': 'move',
            'b': 'brush',
            'n': 'pencil',
            'e': 'eraser',
            'k': 'paint-bucket',
            'g': 'gradient',
            'i': 'eyedropper',
            'm': 'rect-select',
            'c': 'crop',
            't': 'text',
            's': 'clone',
            'r': 'blur'
        };

        const key = event.key.toLowerCase();
        if (shortcuts[key] && !event.ctrlKey && !event.metaKey) {
            this.selectTool(shortcuts[key]);
            this.app.updateToolUI(shortcuts[key]);
        }
    }
}
