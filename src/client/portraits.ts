import type { CastId } from '../story/cast.ts';
import type { Mood } from './three/heads.ts';
import kaito from './art/painted/kaito.webp';
import mira from './art/painted/mira.webp';
import juno from './art/painted/juno.webp';
import reyes from './art/painted/reyes.webp';
import './portraits.css';

import { diction, fill, line, type Art, type Ink, type Mouth } from './ink.ts';
import { SHAPES, widthFromLevel } from './visemes.ts';
import { bridge } from './bridgePortraits.ts';

function arden(c:Ink,shut:boolean,talk:Mouth) {
  const ink='#1b1017', skin='#e99f6d';
  if (shut) {
    fill(c,skin,'M458 247Q492 232 532 246L569 277Q557 287 533 278L476 269Z');
    fill(c,'#bb6e43','M470 248Q517 234 551 256Q514 248 478 257Z');
    line(c,'#9a5337',1.2,'M477 247Q520 235 548 255');
    fill(c,ink,'M461 252C480 258 499 272 554 270Q508 279 477 261L467 262L473 259Z');
    fill(c,'#5b3428','M475 262Q493 273 524 275L514 276Q485 272 475 262');
    fill(c,skin,'M613 292L633 278L663 282L670 296L658 311L628 303L614 297Z');
    fill(c,'#be7249','M617 295Q633 279 657 282L665 291Q642 285 617 295Z');
    fill(c,ink,'M616 295Q641 307 669 296L663 301L668 303L658 304Q635 309 616 295Z');
    line(c,'#91543d',1.17,'M623 291Q643 280 663 288');
  }
  if (!talk) return;
  fill(c,skin,'M525 388L542 377L611 379L623 393L619 409L598 427L577 426L544 411Z');
  if(diction(c,talk,577,393,84,.157,'#884d34'))return;
  if (talk===2) {
    fill(c,'#491525','M534 395Q562 377 580 384Q603 388 616 402Q594 416 590 419Q566 409 534 395');
    fill(c,'#a94449','M569 408Q580 399 600 411L590 419Z');
    fill(c,'#fff1da','M542 394Q577 373 612 401L603 402Q571 387 554 397Z');
    line(c,'#2a1116',2.6,'M534 395Q562 377 580 384Q603 388 616 402Q594 416 590 419Q566 409 534 395');
    line(c,'#8c5239',3.4,'M578 429L596 431');
  } else {
    fill(c,'#42212a','M546 394Q577 379 611 400L594 406L568 399Z');
    fill(c,'#f8dfc8','M553 393Q578 381 607 400L599 401L580 394Z');
    fill(c,'#a14a4c','M576 400Q584 393 598 403L593 405Z');
    line(c,'#2e1015',2.7,'M546 394Q577 379 611 400L594 406L568 399Z');
    fill(c,'#885439','M570 416L601 419L592 424Z');
  }
}

// Copper lashes over a much lighter cheek. Leave the freckle line intact.
function solheim(c:Ink,shut:boolean,talk:Mouth) {
  const ink='#1a0f14', skin='#faa979';
  if(shut) {
    fill(c,skin,'M548 256L568 241L580 245L612 245Q638 246 661 273L666 287L651 299L578 288Z');
    fill(c,'#da8154','M560 258Q606 240 635 258L656 277Q610 253 578 273Z');
    line(c,'#8b4428',1.27,'M572 255Q621 241 650 267');
    fill(c,ink,'M554 260Q595 285 654 287Q597 293 579 278L568 278L574 275L559 272L570 271Z');
    fill(c,ink,'M588 280L576 283L585 282L580 287L597 282Z');
    fill(c,skin,'M727 311Q740 285 765 292L786 309L774 339L739 329L727 323Z');
    fill(c,'#db8757','M729 310Q747 285 780 304L772 316L756 307Z');
    line(c,'#894428',1.31,'M732 306Q751 284 777 303');
    fill(c,ink,'M727 317Q761 330 789 312L780 321L786 320L777 325L781 328L770 326L770 331L765 327Q744 328 727 317');
  }
  if (!talk) return;
  fill(c,skin,'M627 403L638 392L684 393L717 396L734 410L726 434L711 450L677 449L645 427Z');
  if(diction(c,talk,687,410,83,.197,'#9a4b32','#96342b','#d05244'))return;
  const bottom=talk===2?447:436;
  fill(c,'#89492f',`M675 ${bottom}L706 ${bottom+1}Q697 ${bottom+12} 675 ${bottom}`);
  fill(c,'#b94837','M635 399C667 404 677 391 703 400Q724 401 727 419L663 420Z');
  const smile=talk===2?'M635 399Q700 401 726 417C710 459 669 436 635 399':'M639 400Q698 398 724 419Q705 447 639 400';
  fill(c,'#46141d',smile);
  fill(c,'#fff2dc',talk===2?'M642 400Q703 401 724 418L716 421Q683 414 654 412Z':'M645 403Q698 399 721 418L711 419L659 409Z');
  if(talk===2) fill(c,'#af4848','M675 428Q692 415 718 429Q705 445 675 428');
  fill(c,'#ce493d',talk===2?'M645 409Q703 452 722 422Q719 436 706 444Q688 450 645 409':'M649 410Q706 437 721 421Q715 447 675 425Z');
  line(c,'#3c1316',2.4,smile);
  line(c,'#ffbf96',1.8,talk===2?'M683 436L692 439':'M682 428L689 430');
}

