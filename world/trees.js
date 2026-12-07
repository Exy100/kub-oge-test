import * as THREE from '../vendor/three.module.js';
import { fieldOakGeometry } from './field-oak.js?v=2';
import { catalog } from '../catalog/index.js?v=7';

export function createTreeRenderer(box) {
  const materials = new Map();
  let oak;
  return function renderTree({ objectId, x, z, scale = 1, mirror = false }) {
    const definition = catalog.get(objectId);
    if (definition.type !== 'tree') throw new Error(`Expected tree: ${objectId}`);
    const fieldOak=objectId==='tree.field-oak';
    if (fieldOak && !oak) {
      const geometry=fieldOakGeometry(definition.palette);
      // Keep normal box transforms for physics, chopping and scan markers.
      definition.parts.forEach(([dx,y,dz,w,h,d],i)=>geometry[i].translate(-dx,-y,-dz).scale(1/w,1/h,1/d));
      oak={geometry,material:new THREE.MeshStandardMaterial({vertexColors:true,roughness:1})};
    }
    if (!fieldOak && !materials.has(objectId)) materials.set(objectId, definition.palette
      .map(color => new THREE.MeshStandardMaterial({ color, roughness: 1 })));
    const palette = materials.get(objectId);
    return definition.parts.map(([dx,y,dz,w,h,d,material,collide,name],i) => {
      const mesh = box(x + dx * scale * (mirror ? -1 : 1), y * scale, z + dz * scale,
        w * scale, h * scale, d * scale, fieldOak ? oak.material : palette[material], collide);
      if(fieldOak)mesh.geometry=oak.geometry[i];
      mesh.name = name;
      mesh.userData.objectId = objectId;
      mesh.userData.treeKey = 'tree:' + x + ',' + z;
      return mesh;
    });
  };
}
