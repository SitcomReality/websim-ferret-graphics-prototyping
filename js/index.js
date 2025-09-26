import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SkeletonHelper } from 'three/addons/helpers/SkeletonHelper.js';

class FerretGraphicsPrototyper {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.ferret = null;
        this.skeletonHelper = null;
        this.ground = null;
        this.lights = {};
        
        this.animationMixer = null;
        this.currentAction = null;
        this.clock = new THREE.Clock();
        
        this.debugInfo = {
            triangles: 0,
            drawCalls: 0,
            textures: 0,
            animationFrame: 0
        };
        
        this.config = {
            animation: 'idle',
            animationSpeed: 1.0,
            cameraPreset: 'free',
            cameraDistance: 5,
            wireframe: false,
            showSkeleton: false,
            showGround: true,
            shadowsEnabled: true,
            lightIntensity: 1.0,
            lightColor: '#ffffff'
        };
        
        this.init();
    }
    
    init() {
        this.setupScene();
        this.setupCamera();
        this.setupRenderer();
        this.setupControls();
        this.setupLights();
        this.setupGround();
        this.setupEventListeners();
        this.animate();
        
        this.loadFerretModel();
    }
    
    setupScene() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x222222);
        this.scene.fog = new THREE.Fog(0x222222, 10, 50);
    }
    
    setupCamera() {
        this.camera = new THREE.PerspectiveCamera(
            75,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.set(0, 2, 5);
    }
    
    setupRenderer() {
        this.renderer = new THREE.WebGLRenderer({
            canvas: document.getElementById('viewport'),
            antialias: true
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1;
    }
    
    setupControls() {
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.minDistance = 1;
        this.controls.maxDistance = 50;
        this.controls.maxPolarAngle = Math.PI / 2;
    }
    
    setupLights() {
        // Ambient light
        this.lights.ambient = new THREE.AmbientLight(0xffffff, 0.3);
        this.scene.add(this.lights.ambient);
        
        // Main directional light
        this.lights.main = new THREE.DirectionalLight(0xffffff, 1);
        this.lights.main.position.set(5, 10, 5);
        this.lights.main.castShadow = true;
        this.lights.main.shadow.camera.near = 0.1;
        this.lights.main.shadow.camera.far = 50;
        this.lights.main.shadow.camera.left = -10;
        this.lights.main.shadow.camera.right = 10;
        this.lights.main.shadow.camera.top = 10;
        this.lights.main.shadow.camera.bottom = -10;
        this.lights.main.shadow.mapSize.width = 2048;
        this.lights.main.shadow.mapSize.height = 2048;
        this.scene.add(this.lights.main);
        
        // Fill light
        this.lights.fill = new THREE.DirectionalLight(0x4444ff, 0.3);
        this.lights.fill.position.set(-5, 5, -5);
        this.scene.add(this.lights.fill);
        
        // Rim light
        this.lights.rim = new THREE.DirectionalLight(0xff4444, 0.2);
        this.lights.rim.position.set(0, 5, -10);
        this.scene.add(this.lights.rim);
    }
    
    setupGround() {
        const groundGeometry = new THREE.PlaneGeometry(50, 50);
        const groundMaterial = new THREE.MeshStandardMaterial({
            color: 0x404040,
            roughness: 0.8,
            metalness: 0.2
        });
        
        this.ground = new THREE.Mesh(groundGeometry, groundMaterial);
        this.ground.rotation.x = -Math.PI / 2;
        this.ground.receiveShadow = true;
        this.scene.add(this.ground);
    }
    
    setupEventListeners() {
        window.addEventListener('resize', () => this.onWindowResize());
        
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
        
        // Camera controls
        document.getElementById('camera-preset').addEventListener('change', (e) => {
            this.setCameraPreset(e.target.value);
        });
        
        document.getElementById('camera-distance').addEventListener('input', (e) => {
            this.config.cameraDistance = parseFloat(e.target.value);
            document.getElementById('distance-value').textContent = e.target.value;
            this.updateCameraDistance();
        });
        
        // Rendering options
        document.getElementById('wireframe-toggle').addEventListener('change', (e) => {
            this.config.wireframe = e.target.checked;
            this.updateWireframe();
        });
        
        document.getElementById('skeleton-toggle').addEventListener('change', (e) => {
            this.config.showSkeleton = e.target.checked;
            this.toggleSkeleton();
        });
        
        document.getElementById('ground-toggle').addEventListener('change', (e) => {
            this.config.showGround = e.target.checked;
            this.ground.visible = this.config.showGround;
        });
        
        document.getElementById('shadows-toggle').addEventListener('change', (e) => {
            this.config.shadowsEnabled = e.target.checked;
            this.renderer.shadowMap.enabled = this.config.shadowsEnabled;
        });
        
        // Lighting controls
        document.getElementById('light-intensity').addEventListener('input', (e) => {
            this.config.lightIntensity = parseFloat(e.target.value);
            document.getElementById('intensity-value').textContent = e.target.value;
            this.lights.main.intensity = this.config.lightIntensity;
        });
        
        document.getElementById('light-color').addEventListener('change', (e) => {
            this.config.lightColor = e.target.value;
            this.lights.main.color.set(e.target.value);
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
    
    loadFerretModel() {
        this.setStatus('Loading ferret model...');
        // This will be replaced with actual model loading
        // For now, create a placeholder
        const geometry = new THREE.BoxGeometry(1, 1, 1);
        const material = new THREE.MeshStandardMaterial({ color: 0x00ff00 });
        this.ferret = new THREE.Mesh(geometry, material);
        this.ferret.position.y = 0.5;
        this.ferret.castShadow = true;
        this.scene.add(this.ferret);
        
        this.setStatus('Model loaded');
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
    
    setCameraPreset(preset) {
        this.config.cameraPreset = preset;
        
        switch (preset) {
            case 'front':
                this.camera.position.set(0, 2, this.config.cameraDistance);
                break;
            case 'side':
                this.camera.position.set(this.config.cameraDistance, 2, 0);
                break;
            case 'back':
                this.camera.position.set(0, 2, -this.config.cameraDistance);
                break;
            case 'top':
                this.camera.position.set(0, this.config.cameraDistance, 0);
                break;
            case 'free':
                // Keep current position for free camera
                break;
        }
        
        this.camera.lookAt(0, 1, 0);
        this.controls.update();
    }
    
    updateCameraDistance() {
        if (this.config.cameraPreset !== 'free') {
            this.setCameraPreset(this.config.cameraPreset);
        }
    }
    
    updateWireframe() {
        this.scene.traverse((child) => {
            if (child.isMesh && child.material) {
                if (Array.isArray(child.material)) {
                    child.material.forEach(mat => mat.wireframe = this.config.wireframe);
                } else {
                    child.material.wireframe = this.config.wireframe;
                }
            }
        });
    }
    
    toggleSkeleton() {
        if (this.skeletonHelper) {
            this.skeletonHelper.visible = this.config.showSkeleton;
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
        this.updateWireframe();
        this.toggleSkeleton();
        this.ground.visible = this.config.showGround;
        this.renderer.shadowMap.enabled = this.config.shadowsEnabled;
        this.lights.main.intensity = this.config.lightIntensity;
        this.lights.main.color.set(this.config.lightColor);
    }
    
    resetAll() {
        if (confirm('Reset all settings to defaults?')) {
            this.config = {
                animation: 'idle',
                animationSpeed: 1.0,
                cameraPreset: 'free',
                cameraDistance: 5,
                wireframe: false,
                showSkeleton: false,
                showGround: true,
                shadowsEnabled: true,
                lightIntensity: 1.0,
                lightColor: '#ffffff'
            };
            this.applyConfig(this.config);
            this.setStatus('All settings reset');
        }
    }
    
    updateDebugInfo() {
        if (this.renderer.info) {
            this.debugInfo.triangles = this.renderer.info.render.triangles;
            this.debugInfo.drawCalls = this.renderer.info.render.calls;
            this.debugInfo.textures = this.renderer.info.memory.textures;
            
            document.getElementById('triangle-count').textContent = this.debugInfo.triangles;
            document.getElementById('draw-calls').textContent = this.debugInfo.drawCalls;
            document.getElementById('texture-count').textContent = this.debugInfo.textures;
        }
    }
    
    setStatus(message) {
        document.getElementById('status-text').textContent = message;
    }
    
    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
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

