// Physical dimensions in metres, bridge at y=0. Hand targets use these same string endpoints.
import * as T from 'three';
import { Lump } from '../body.js';

export function electric(bass, fretless, finish) {
  const group = new T.Group(), parts = new Lump(), metal = new Lump();
  const scale = bass ? .8636 : .648, n = bass ? 4 : 6, stretch = bass ? 1.24 : 1;
  const ivory='#efe4c7', chrome='#d8dbe1', ink='#19181a';
  const paint = bass ? (fretless ? '#98412d' : '#185761') :
    ({lespaul:'#9d301c',es335:'#ac4029',jem7v:'#faf2dc',meteora:'#bd7531'})[finish] || '#2d7188';
  // Offset double cutaway with radiused edges and a thin contrasting binding.
  const shape = new T.Shape();
  shape.moveTo(0,-.143);
  shape.bezierCurveTo(-.147,-.143,-.196,-.042,-.135,.081);
  shape.bezierCurveTo(-.097,.16,-.18,.24,-.115,.304);
  shape.bezierCurveTo(-.063,.352,-.105,.183,-.024,.214);
  shape.lineTo(.028,.214);
  shape.bezierCurveTo(.118,.146,.075,.304,.136,.224);
  shape.bezierCurveTo(.16,.181,.08,.129,.138,.044);
  shape.bezierCurveTo(.201,-.054,.135,-.143,0,-.143);
  const body = new T.ExtrudeGeometry(shape,{depth:.035,bevelThickness:.005,bevelSize:.005,bevelSegments:4,curveSegments:14});
  body.scale(1,stretch,1);
  const shell = new T.Mesh(body,new T.MeshPhysicalMaterial({color:paint,roughness:.28,clearcoat:.8}));
  shell.position.z=-.04;
  group.add(shell);
  const guard=new T.Shape();
  guard.moveTo(-.045,.015); guard.lineTo(-.045,.208);
  guard.quadraticCurveTo(.01,.226,.06,.162);
  guard.bezierCurveTo(.099,.136,.043,.113,.11,.012);
  guard.bezierCurveTo(.145,-.061,.079,-.065,.043,.014);
  parts.add(new T.ShapeGeometry(guard),bass?ink:ivory,{at:[0,0,.001],size:[1,stretch,1]});
  const end = scale * 2**(-22/12);
  const width = y => (bass?.065:.057)-(bass?.025:.014)*y/scale;
  parts.box('#cc9459',.047,scale-end+.04,.023,[0,(scale+end)/2-.02,-.01]);
  const board = new T.Shape();
  board.moveTo(-width(end)/2,end); board.lineTo(-width(scale)/2,scale);
  board.lineTo(width(scale)/2,scale); board.lineTo(width(end)/2,end);
  parts.add(new T.ExtrudeGeometry(board,{depth:.006,bevelEnabled:false}),'#39231c',{at:[0,0,.001]});
  parts.box(ivory,width(scale),.004,.004,[0,scale,.008]);
  for(let f=1;f<=21;f++){
    const y=scale*2**(-f/12);
    if(!fretless)metal.box(chrome,width(y),.0018,.0013,[0,y,.0076]);
    if([3,5,7,9,12,15,17,19,21].includes(f))
      for(const x of f===12?[-.01,.01]:[0])parts.add(new T.CircleGeometry(.0033,12),ivory,{at:[x,y*1.029,.0073]});
  }
  const head=new T.Shape();
  head.moveTo(-.02,0); head.lineTo(-.027,.145);head.bezierCurveTo(-.032,.2,.066,.191,.041,.144);
  head.quadraticCurveTo(.014,.1,.022,0);
  parts.add(new T.ExtrudeGeometry(head,{depth:.014,bevelSize:.002,bevelThickness:.002}),'#dda464',{at:[0,scale,-.014]});
  const post=(x,y,r,z=.006)=>metal.add(new T.CylinderGeometry(r,r,.009,12),chrome,{at:[x,y,z],turn:[Math.PI/2,0,0]});
  metal.box(chrome,.08,.032,.005,[0,-.006,.004]);
  for(const y of bass?[.061,.128]:[.037,.093,.152]){
    parts.box(ink,.074,.019,.006,[0,y,.006]);
    for(let i=0;i<n;i++)post((i-(n-1)/2)*(.052/(n-1)),y,.0019,.0057);
  }
  const lines=[],wires=new Lump();
  for(let i=0;i<n;i++){
    const a=i-(n-1)/2,x=a*(bass?.019:.0105),X=a*(bass?.0102:.0072);
    const z=bass?.014:.012,Z=.0098,y=scale+.027+i*(bass?.039:.024);
    lines.push([x,z,X,Z]);
    metal.box(chrome,.009,.016,.005,[x,0,z-.003]);
    post(-.014,y,.005);
    metal.box(chrome,.022,.004,.004,[-.027,y,-.006]);
    metal.ball(chrome,.01,[-.04,y,-.006],[.7,1,.38]);
    const wire=(x,y,z,X,Y,Z,target=metal)=>{
      const delta=new T.Vector3(X-x,Y-y,Z-z),r=(bass?.0012:.00065)*(1-.72*i/(n-1));
      const g=new T.CylinderGeometry(r,r,delta.length(),6);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()));
      target.add(g,chrome,{at:[(x+X)/2,(y+Y)/2,(z+Z)/2]});
    };
    wire(x,0,z,X,scale,Z,wires);wire(X,scale,Z,-.014,y,.009);
  }
  for(let i=0;i<3;i++)post(.064+.014*i,.048-.031*i,.011,.01);
  const hardware=metal.mesh(.23); hardware.material.metalness=.44;
  const strings=wires.mesh(.23);
  strings.material.metalness=.44;strings.userData.wires=true;
  group.add(parts.mesh(.48),hardware,strings);
  group.userData={scale,lines,horn:[-.115,.303*stretch,-.02],tail:[0,-.145*stretch,-.02],back:-.045};
  return group;
}
