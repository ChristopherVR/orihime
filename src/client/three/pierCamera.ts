/** Start on the public side of the regulator. An overhead view of
 * their hands takes us to the private reverse angle. The last camera
 * is on the line the ferry takes as it leaves. */
import { PIER } from '../../story/nightforge.ts';
import { ease } from './lastWatch.ts';
import type { FilmSet } from './stages.ts';
import type { V3 } from './toon.ts';

export function pierCamera(s:FilmSet,t:number) {
  s.roll=0;
  const shot=(eye:V3,aim:V3,lens:number,subject:'vane'|'kaito'|'both'|'wide'='both')=>{
    s.insert!.cut=subject==='wide'?PIER.quiet:0;
    s.cam(eye,eye,aim,aim,lens);
    return subject;
  };
  const beat=(a:number,b:number)=>ease(t,a,b);
  if(t<2.86){
    const a=beat(.58,2.75);
    return shot([14-12*a,46-25*a,183-12*a],[-4-3*a,26-13*a,37],33.5);
  }
  if(t<4.94){
    const a=beat(2.01,5.79);
    return shot([-96+61*a,158-52*a,392-77*a],[-2,64+4*a,2],34,'wide');
  }
  if(t<9.18) {
    const a=beat(4.16,9.68);
    return shot([-46+16*a,85+6*a,85-19*a],[33,108.4+.56*a,5],22.21,'kaito');
  }
  if(t<PIER.memoryIn){
    const a=beat(8.61,15.46);
    return shot([14-a,95-5*a,14-7*a],[-21+8*a,89.91-5.13*a,1.34],44.8,'vane');
  }
  if(t<114.81) {
    const a=beat(106,115.21);
    return shot([13+2*a,90+6.21*a,7+10*a],[-13-6*a,84.78+4.72*a,1.34],44.87,'vane');
  }
  if(t<120.2){
    const a=beat(113.93,121.1);
    return shot([-42+8*a,85+18*a,52+6*a],[34,109.7-1.13*a,5],20.88,'kaito');
  }
  if(t<123.69) {
    const a=beat(119.1,124.68);
    return shot([15-2*a,98-5*a,11+a],[-22,90.33-3.48*a-2.23*beat(123.04,123.69),1],42.7,'vane');
  }
  if(t<126.18){
    const a=beat(PIER.stand,126.56);
    return shot([80-27*a,129-77*a,288-48*a],[-9+2*a,59+26*a,2],35.71,'wide');
  }
  if(t<128.36) {
    const a=beat(125.97,128.92);
    return shot([-47-13*a,103-11*a,79+24*a],[32-9*a,110-9*a,3],24.2,'kaito');
  }
  if(t<130.53){
    const a=beat(128.04,130.87);
    return shot([-49+43*a,109-31*a,96-4*a],[4-3*a,73+6*a,-9],31.33);
  }
  if(t<135.44){
    const a=beat(130.41,132.12);
    return shot([7-3*a,121-5*a,39-12*a],[0,106.23,-41],24.94);
  }
  if(t<137.19){
    const a=beat(135.24,137.2);
    return shot([11+5*a,51+11*a,23-9*a],[20,68,-27],28.75);
  }
  if(t<138.66){
    const a=beat(136.86,138.99);
    return shot([41-4*a,84-6*a,-16+6*a],[-22,106,-4],24.89,'vane');
  }
  if(t<140.19){
    const a=beat(138.41,140.44);
    return shot([-88+31*a,174+11*a,-39+49*a],[24,87+a*11,-14],31.01);
  }
  if(t<142.22){
    const a=beat(140.16,142.5);
    return shot([11-11*a,54+12*a,49-11*a],[14,72-a,-26],31.25);
  }
  if(t<143.67){
    const a=beat(142.08,143.76);
    return shot([-38+4*a,88+10*a,9+4*a],[20.54,103,-5],25.21,'kaito');
  }
  if(t<144.95){
    const a=beat(143.61,145.21);
    return shot([2+13*a,73-23*a,32+43*a],[15,71-12*a,-27],32.33+a*6);
  }
  if(t<147.33){
    const a=beat(144.96,147.84);
    return shot([-13+36*a,131+12*a,199-28*a],[-1,82+a*6,1],29.44);
  }
  if(t<154.87){
    const a=beat(146.4,155.87);
    return shot([56-6*a,111-4*a,24-18*a],[-21.5+2*a,108.12+.59*a,3],22.47,'vane');
  }
  if(t<159.02){
    const a=beat(154.21,159.4);
    return shot([-39+7*a,104+6*a,58-16*a],[15,103.4+.93*a,3],22.73,'kaito');
  }
  if(t<160.46){
    const a=beat(158.69,160.82);
    return shot([39-7*a,109+5*a,24+7*a],[-21,109,2],22.51,'vane');
  }
  if(t<165.1){
    const a=beat(160.04,165.63);
    return shot([-27+56*a,164-59*a,49+35*a],[-2.96+.22*a,89.71+6.93*beat(161.39,163.89),16.6],18.33+1.83*a);
  }
  if(t<168.41) {
    const a=beat(163.76,168.92);
    return shot([-61+8*a,119-17*a,-51+11*a],[17.39,103.44+.37*a,4],18.4,'kaito');
  }
  if(t<175.96){
    const a=beat(167.9,176.83);
    return shot([55-7*a,109-7*a,-62+22*a],[-20.51,107.38+.27*a,.72],16.87,'vane');
  }
  if(t<179.28){
    const a=beat(175.58,179.82);
    return shot([-46-7*a,99+2*a,-38-7*a],[18.11,104.89,4],18.88,'kaito');
  }
  if(t<183.08){
    const a=beat(178.7,183.71);
    return shot([44+6*a,102+4.71*a,-42-16*a],[-18.21,106.14,2.7],20.12,'vane');
  }
  if(t<PIER.back){
    const a=beat(182.51,188.67);
    const leaving=beat(186.37,188.46);
    return shot([182+91*a,129-25*a,-107+35*a],[-6+43*leaving,81-12*a,4-138*leaving],30.2+5.87*a,'wide');
  }
  if(t<PIER.fire){
    const a=beat(204.1,209.6);
    return shot([13+12*a,108-5*a,-101+16*a],[-22,107.5-a,-6],17.61,'vane');
  }
  if(t<222.73){
    const a=beat(220.12,223.1);
    return shot([115+36*a,91-17*a,53+67*a],[-23,84+1*a,-7],38.87,'wide');
  }
  if(t<PIER.face){
    const a=beat(222.53,225.95);
    return shot([176+219*a,69-21*a,275+247*a],[-18,77+27*a,-9],38.35,'wide');
  }
  const a=beat(237.33,243.14);
  // From the gap the ferry left. Let the core catch the far rim of
  // her hair, then move in on the same three-quarter angle as the portrait.
  return shot([47-1*a,101.62+.18*a,-81+29*a],[-22-3*a,104.61+4.51*beat(237.68,240.87),-.34],18.92-1.01*a,'vane');
}
