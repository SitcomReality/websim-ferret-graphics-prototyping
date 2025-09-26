import * as THREE from 'three';

class FerretParticleSystem {
    constructor(scene) {
        this.scene = scene;
        this.particles = [];
        this.constraints = [];
        this.legs = [];
        this.bodySegments = 4;
        this.segmentDistance = 0.8;
        this.legLength = 0.6;
        this.boundCycle = 0;
        this.boundSpeed = 2.0;
        this.flexibility = 0.1;
        this.damping = 0.95;
        
        this.bodyMaterial = new THREE.LineBasicMaterial({ 
            color: 0x8B4513, 
            linewidth: 8,
            transparent: true 
        });
        this.legMaterial = new THREE.LineBasicMaterial({ 
            color: 0x654321, 
            linewidth: 4 
        });
        
        this.init();
    }
    
    init() {
        this.createParticles();
        this.createConstraints();
        this.createLegs();
        this.createVisuals();
    }
    
    createParticles() {
        // Create body particles (invisible nodes)
        for (let i = 0; i < this.bodySegments; i++) {
            const particle = {
                position: new THREE.Vector3(i * this.segmentDistance, 0, 0),
                oldPosition: new THREE.Vector3(i * this.segmentDistance, 0, 0),
                velocity: new THREE.Vector3(0, 0, 0),
                pinned: i === 0 // Pin the head
            };
            this.particles.push(particle);
        }
    }
    
    createConstraints() {
        // Create distance constraints between adjacent particles
        for (let i = 0; i < this.particles.length - 1; i++) {
            this.constraints.push({
                p1: i,
                p2: i + 1,
                restLength: this.segmentDistance,
                stiffness: 0.8
            });
        }
    }
    
    createLegs() {
        // Create legs with IK targets
        const frontLegIndex = 1; // Attach to second particle
        const backLegIndex = 3;  // Attach to fourth particle
        
        this.legs = [
            {
                bodyIndex: frontLegIndex,
                foot: new THREE.Vector3(0.5, -this.legLength, 0),
                targetFoot: new THREE.Vector3(0.5, -this.legLength, 0),
                knee: new THREE.Vector3(0.3, -this.legLength * 0.5, 0),
                cycle: 0
            },
            {
                bodyIndex: backLegIndex,
                foot: new THREE.Vector3(2.5, -this.legLength, 0),
                targetFoot: new THREE.Vector3(2.5, -this.legLength, 0),
                knee: new THREE.Vector3(2.3, -this.legLength * 0.5, 0),
                cycle: Math.PI // Offset for alternating gait
            }
        ];
    }
    
    createVisuals() {
        // Create line geometry for body
        const bodyPoints = this.particles.map(p => p.position);
        this.bodyGeometry = new THREE.BufferGeometry().setFromPoints(bodyPoints);
        this.bodyLine = new THREE.Line(this.bodyGeometry, this.bodyMaterial);
        this.scene.add(this.bodyLine);
        
        // Create leg lines
        this.legLines = [];
        this.legs.forEach(() => {
            const legGeometry = new THREE.BufferGeometry();
            const legLine = new THREE.Line(legGeometry, this.legMaterial);
            this.legLines.push(legLine);
            this.scene.add(legLine);
        });
        
        // Add head circle
        const headGeometry = new THREE.CircleGeometry(0.2, 8);
        const headMaterial = new THREE.MeshBasicMaterial({ color: 0x8B4513 });
        this.head = new THREE.Mesh(headGeometry, headMaterial);
        this.scene.add(this.head);
        
        // Add tail
        const tailGeometry = new THREE.BufferGeometry();
        this.tailMaterial = new THREE.LineBasicMaterial({ color: 0x654321, linewidth: 3 });
        this.tail = new THREE.Line(tailGeometry, this.tailMaterial);
        this.scene.add(this.tail);
    }
    
