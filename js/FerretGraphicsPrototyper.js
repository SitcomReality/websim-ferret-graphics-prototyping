import * as THREE from 'three';
import { FerretParticleSystem } from './FerretParticleSystem.js';
import { UIManager } from './UIManager.js';
import { ConfigManager } from './ConfigManager.js';

export class FerretGraphicsPrototyper {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.ferret = null;
        this.uiManager = null;
        this.configManager = null;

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
            showGrid: true,
            forwardSpeed: 2.0,
            flexibility: 0.1,
            segmentDistance: 0.8,
            legLength: 0.6
        };

        this.groundY = -2.5;

        this.init();
    }

    init() {
        this.setupScene();
        this.setupRenderer();
        this.uiManager = new UIManager(this);
        this.configManager = new ConfigManager(this);
        this.createGround();
        this.updateGround();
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
        this.renderer.setSize(window.innerWidth - 320, window.innerHeight - 24);
        this.renderer.setPixelRatio(window.devicePixelRatio);
    }

    createGround() {
        // create a repeating textured ground plane that can scroll
        const loader = new THREE.TextureLoader();
        const tex = loader.load('asset_ground_tile.png');
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(40, 1);
        const geo = new THREE.PlaneGeometry(200, 1);
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: false });
        this.groundMesh = new THREE.Mesh(geo, mat);
        this.groundMesh.position.set(0, this.groundY - 0.5, 0);
        this.scene.add(this.groundMesh);
    }

    updateGround() {
        if (!this.groundMesh) return;
        this.groundMesh.visible = !!this.config.showGround;
    }

    loadFerretSprite() {
        this.setStatus('Creating particle-based ferret...');
        this.ferret = new FerretParticleSystem(this.scene, {
            segmentDistance: this.config.segmentDistance,
            legLength: this.config.legLength,
            forwardSpeed: this.config.forwardSpeed,
            flexibility: this.config.flexibility,
            groundY: this.groundY
        });
        this.setStatus('Ferret created');
        this.updateDebugInfo();
    }

    recreateFerret() {
        if (this.ferret) {
            // remove the whole ferret group
            this.scene.remove(this.ferret.group);
        }
        this.loadFerretSprite();
    }

    setStatus(message) {
        document.getElementById('status-text').textContent = message;
    }

    updateDebugInfo() {
        if (this.ferret) {
            document.getElementById('triangle-count').textContent = this.ferret.particles.length;
            document.getElementById('draw-calls').textContent = '4'; // body + 2 legs + head
            document.getElementById('texture-count').textContent = '0';
            document.getElementById('animation-frame').textContent = Math.floor(this.ferret.boundCycle * 10) % 100;
        }
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        const delta = this.clock.getDelta();

        if (this.ferret) {
            this.ferret.updatePhysics(delta);

            // Lock camera and move the world: offset the ferret group so the ferret's first particle stays near camera center
            const centerX = 0; // camera-centered world X
            const headX = this.ferret.particles[0].position.x;
            this.ferret.group.position.x = centerX - headX;
            
            // scroll ground texture to match world offset
            if (this.groundMesh && this.groundMesh.material && this.groundMesh.material.map) {
                this.groundMesh.material.map.offset.x = -headX * 0.05;
            }

            // Update visuals after the group/world offset has been applied
            this.ferret.updateVisuals();
        }

        if (this.renderer) {
            this.renderer.render(this.scene, this.camera);
        }

        // Update FPS counter
        const fps = Math.round(1 / delta);
        document.getElementById('fps-value').textContent = fps;

        // Update debug info periodically
        if (Math.floor(this.clock.elapsedTime * 2) % 2 === 0) {
            this.updateDebugInfo();
        }
    }
}