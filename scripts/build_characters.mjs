// Rebuild the three original skinned, vertex-coloured characters with Node.
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { writeFile } from 'node:fs/promises'

globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}

const tau = Math.PI * 2
function character(kind) {
  const farmer = kind === 'farmer', elder = kind === 'elder'
  const skin = elder ? '#995739' : farmer ? '#aa623f' : '#894a32'
  const hair = elder ? '#a49c8b' : '#281e1a'
  const shirt = farmer ? '#e2e9df' : elder ? '#e0a360' : '#538b92'
  const shade = farmer ? '#b5c5bd' : elder ? '#b57647' : '#37626c'
  const cloth = farmer ? '#b74020' : elder ? '#8d3722' : '#233e54'
  const pants = elder ? '#fff0d4' : farmer ? '#d4d0ba' : '#394a5e'
  const bones = [], ids = {}, vertices = [], indices = [], colors = [], joints = [], weights = []
  function bone(name, parent, x, y, z = 0) {
    const b = new T.Bone()
    b.name = name
    b.position.set(x, y, z)
    if (parent) bones[ids[parent]].add(b)
    ids[name] = bones.push(b) - 1
  }
  bone('Hips', null, 0, .87)
  bone('Spine','Hips',0,.06)
  bone('Head','Spine',0,.535)
  for (const s of [-1,1]) {
    const side = s < 0 ? 'L' : 'R'
    bone(side+'Thigh','Hips',s*.101,0)
    bone(side+'Shin',side+'Thigh',0,-.39,.014)
    bone(side+'Foot',side+'Shin',0,-.395,-.014)
    bone(side+'Arm','Spine',s*.216,.451)
    bone(side+'Elbow',side+'Arm',s*.046,-.298)
    bone(side+'Hand',side+'Elbow',s*.006,-.255,.035)
  }

  // Elliptical cross sections in bind space: height, radii, centre, parent influence.
  function loft(name, color, rows, n=10) {
    const id=ids[name], parent=bones.indexOf(bones[id].parent)
    const start=vertices.length/3
    rows.forEach(([y,rx,rz,x=0,z=0,w=0],r)=>{
      for(let i=0;i<n;i++){
        const a=tau*i/n
        vertices.push(x+rx*Math.sin(a),y,z+rz*Math.cos(a))
        const c=new T.Color(color).multiplyScalar(1-(i%2)*.035)
        colors.push(c.r,c.g,c.b)
        joints.push(id,Math.max(0,parent),0,0)
        weights.push(1-w,w,0,0)
        if(r){
          const j=start+(r-1)*n+i,k=start+(r-1)*n+(i+1)%n
          indices.push(j,k,j+n,k,k+n,j+n)
        }
      }
    })
    const top=start+(rows.length-1)*n
    for(let i=1;i<n-1;i++)indices.push(start,start+i+1,start+i,top,top+i,top+i+1)
  }
  function oval(name,color,x,y,z,rx,ry,rz,n=8){
    loft(name,color,[-1,-.68,0,.68,1].map(f=>[y+ry*f,rx*Math.sqrt(1-.96*f*f),rz*Math.sqrt(1-.96*f*f),x,z]),n)
  }
  // Tailored kurta, collar, placket, folded waist sash and draped shoulder cloth.
  loft('Spine',shirt,[[.797,.221,.155,0,0,1],[.91,.194,.139,0,0,.9],[1.06,.161,.104],[1.25,.193,.121],[1.364,.223,.104],[1.406,.172,.084],[1.44,.077,.064]],14)
  loft('Spine',shade,[[1.17,.014,.008,0,.118],[1.35,.013,.01,0,.11],[1.43,.012,.007,0,.065]],6)
  loft('Spine',skin,[[1.399,.065,.054],[1.535,.059,.055]])
  loft('Spine',shade,[[1.414,.087,.076],[1.453,.078,.067]])
  loft('Spine',cloth,[[.925,.202,.146,0,0,.8],[.954,.201,.143,0,0,.6],[1.009,.184,.134,0,0,.2]],14)
  if(farmer || elder) {
    for (const d of [-1,1]){
      loft('Spine',cloth,[[1.003,.052,.018,-.093,d*.111],[1.24,.05,.022,-.126,d*.096],[1.38,.05,.033,-.142,d*.064],[1.419,.044,.05,-.133,d*.025]],8)
      loft('Spine','#e99746',[[1.058,.054,.016,-.1,d*.104],[1.077,.054,.016,-.103,d*.104]],8)
    }
    loft('Hips',cloth,[[.68,.054,.018,-.14,.126],[.81,.062,.021,-.135,.134],[.95,.041,.027,-.123,.133]])
  }

  // Jawline, nose bridge, ears, eyes, brows, hairline and moustache.
  loft('Head',skin,[[1.46,.048,.046,0,.06],[1.49,.079,.083,0,.025],[1.56,.098,.106,0,.014],[1.632,.094,.104,0,.007],[1.696,.075,.08],[1.723,.038,.045]],14)
  loft('Head',skin,[[1.528,.019,.017,0,.117],[1.545,.022,.025,0,.124],[1.605,.011,.01,0,.112]],6)
  oval('Head',hair,0,1.512,.111,.048,.011,.009)
  oval('Head','#623223',0,1.494,.108,.028,.003,.005,6)
  loft('Head',hair,[[1.518,.092,.066,0,-.043],[1.603,.103,.084,0,-.03],[1.645,.104,.117],[1.703,.086,.099],[1.736,.048,.057]],12)
  for(const s of [-1,1]){
    oval('Head',skin,s*.098,1.556,.002,.017,.033,.019,6)
    oval('Head','#36251d',s*.04,1.575,.111,.012,.006,.005,6)
    oval('Head',hair,s*.041,1.594,.106,.025,.006,.006,6)
    const side=s<0?'L':'R'
    const arm=side+'Arm', elbow=side+'Elbow', hand=side+'Hand'
    loft(arm,shirt,[[1.105,.059,.062,s*.259],[1.19,.065,.067,s*.25],[1.348,.076,.078,s*.215],[1.397,.055,.061,s*.208],[1.41,.021,.04,s*.198]],8)
    loft(arm,shade,[[1.103,.066,.068,s*.26],[1.145,.067,.069,s*.254]],8)
    oval(elbow,skin,s*.262,1.08,0,.054,.054,.056,7)
    loft(elbow,skin,[[.838,.034,.036,s*.268,.035],[.99,.05,.053,s*.265,.008],[1.073,.052,.056,s*.262,0,.42],[1.144,.048,.052,s*.255,0,1]],8)
    oval(hand,skin,s*.268,.796,.042,.036,.075,.048)
    oval(hand,skin,s*.247,.805,.084,.018,.04,.02,6)
    loft(side+'Thigh',pants,[[.465,.069,.074,s*.101,.014],[.55,.085,.093,s*.101],[.74,.093,.098,s*.101],[.816,.091,.098,s*.101,0,.58],[.888,.08,.082,s*.098,0,.96]])
    oval(side+'Shin',pants,s*.101,.481,.014,.076,.079,.081,8)
    loft(side+'Shin',pants,[[.126,.053,.052,s*.101],[.165,.06,.06,s*.101],[.32,.078,.082,s*.101,-.012],[.451,.076,.084,s*.101,.012,.35],[.505,.068,.071,s*.101,.014,1]])
    loft(side+'Foot','#553525',[[.018,.065,.136,s*.101,.052],[.064,.064,.133,s*.101,.052],[.09,.06,.09,s*.101,.019],[.157,.053,.054,s*.101]])
    loft(side+'Foot','#2e2521',[[.002,.066,.137,s*.101,.052],[.03,.067,.139,s*.101,.052]])
  }
  if(farmer){
    loft('Head','#bf7e31',[[1.654,.245,.256],[1.67,.251,.26],[1.696,.127,.144],[1.784,.103,.117],[1.794,.076,.085]],20)
    loft('Head','#754423',[[1.691,.132,.149],[1.722,.124,.138]],18)
  }else if(elder){
    loft('Head',cloth,[[1.613,.115,.128],[1.682,.138,.147],[1.758,.115,.123],[1.774,.074,.083]],12)
    loft('Head','#d5783d',[[1.646,.132,.142],[1.668,.14,.15],[1.687,.136,.146]],12)
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(indices)
  for(const [key,values,size] of [['position',vertices,3],['color',colors,3],['skinWeight',weights,4]]){
    geo.setAttribute(key,new T.Float32BufferAttribute(values,size))
  }
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
  geo.computeVertexNormals()
  const mesh=new T.SkinnedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.88}))
  mesh.name=kind
  mesh.add(bones[0])
  mesh.bind(new T.Skeleton(bones))
  const scene=new T.Scene()
  scene.add(mesh)
  const clips=[]
  for(const [name,duration] of Object.entries({idle:3.6,walk:.84,run:.6,wave:1.6,cough:1.25,torch_light:1.2,spray:1.8,bend:2,watch:2.4})){
    const times=Array.from({length:25},(_,i)=>i*duration/24)
    const tracks=[]
    const run=name==='run', moving=run||name==='walk'
    const poses=times.map(time=>{
      const a=time/duration*tau, v=Math.sin(a), u=Math.cos(a)
      const p={Spine:[.015+.017*v,0,0],Head:[-.02,.04*v,0],LArm:[.025,0,-.065],RArm:[.025,0,.065],LElbow:[-.18],RElbow:[-.18]}
      if(moving){
        p.Spine=[run?.18:.063,-v*.115,.043*v]
        p.Head=[run?-.13:-.05,v*.076,-.025*v]
        for(const [side,s] of [['L',1],['R',-1]]){
          const knee=.13+(run?1.45:.89)*Math.pow(Math.max(0,s*u),1.35)
          const thigh=-(run?.84:.52)*s*v-knee*.51
          p[side+'Thigh']=[thigh]
          p[side+'Shin']=[knee]
          p[side+'Foot']=[-thigh-knee+Math.max(0,s*u)*.45]
          p[side+'Arm']=[s*v*(run?.71:.45)+(run?.34:.08),0,-s*.08]
          p[side+'Elbow']=[run?-1.38-.17*s*v:-.38-.13*s*v]
        }
      }else if(name==='wave'){
        p.RArm=[-.55,0,1.72];p.RElbow=[-.55,0,1.03+.4*Math.sin(2*a)]
      }else if(name==='cough'){
        p.Spine=[.21+.085*Math.sin(3*a)];p.Head=[.23+.085*Math.sin(3*a)]
        p.RArm=[-.94,-.34,-.16];p.RElbow=[-1.995,-.45,-.12]
      }else if(name==='torch_light'||name==='spray'||name==='bend'){
        p.Spine=[name==='torch_light'?.41:.21,v*.13,0]
        p.RArm=[-1.15+.11*u,name==='spray'?.34*v:0,.06];p.RElbow=[-.4];p.LArm=[.26,0,-.14]
      }else if(name==='watch'){p.RArm=[-.52+.12*v];p.RElbow=[-.75];p.Head=[.05,.17*v]}
      return p
    })
    for(const key of Object.keys(poses[0])){
      const values=poses.flatMap(p=>{
        const [x=0,y=0,z=0]=p[key]
        return new T.Quaternion().setFromEuler(new T.Euler(x,y,z)).toArray()
      })
      tracks.push(new T.QuaternionKeyframeTrack(key+'.quaternion',times,values))
    }
    const ys=times.flatMap((time,i)=>{
      const phase=time*tau/duration
      // Keep the stance foot on the ground as the thigh rotates.
      const stance = Math.cos(phase) >= 0 ? 'R' : 'L'
      const thigh = poses[i][stance+'Thigh']?.[0] || 0
      const shin = thigh + (poses[i][stance+'Shin']?.[0] || 0)
      const h=.085+.39*Math.cos(thigh)+.395*Math.cos(shin)+.014*(Math.sin(thigh)-Math.sin(shin))
        +(run ? .155*Math.sin(phase)**4 : 0)
      return [moving?.021*Math.cos(phase):0,h,0]
    })
    tracks.push(new T.VectorKeyframeTrack('Hips.position',times,ys))
    clips.push(new T.AnimationClip(name,duration,tracks))
  }
  console.log(kind,indices.length/3,'triangles')
  return {scene,clips}
}
for(const kind of ['farmer','elder','resident']){
  const {scene,clips}=character(kind)
  const data=await new GLTFExporter().parseAsync(scene,{binary:true,animations:clips})
  await writeFile(new URL('../public/models/'+kind+'.glb',import.meta.url),new Uint8Array(data))
}
