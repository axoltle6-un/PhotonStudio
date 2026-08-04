// Photon Studio - History/Undo System

import { createCanvas } from './utils.js';

/**
 * History State Class
 */
class HistoryState {
    constructor(imageData, description = '') {
        this.imageData = imageData;
        this.description = description;
        this.timestamp = Date.now();
    }
}

/**
 * History Manager Class
 */
export class HistoryManager {
    constructor(app, maxStates = 50) {
        this.app = app;
        this.maxStates = maxStates;
        this.states = [];
        this.currentStateIndex = -1;
        this.isUndoing = false;
        this.isEnabled = true;
    }

    /**
     * Save current state
     */
    saveState(description = null) {
        if (!this.isEnabled) return;

        // Get composite image data from all layers
        let imageData;
        if (this.app.layerManager) {
            imageData = this.app.layerManager.getCompositeImageData();
        } else {
            imageData = this.app.ctx.getImageData(0, 0, this.app.canvas.width, this.app.canvas.height);
        }

        // Create new state
        const state = new HistoryState(imageData, description || this.getLastActionDescription());

        // Remove any states after current position (branch pruning)
        if (this.currentStateIndex < this.states.length - 1) {
            this.states = this.states.slice(0, this.currentStateIndex + 1);
        }

        // Add new state
        this.states.push(state);
        this.currentStateIndex = this.states.length - 1;

        // Enforce max states limit
        if (this.states.length > this.maxStates) {
            this.states.shift();
            this.currentStateIndex--;
        }

        this.updateUI();
    }

    /**
     * Undo last action
     */
    undo() {
        if (this.currentStateIndex > 0) {
            this.currentStateIndex--;
            this.restoreState(this.states[this.currentStateIndex]);
            this.updateUI();
            this.app.setStatus('Undo');
            return true;
        }
        this.app.setStatus('Nothing to undo');
        return false;
    }

    /**
     * Redo last undone action
     */
    redo() {
        if (this.currentStateIndex < this.states.length - 1) {
            this.currentStateIndex++;
            this.restoreState(this.states[this.currentStateIndex]);
            this.updateUI();
            this.app.setStatus('Redo');
            return true;
        }
        this.app.setStatus('Nothing to redo');
        return false;
    }

    /**
     * Restore a specific state
     */
    restoreState(state) {
        this.isEnabled = false;

        // Put image data back to canvas
        if (this.app.layerManager && this.app.layerManager.activeLayer) {
            const layer = this.app.layerManager.activeLayer;
            layer.ctx.putImageData(state.imageData, 0, 0);
        } else {
            this.app.ctx.putImageData(state.imageData, 0, 0);
        }

        this.app.render();
        this.isEnabled = true;
    }

    /**
     * Clear history
     */
    clear() {
        this.states = [];
        this.currentStateIndex = -1;
        this.updateUI();
    }

    /**
     * Update history panel UI
     */
    updateUI() {
        const historyList = document.getElementById('history-list');
        if (!historyList) return;

        historyList.innerHTML = '';

        // Render history items in reverse order (newest first)
        for (let i = this.states.length - 1; i >= 0; i--) {
            const state = this.states[i];
            const item = document.createElement('div');
            item.className = `history-item ${i === this.currentStateIndex ? 'active' : ''}`;
            item.textContent = state.description || `State ${i + 1}`;
            item.title = new Date(state.timestamp).toLocaleTimeString();
            
            item.onclick = () => {
                if (i < this.currentStateIndex) {
                    // Undo to this state
                    while (this.currentStateIndex > i) {
                        this.undo();
                    }
                } else if (i > this.currentStateIndex) {
                    // Redo to this state
                    while (this.currentStateIndex < i) {
                        this.redo();
                    }
                }
            };

            historyList.appendChild(item);
        }
    }

    /**
     * Get description of last action
     */
    getLastActionDescription() {
        const tool = this.app.toolManager?.getCurrentTool();
        if (tool) {
            const toolName = tool.constructor.name.replace('Tool', '');
            return `${toolName} stroke`;
        }
        return 'Edit';
    }

    /**
     * Check if can undo
     */
    canUndo() {
        return this.currentStateIndex > 0;
    }

    /**
     * Check if can redo
     */
    canRedo() {
        return this.currentStateIndex < this.states.length - 1;
    }

    /**
     * Get current state index
     */
    getCurrentIndex() {
        return this.currentStateIndex;
    }

    /**
     * Get total states count
     */
    getTotalStates() {
        return this.states.length;
    }
}
