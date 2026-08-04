// Photon Studio - Layer Management System

import { createCanvas, generateId } from './utils.js';

/**
 * Layer Class
 */
export class Layer {
    constructor(name, width, height) {
        this.id = generateId();
        this.name = name;
        this.visible = true;
        this.opacity = 1;
        this.blendMode = 'normal';
        this.locked = false;
        this.x = 0;
        this.y = 0;
        
        // Create offscreen canvas for layer content
        this.canvas = createCanvas(width, height);
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    }

    /**
     * Get layer thumbnail data URL
     */
    getThumbnail(size = 32) {
        const tempCanvas = createCanvas(size, size);
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.drawImage(this.canvas, 0, 0, size, size);
        return tempCanvas.toDataURL();
    }

    /**
     * Clear layer content
     */
    clear() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    /**
     * Duplicate layer
     */
    duplicate() {
        const newLayer = new Layer(this.name + ' copy', this.canvas.width, this.canvas.height);
        newLayer.ctx.drawImage(this.canvas, 0, 0);
        newLayer.opacity = this.opacity;
        newLayer.blendMode = this.blendMode;
        return newLayer;
    }
}

/**
 * Layer Manager Class
 */
export class LayerManager {
    constructor(app) {
        this.app = app;
        this.layers = [];
        this.activeLayerIndex = -1;
        this.width = app.canvas.width;
        this.height = app.canvas.height;
    }

    /**
     * Create a new layer
     */
    createLayer(name = null) {
        const layerName = name || `Layer ${this.layers.length + 1}`;
        const layer = new Layer(layerName, this.width, this.height);
        this.layers.push(layer);
        this.activeLayerIndex = this.layers.length - 1;
        this.updateUI();
        this.app.render();
        this.app.history?.saveState();
        return layer;
    }

    /**
     * Delete a layer
     */
    deleteLayer(index = this.activeLayerIndex) {
        if (this.layers.length <= 1) {
            this.app.setStatus('Cannot delete the only layer');
            return false;
        }

        if (index >= 0 && index < this.layers.length) {
            this.layers.splice(index, 1);
            
            if (this.activeLayerIndex >= this.layers.length) {
                this.activeLayerIndex = this.layers.length - 1;
            }
            
            this.updateUI();
            this.app.render();
            this.app.history?.saveState();
            return true;
        }
        return false;
    }

    /**
     * Duplicate active layer
     */
    duplicateLayer() {
        const layer = this.activeLayer;
        if (layer) {
            const newLayer = layer.duplicate();
            this.layers.splice(this.activeLayerIndex + 1, 0, newLayer);
            this.activeLayerIndex++;
            this.updateUI();
            this.app.render();
            this.app.history?.saveState();
        }
    }

    /**
     * Select a layer
     */
    selectLayer(index) {
        if (index >= 0 && index < this.layers.length) {
            this.activeLayerIndex = index;
            this.updateUI();
        }
    }

    /**
     * Get active layer
     */
    get activeLayer() {
        return this.layers[this.activeLayerIndex];
    }

    /**
     * Set layer opacity
     */
    setLayerOpacity(opacity) {
        const layer = this.activeLayer;
        if (layer) {
            layer.opacity = opacity / 100;
            this.app.render();
        }
    }

    /**
     * Set layer blend mode
     */
    setBlendMode(mode) {
        const layer = this.activeLayer;
        if (layer) {
            layer.blendMode = mode;
            this.app.render();
        }
    }

    /**
     * Toggle layer visibility
     */
    toggleVisibility(index) {
        if (index >= 0 && index < this.layers.length) {
            this.layers[index].visible = !this.layers[index].visible;
            this.updateUI();
            this.app.render();
        }
    }

    /**
     * Move layer up in stack
     */
    moveUp(index) {
        if (index < this.layers.length - 1) {
            [this.layers[index], this.layers[index + 1]] = 
            [this.layers[index + 1], this.layers[index]];
            if (this.activeLayerIndex === index) {
                this.activeLayerIndex++;
            } else if (this.activeLayerIndex === index + 1) {
                this.activeLayerIndex--;
            }
            this.updateUI();
            this.app.render();
        }
    }

    /**
     * Move layer down in stack
     */
    moveDown(index) {
        if (index > 0) {
            [this.layers[index], this.layers[index - 1]] = 
            [this.layers[index - 1], this.layers[index]];
            if (this.activeLayerIndex === index) {
                this.activeLayerIndex--;
            } else if (this.activeLayerIndex === index - 1) {
                this.activeLayerIndex++;
            }
            this.updateUI();
            this.app.render();
        }
    }

    /**
     * Move active layer content
     */
    moveLayer(dx, dy) {
        const layer = this.activeLayer;
        if (layer && !layer.locked) {
            layer.x += dx;
            layer.y += dy;
        }
    }

