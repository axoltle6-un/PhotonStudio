// Photon Studio - Main Application

import { ImageProcessor } from './image-processor.js';
import { ToolManager } from './tools.js';
import { LayerManager } from './layers.js';
import { HistoryManager } from './history.js';
import { FiltersManager } from './filters.js';
import { 
    rgbToHex, hexToRgb, rgbToCmyk, getPixelData, 
    formatBytes, getMemoryUsage, PerformanceMonitor 
} from './utils.js';

/**
 * Main Photon Studio Application Class
 */
class PhotonApp {
    constructor() {
        // Core canvas
        this.canvas = document.getElementById('main-canvas');
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
        
        // Default settings
        this.defaultWidth = 1920;
        this.defaultHeight = 1080;
        this.zoom = 1;
        this.brushSize = 20;
        this.brushOpacity = 100;
        this.brushHardness = 100;
        this.fgColor = '#000000';
        this.bgColor = '#ffffff';
        
        // State
        this.isDrawing = false;
        this.selection = null;
        this.cropOverlay = null;
        
        // Initialize managers
        this.imageProcessor = new ImageProcessor();
        this.toolManager = new ToolManager(this);
        this.layerManager = new LayerManager(this);
        this.historyManager = new HistoryManager(this);
        this.filtersManager = new FiltersManager(this);
        this.perfMonitor = new PerformanceMonitor();
        
        // Bind methods
        this.handleMouseDown = this.handleMouseDown.bind(this);
        this.handleMouseMove = this.handleMouseMove.bind(this);
        this.handleMouseUp = this.handleMouseUp.bind(this);
        this.handleWheel = this.handleWheel.bind(this);
        this.handleKeyDown = this.handleKeyDown.bind(this);
        this.handleKeyUp = this.handleKeyUp.bind(this);
        
        // Initialize
        this.init();
    }

    /**
     * Initialize application
     */
    init() {
        // Set initial canvas size
        this.canvas.width = this.defaultWidth;
        this.canvas.height = this.defaultHeight;
        this.imageProcessor.setCanvas(this.canvas);
        
        // Create initial white background layer
        this.layerManager.createLayer('Background');
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, this.defaultWidth, this.defaultHeight);
        this.historyManager.saveState('Create Document');
        
        // Setup event listeners
        this.setupEventListeners();
        
        // Setup UI controls
        this.setupUIControls();
        
        // Select default tool
        this.toolManager.selectTool('brush');
        this.updateToolUI('brush');
        
        // Update UI
        this.updateCanvasDimensions();
        this.layerManager.updateUI();
        
        // Start performance monitoring
        this.startPerformanceMonitoring();
        
        this.setStatus('Ready - Create a new document or open an image');
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Canvas events
        this.canvas.addEventListener('mousedown', this.handleMouseDown);
        this.canvas.addEventListener('mousemove', this.handleMouseMove);
        this.canvas.addEventListener('mouseup', this.handleMouseUp);
        this.canvas.addEventListener('mouseleave', this.handleMouseUp);
        this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
        
        // Keyboard events
        document.addEventListener('keydown', this.handleKeyDown);
        document.addEventListener('keyup', this.handleKeyUp);
        
        // File input
        const fileInput = document.getElementById('file-input');
        if (fileInput) {
            fileInput.addEventListener('change', (e) => this.handleFileOpen(e));
        }
        
