// On devices without WebGL, project the same Three.js scene onto a 2D canvas.
// A per-pixel depth buffer keeps components and openings in front/back order.
// This small renderer covers the indexed triangles, strokes, skins and lights
// in ProtoDrone. It approximates the highlights and omits cast shadows.
const toSRGB=Uint8Array.from({length:4097},(_,i)=>{
  const u=i/4096;
  return Math.round(255*(u<=.0031308?12.92*u:1.055*u**(1/2.4)-.055));
});
const srgb=x=>toSRGB[Math.min(4096,Math.max(0,Math.round(x*4096)))];
const stride=8; // projected x, y, depth, red, green, blue, u, v

export function softwarePreview(T,canvas,alpha){
  const ctx=canvas.getContext('2d',{alpha});
  if(!ctx)throw Error('No canvas renderer available');
  const textures=new WeakMap(),normal=new T.Vector3(),point=new T.Vector4();
  const clip=new T.Matrix4(),mvp=new T.Matrix4(),normals=new T.Matrix3(),eye=new T.Vector3();
  let image,depth,packed,w,h,vertices=new Float32Array(0);

  function setSize(width,height){
    w=canvas.width=width;h=canvas.height=height;
    image=ctx.createImageData(w,h);
    packed=new Uint32Array(image.data.buffer);
    depth=new Float32Array(w*h);
  }
  function pixels(map){
    if(map?.isDataTexture&&map.image?.data)return map.image;
    if(!map?.image?.getContext)return null;
    if(!textures.has(map)){
      const c=map.image;
      textures.set(map,c.getContext('2d').getImageData(0,0,c.width,c.height));
    }
    return textures.get(map);
  }

  function triangle(a,b,c,mat,tex){
    const v=vertices;
    const ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1];
    const ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay,det=ux*vy-uy*vx;
    if(Math.abs(det)<.001||!Number.isFinite(det))return;
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),x1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)-.5));
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),y1=Math.min(h-1,Math.floor(Math.max(ay,by,cy)-.5));
    if(x0>x1||y0>y1)return;
    const dx=vy/det,dy=-vx/det,ex=-uy/det,ey=ux/det;
    const bias=mat.polygonOffset?-1e-7:0,data=image.data;
    const opacity=mat.transparent?mat.opacity:1;
    for(let y=y0;y<=y1;y++){
      let s=(x0+.5-ax)*dx+(y+.5-ay)*dy,t=(x0+.5-ax)*ex+(y+.5-ay)*ey;
      let k=y*w+x0;
      for(let x=x0;x<=x1;x++,s+=dx,t+=ex,k++){
        const r=1-s-t;
        if(s<-.00001||t<-.00001||r<-.00001)continue;
        const z=r*v[a+2]+s*v[b+2]+t*v[c+2]+bias;
        if(z>depth[k]||z>0||z< -2)continue;
        depth[k]=z;
        let red=r*v[a+3]+s*v[b+3]+t*v[c+3];
        let green=r*v[a+4]+s*v[b+4]+t*v[c+4];
        let blue=r*v[a+5]+s*v[b+5]+t*v[c+5];
        if(tex){
          const U=r*v[a+6]+s*v[b+6]+t*v[c+6],V=r*v[a+7]+s*v[b+7]+t*v[c+7];
          const u=mat.map.wrapS===T.RepeatWrapping?U-Math.floor(U):Math.min(1,Math.max(0,U));
          const v0=mat.map.wrapT===T.RepeatWrapping?V-Math.floor(V):Math.min(1,Math.max(0,V));
          const offset=4*(Math.round(u*(tex.width-1))+tex.width*Math.round((mat.map.flipY?1-v0:v0)*(tex.height-1)));
          red*=tex.data[offset]/255;green*=tex.data[offset+1]/255;blue*=tex.data[offset+2]/255;
        }
        const p=4*k;
        data[p]=red*opacity+data[p]*(1-opacity);
        data[p+1]=green*opacity+data[p+1]*(1-opacity);
        data[p+2]=blue*opacity+data[p+2]*(1-opacity);
        data[p+3]=255;
      }
    }
  }

  function mesh(m,lights){
    const mat=m.material,g=m.geometry,{position:pos,normal:n,uv}=g.attributes;
    const tex=uv&&pixels(mat.map);
    if(vertices.length<pos.count*stride)vertices=new Float32Array(pos.count*stride);
    const v=vertices,color=mat.color,glow=mat.emissiveIntensity||0;
    const metal=mat.metalness||0,rough=mat.roughness??.5;
    const power=10+150*(1-rough)**2;
    mvp.multiplyMatrices(clip,m.matrixWorld);
    normals.getNormalMatrix(m.matrixWorld);
    for(let i=0;i<pos.count;i++){
      const j=i*stride;
      point.set(pos.getX(i),pos.getY(i),pos.getZ(i),1).applyMatrix4(mvp);
      v[j]=point.w>0?(point.x/point.w+1)*w*.5:NaN;
      v[j+1]=(1-point.y/point.w)*h*.5;
      // Keep precision near the far end of a perspective projection.
      v[j+2]=point.z/point.w-1;
      if(tex){v[j+6]=uv.getX(i);v[j+7]=uv.getY(i)}
      normal.fromBufferAttribute(n,i).applyNormalMatrix(normals);
      if(normal.dot(eye)<0)normal.negate();
      let diffuse=.27+.13*normal.y,spec=0;
      for(const light of lights){
        const dot=normal.dot(light.direction);
        if(dot<=0)continue;
        diffuse+=light.weight*dot;
        const shine=Math.max(0,normal.dot(light.half));
        spec+=light.weight*dot*shine**power;
      }
      diffuse*=1-metal*.55;
      spec*=(.15+metal*.65)*(1-rough*.5);
      v[j+3]=srgb(color.r*diffuse+spec*.83+(mat.emissive?.r||0)*glow);
      v[j+4]=srgb(color.g*diffuse+spec*.91+(mat.emissive?.g||0)*glow);
      v[j+5]=srgb(color.b*diffuse*1.07+spec+(mat.emissive?.b||0)*glow);
      if(mat.vertexColors&&g.attributes.color){const rgb=g.attributes.color;v[j+3]=srgb(rgb.getX(i));v[j+4]=srgb(rgb.getY(i));v[j+5]=srgb(rgb.getZ(i))}
    }
    const index=g.index?.array;
    for(let i=0;i<(index?.length??pos.count);i+=3){
      if(index)triangle(index[i]*stride,index[i+1]*stride,index[i+2]*stride,mat,tex);
      else triangle(i*stride,(i+1)*stride,(i+2)*stride,mat,tex);
    }
  }

  function stroke(m){
    const g=m.geometry,pos=g.attributes.position,ix=g.index?.array;
    mvp.multiplyMatrices(clip,m.matrixWorld);
    ctx.strokeStyle='#'+m.material.color.getHexString();
    ctx.globalAlpha=m.material.opacity;
    ctx.lineWidth=1.45;ctx.beginPath();
    let start=true;
    for(let i=0;i<(ix?.length??pos.count);i++){
      const j=ix?ix[i]:i;
      point.set(pos.getX(j),pos.getY(j),pos.getZ(j),1).applyMatrix4(mvp);
      if(point.w<=0){start=true;continue}
      const x=(point.x/point.w+1)*w*.5,y=(1-point.y/point.w)*h*.5;
      if(start||(m.isLineSegments&&i%2===0))ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
      start=false;
    }
    ctx.stroke();
  }
  function render(scene,camera){
    if(!image)setSize(canvas.width,canvas.height);
    scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    camera.getWorldDirection(eye).negate();
    const lights=[],lines=[],surfaces=[];
    scene.traverseVisible(m=>{
      if(m.isDirectionalLight){
        const direction=m.position.clone().normalize();
        lights.push({direction,half:direction.clone().add(eye).normalize(),weight:m.intensity/Math.PI});
      }
      if(m.isLine)lines.push(m);
      if(m.isMesh&&m.material.visible&&m.geometry.attributes.normal)surfaces.push(m);
    });
    const bg=scene.background?.getHex()||0;
    packed.fill(alpha?0:(0xff000000|((bg&255)<<16)|(bg&0xff00)|(bg>>16)));
    depth.fill(Infinity);
    for(const m of surfaces)mesh(m,lights);
    ctx.putImageData(image,0,0);
    for(const m of lines)stroke(m);
    ctx.globalAlpha=1;
  }
  return {render,setSize,getSize:out=>out.set(w,h)};
}
