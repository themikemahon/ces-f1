import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';

const F1Car = () => {
  const mountRef = useRef(null);

  useEffect(() => {
    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a1a);
    
    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    camera.position.set(5, 3, 8);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    mountRef.current.appendChild(renderer.domElement);

    // Lighting - important for making the car look dimensional
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 10, 5);
    directionalLight.castShadow = true;
    scene.add(directionalLight);

    const spotLight = new THREE.SpotLight(0xffffff, 0.5);
    spotLight.position.set(-10, 10, -10);
    scene.add(spotLight);

    // Create F1 Car Group - everything will be added to this
    const carGroup = new THREE.Group();

    // McLaren-inspired color scheme
    const mclarenOrange = new THREE.MeshStandardMaterial({ 
      color: 0xff8000, 
      metalness: 0.7, 
      roughness: 0.3 
    });
    const carbonFiber = new THREE.MeshStandardMaterial({ 
      color: 0x1a1a1a, 
      metalness: 0.9, 
      roughness: 0.2 
    });
    const rubberBlack = new THREE.MeshStandardMaterial({ 
      color: 0x0a0a0a, 
      metalness: 0.1, 
      roughness: 0.9 
    });

    // Main chassis (the body of the car)
    const chassisGeometry = new THREE.BoxGeometry(1.5, 0.4, 4);
    const chassis = new THREE.Mesh(chassisGeometry, mclarenOrange);
    chassis.position.set(0, 0.5, 0);
    chassis.castShadow = true;
    carGroup.add(chassis);

    // Nose cone (front pointed section)
    const noseGeometry = new THREE.ConeGeometry(0.3, 1.5, 4);
    const nose = new THREE.Mesh(noseGeometry, mclarenOrange);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.5, 2.75);
    nose.castShadow = true;
    carGroup.add(nose);

    // Front wing (creates downforce)
    const frontWingGeometry = new THREE.BoxGeometry(2.2, 0.05, 0.4);
    const frontWing = new THREE.Mesh(frontWingGeometry, carbonFiber);
    frontWing.position.set(0, 0.2, 3);
    carGroup.add(frontWing);

    // Cockpit halo (safety structure)
    const haloGeometry = new THREE.TorusGeometry(0.5, 0.08, 16, 32, Math.PI);
    const halo = new THREE.Mesh(haloGeometry, new THREE.MeshStandardMaterial({ 
      color: 0xcccccc, 
      metalness: 1, 
      roughness: 0.1 
    }));
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.9, 0.5);
    carGroup.add(halo);

    // Cockpit (where driver sits)
    const cockpitGeometry = new THREE.BoxGeometry(0.8, 0.3, 1.5);
    const cockpit = new THREE.Mesh(cockpitGeometry, carbonFiber);
    cockpit.position.set(0, 0.75, 0.5);
    carGroup.add(cockpit);

    // Rear wing (main downforce generator)
    const rearWingMainGeometry = new THREE.BoxGeometry(2, 0.05, 0.6);
    const rearWingMain = new THREE.Mesh(rearWingMainGeometry, carbonFiber);
    rearWingMain.position.set(0, 1.2, -2.2);
    carGroup.add(rearWingMain);

    // Rear wing top element
    const rearWingTopGeometry = new THREE.BoxGeometry(2, 0.05, 0.4);
    const rearWingTop = new THREE.Mesh(rearWingTopGeometry, carbonFiber);
    rearWingTop.position.set(0, 1.5, -2.3);
    carGroup.add(rearWingTop);

    // Wing supports
    const wingSupports = [
      { x: -0.8, z: -2.2 },
      { x: 0.8, z: -2.2 }
    ];
    wingSupports.forEach(pos => {
      const supportGeometry = new THREE.CylinderGeometry(0.05, 0.05, 0.8);
      const support = new THREE.Mesh(supportGeometry, carbonFiber);
      support.position.set(pos.x, 1, pos.z);
      carGroup.add(support);
    });

    // Engine cover (rear section)
    const engineCoverGeometry = new THREE.BoxGeometry(1, 0.6, 1.5);
    const engineCover = new THREE.Mesh(engineCoverGeometry, mclarenOrange);
    engineCover.position.set(0, 0.7, -1.2);
    carGroup.add(engineCover);

    // Sidepods (aerodynamic channels on sides)
    [-1, 1].forEach(side => {
      const sidepodGeometry = new THREE.BoxGeometry(0.4, 0.3, 2);
      const sidepod = new THREE.Mesh(sidepodGeometry, mclarenOrange);
      sidepod.position.set(side * 0.9, 0.4, 0);
      carGroup.add(sidepod);
    });

    // Wheels (the most recognizable F1 feature)
    const wheelPositions = [
      { x: -0.8, z: 1.8 },   // Front left
      { x: 0.8, z: 1.8 },    // Front right
      { x: -0.85, z: -1.5 }, // Rear left
      { x: 0.85, z: -1.5 }   // Rear right
    ];

    wheelPositions.forEach((pos, index) => {
      // Tire
      const tireGeometry = new THREE.CylinderGeometry(0.35, 0.35, 0.3, 32);
      const tire = new THREE.Mesh(tireGeometry, rubberBlack);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(pos.x, 0.35, pos.z);
      tire.castShadow = true;
      carGroup.add(tire);

      // Rim (wheel center)
      const rimGeometry = new THREE.CylinderGeometry(0.25, 0.25, 0.32, 32);
      const rim = new THREE.Mesh(rimGeometry, new THREE.MeshStandardMaterial({ 
        color: 0xaaaaaa, 
        metalness: 1, 
        roughness: 0.2 
      }));
      rim.rotation.z = Math.PI / 2;
      rim.position.set(pos.x, 0.35, pos.z);
      carGroup.add(rim);
    });

    // Add diffuser (underside aerodynamics at rear)
    const diffuserGeometry = new THREE.BoxGeometry(1.2, 0.1, 0.8);
    const diffuser = new THREE.Mesh(diffuserGeometry, carbonFiber);
    diffuser.position.set(0, 0.15, -2);
    carGroup.add(diffuser);

    scene.add(carGroup);

    // Ground plane for shadow
    const groundGeometry = new THREE.PlaneGeometry(20, 20);
    const groundMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x333333, 
      roughness: 0.8 
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Animation variables
    let mouseX = 0;
    let mouseY = 0;
    let targetRotationY = 0;
    let targetRotationX = 0;

    // Mouse/touch interaction for kiosk
    const handleMouseMove = (event) => {
      mouseX = (event.clientX / window.innerWidth) * 2 - 1;
      mouseY = -(event.clientY / window.innerHeight) * 2 + 1;
      targetRotationY = mouseX * 0.5;
      targetRotationX = mouseY * 0.2;
    };

    document.addEventListener('mousemove', handleMouseMove);

    // Animation loop
    const animate = () => {
      requestAnimationFrame(animate);

      // Smooth rotation based on mouse position
      carGroup.rotation.y += (targetRotationY - carGroup.rotation.y) * 0.05;
      carGroup.rotation.x += (targetRotationX - carGroup.rotation.x) * 0.05;

      // Subtle auto-rotation when not interacting
      if (Math.abs(mouseX) < 0.01 && Math.abs(mouseY) < 0.01) {
        carGroup.rotation.y += 0.003;
      }

      renderer.render(scene, camera);
    };

    animate();

    // Handle window resize
    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('resize', handleResize);

    // Cleanup
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      mountRef.current?.removeChild(renderer.domElement);
      renderer.dispose();
    };
  }, []);

  return (
    <div 
      ref={mountRef} 
      style={{ 
        width: '100%', 
        height: '100vh', 
        overflow: 'hidden',
        cursor: 'grab'
      }} 
    />
  );
};

export default F1Car;