    /**
     * Merge layers
     */
    mergeDown(index = this.activeLayerIndex) {
        if (index > 0 && index < this.layers.length) {
            const upperLayer = this.layers[index];
            const lowerLayer = this.layers[index - 1];
            
            lowerLayer.ctx.save();
            lowerLayer.ctx.globalAlpha = upperLayer.opacity;
            lowerLayer.ctx.globalCompositeOperation = upperLayer.blendMode;
            lowerLayer.ctx.drawImage(upperLayer.canvas, upperLayer.x, upperLayer.y);
            lowerLayer.ctx.restore();
            
            this.layers.splice(index, 1);
            this.activeLayerIndex = index - 1;
            this.updateUI();
            this.app.render();
            this.app.history?.saveState();
        }
    }

    /**
     * Flatten all layers
     */
    flatten() {
        const bottomLayer = this.layers[0];
        bottomLayer.clear();
        
        for (let i = 0; i < this.layers.length; i++) {
            const layer = this.layers[i];
            if (layer.visible) {
                bottomLayer.ctx.save();
                bottomLayer.ctx.globalAlpha = layer.opacity;
                bottomLayer.ctx.globalCompositeOperation = layer.blendMode;
                bottomLayer.ctx.drawImage(layer.canvas, layer.x, layer.y);
                bottomLayer.ctx.restore();
            }
        }
        
        this.layers = [bottomLayer];
        this.activeLayerIndex = 0;
        this.updateUI();
        this.app.render();
        this.app.history?.saveState();
    }

    /**
     * Update layer panel UI
     */
    updateUI() {
        const layersList = document.getElementById('layers-list');
        if (!layersList) return;

        layersList.innerHTML = '';

        // Render layers in reverse order (top layer first in UI)
        for (let i = this.layers.length - 1; i >= 0; i--) {
            const layer = this.layers[i];
            const uiIndex = this.layers.length - 1 - i;
            
            const item = document.createElement('div');
            item.className = `layer-item ${i === this.activeLayerIndex ? 'active' : ''}`;
            item.dataset.index = i;

            // Visibility toggle
            const visBtn = document.createElement('button');
            visBtn.className = 'layer-visibility';
            visBtn.textContent = layer.visible ? '👁' : '○';
            visBtn.onclick = (e) => {
                e.stopPropagation();
                this.toggleVisibility(i);
            };

            // Thumbnail
            const thumb = document.createElement('div');
            thumb.className = 'layer-thumbnail';
            const thumbCanvas = document.createElement('canvas');
            thumbCanvas.width = 32;
            thumbCanvas.height = 32;
            const thumbCtx = thumbCanvas.getContext('2d');
            thumbCtx.drawImage(layer.canvas, 0, 0, 32, 32);
            thumb.appendChild(thumbCanvas);

            // Name
            const name = document.createElement('span');
            name.className = 'layer-name';
            name.textContent = layer.name;
            name.title = layer.name;

            // Lock indicator
            const lock = document.createElement('span');
            lock.className = 'layer-lock';
            lock.textContent = layer.locked ? '🔒' : '';

            item.appendChild(visBtn);
            item.appendChild(thumb);
            item.appendChild(name);
            item.appendChild(lock);

            item.onclick = () => this.selectLayer(i);
            item.ondblclick = () => {
                const newName = prompt('Layer name:', layer.name);
                if (newName) {
                    layer.name = newName;
                    this.updateUI();
                }
            };

            layersList.appendChild(item);
        }

        // Update blend mode and opacity controls
        const blendModeSelect = document.getElementById('blend-mode');
        const opacitySlider = document.getElementById('layer-opacity');
        const opacityValue = document.getElementById('layer-opacity-value');

        if (blendModeSelect && this.activeLayer) {
            blendModeSelect.value = this.activeLayer.blendMode;
        }

        if (opacitySlider && this.activeLayer) {
            opacitySlider.value = this.activeLayer.opacity * 100;
            opacityValue.textContent = Math.round(this.activeLayer.opacity * 100) + '%';
        }
    }

    /**
     * Resize all layers
     */
    resizeLayers(newWidth, newHeight) {
        this.width = newWidth;
        this.height = newHeight;
        
        for (const layer of this.layers) {
            const oldCanvas = layer.canvas;
            layer.canvas = createCanvas(newWidth, newHeight);
            layer.ctx = layer.canvas.getContext('2d', { willReadFrequently: true });
            layer.ctx.drawImage(oldCanvas, 0, 0);
        }
    }

    /**
     * Get composite image data
     */
    getCompositeImageData() {
        const composite = createCanvas(this.width, this.height);
        const ctx = composite.getContext('2d');

        for (const layer of this.layers) {
            if (layer.visible) {
                ctx.save();
                ctx.globalAlpha = layer.opacity;
                ctx.globalCompositeOperation = layer.blendMode;
                ctx.drawImage(layer.canvas, layer.x, layer.y);
                ctx.restore();
            }
        }

        return ctx.getImageData(0, 0, this.width, this.height);
    }
}
