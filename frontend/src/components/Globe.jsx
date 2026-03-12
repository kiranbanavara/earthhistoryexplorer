import { useRef, useMemo, useCallback, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars, Html, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import useStore from '../store';

/* ---------- helpers ---------- */
function latLonFromUV(uv) {
    // uv.y maps 0 to 1 from South Pole (-90) to North Pole (90)
    const lat = (uv.y - 0.5) * 180;
    
    // uv.x maps 0 to 1 around the equator. 
    // The specific NASA texture used is offset by approximately 5.8 degrees compared
    // to the Three.js default UV mapping coordinate system based on visual calibration.
    let lon = (uv.x - 0.5) * 360 - 5.8;
    
    // Normalize longitude to be between -180 and +180
    if (lon < -180) lon += 360;
    if (lon > 180) lon -= 360;
    
    return { lat: parseFloat(lat.toFixed(2)), lon: parseFloat(lon.toFixed(2)) };
}

function pointFromLatLon(lat, lon, radius = 2.01) {
    // Reverse the logic of latLonFromUV to get back to UV coordinates
    const uvY = (lat / 180) + 0.5;
    
    // We added 5.8 in latLonFromUV reverse, so:
    // lon = (uv.x - 0.5) * 360 - 5.8  =>  uv.x = (lon + 5.8) / 360 + 0.5
    const uvX = (lon + 5.8) / 360 + 0.5;

    // Convert UV back to Spherical/Vector3 (standard unshifted sphere logic)
    // phi is angle from top (Y axis) downwards
    const phi = (1 - uvY) * Math.PI;
    
    // Reverse the mirroring. If rawU = 0.5 + atan2(z, x) / 2PI,
    // we want atan2(z, x) to equal (uvX - 0.5) * 2PI.
    // If we use x = radius * sin(phi) * cos(theta) and z = radius * sin(phi) * sin(theta)
    // then atan2(z, x) = theta.
    const theta = (uvX - 0.5) * 2 * Math.PI;

    // Standard spherical to cartesian conversion for ThreeJs geometry
    return new THREE.Vector3(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta)
    );
}

/* ---------- Earth sphere ---------- */
function Earth({ onLocationSelect }) {
    const meshRef = useRef();
    const isRotating = useStore((s) => s.isRotating);

    // Load 8K Earth textures
    const [earthMap, normalMap] = useTexture([
        '/8k_earth_daymap.jpg',
        '/8k_earth_normal_map.jpg',
    ]);

    // Atmosphere shader — creates the blue glow around the globe
    const atmosphereMaterial = useMemo(() => {
        return new THREE.ShaderMaterial({
            vertexShader: `
        varying vec3 vNormal;
        varying vec3 vPosition;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
            fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vPosition;
        void main() {
          float intensity = pow(0.7 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.5);
          vec3 atmosphereColor = vec3(0.3, 0.6, 1.0);
          gl_FragColor = vec4(atmosphereColor, 1.0) * intensity * 1.2;
        }
      `,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            transparent: true,
        });
    }, []);

    useFrame((_, delta) => {
        if (meshRef.current && isRotating) {
            meshRef.current.rotation.y += delta * 0.08;
        }
    });

    const handleClick = useCallback((e) => {
        e.stopPropagation();
        if (!e.uv || !e.point) return;
        
        // 1. Calculate the map geographic coordinates using the UV offset
        const loc = latLonFromUV(e.uv);
        
        // 2. Capture the exact 3D coordinate on the sphere's surface (accounts for rotation)
        const localPoint = meshRef.current.worldToLocal(e.point.clone());
        loc.localPoint = { x: localPoint.x, y: localPoint.y, z: localPoint.z };
        
        onLocationSelect(loc);
    }, [onLocationSelect]);

    return (
        <group>
            {/* Earth */}
            <mesh ref={meshRef} onClick={handleClick}>
                <sphereGeometry args={[2, 128, 128]} />
                <meshPhongMaterial
                    map={earthMap}
                    normalMap={normalMap}
                    normalScale={new THREE.Vector2(0.05, 0.05)}
                    specular={new THREE.Color(0x333344)}
                    shininess={15}
                />
                <LocationMarker />
            </mesh>
            {/* Atmosphere glow */}
            <mesh>
                <sphereGeometry args={[2.12, 64, 64]} />
                <primitive object={atmosphereMaterial} attach="material" />
            </mesh>
        </group>
    );
}

/* ---------- Location marker ---------- */
function LocationMarker() {
    const selectedLocation = useStore((s) => s.selectedLocation);
    const markerRef = useRef();
    const ringRef = useRef();
    const [pulse, setPulse] = useState(0);

    useFrame((_, delta) => {
        setPulse(p => (p + delta * 3) % (Math.PI * 2));
        if (markerRef.current) {
            const scale = 1 + Math.sin(pulse) * 0.3;
            markerRef.current.scale.setScalar(scale);
        }
    });

    if (!selectedLocation || !selectedLocation.localPoint) return null;

    // Use the exact 3D coordinate from the click intersection, pushed slightly out
    const lp = selectedLocation.localPoint;
    const v = new THREE.Vector3(lp.x, lp.y, lp.z).normalize().multiplyScalar(2.02);

    return (
        <group position={v}>
            {/* Main marker dot */}
            <mesh ref={markerRef}>
                <sphereGeometry args={[0.035, 16, 16]} />
                <meshBasicMaterial color="#ff3333" />
            </mesh>
            {/* Outer glow ring */}
            <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.05, 0.075, 32]} />
                <meshBasicMaterial
                    color="#ff5555"
                    transparent
                    opacity={0.5 + Math.sin(pulse) * 0.3}
                    side={THREE.DoubleSide}
                />
            </mesh>
            {/* Inner glow */}
            <mesh>
                <sphereGeometry args={[0.06, 16, 16]} />
                <meshBasicMaterial
                    color="#ff3333"
                    transparent
                    opacity={0.15 + Math.sin(pulse) * 0.1}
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
    const fetchHistory = useStore((s) => s.fetchHistory);

    const handleLocationSelect = useCallback((loc) => {
        setIsRotating(false);
        setSelectedLocation(loc);
        fetchHistory();
    }, [setSelectedLocation, setIsRotating, fetchHistory]);

    return (
        <>
            <ambientLight intensity={0.25} />
            <directionalLight position={[5, 3, 5]} intensity={1.4} />
            <pointLight position={[-5, -3, -5]} intensity={0.2} color="#4488ff" />
            <Stars
                radius={100}
                depth={50}
                count={4000}
                factor={4}
                saturation={0.1}
                fade
                speed={0.3}
            />
            <Earth onLocationSelect={handleLocationSelect} />
            <OrbitControls
                enablePan={false}
                minDistance={2.2}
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
