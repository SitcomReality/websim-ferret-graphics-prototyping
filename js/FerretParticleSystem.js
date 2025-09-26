import * as THREE from 'three';

export class FerretParticleSystem {
    constructor(scene, opts = {}) {
        this.scene = scene;
        this.particles = [];
        this.constraints = [];
        this.legs = [];
        this.bodySegments = 4;
        this.segmentDistance = opts.segmentDistance ?? 0.8;
        this.legLength = opts.legLength ?? 0.6;
        this.boundCycle = 0;
        this.forwardSpeed = opts.forwardSpeed ?? 2.0;
        this.flexibility = opts.flexibility ?? 0.1;
        this.damping = 0.95;
        this.groundY = opts.groundY ?? 0;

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
        // create a container group so the whole ferret can be moved as a single world object
        this.group = new THREE.Group();
        this.createVisuals();
        this.group.add(this.bodyLine);
        this.legLines.forEach(l => this.group.add(l));
        this.group.add(this.head);
        this.group.add(this.tail);
        this.scene.add(this.group);
    }

    createParticles() {
        // Create body particles (invisible nodes)
        for (let i = 0; i < this.bodySegments; i++) {
            const baseY = this.groundY + this.legLength * 0.25;
            const particle = {
                position: new THREE.Vector3(i * this.segmentDistance, baseY, 0),
                oldPosition: new THREE.Vector3(i * this.segmentDistance, baseY, 0),
                velocity: new THREE.Vector3(0, 0, 0),
                pinned: false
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
                foot: new THREE.Vector3(0.5, this.groundY, 0),
                targetFoot: new THREE.Vector3(0.5, this.groundY, 0),
                knee: new THREE.Vector3(0.3, -this.legLength * 0.5, 0),
                cycle: 0,
                planted: true,
                stepT: 0
            },
            {
                bodyIndex: backLegIndex,
                foot: new THREE.Vector3(2.5, this.groundY, 0),
                targetFoot: new THREE.Vector3(2.5, this.groundY, 0),
                knee: new THREE.Vector3(2.3, -this.legLength * 0.5, 0),
                cycle: Math.PI,
                planted: true,
                stepT: 0
            }
        ];
    }

    createVisuals() {
        // Create line geometry for body (geometry uses local positions relative to particles)
        const bodyPoints = this.particles.map(p => p.position.clone());
        this.bodyGeometry = new THREE.BufferGeometry().setFromPoints(bodyPoints);
        this.bodyLine = new THREE.Line(this.bodyGeometry, this.bodyMaterial);
 
        // Create leg lines
        this.legLines = [];
        this.legs.forEach(() => {
            const legGeometry = new THREE.BufferGeometry();
            const legLine = new THREE.Line(legGeometry, this.legMaterial);
            this.legLines.push(legLine);
        });
 
        // Add head circle
        const headGeometry = new THREE.CircleGeometry(0.2, 8);
        const headMaterial = new THREE.MeshBasicMaterial({ color: 0x8B4513 });
        this.head = new THREE.Mesh(headGeometry, headMaterial);
        // tail
        const tailGeometry = new THREE.BufferGeometry();
        this.tailMaterial = new THREE.LineBasicMaterial({ color: 0x654321, linewidth: 3 });
        this.tail = new THREE.Line(tailGeometry, this.tailMaterial);
        // visuals will be added into this.group by init()
    }

    updatePhysics(deltaTime) {
        // Update bounding cycle
        this.boundCycle += deltaTime * this.forwardSpeed;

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

        // Propel forward
        const forwardForce = this.forwardSpeed * deltaTime * 0.2;
        this.particles[0].position.x += forwardForce;

        // Leg stepping with ground contact
        const stepDuration = 0.18;
        const stepForward = this.segmentDistance * 1.2;
        const stepTriggerBack = this.segmentDistance * 0.6;
        this.legs.forEach((leg, idx) => {
            const bodyPos = this.particles[leg.bodyIndex].position;
            if (leg.planted) {
                // keep foot on ground
                leg.foot.y = this.groundY;
                // trigger step when body passes foot by threshold
                if ((bodyPos.x - leg.foot.x) > stepTriggerBack) {
                    leg.planted = false; leg.stepT = 0;
                    leg.swingStartX = leg.foot.x;
                    leg.swingEndX = bodyPos.x + stepForward;
                }
            } else {
                leg.stepT = Math.min(1, leg.stepT + deltaTime / (stepDuration / (this.forwardSpeed / 2.0)));
                const t = leg.stepT;
                const x = THREE.MathUtils.lerp(leg.swingStartX, leg.swingEndX, t);
                const arc = Math.sin(Math.PI * t) * (this.legLength * 0.3);
                leg.foot.set(x, this.groundY + arc, 0);
                if (leg.stepT >= 1) { leg.planted = true; leg.foot.y = this.groundY; }
            }
            leg.targetFoot.copy(leg.foot);
        });

        // Apply constraints multiple times for stability
        for (let iter = 0; iter < 3; iter++) {
            this.satisfyConstraints();
            this.satisfyLegIK();
        }

        // Update head position to follow first particle
        if (this.particles.length > 0) {
            this.head.position.copy(this.particles[0].position);

            // Add subtle bounding motion to whole body based on leg state
            let avgStepT = 0;
            this.legs.forEach(leg => {
                if (!leg.planted) {
                    avgStepT += Math.sin(leg.stepT * Math.PI);
                }
            });
            avgStepT /= this.legs.length;

            const boundOffset = avgStepT * 0.15; // Vertical motion based on stepping arc
            this.particles.forEach((particle, index) => {
                if (!particle.pinned) {
                    particle.position.y += boundOffset * (1 - index / this.particles.length);
                }
            });
            // Prevent body from sinking below a small clearance
            const minBodyY = this.groundY + this.legLength * 0.2;
            this.particles.forEach(p => { if (p.position.y < minBodyY) p.position.y = minBodyY; });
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
        // ensure head follows first particle (head is in group so use local coordinates)
        if (this.particles.length > 0) {
            this.head.position.copy(this.particles[0].position);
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