function okafor(c:Ink,shut:boolean,talk:Mouth) {
  const ink='#180e15', skin='#b1603a';
  if (shut) {
    fill(c,skin,'M457 295L474 285L503 282Q543 282 564 307L574 329L563 338L490 329Z');
    fill(c,'#89442c','M466 298Q514 279 547 302L566 319Q508 299 486 311Z');
    line(c,'#57271d',1.2,'M490 296Q535 280 562 312');
    fill(c,ink,'M458 298Q489 317 525 319Q550 321 568 329C542 323 508 331 485 318L475 317L482 314L465 312L477 310Q468 307 458 298');
    for(let i=0;i<4;i++) fill(c,ink,`M${485+i*7} ${316+1.8*i}l-11 3q9 0 17 -1`);
    fill(c,skin,'M621 342Q632 321 650 320L680 326L670 363L650 358L623 348Z');
    fill(c,'#884329','M625 339Q641 319 674 331L667 342Q644 332 625 339');
    line(c,'#5c2c1d',1.4,'M626 335Q647 316 671 330');
    fill(c,ink,'M620 342Q648 349 679 336L672 342L680 342L667 347L674 351L660 348L665 353L655 348Q638 350 620 342Z');
  }
  if(!talk) return;
  fill(c,skin,'M538 427L544 413L596 407L627 410L639 427L629 452L605 473L563 467Z');
  if(diction(c,talk,594,428,82,.14,'#632f20','#50181d','#863331'))return;
  fill(c,'#582515',talk===2?'M578 461L615 465Q606 483 578 461':'M576 455L612 457Q606 475 576 455');
  fill(c,'#642521','M544 421Q555 422 587 413Q595 410 603 414Q627 413 633 436L584 441Z');
  const lip=talk===2?'M544 421Q565 428 590 423Q608 422 631 433Q612 485 544 421':'M551 423Q595 416 629 434Q613 460 551 423';
  fill(c,'#310e1a',lip);
  fill(c,'#ffedd5',talk===2?'M553 425Q598 421 625 431L616 438Q596 432 562 433Z':'M557 424Q594 417 626 434L617 436L567 429Z');
  if(talk===2) fill(c,'#a63c40','M584 447Q600 438 622 445Q609 461 584 447Z');
  fill(c,'#994339',talk===2?'M558 433Q613 466 630 435Q624 468 591 459Q570 448 558 433':'M552 425Q614 453 628 435Q620 465 581 444Z');
  line(c,'#220d11',2.52,lip);
  line(c,'#efad89',1.86,talk===2?'M587 453L595 455':'M583 444L589 446');
}

// Draw through the aperture of each frame. The pads, highlights and
// silver bridge are part of the painting and must survive every blink.
function reyesFace(c:Ink,shut:boolean,talk:Mouth) {
  const ink='#231118', skin='#d98959';
  if (shut) {
    fill(c,'#d58454','M476 288Q496 277 538 280L556 299L550 312L497 309L477 296Z');
    fill(c,'#a7582f','M479 289Q524 273 541 288L548 297Q525 285 485 296Z');
    line(c,'#854327',1.17,'M484 288Q510 278 540 285');
    fill(c,ink,'M477 292Q506 307 550 302Q526 311 493 303L487 299L481 300L485 297Z');
    fill(c,'#ce7950','M620 308Q629 287 658 300L662 311L655 325L621 317Z');
    fill(c,'#96502e','M622 307Q639 287 657 302L661 307L641 303Z');
    fill(c,ink,'M619 313Q643 321 664 312Q657 325 619 313Z');
    line(c,'#a6502e',1.14,'M626 319L649 325');
  }
  if (!talk) return;
  fill(c,skin,'M518 433L528 419L578 415L612 420L618 439L603 455L571 471L539 452Z');
  fill(c,'#764833','M605 431L614 422L630 428L624 451L605 461Z');
  if(diction(c,talk,580,431,87,.05,'#763f2a'))return;
  fill(c,'#83462e','M528 429Q587 415 622 434L607 441L565 432Z');
  const seam=talk===2?'M526 429Q590 418 622 435C609 458 576 468 526 429':'M542 430Q586 418 615 434Q591 458 542 430';
  fill(c,'#38121d',seam);
  fill(c,'#ebd9c6',talk===2?'M533 429Q585 422 616 434Q585 432 552 438Z':'M549 429Q583 423 608 434L564 433Z');
  if(talk===2) fill(c,'#943a3b','M570 452Q587 441 608 448Q595 459 570 452');
  line(c,'#2b1013',2.8,seam);
  fill(c,'#754432',talk===2?'M570 462L610 461L604 475Q584 473 570 462':'M565 456L608 453L604 467L582 465Z');
}