    updatePhysics(deltaTime) {
        // Update bounding cycle
        this.boundCycle += deltaTime * this.boundSpeed;
        
        // Apply gravity and forces
        this.particles.forEach((particle, index) => {
            if (!particle.pinned) {
                // Store old position for Verlet integration
                const temp = particle.position.clone();
                
                // Verlet integration
                particle.position.x += (particle.position.x - particle.oldPosition.x) * this.damping;
                particle.position.y += (particle.position.y - particle.oldPosition.y) * this.damping - 0.01; // gravity
                
                particle.oldPosition.copy(temp);
            }
        });
        
        // Update leg targets for bounding gait
        this.legs.forEach((leg, legIndex) => {
            leg.cycle += deltaTime * this.boundSpeed;
            const boundPhase = Math.sin(leg.cycle);
            
            // Create bounding motion - legs extend forward/back during flight
            const baseX = this.particles[leg.bodyIndex].position.x;
            leg.targetFoot.x = baseX + boundPhase * 0.4;
            leg.targetFoot.y = -this.legLength + Math.max(0, boundPhase) * 0.3;
        });
        
        // Apply constraints multiple times for stability
        for (let iter = 0; iter < 3; iter++) {
            this.satisfyConstraints();
            this.satisfyLegIK();
        }
        
        // Update head position to follow first particle
        if (this.particles.length > 0) {
            this.head.position.copy(this.particles[0].position);
            
            // Add subtle bounding motion to whole body
            const boundOffset = Math.sin(this.boundCycle) * 0.1;
            this.particles.forEach((particle, index) => {
                if (!particle.pinned) {
                    particle.position.y += boundOffset * (1 - index / this.particles.length);
                }
            });
        }
    }
    
    satisfyConstraints() {
        this.constraints.forEach(constraint => {
            const p1 = this.particles[constraint.p1];
            const p2 = this.particles[constraint.p2];
            
            const delta = p2.position.clone().sub(p1.position);
            const distance = delta.length();
            const difference = constraint.restLength - distance;
            const percent = difference / distance * constraint.stiffness * 0.5;
            
            const offset = delta.multiplyScalar(percent);
            
            if (!p1.pinned) p1.position.sub(offset);
            if (!p2.pinned) p2.position.add(offset);
        });
    }
    
    satisfyLegIK() {
        this.legs.forEach(leg => {
            const bodyPos = this.particles[leg.bodyIndex].position;
            const footTarget = leg.targetFoot;
            
            // Simple 2-bone IK for leg
            const legVector = footTarget.clone().sub(bodyPos);
            const legDistance = legVector.length();
            
            if (legDistance > this.legLength * 2) {
                // Stretch case - just point toward target
                legVector.normalize().multiplyScalar(this.legLength);
                leg.knee.copy(bodyPos).add(legVector.clone().multiplyScalar(0.5));
                leg.foot.copy(bodyPos).add(legVector);
            } else {
                // Bend the knee
                const midPoint = bodyPos.clone().add(footTarget).multiplyScalar(0.5);
                const kneeOffset = legVector.clone().normalize().cross(new THREE.Vector3(0, 0, 1));
                kneeOffset.multiplyScalar(Math.sqrt(Math.max(0, (this.legLength * this.legLength) - (legDistance * 0.5) * (legDistance * 0.5))));
                
                leg.knee.copy(midPoint).add(kneeOffset);
                leg.foot.copy(footTarget);
            }
        });
    }
    
    updateVisuals() {
        // Update body line
        const bodyPoints = this.particles.map(p => p.position);
        this.bodyGeometry.setFromPoints(bodyPoints);
        this.bodyGeometry.attributes.position.needsUpdate = true;
        
        // Update leg lines
        this.legs.forEach((leg, index) => {
            const bodyPos = this.particles[leg.bodyIndex].position;
            const legPoints = [bodyPos, leg.knee, leg.foot];
            this.legLines[index].geometry.setFromPoints(legPoints);
            this.legLines[index].geometry.attributes.position.needsUpdate = true;
        });
        
        // Update tail
        if (this.particles.length > 2) {
            const tailStart = this.particles[this.particles.length - 1].position;
            const tailDirection = this.particles[this.particles.length - 2].position.clone().sub(tailStart).normalize();
            const tailEnd = tailStart.clone().sub(tailDirection.multiplyScalar(0.5));
            tailEnd.y -= 0.1; // Droop slightly
            
            this.tail.geometry.setFromPoints([tailStart, tailEnd]);
            this.tail.geometry.attributes.position.needsUpdate = true;
        }
    }
    
