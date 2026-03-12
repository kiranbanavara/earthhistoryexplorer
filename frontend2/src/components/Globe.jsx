import { useRef, useMemo, useCallback, useState, useEffect } from 'react';
import { Canvas, useFrame, useThree, useLoader } from '@react-three/fiber';
import { OrbitControls, Stars, Html } from '@react-three/drei';
import * as THREE from 'three';
import useStore from '../store';

/* ---------- helpers ---------- */
function latLonFromPoint(point) {
    const lat = (Math.asin(point.y / point.length()) * 180) / Math.PI;
    const lon = (Math.atan2(-point.z, point.x) * 180) / Math.PI;
    return { lat: parseFloat(lat.toFixed(2)), lon: parseFloat(lon.toFixed(2)) };
}

function pointFromLatLon(lat, lon, radius = 2.01) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180);
    return new THREE.Vector3(
        -radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta)
    );
}

/* ---------- Earth sphere ---------- */
function Earth({ onLocationSelect }) {
    const meshRef = useRef();
    const isRotating = useStore((s) => s.isRotating);

    // Create earth texture procedurally
    const earthTexture = useMemo(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 2048;
        canvas.height = 1024;
        const ctx = canvas.getContext('2d');

        // Ocean gradient
        const oceanGrad = ctx.createLinearGradient(0, 0, 0, 1024);
        oceanGrad.addColorStop(0, '#1a3a5c');
        oceanGrad.addColorStop(0.3, '#1e4d7b');
        oceanGrad.addColorStop(0.5, '#1565a0');
        oceanGrad.addColorStop(0.7, '#1e4d7b');
        oceanGrad.addColorStop(1, '#1a3a5c');
        ctx.fillStyle = oceanGrad;
        ctx.fillRect(0, 0, 2048, 1024);

        // Simplified continent shapes (approximate)
        ctx.fillStyle = '#2d5a27';
        const continents = [
            // North America
            { x: 300, y: 200, w: 350, h: 250, rx: 80 },
            // South America
            { x: 450, y: 500, w: 150, h: 300, rx: 50 },
            // Europe
            { x: 950, y: 200, w: 200, h: 150, rx: 40 },
            // Africa
            { x: 950, y: 370, w: 220, h: 320, rx: 60 },
            // Asia
            { x: 1100, y: 150, w: 500, h: 300, rx: 80 },
            // Australia
            { x: 1500, y: 580, w: 180, h: 130, rx: 40 },
            // Antarctica
            { x: 200, y: 900, w: 1600, h: 100, rx: 30 },
            // Greenland
            { x: 580, y: 100, w: 100, h: 80, rx: 30 },
        ];

        continents.forEach(c => {
            ctx.beginPath();
            // Add some organic edges
            const colors = ['#2d5a27', '#3a6b35', '#4a7c42', '#2d5a27', '#35623a'];
            ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
            ctx.ellipse(c.x + c.w / 2, c.y + c.h / 2, c.w / 2, c.h / 2, 0, 0, Math.PI * 2);
            ctx.fill();

            // Mountains / terrain variation
            for (let i = 0; i < 5; i++) {
                ctx.beginPath();
                ctx.fillStyle = `rgba(${60 + Math.random() * 40}, ${80 + Math.random() * 40}, ${40 + Math.random() * 30}, 0.4)`;
                const ox = c.x + Math.random() * c.w;
                const oy = c.y + Math.random() * c.h;
                ctx.ellipse(ox, oy, c.w * 0.2, c.h * 0.15, Math.random() * Math.PI, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        // Add subtle grid lines
        ctx.strokeStyle = 'rgba(100, 180, 255, 0.05)';
        ctx.lineWidth = 0.5;
        for (let i = 0; i < 1024; i += 64) {
            ctx.beginPath();
            ctx.moveTo(0, i);
            ctx.lineTo(2048, i);
            ctx.stroke();
        }
        for (let i = 0; i < 2048; i += 64) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, 1024);
            ctx.stroke();
        }

        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        return texture;
    }, []);

    // Atmosphere shader
    const atmosphereMaterial = useMemo(() => {
        return new THREE.ShaderMaterial({
            vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
            fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.65 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.0);
          gl_FragColor = vec4(0.3, 0.6, 1.0, 1.0) * intensity * 1.5;
        }
      `,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            transparent: true,
        });
    }, []);

    useFrame((_, delta) => {
        if (meshRef.current && isRotating) {
            meshRef.current.rotation.y += delta * 0.1;
        }
    });

    const handleClick = useCallback((e) => {
        e.stopPropagation();
        const point = e.point;
        if (!point) return;
        // Transform the clicked point from local to world, then to lat/lon
        const localPoint = meshRef.current.worldToLocal(point.clone());
        const loc = latLonFromPoint(localPoint);
        onLocationSelect(loc);
    }, [onLocationSelect]);

    return (
        <group>
            {/* Earth */}
            <mesh ref={meshRef} onClick={handleClick}>
                <sphereGeometry args={[2, 64, 64]} />
                <meshPhongMaterial
                    map={earthTexture}
                    specular={new THREE.Color(0x222233)}
                    shininess={25}
                />
            </mesh>
            {/* Atmosphere glow */}
            <mesh>
                <sphereGeometry args={[2.15, 64, 64]} />
                <primitive object={atmosphereMaterial} attach="material" />
            </mesh>
        </group>
    );
}

/* ---------- Location marker ---------- */
function LocationMarker() {
    const selectedLocation = useStore((s) => s.selectedLocation);
    const markerRef = useRef();
    const [pulse, setPulse] = useState(0);

    useFrame((_, delta) => {
        setPulse(p => (p + delta * 3) % (Math.PI * 2));
        if (markerRef.current) {
            const scale = 1 + Math.sin(pulse) * 0.3;
            markerRef.current.scale.setScalar(scale);
        }
    });

    if (!selectedLocation) return null;

    const pos = pointFromLatLon(selectedLocation.lat, selectedLocation.lon, 2.02);

    return (
        <group position={pos}>
            <mesh ref={markerRef}>
                <sphereGeometry args={[0.04, 16, 16]} />
                <meshBasicMaterial color="#ff4444" />
            </mesh>
            {/* Glow ring */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.05, 0.08, 32]} />
                <meshBasicMaterial
                    color="#ff6666"
                    transparent
                    opacity={0.5 + Math.sin(pulse) * 0.3}
                    side={THREE.DoubleSide}
                />
            </mesh>
            {/* Label */}
            <Html distanceFactor={8} position={[0, 0.12, 0]}>
                <div className="location-label">
                    {selectedLocation.lat.toFixed(1)}°, {selectedLocation.lon.toFixed(1)}°
                </div>
            </Html>
        </group>
    );
}

/* ---------- Scene wrapper ---------- */
function Scene() {
    const setSelectedLocation = useStore((s) => s.setSelectedLocation);
    const setIsRotating = useStore((s) => s.setIsRotating);

    const handleLocationSelect = useCallback((loc) => {
        setIsRotating(false);
        setSelectedLocation(loc);
    }, [setSelectedLocation, setIsRotating]);

    return (
        <>
            <ambientLight intensity={0.3} />
            <directionalLight position={[5, 3, 5]} intensity={1.2} />
            <pointLight position={[-5, -3, -5]} intensity={0.3} color="#4488ff" />
            <Stars
                radius={100}
                depth={50}
                count={3000}
                factor={4}
                saturation={0.2}
                fade
                speed={0.5}
            />
            <Earth onLocationSelect={handleLocationSelect} />
            <LocationMarker />
            <OrbitControls
                enablePan={false}
                minDistance={3}
                maxDistance={12}
                enableDamping
                dampingFactor={0.05}
                rotateSpeed={0.5}
            />
        </>
    );
}

/* ---------- Main Globe component ---------- */
export default function Globe() {
    return (
        <div className="globe-container" id="globe-container">
            <Canvas
                camera={{ position: [0, 0, 5], fov: 50 }}
                gl={{ antialias: true, alpha: true }}
                style={{ background: 'transparent' }}
            >
                <Scene />
            </Canvas>
        </div>
    );
}