const art: Partial<Record<CastId,Art>> = {
  ...bridge,
  kaito: {file:kaito,bust:[97,22,809,809],features:[448,228,235,212],draw:arden},
  mira: {file:mira,bust:[160,19,801,801],features:[541,236,256,231],draw:solheim},
  juno: {file:juno,bust:[65,12,875,875],features:[450,275,240,212],draw:okafor},
  reyes: {file:reyes,bust:[53,29,852,852],features:[469,276,203,205],draw:reyesFace},
};
export const portraitSpec = (id: CastId) => art[id];
const images = new Map<string,HTMLImageElement>();
const pending = new Map<string, Promise<void>>();
/** Keep the lens on the empty set while a painting is being decoded. The
 * camera can return to the actor if the download fails. */
export function developing(id:CastId) {
  const spec=art[id];
  return !!spec && pending.has(spec.file);
}
export function warmPortrait(id:CastId) {
  const spec = art[id];
  return spec && warmCel(spec);
}
export function warmCel(spec: Art) {
  const img=warmImage(spec.file);
  if(img)return {spec,img};
}

export function warmImage(file:string) {
  let img = images.get(file);
  if (!img) {
    img=new Image();
    img.decoding='async';
    images.set(file,img);
    img.src=file;
    const finish=()=>{ pending.delete(file); };
    pending.set(file,img.decode().then(finish,finish));
  }
  if (!pending.has(file) && img.complete && img.naturalWidth) return img;
}

/** Preload just the speakers in the upcoming scene. */
export async function preparePortraits(ids:readonly CastId[], keys:readonly Art[] = [], files:readonly string[] = []) {
  const ready=new Set<Promise<void>>();
  for(const file of files){
    warmImage(file);
    const task=pending.get(file);
    if(task)ready.add(task);
  }
  for(const id of ids) {
    warmPortrait(id);
    const spec=art[id];
    const task=spec && pending.get(spec.file);
    if(task) ready.add(task);
  }
  for(const key of keys) {
    warmCel(key);
    const task=pending.get(key.file);
    if (task) ready.add(task);
  }
  await Promise.all(ready);
}

/** Keep a speaking performance independent from the world camera. Change
 * only the small face region when a new lip or blink drawing is due. */
export interface Expression {
  lip?: Mouth;
  shut?: boolean;
  key?: Art;
}
export class PaintedPortrait {
  readonly sheet = document.createElement('canvas');
  private readonly c = this.sheet.getContext('2d')!;
  private current?: Art;
  private last = -1;

  constructor() {
    this.sheet.setAttribute('aria-hidden','true');
    this.sheet.className='actor-cel';
    this.sheet.hidden=true;
  }
  hide() { this.sheet.hidden=true; }

  show(id:CastId, blink:boolean, level:number, frame?:Expression) {
    const ready=(frame?.key && warmCel(frame.key)) || warmPortrait(id);
    if (!ready) {this.hide(); return false;}
    const {img,spec}=ready;
    const c=this.c;
    const [x,y,w,h]=spec.frame ?? [0,0,img.naturalWidth,img.naturalHeight];
    if (spec!==this.current) {
      this.current=spec;
      this.sheet.dataset.who=id;
      this.sheet.classList.toggle('close',!!frame?.key && spec===frame.key);
      this.sheet.width=w;
      this.sheet.height=h;
      c.drawImage(img,x,y,w,h,0,0,w,h);
      this.last=0;
    }
    const lip=frame?.lip??widthFromLevel(level);
    const key=lip+(blink?SHAPES:0);
    if (key!==this.last) {
      const rect=spec.features;
      c.save();
      c.translate(-x,-y);
      c.clearRect(...rect);
      c.drawImage(img,...rect,...rect);
      spec.draw(c,blink,lip);
      c.restore();
      this.last=key;
    }
    this.sheet.hidden=false;
    return true;
  }

  broadcast(c:Ink,id:CastId,size:number,mood:Mood,frame?:Expression) {
    if(!this.show(id,frame?.shut??mood==='shut',mood==='talk'?1:mood==='oh'?.46:0,frame)) return false;
    c.drawImage(this.sheet,...this.current!.bust,0,0,size,size);
    return true;
  }
}
