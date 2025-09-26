export class ConfigManager {
    constructor(app) {
        this.app = app;
    }

    exportConfig() {
        const dataStr = JSON.stringify(this.app.config, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'ferret-config.json';
        link.click();
        URL.revokeObjectURL(url);
        this.app.setStatus('Configuration exported');
    }

    importConfig() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = (e) => {
            const file = e.target.files[0];
            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const config = JSON.parse(event.target.result);
                    this.applyConfig(config);
                    this.app.setStatus('Configuration imported');
                } catch (error) {
                    this.app.setStatus('Error importing configuration');
                }
            };
            reader.readAsText(file);
        };
        input.click();
    }

    applyConfig(config) {
        this.app.config = { ...this.app.config, ...config };

        // Update UI elements
        document.getElementById('animation-select').value = this.app.config.animation;
        document.getElementById('animation-speed').value = this.app.config.animationSpeed;
        document.getElementById('speed-value').textContent = this.app.config.animationSpeed + 'x';
        document.getElementById('wireframe-toggle').checked = this.app.config.showHitboxes;
        document.getElementById('flip-toggle').checked = this.app.config.flipHorizontal;
        document.getElementById('scale-slider').value = this.app.config.scale;
        document.getElementById('scale-value').textContent = this.app.config.scale + 'x';
        document.getElementById('opacity-slider').value = this.app.config.opacity;
        document.getElementById('opacity-value').textContent = this.app.config.opacity;
        document.getElementById('bg-color').value = this.app.config.backgroundColor;
        document.getElementById('grid-toggle').checked = this.app.config.showGrid;
        document.getElementById('bound-speed').value = this.app.config.boundSpeed;
        document.getElementById('bound-speed-value').textContent = this.app.config.boundSpeed;
        document.getElementById('flexibility').value = this.app.config.flexibility;
        document.getElementById('flexibility-value').textContent = this.app.config.flexibility;
        document.getElementById('segment-distance').value = this.app.config.segmentDistance;
        document.getElementById('segment-distance-value').textContent = this.app.config.segmentDistance;
        document.getElementById('leg-length').value = this.app.config.legLength;
        document.getElementById('leg-length-value').textContent = this.app.config.legLength;

        // Apply changes
        this.app.updateHitboxes();
        this.app.ferret.setFlip(this.app.config.flipHorizontal);
        this.app.ferret.setScale(this.app.config.scale);
        this.app.ferret.setOpacity(this.app.config.opacity);
        this.app.scene.background = new THREE.Color(this.app.config.backgroundColor);
        this.app.updateGrid();
        this.app.ferret.boundSpeed = this.app.config.boundSpeed;
        this.app.ferret.flexibility = this.app.config.flexibility;
    }

    resetAll() {
        if (confirm('Reset all settings to defaults?')) {
            this.app.config = {
                animation: 'idle',
                animationSpeed: 1.0,
                cameraPreset: 'side',
                showHitboxes: false,
                showGround: true,
                flipHorizontal: false,
                scale: 1.0,
                opacity: 1.0,
                backgroundColor: '#222222',
                showGrid: true,
                boundSpeed: 2.0,
                flexibility: 0.1,
                segmentDistance: 0.8,
                legLength: 0.6
            };
            this.applyConfig(this.app.config);
            this.app.setStatus('All settings reset');
        }
    }
}