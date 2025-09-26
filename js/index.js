import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SkeletonHelper } from 'three/addons/helpers/SkeletonHelper.js';

class FerretGraphicsPrototyper {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.ferret = null;
        this.ground = null;
        
        this.animationFrame = 0;
        this.clock = new THREE.Clock();
        
        this.debugInfo = {
            spriteCount: 0,
            currentFrame: 0,
            animationName: 'idle'
        };
        
        this.config = {
            animation: 'idle',
            animationSpeed: 1.0,
            cameraPreset: 'side',
            showHitboxes: false,
            showGround: true,
            flipHorizontal: false,
            scale: 1.0,
            opacity: 1.0,
            backgroundColor: '#222222',
            showGrid: true
        };
        
        this.init();
    }
    
    init() {
        this.setupScene();
        this.setupEventListeners();
        this.animate();
        
        this.loadFerretSprite();
    }
    
    setupScene() {
        // 2D Canvas setup
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(this.config.backgroundColor);
        
        // Orthographic camera for 2D
        const aspect = window.innerWidth / window.innerHeight;
        const frustumSize = 10;
        this.camera = new THREE.OrthographicCamera(
            frustumSize * aspect / -2,
            frustumSize * aspect / 2,
            frustumSize / 2,
            frustumSize / -2,
            0.1,
            1000
        );
        this.camera.position.z = 10;
    }
    
    setupRenderer() {
        this.renderer = new THREE.WebGLRenderer({
            canvas: document.getElementById('viewport'),
            antialias: true
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
    }
    
    setupEventListeners() {
        // Animation controls
        document.getElementById('animation-select').addEventListener('change', (e) => {
            this.config.animation = e.target.value;
            this.playAnimation(e.target.value);
        });
        
        document.getElementById('animation-speed').addEventListener('input', (e) => {
            this.config.animationSpeed = parseFloat(e.target.value);
            document.getElementById('speed-value').textContent = e.target.value + 'x';
            if (this.currentAction) {
                this.currentAction.setEffectiveTimeScale(this.config.animationSpeed);
            }
        });
        
        document.getElementById('play-pause').addEventListener('click', () => {
            this.togglePlayPause();
        });
        
        document.getElementById('reset-animation').addEventListener('click', () => {
            this.resetAnimation();
        });
        
        // Remove lighting controls, camera distance, shadows, etc.
        // Add new 2D-specific controls:
        
        document.getElementById('wireframe-toggle').addEventListener('change', (e) => {
            this.config.showHitboxes = e.target.checked;
            this.updateHitboxes();
        });
        
        document.getElementById('flip-toggle').addEventListener('change', (e) => {
            this.config.flipHorizontal = e.target.checked;
            this.ferret.scale.x = this.config.flipHorizontal ? -1 : 1;
        });
        
        document.getElementById('scale-slider').addEventListener('input', (e) => {
            this.config.scale = parseFloat(e.target.value);
            document.getElementById('scale-value').textContent = e.target.value + 'x';
            this.ferret.scale.setScalar(this.config.scale);
        });
        
        document.getElementById('opacity-slider').addEventListener('input', (e) => {
            this.config.opacity = parseFloat(e.target.value);
            document.getElementById('opacity-value').textContent = e.target.value;
            this.ferret.material.opacity = this.config.opacity;
        });
        
        document.getElementById('bg-color').addEventListener('change', (e) => {
            this.config.backgroundColor = e.target.value;
            this.scene.background = new THREE.Color(this.config.backgroundColor);
        });
        
        document.getElementById('grid-toggle').addEventListener('change', (e) => {
            this.config.showGrid = e.target.checked;
            this.updateGrid();
        });
        
        // Panel toggle
        document.getElementById('toggle-panel').addEventListener('click', () => {
            this.toggleControlPanel();
        });
        
        // Export/Import
        document.getElementById('export-config').addEventListener('click', () => {
            this.exportConfig();
        });
        
        document.getElementById('import-config').addEventListener('click', () => {
            this.importConfig();
        });
        
        document.getElementById('reset-all').addEventListener('click', () => {
            this.resetAll();
        });
    }
    
    loadFerretSprite() {
        this.setStatus('Loading ferret sprite...');
        // Create placeholder 2D sprite
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        
        // Draw simple ferret shape
        ctx.fillStyle = '#8B4513';
        ctx.fillRect(16, 24, 32, 16); // body
        ctx.fillRect(8, 28, 16, 8);  // head
        ctx.fillRect(40, 28, 12, 4);  // tail
        
        const texture = new THREE.CanvasTexture(canvas);
        const material = new THREE.SpriteMaterial({ 
            map: texture,
            transparent: true 
        });
        this.ferret = new THREE.Sprite(material);
        this.ferret.position.y = 0;
        this.scene.add(this.ferret);
        
        this.setStatus('Sprite loaded');
        this.updateDebugInfo();
    }
    
    playAnimation(name) {
        if (!this.animationMixer) return;
        
        if (this.currentAction) {
            this.currentAction.fadeOut(0.2);
        }
        
        // This will be implemented when actual animations are loaded
        this.setStatus(`Playing animation: ${name}`);
    }
    
    togglePlayPause() {
        const button = document.getElementById('play-pause');
        if (this.currentAction && this.currentAction.paused) {
            this.currentAction.paused = false;
            button.textContent = 'Pause';
        } else if (this.currentAction) {
            this.currentAction.paused = true;
            button.textContent = 'Play';
        }
    }
    
    resetAnimation() {
        if (this.animationMixer) {
            this.animationMixer.stopAllAction();
            this.playAnimation(this.config.animation);
        }
    }
    
    updateHitboxes() {
        // Show/hide collision rectangles
        if (this.config.showHitboxes && !this.hitbox) {
            const geometry = new THREE.PlaneGeometry(1, 1);
            const material = new THREE.MeshBasicMaterial({ 
                color: 0xff0000, 
                wireframe: true,
                transparent: true,
                opacity: 0.3
            });
            this.hitbox = new THREE.Mesh(geometry, material);
            this.ferret.add(this.hitbox);
        } else if (this.hitbox) {
            this.hitbox.visible = this.config.showHitboxes;
        }
    }
    
    updateGrid() {
        if (this.config.showGrid && !this.grid) {
            const size = 20;
            const divisions = 20;
            this.grid = new THREE.GridHelper(size, divisions, 0x444444, 0x222222);
            this.scene.add(this.grid);
        } else if (this.grid) {
            this.grid.visible = this.config.showGrid;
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
    
    exportConfig() {
        const dataStr = JSON.stringify(this.config, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'ferret-config.json';
        link.click();
        URL.revokeObjectURL(url);
        this.setStatus('Configuration exported');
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
                    this.setStatus('Configuration imported');
                } catch (error) {
                    this.setStatus('Error importing configuration');
                }
            };
            reader.readAsText(file);
        };
        input.click();
    }
    
    applyConfig(config) {
        this.config = { ...this.config, ...config };
        
        // Update UI elements
        document.getElementById('animation-select').value = this.config.animation;
        document.getElementById('animation-speed').value = this.config.animationSpeed;
        document.getElementById('speed-value').textContent = this.config.animationSpeed + 'x';
        document.getElementById('camera-preset').value = this.config.cameraPreset;
        document.getElementById('camera-distance').value = this.config.cameraDistance;
        document.getElementById('distance-value').textContent = this.config.cameraDistance;
        document.getElementById('wireframe-toggle').checked = this.config.wireframe;
        document.getElementById('skeleton-toggle').checked = this.config.showSkeleton;
        document.getElementById('ground-toggle').checked = this.config.showGround;
        document.getElementById('shadows-toggle').checked = this.config.shadowsEnabled;
        document.getElementById('light-intensity').value = this.config.lightIntensity;
        document.getElementById('intensity-value').textContent = this.config.lightIntensity;
        document.getElementById('light-color').value = this.config.lightColor;
        
        // Apply changes
        this.updateHitboxes();
        this.ferret.scale.x = this.config.flipHorizontal ? -1 : 1;
        this.ferret.scale.setScalar(this.config.scale);
        this.ferret.material.opacity = this.config.opacity;
        this.scene.background = new THREE.Color(this.config.backgroundColor);
        this.grid.visible = this.config.showGrid;
        this.config.showGrid = this.config.showGrid;
    }
    
    resetAll() {
        if (confirm('Reset all settings to defaults?')) {
            this.config = {
                animation: 'idle',
                animationSpeed: 1.0,
                cameraPreset: 'side',
                showHitboxes: false,
                showGround: true,
                flipHorizontal: false,
                scale: 1.0,
                opacity: 1.0,
                backgroundColor: '#222222',
                showGrid: true
            };
            this.applyConfig(this.config);
            this.setStatus('All settings reset');
        }
    }
    
    updateDebugInfo() {
        if (this.renderer.info) {
            this.debugInfo.spriteCount = this.renderer.info.render.sprites;
            this.debugInfo.currentFrame = this.ferret.position.y;
            
            document.getElementById('sprite-count').textContent = this.debugInfo.spriteCount;
            document.getElementById('current-frame').textContent = this.debugInfo.currentFrame;
        }
    }
    
    setStatus(message) {
        document.getElementById('status-text').textContent = message;
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        const delta = this.clock.getDelta();
        
        if (this.animationMixer) {
            this.animationMixer.update(delta);
            if (this.currentAction) {
                this.debugInfo.animationFrame = Math.floor(this.currentAction.time * 30); // Assuming 30fps
                document.getElementById('animation-frame').textContent = this.debugInfo.animationFrame;
            }
        }
        
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
        
        // Update FPS counter
        const fps = Math.round(1 / delta);
        document.getElementById('fps-value').textContent = fps;
        
        // Occasionally update debug info
        if (Math.floor(this.clock.elapsedTime * 10) % 10 === 0) {
            this.updateDebugInfo();
        }
    }
}

// Initialize the application
new FerretGraphicsPrototyper();