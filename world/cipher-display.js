import * as T from '../vendor/three.module.js';

// Three independent optical surfaces share one coordinate system. The lens
// floats above the emitters so its bevel and reflections shift with the camera.
export function createCipherDisplay(load,reflections){
  const backing=load('cipher-display-matrix.webp'),emission=load('cipher-display-emission.webp?v=2');
  for(const map of [backing,emission]){map.colorSpace=T.SRGBColorSpace;map.anisotropy=4}
  const matrix=new T.MeshStandardMaterial({map:backing,roughness:.73,metalness:.10});
  const glass=new T.MeshPhysicalMaterial({color:0xaac4cd,metalness:0,roughness:.16,
    envMap:reflections,envMapIntensity:.95,clearcoat:.85,clearcoatRoughness:.09,
    transparent:true,opacity:.12,depthWrite:false});
  const panel=new T.PlaneGeometry(.655,.218);
  const outline=new T.Shape();
  const corners=[[-.323,-.100],[-.312,-.111],[.312,-.111],[.323,-.100],[.323,.100],[.312,.111],[-.312,.111],[-.323,.100]];
  corners.forEach(([x,y],i)=>i?outline.lineTo(x,y):outline.moveTo(x,y));
  outline.closePath();
  const lens=new T.ExtrudeGeometry(outline,{depth:.003,bevelThickness:.004,bevelSize:.005,bevelSegments:1});
  return head=>{
    function layer(name,geometry,material,z){
      const surface=new T.Mesh(geometry,material);
      surface.name=name;surface.position.z=z;head.add(surface);
    }
    const expression=new T.Vector2();
    const pixels=new T.ShaderMaterial({
      uniforms:{emission:{value:emission},expression:{value:expression}},
      transparent:true,depthWrite:false,toneMapped:false,
      vertexShader:`
        varying vec2 panelUV;
        void main(){
          panelUV=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        }`,
      fragmentShader:`
        uniform sampler2D emission;
        uniform vec2 expression;
        varying vec2 panelUV;
        void main(){
          vec2 sampleUV=panelUV;
          // The status LEDs below the eyes stay anchored to the matrix.
          if(panelUV.y>.25){
            float column=clamp((min(panelUV.x,1.0-panelUV.x)-.103)/.336,0.0,1.0);
            float neutral=.585-.080*column;
            float attack=.62-.18*column;
            float smile=.49+.155*sin(3.14159*column);
            vec2 weight=expression;
            float centre=neutral+(attack-neutral)*weight.x+(smile-neutral)*weight.y;
            float aperture=1.0-.72*weight.x-.76*weight.y;
            sampleUV.y=clamp(neutral+(panelUV.y-centre)/aperture,.251,1.0);
          }
          gl_FragColor=texture2D(emission,sampleUV);
          // The phosphor silhouette moves across a fixed grid of display cells.
          // Fade their dividers below pixel resolution to avoid moiré at a distance.
          vec2 cells=panelUV*vec2(80.0,28.0);
          vec2 footprint=max(fwidth(cells),vec2(.001));
          vec2 dist=abs(fract(cells+.5)-.5);
          vec2 lines=(1.0-smoothstep(vec2(0.0),vec2(.08)+.5*footprint,dist))
                     *(1.0-smoothstep(vec2(.22),vec2(.7),footprint));
          if(panelUV.y>.25)gl_FragColor.rgb*=1.0-.34*max(lines.x,lines.y);
          #include <colorspace_fragment>
        }`
    });
    layer('cipher-display-matrix',panel,matrix,.346);
    layer('cipher-display-emitters',panel,pixels,.351);
    layer('cipher-display-glass',lens,glass,.363);
    return (focus,smile)=>expression.set(focus,smile*(1-focus));
  };
}