    setScale(scale) {
        this.bodyLine.scale.setScalar(scale);
        this.legLines.forEach(line => line.scale.setScalar(scale));
        this.head.scale.setScalar(scale);
        this.tail.scale.setScalar(scale);
    }
    
    setOpacity(opacity) {
        this.bodyMaterial.opacity = opacity;
        this.legMaterial.opacity = opacity;
        this.head.material.opacity = opacity;
        this.tailMaterial.opacity = opacity;
    }
    
    setFlip(flip) {
        const scaleX = flip ? -1 : 1;
        this.bodyLine.scale.x = scaleX;
        this.legLines.forEach(line => line.scale.x = scaleX);
        this.head.scale.x = scaleX;
        this.tail.scale.x = scaleX;
    }
}

class FerretGraphicsPrototyper {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.ferret = null;
        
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
            boundSpeed: 2.0,
            flexibility: 0.1,
            segmentDistance: 0.8,
            legLength: 0.6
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
        this.renderer.setSize(window.innerWidth - 320, window.innerHeight - 24);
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
        
        // New particle system controls
        document.getElementById('bound-speed').addEventListener('input', (e) => {
            this.config.boundSpeed = parseFloat(e.target.value);
            document.getElementById('bound-speed-value').textContent = e.target.value;
            if (this.ferret) this.ferret.boundSpeed = this.config.boundSpeed;
        });
        
        document.getElementById('flexibility').addEventListener('input', (e) => {
            this.config.flexibility = parseFloat(e.target.value);
            document.getElementById('flexibility-value').textContent = e.target.value;
            if (this.ferret) this.ferret.flexibility = this.config.flexibility;
        });
        
        document.getElementById('segment-distance').addEventListener('input', (e) => {
            this.config.segmentDistance = parseFloat(e.target.value);
            document.getElementById('segment-distance-value').textContent = e.target.value;
            this.recreateFerret();
        });
        
        document.getElementById('leg-length').addEventListener('input', (e) => {
            this.config.legLength = parseFloat(e.target.value);
            document.getElementById('leg-length-value').textContent = e.target.value;
            this.recreateFerret();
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
        this.setStatus('Creating particle-based ferret...');
        this.ferret = new FerretParticleSystem(this.scene);
        this.ferret.boundSpeed = this.config.boundSpeed;
        this.ferret.flexibility = this.config.flexibility;
        this.setStatus('Ferret created');
        this.updateDebugInfo();
    }
    
    recreateFerret() {
        if (this.ferret) {
            // Remove old ferret
            this.scene.remove(this.ferret.bodyLine);
            this.ferret.legLines.forEach(line => this.scene.remove(line));
            this.scene.remove(this.ferret.head);
            this.scene.remove(this.ferret.tail);
        }
        this.loadFerretSprite();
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
        if (this.ferret) {
            document.getElementById('triangle-count').textContent = this.ferret.particles.length;
            document.getElementById('draw-calls').textContent = '4'; // body + 2 legs + head
            document.getElementById('texture-count').textContent = '0';
            document.getElementById('animation-frame').textContent = Math.floor(this.ferret.boundCycle * 10) % 100;
        }
    }
    
    setStatus(message) {
        document.getElementById('status-text').textContent = message;
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        const delta = this.clock.getDelta();
        
        if (this.ferret) {
            this.ferret.updatePhysics(delta);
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

// Initialize the application
new FerretGraphicsPrototyper();