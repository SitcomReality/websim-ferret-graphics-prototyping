export class UIManager {
    constructor(app) {
        this.app = app;
        this.setupEventListeners();
    }
    
    setupEventListeners() {
        // Animation controls
        document.getElementById('animation-select').addEventListener('change', (e) => {
            this.app.config.animation = e.target.value;
            this.app.playAnimation(e.target.value);
        });
        
        document.getElementById('animation-speed').addEventListener('input', (e) => {
            this.app.config.animationSpeed = parseFloat(e.target.value);
            document.getElementById('speed-value').textContent = e.target.value + 'x';
            if (this.app.currentAction) {
                this.app.currentAction.setEffectiveTimeScale(this.app.config.animationSpeed);
            }
        });
        
        document.getElementById('play-pause').addEventListener('click', () => {
            this.togglePlayPause();
        });
        
        document.getElementById('reset-animation').addEventListener('click', () => {
            this.app.resetAnimation();
        });
        
        // 2D-specific controls
        document.getElementById('wireframe-toggle').addEventListener('change', (e) => {
            this.app.config.showHitboxes = e.target.checked;
            this.app.updateHitboxes();
        });
        
        document.getElementById('flip-toggle').addEventListener('change', (e) => {
            this.app.config.flipHorizontal = e.target.checked;
            this.app.ferret.setFlip(this.app.config.flipHorizontal);
        });
        
        document.getElementById('scale-slider').addEventListener('input', (e) => {
            this.app.config.scale = parseFloat(e.target.value);
            document.getElementById('scale-value').textContent = e.target.value + 'x';
            this.app.ferret.setScale(this.app.config.scale);
        });
        
        document.getElementById('opacity-slider').addEventListener('input', (e) => {
            this.app.config.opacity = parseFloat(e.target.value);
            document.getElementById('opacity-value').textContent = e.target.value;
            this.app.ferret.setOpacity(this.app.config.opacity);
        });
        
        // document.getElementById('bg-color').addEventListener('change', (e) => {
        //     this.app.config.backgroundColor = e.target.value;
        //     this.app.scene.background = new THREE.Color(this.app.config.backgroundColor);
        // });
        
        // document.getElementById('grid-toggle').addEventListener('change', (e) => {
        //     this.app.config.showGrid = e.target.checked;
        //     this.app.updateGrid();
        // });
        
        document.getElementById('ground-toggle').addEventListener('change', (e) => {
            this.app.config.showGround = e.target.checked;
            this.app.updateGround();
        });
        
        // Particle system controls
        document.getElementById('bound-speed').addEventListener('input', (e) => {
            this.app.config.boundSpeed = parseFloat(e.target.value);
            document.getElementById('bound-speed-value').textContent = e.target.value;
            if (this.app.ferret) this.app.ferret.boundSpeed = this.app.config.boundSpeed;
        });
        
        document.getElementById('flexibility').addEventListener('input', (e) => {
            this.app.config.flexibility = parseFloat(e.target.value);
            document.getElementById('flexibility-value').textContent = e.target.value;
            if (this.app.ferret) this.app.ferret.flexibility = this.app.config.flexibility;
        });
        
        document.getElementById('segment-distance').addEventListener('input', (e) => {
            this.app.config.segmentDistance = parseFloat(e.target.value);
            document.getElementById('segment-distance-value').textContent = e.target.value;
            this.app.recreateFerret();
        });
        
        document.getElementById('leg-length').addEventListener('input', (e) => {
            this.app.config.legLength = parseFloat(e.target.value);
            document.getElementById('leg-length-value').textContent = e.target.value;
            this.app.recreateFerret();
        });
        
        // Panel toggle
        document.getElementById('toggle-panel').addEventListener('click', () => {
            this.toggleControlPanel();
        });
        
        // Export/Import
        document.getElementById('export-config').addEventListener('click', () => {
            this.app.configManager.exportConfig();
        });
        
        document.getElementById('import-config').addEventListener('click', () => {
            this.app.configManager.importConfig();
        });
        
        document.getElementById('reset-all').addEventListener('click', () => {
            this.app.configManager.resetAll();
        });
    }
    
    togglePlayPause() {
        const button = document.getElementById('play-pause');
        if (this.app.currentAction && this.app.currentAction.paused) {
            this.app.currentAction.paused = false;
            button.textContent = 'Pause';
        } else if (this.app.currentAction) {
            this.app.currentAction.paused = true;
            button.textContent = 'Play';
        }
    }
    
    toggleControlPanel() {
        const panel = document.getElementById('control-panel');
        const toggle = document.getElementById('toggle-panel');
        
        if (panel.classList.contains('collapsed')) {
            panel.classList.remove('collapsed');
            toggle.textContent = '⌄';
        } else {
            panel.classList.add('collapsed');
            toggle.textContent = '⌃';
        }
    }
}