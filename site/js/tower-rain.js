// 五楼近处是檐口断续滴下的水，远处是院子里的斜雨。两端共享一个绘制批次。
export function galleryRain(THREE, floor, gallery, y) {
  const coords = [], drops = [];
  // 雨滴出场的位置只取决于建筑，切换房号也能逐帧对照。
  let seed = 751;
  const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function add(x, z, speed, size, brightness, drift) {
    const phase = next();
    for (const end of [0, 1]) {
      coords.push(x, phase, z);
      drops.push(speed, size, brightness, end + drift);
    }
  }
  for (let i = 0; i < 1250; i++) {
    const x = gallery.west - 3 + next() * 25;
    const depth = next() ** 1.6;
    add(x, gallery.z + 1.22 + depth * 9.9, 6 + next() * 4,
      .095 + next() * .19, (.08 + next() * .19) * (1 - depth * .64), .06 + next() * .06);
  }
  for (let i = 0; i <= 18; i++) {
    const x = gallery.west + i * .97 + next() * .18;
    for (let j = 0; j < 4; j++)
      add(x + next() * .04, gallery.z + .96, 3.6 + next(), .045 + next() * .10, .2 + next() * .2, .012);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
  geo.setAttribute('drop', new THREE.Float32BufferAttribute(drops, 4));
  const time = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time },
    vertexShader: `
      uniform float time;
      attribute vec4 drop;
      varying float alpha;
      void main() {
        float nearEdge = 1. - step(7.,position.z);
        float height = mix(8.,3.2,nearEdge);
        float along = fract(position.y + time * drop.x / height);
        float endpoint = floor(drop.w);
        float fall = along * height + endpoint * drop.y;
        vec3 p = vec3(position.x - fract(drop.w)*fall, mix(5.6,2.74,nearEdge)-fall, position.z);
        vec4 eye = modelViewMatrix * vec4(p,1.);
        alpha = drop.z * mix(.18,1.,endpoint) * (1.-smoothstep(12.,23.,-eye.z));
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying float alpha;
      void main() {
        gl_FragColor = vec4(.32,.5,.64,alpha);
        #include <colorspace_fragment>
      }`
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.name = 'gallery-rain';
  lines.position.y = y;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(-10,1.5,12), 16);
  floor.add(lines);
  return dt => { time.value += dt; };
}