        // Window resize
        window.addEventListener('resize', () => this.handleWindowResize());
    }

    /**
     * Setup UI controls
     */
    setupUIControls() {
        // Tool buttons
        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tool = btn.dataset.tool;
                if (tool) {
                    this.toolManager.selectTool(tool);
                    this.updateToolUI(tool);
                }
            });
        });
        
        // Brush options
        const brushSizeSlider = document.getElementById('brush-size');
        const brushSizeValue = document.getElementById('brush-size-value');
        if (brushSizeSlider) {
            brushSizeSlider.addEventListener('input', (e) => {
                this.brushSize = parseInt(e.target.value);
                brushSizeValue.textContent = this.brushSize + 'px';
            });
        }
        
        const brushOpacitySlider = document.getElementById('brush-opacity');
        const brushOpacityValue = document.getElementById('brush-opacity-value');
        if (brushOpacitySlider) {
            brushOpacitySlider.addEventListener('input', (e) => {
                this.brushOpacity = parseInt(e.target.value);
                brushOpacityValue.textContent = this.brushOpacity + '%';
            });
        }
        
        const brushHardnessSlider = document.getElementById('brush-hardness');
        const brushHardnessValue = document.getElementById('brush-hardness-value');
        if (brushHardnessSlider) {
            brushHardnessSlider.addEventListener('input', (e) => {
                this.brushHardness = parseInt(e.target.value);
                brushHardnessValue.textContent = this.brushHardness + '%';
            });
        }
        
        // Color pickers
        const fgColorPicker = document.getElementById('fg-color');
        const bgColorPicker = document.getElementById('bg-color');
        
        if (fgColorPicker) {
            fgColorPicker.addEventListener('input', (e) => {
                this.fgColor = e.target.value;
            });
        }
        
        if (bgColorPicker) {
            bgColorPicker.addEventListener('input', (e) => {
                this.bgColor = e.target.value;
            });
        }
        
        // Zoom controls
        const zoomInBtn = document.getElementById('zoom-in');
        const zoomOutBtn = document.getElementById('zoom-out');
        
        if (zoomInBtn) {
            zoomInBtn.addEventListener('click', () => this.setZoom(this.zoom + 0.1));
        }
        
        if (zoomOutBtn) {
            zoomOutBtn.addEventListener('click', () => this.setZoom(this.zoom - 0.1));
        }
        
        // Layer controls
        const newLayerBtn = document.getElementById('new-layer');
        const deleteLayerBtn = document.getElementById('delete-layer');
        const duplicateLayerBtn = document.getElementById('duplicate-layer');
        const blendModeSelect = document.getElementById('blend-mode');
        const layerOpacitySlider = document.getElementById('layer-opacity');
        const layerOpacityValue = document.getElementById('layer-opacity-value');
        
        if (newLayerBtn) {
            newLayerBtn.addEventListener('click', () => this.layerManager.createLayer());
        }
        
        if (deleteLayerBtn) {
            deleteLayerBtn.addEventListener('click', () => this.layerManager.deleteLayer());
        }
        
        if (duplicateLayerBtn) {
            duplicateLayerBtn.addEventListener('click', () => this.layerManager.duplicateLayer());
        }
        
        if (blendModeSelect) {
            blendModeSelect.addEventListener('change', (e) => {
                this.layerManager.setBlendMode(e.target.value);
            });
        }
        
        if (layerOpacitySlider) {
            layerOpacitySlider.addEventListener('input', (e) => {
                const value = parseInt(e.target.value);
                layerOpacityValue.textContent = value + '%';
                this.layerManager.setLayerOpacity(value);
            });
        }
        
        // History controls
        const clearHistoryBtn = document.getElementById('clear-history');
        if (clearHistoryBtn) {
            clearHistoryBtn.addEventListener('click', () => {
                this.historyManager.clear();
                this.setStatus('History cleared');
            });
        }
        
        // Menu items (basic implementation)
        document.querySelectorAll('.menu-item').forEach(item => {
            item.addEventListener('click', () => {
                const menu = item.dataset.menu;
                this.handleMenuClick(menu);
            });
        });
    }

    /**
     * Handle mouse down on canvas
     */
    handleMouseDown(event) {
        const rect = this.canvas.getBoundingClientRect();
        const x = (event.clientX - rect.left) / this.zoom;
        const y = (event.clientY - rect.top) / this.zoom;
        
        this.isDrawing = true;
        this.toolManager.handleMouseDown(x, y, event);
        this.render();
    }

    /**
     * Handle mouse move on canvas
     */
    handleMouseMove(event) {
        const rect = this.canvas.getBoundingClientRect();
        const x = (event.clientX - rect.left) / this.zoom;
        const y = (event.clientY - rect.top) / this.zoom;
        
        // Update cursor position display
        this.updateCursorPosition(Math.round(x), Math.round(y));
        
        // Update color info
        this.updateColorInfo(Math.round(x), Math.round(y));
        
        if (this.isDrawing) {
            this.toolManager.handleMouseMove(x, y, event);
            this.render();
        }
    }

    /**
     * Handle mouse up on canvas
     */
    handleMouseUp(event) {
        if (!this.isDrawing) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const x = (event.clientX - rect.left) / this.zoom;
        const y = (event.clientY - rect.top) / this.zoom;
        
        this.isDrawing = false;
        this.toolManager.handleMouseUp(x, y, event);
        this.render();
        this.historyManager.saveState();
    }

    /**
     * Handle wheel for zoom
     */
    handleWheel(event) {
        event.preventDefault();
        
        if (event.ctrlKey || event.metaKey) {
            const delta = event.deltaY > 0 ? -0.1 : 0.1;
            this.setZoom(this.zoom + delta);
        }
    }

    /**
     * Handle keyboard shortcuts
     */
    handleKeyDown(event) {
        // Tool shortcuts handled by ToolManager
        
        // Undo/Redo
        if ((event.ctrlKey || event.metaKey) && event.key === 'z') {
            event.preventDefault();
            if (event.shiftKey) {
                this.historyManager.redo();
            } else {
                this.historyManager.undo();
            }
            return;
        }
        
        // Save
        if ((event.ctrlKey || event.metaKey) && event.key === 's') {
            event.preventDefault();
            this.saveDocument();
            return;
        }
        
        // Open
        if ((event.ctrlKey || event.metaKey) && event.key === 'o') {
            event.preventDefault();
            document.getElementById('file-input').click();
            return;
        }
        
        // New document
        if ((event.ctrlKey || event.metaKey) && event.key === 'n') {
            event.preventDefault();
            this.newDocument();
            return;
        }
        
        // Copy
        if ((event.ctrlKey || event.metaKey) && event.key === 'c') {
            event.preventDefault();
            this.copySelection();
            return;
        }
        
        // Paste
        if ((event.ctrlKey || event.metaKey) && event.key === 'v') {
            event.preventDefault();
            this.pasteClipboard();
            return;
        }
        
        // Forward to tool manager
        this.toolManager.handleKeyDown(event);
    }

    /**
     * Handle key up
     */
    handleKeyUp(event) {
        // Can be used for tool-specific behaviors
    }

    /**
     * Handle window resize
     */
    handleWindowResize() {
        this.render();
    }

    /**
     * Handle file open
     */
    async handleFileOpen(event) {
        const files = event.target.files;
        if (files.length === 0) return;
        
        const file = files[0];
        
        try {
            const img = await this.loadImageFromFile(file);
            this.canvas.width = img.width;
            this.canvas.height = img.height;
            this.ctx.drawImage(img, 0, 0);
            
            this.layerManager.resizeLayers(img.width, img.height);
            this.updateCanvasDimensions();
            this.historyManager.saveState('Open Image');
            this.setStatus(`Opened: ${file.name}`);
        } catch (error) {
            this.setStatus(`Error opening file: ${error.message}`);
        }
        
        // Reset file input
        event.target.value = '';
    }

    /**
     * Load image from file
     */
    loadImageFromFile(file) {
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
     * Render the canvas
     */
    render() {
        // Clear and composite all layers
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        if (this.layerManager) {
            const composite = this.layerManager.getCompositeImageData();
            this.ctx.putImageData(composite, 0, 0);
        }
        
        // Draw selection overlay
        if (this.selection) {
            this.drawSelectionOverlay();
        }
        
        // Update navigator
        this.updateNavigator();
    }

    /**
     * Set zoom level
     */
    setZoom(level) {
        this.zoom = Math.max(0.1, Math.min(10, level));
        document.getElementById('zoom-level').textContent = Math.round(this.zoom * 100) + '%';
        
        this.canvas.style.transform = `scale(${this.zoom})`;
        this.canvas.style.transformOrigin = 'center center';
        
        this.render();
    }

    /**
     * Update canvas dimensions display
     */
    updateCanvasDimensions() {
        const dims = document.getElementById('canvas-dimensions');
        if (dims) {
            dims.textContent = `${this.canvas.width} × ${this.canvas.height} px`;
        }
    }

    /**
     * Update cursor position display
     */
    updateCursorPosition(x, y) {
        const pos = document.getElementById('cursor-position');
        if (pos) {
            pos.textContent = `X: ${x}, Y: ${y}`;
        }
    }

    /**
     * Update color info panel
     */
    updateColorInfo(x, y) {
        if (x < 0 || x >= this.canvas.width || y < 0 || y >= this.canvas.height) return;
        
        const pixel = getPixelData(this.canvas, x, y);
        
        // RGB
        const rgbEl = document.getElementById('rgb-values');
        if (rgbEl) {
            rgbEl.textContent = `R: ${pixel.r} G: ${pixel.g} B: ${pixel.b}`;
        }
        
        // Hex
        const hexEl = document.getElementById('hex-value');
        if (hexEl) {
            hexEl.textContent = rgbToHex(pixel.r, pixel.g, pixel.b);
        }
        
        // CMYK
        const cmyk = rgbToCmyk(pixel.r, pixel.g, pixel.b);
        const cmykEl = document.getElementById('cmyk-values');
        if (cmykEl) {
            cmykEl.textContent = `C: ${cmyk.c}% M: ${cmyk.m}% Y: ${cmyk.y}% K: ${cmyk.k}%`;
        }
    }

    /**
     * Update tool UI
     */
    updateToolUI(toolName) {
        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tool === toolName);
        });
    }

    /**
     * Update color pickers
     */
    updateColorPickers() {
        const fgPicker = document.getElementById('fg-color');
        const bgPicker = document.getElementById('bg-color');
        
        if (fgPicker) fgPicker.value = this.fgColor;
        if (bgPicker) bgPicker.value = this.bgColor;
    }

    /**
     * Show selection overlay
     */
    showSelection(x, y, width, height) {
        this.selection = { x, y, width, height };
        this.render();
    }

    /**
     * Set selection
     */
    setSelection(x, y, width, height) {
        this.selection = { x, y, width, height };
        this.render();
    }

    /**
     * Clear selection
     */
    clearSelection() {
        this.selection = null;
        this.render();
    }

    /**
     * Draw selection overlay
     */
    drawSelectionOverlay() {
        // Selection is drawn via CSS overlay in production
        // This is a placeholder for more complex selection handling
    }

    /**
     * Show crop overlay
     */
    showCropOverlay(x, y, width, height) {
        this.cropOverlay = { x, y, width, height };
        this.render();
    }

    /**
     * Clear crop overlay
     */
    clearCropOverlay() {
        this.cropOverlay = null;
        this.render();
    }

    /**
     * Apply crop
     */
    applyCrop(x, y, width, height) {
        const imageData = this.ctx.getImageData(x, y, width, height);
        
        this.canvas.width = width;
        this.canvas.height = height;
        this.ctx.putImageData(imageData, 0, 0);
        
        this.layerManager.resizeLayers(width, height);
        this.updateCanvasDimensions();
        this.clearCropOverlay();
        this.historyManager.saveState('Crop');
        this.setStatus('Image cropped');
    }

    /**
     * Show gradient preview
     */
    showGradientPreview(x1, y1, x2, y2) {
        // Preview line would be drawn on overlay canvas
    }

    /**
     * Update navigator panel
     */
    updateNavigator() {
        const navCanvas = document.getElementById('navigator-canvas');
        if (!navCanvas) return;
        
        const navCtx = navCanvas.getContext('2d');
        const size = 150;
        
        navCanvas.width = size;
        navCanvas.height = size;
        
        const scale = Math.min(size / this.canvas.width, size / this.canvas.height);
        const w = this.canvas.width * scale;
        const h = this.canvas.height * scale;
        
        navCtx.fillStyle = '#1a1a1a';
        navCtx.fillRect(0, 0, size, size);
        navCtx.drawImage(this.canvas, 0, 0, w, h);
        
        // Viewport indicator
        const viewport = document.getElementById('navigator-viewport');
        if (viewport) {
            // Would calculate and position viewport rect
        }
    }

    /**
     * Start performance monitoring
     */
    startPerformanceMonitoring() {
        setInterval(() => {
            const stats = this.perfMonitor.getStats();
            const memory = getMemoryUsage();
            
            const perfEl = document.getElementById('performance-stats');
            const memEl = document.getElementById('memory-usage');
            
            if (perfEl) {
                perfEl.textContent = `FPS: ${stats.fps} | Latency: ${stats.latency}ms`;
            }
            
            if (memEl) {
                memEl.textContent = `Memory: ${memory} MB`;
            }
            
            // Update doc size
            const docSizeEl = document.getElementById('doc-size');
            if (docSizeEl) {
                const bytes = this.canvas.width * this.canvas.height * 4;
                docSizeEl.textContent = formatBytes(bytes);
            }
            
            this.perfMonitor.tick();
        }, 1000);
    }

    /**
     * Set status message
     */
    setStatus(message) {
        const statusEl = document.getElementById('status-message');
        if (statusEl) {
            statusEl.textContent = message;
        }
    }

    /**
     * Get pixel data at position
     */
    getPixelData(x, y) {
        return getPixelData(this.canvas, x, y);
    }

    /**
     * RGB to Hex conversion
     */
    rgbToHex(r, g, b) {
        return rgbToHex(r, g, b);
    }

    /**
     * Hex to RGB conversion
     */
    hexToRgb(hex) {
        return hexToRgb(hex);
    }

    /**
     * Handle menu click
     */
    handleMenuClick(menu) {
        switch (menu) {
            case 'file':
                this.showFileMenu();
                break;
            case 'edit':
                this.showEditMenu();
                break;
            case 'filter':
                this.showFilterMenu();
                break;
            // Add more menus as needed
        }
    }

    /**
     * Show file menu actions
     */
    showFileMenu() {
        const action = prompt('File Actions:\n1. New\n2. Open\n3. Save\n4. Export\nEnter number:');
        
        switch (action) {
            case '1':
                this.newDocument();
                break;
            case '2':
                document.getElementById('file-input').click();
                break;
            case '3':
                this.saveDocument();
                break;
            case '4':
                this.exportImage();
                break;
        }
    }

    /**
     * Show edit menu actions
     */
    showEditMenu() {
        const action = prompt('Edit Actions:\n1. Undo\n2. Redo\n3. Cut\n4. Copy\n5. Paste\nEnter number:');
        
        switch (action) {
            case '1':
                this.historyManager.undo();
                break;
            case '2':
                this.historyManager.redo();
                break;
            case '3':
                this.cutSelection();
                break;
            case '4':
                this.copySelection();
                break;
            case '5':
                this.pasteClipboard();
                break;
        }
    }

    /**
     * Show filter menu
     */
    showFilterMenu() {
        const action = prompt('Filters:\n1. Blur\n2. Sharpen\n3. Edge Detect\n4. Emboss\n5. Pixelate\n6. Vignette\n7. HDR\nEnter number:');
        
        switch (action) {
            case '1':
                this.filtersManager.applyGaussianBlur(3);
                break;
            case '2':
                this.filtersManager.applySharpen(1.5);
                break;
            case '3':
                this.filtersManager.applyEdgeDetection();
                break;
            case '4':
                this.filtersManager.applyEmboss();
                break;
            case '5':
                this.filtersManager.applyPixelate(10);
                break;
            case '6':
                this.filtersManager.applyVignette(0.5);
                break;
            case '7':
                this.filtersManager.applyHDR();
                break;
        }
    }

    /**
     * Create new document
     */
    newDocument() {
        const width = prompt('Width (px):', this.defaultWidth.toString());
        const height = prompt('Height (px):', this.defaultHeight.toString());
        
        if (width && height) {
            const w = parseInt(width);
            const h = parseInt(height);
            
            if (w > 0 && h > 0) {
                this.canvas.width = w;
                this.canvas.height = h;
                this.ctx.fillStyle = '#ffffff';
                this.ctx.fillRect(0, 0, w, h);
                
                this.layerManager.resizeLayers(w, h);
                this.updateCanvasDimensions();
                this.historyManager.saveState('New Document');
                this.setStatus('New document created');
            }
        }
    }

    /**
     * Save document
     */
    saveDocument() {
        // In browser, this downloads the image
        const link = document.createElement('a');
        link.download = 'photon-studio-image.png';
        link.href = this.canvas.toDataURL('image/png');
        link.click();
        this.setStatus('Image saved');
    }

    /**
     * Export image
     */
    exportImage() {
        const format = prompt('Export format:\n1. PNG\n2. JPEG\n3. WEBP\nEnter number:', '1');
        
        let mimeType = 'image/png';
        let extension = 'png';
        
        switch (format) {
            case '2':
                mimeType = 'image/jpeg';
                extension = 'jpg';
                break;
            case '3':
                mimeType = 'image/webp';
                extension = 'webp';
                break;
        }
        
        const link = document.createElement('a');
        link.download = `photon-studio-export.${extension}`;
        link.href = this.canvas.toDataURL(mimeType, 0.95);
        link.click();
        this.setStatus(`Exported as ${extension.toUpperCase()}`);
    }

    /**
     * Copy selection
     */
    copySelection() {
        if (!this.selection) {
            this.setStatus('No selection to copy');
            return;
        }
        
        const imageData = this.ctx.getImageData(
            this.selection.x,
            this.selection.y,
            this.selection.width,
            this.selection.height
        );
        
        // Store in app clipboard
        this.clipboard = imageData;
        this.setStatus('Selection copied');
    }

    /**
     * Cut selection
     */
    cutSelection() {
        this.copySelection();
        
        if (this.selection && this.layerManager.activeLayer) {
            const layer = this.layerManager.activeLayer;
            layer.ctx.clearRect(
                this.selection.x,
                this.selection.y,
                this.selection.width,
                this.selection.height
            );
            this.render();
            this.historyManager.saveState('Cut');
        }
    }

    /**
     * Paste clipboard
     */
    pasteClipboard() {
        if (!this.clipboard) {
            this.setStatus('Clipboard is empty');
            return;
        }
        
        // Create new layer with clipboard content
        const layer = this.layerManager.createLayer('Pasted Layer');
        layer.ctx.putImageData(this.clipboard, 0, 0);
        this.render();
        this.historyManager.saveState('Paste');
        this.setStatus('Content pasted');
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.photonApp = new PhotonApp();
});
