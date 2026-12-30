import type { CastId } from '../story/cast.ts';
import { captainLip, diction, fill, line, type Art, type Ink, type Mouth } from './ink.ts';
import earth from './art/painted/earth.webp';
import regents from './art/painted/regents.webp';
import tessaly from './art/painted/tessaly.webp';
import pip from './art/painted/pip.webp';
import ilma from './art/painted/ilma.webp';
import maro from './art/painted/maro.webp';

function captain(c:Ink,blink:boolean,mouth:Mouth) {
  const skin='#e99c66', ink='#130c14', umber='#86442e';
  if(blink){
    fill(c,skin,'M378 311Q421 289 489 292L508 308Q472 331 400 322L392 318Z');
    fill(c,umber,'M407 307Q431 287 491 294L503 302Q454 292 407 307');
    fill(c,'#ba6e44','M414 304Q463 286 502 303Q467 298 414 309');
    fill(c,ink,'M382 313Q434 325 498 309Q456 329 412 322L401 325L405 321Q386 318 382 313');
    fill(c,skin,'M554 292Q594 266 632 266L658 272L644 287Q622 304 561 302Z');
    fill(c,umber,'M560 293Q592 267 635 268L645 274Q614 269 560 293');
    fill(c,'#983624','M616 267L622 267L627 304L624 305Z');
    line(c,'#cd824e',1.15,'M622 267L628 303');
    fill(c,ink,'M561 297Q610 298 652 276L642 286L648 286L635 291L638 294L629 293Q599 304 561 297');
    line(c,umber,1.43,'M574 293Q601 276 631 278');
  }
  if(!mouth) return;
  fill(c,skin,'M482 430Q550 404 614 405L621 419L604 455Q565 488 528 470L486 444Z');
  captainLip(c,mouth,'bridge');
}

function weaver(c:Ink,blink:boolean,talk:Mouth) {
  const skin='#fac9a9',ink='#17101c';
  if(blink) {
    fill(c,skin,'M493 355L515 341Q554 326 581 337L610 359Q576 380 524 381Z');
    fill(c,'#d58d74','M521 352Q553 327 586 340Q602 349 605 358Q570 333 521 352');
    line(c,'#904933',1.21,'M522 348Q562 323 598 349');
    fill(c,ink,'M494 357Q526 366 530 365Q562 373 606 358Q551 386 494 357Z');
    fill(c,ink,'M545 370L509 370L532 366L517 360L553 370Z');
    fill(c,ink,'M541 372L528 378L549 373L542 378L558 372Z');
    fill(c,skin,'M665 350Q685 309 727 317L751 318L741 341L707 354L672 355Z');
    fill(c,'#ce8a74','M668 351Q687 306 733 319L742 325Q700 314 668 351Z');
    fill(c,ink,'M668 349Q709 352 748 324L740 335L747 333L731 343L733 346L725 345Q692 357 668 349Z');
    line(c,'#a66050',1.19,'M674 342Q697 310 729 321');
    line(c,ink,1.37,'M724 344L729 348M710 349L714 353');
  }
  if(!talk) return;
  const open=talk===2;
  fill(c,skin,'M609 452L668 434L703 443L692 478L665 498L631 482Z');
  if(diction(c,talk,657,455,76,-.125,'#b36c58','#ac4b41','#d87864'))return;
  const rim=open?'M617 460Q649 440 697 452Q674 500 646 482Z'
    :'M619 460Q658 447 693 451Q674 476 651 470Q632 467 619 460';
  fill(c,'#d46654',open?'M618 460Q653 431 695 451Q671 527 618 460':'M619 460Q656 437 693 451Q661 495 619 460');
  fill(c,'#621728',rim);
  fill(c,'#fff2e5',open?'M624 459Q653 444 692 452L686 460Q652 459 632 463Z':'M626 459Q667 447 688 452L676 456L637 462Z');
  if(open)fill(c,'#c75454','M646 481Q660 467 681 475Q668 490 646 481');
  line(c,'#300d1b',2.41,rim);
  fill(c,'#ffccae',open?'M641 483L654 488L649 489Z':'M641 470L657 473L651 475Z');
  fill(c,'#a26853',open?'M652 495L679 490Q672 505 652 495':'M649 481L680 475Q674 492 649 481');
}

function display(c:Ink,blink:boolean,talk:Mouth){
  if(blink){
    fill(c,'#131420','M424 339H529L547 486H428Z');
    fill(c,'#131420','M646 341L675 334L720 372L735 482H641Z');
    line(c,'#40bea9',17,'M452 425Q476 418 501 424M668 422Q688 414 706 421');
    line(c,'#c0ffec',7,'M453 422Q476 417 501 422M668 420Q688 412 706 419');
  }
  if(!talk) return;
  c.save();
  c.translate(505,582);
  c.rotate(-.039);
  const bars=([
    [],[6,18,9,16,9,4,5],[16,11,29,16,23,14,18],
    [5,11,15,21,14,12,5],[4,6,12,16,10,6,4],[8,4,6,3,8,4,6],
  ] as const)[talk];
  c.shadowBlur=9;
  c.shadowColor='#ffae38';
  for(const [i,h] of bars.entries()) {
    c.fillStyle='#ffe49a';
    c.beginPath();
    c.roundRect(i*23.5-8,-h/2,16,h,2);
    c.fill();
  }
  c.restore();
}

function director(c:Ink,blink:boolean,talk:Mouth) {
  if(blink) {
    fill(c,'#49271f','M257 239Q285 216 316 222L323 233Q289 251 257 239');
    fill(c,'#75412b','M267 235Q294 218 321 230L306 239L280 244Z');
    fill(c,'#190f13','M255 237Q292 242 320 229Q289 248 255 237');
    fill(c,'#603522','M359 222Q383 200 424 201L439 209L414 219Q371 229 359 222');
    fill(c,'#7a4531','M365 220Q397 199 423 212L404 220L374 224Z');
    line(c,'#351a18',1.13,'M367 216Q400 197 422 208');
    fill(c,'#160e14','M359 222Q409 217 434 206Q399 225 359 222');
  }
  if(!talk) return;
  const open=talk===2;
  if(talk>=3) {
    fill(c,'#643725','M319 332L342 313L394 323L366 343L346 346Z');
    diction(c,talk,352,326,65,-.116,'#36201b');
    return;
  }
  const seam=open?'M317 333Q330 326 344 315Q371 320 395 322Q356 356 317 333'
    :'M318 333Q342 317 344 316Q368 321 394 321Q360 341 318 333';
  fill(c,'#250c16',seam);
  fill(c,'#f1d4b3',open?'M325 331L344 317L388 322L379 327L334 334Z':'M327 330L345 318L382 322L370 325L340 329Z');
  if(open)fill(c,'#8e362e','M342 339Q354 330 374 335Q359 344 342 339');
  line(c,'#1b0e12',2.04,seam);
}

function firstOfficer(c:Ink,blink:boolean,talk:Mouth) {
  const ink='#1b0d15', skin='#f2a974';
  if(blink) {
    fill(c,'#e49a67','M1042 225L1068 212L1091 216L1100 226L1084 236L1052 239Z');
    fill(c,'#bc7048','M1044 231Q1081 200 1099 227Q1080 210 1044 231');
    fill(c,ink,'M1040 228Q1063 235 1098 225Q1071 242 1040 228');
    fill(c,'#ec9e69','M1143 212Q1164 188 1203 192L1218 198L1189 214L1153 216Z');
    fill(c,'#b46a3f','M1143 214Q1158 189 1201 194L1207 198Q1168 191 1143 214Z');
    fill(c,ink,'M1144 213Q1189 209 1214 196Q1191 215 1144 213');
    line(c,'#663627',1,'M1157 215L1180 214');
  }
  if(!talk) return;
  const open=talk===2;
  fill(c,skin,'M1089 304L1134 289L1179 288L1187 304L1157 335L1114 339L1096 322Z');
  if(diction(c,talk,1135,304,73,-.18,'#945637'))return;
  const rim=open?'M1096 311Q1123 293 1178 296Q1137 346 1096 311'
    :'M1098 311Q1139 294 1177 297Q1133 323 1098 311';
  fill(c,'#481226',rim);
  fill(c,'#f8e1ce',open?'M1100 310Q1128 295 1173 297L1163 303Q1132 303 1109 315Z':'M1106 309Q1145 295 1170 298L1163 300L1110 312Z');
  if(open) fill(c,'#a34c4f','M1119 321Q1139 310 1154 317Q1140 327 1119 321');
  line(c,'#260e18',2.24,rim);
  fill(c,'#985330',open?'M1119 331L1150 325L1131 337Z':'M1117 323L1148 319L1130 331Z');
}

function regent(c:Ink,blink:boolean,talk:Mouth) {
  const ink='#150f12', skin='#c9bd92';
  if(blink){
    fill(c,'#a49b71','M332 234Q371 217 404 227L422 246L351 249Z');
    fill(c,skin,'M347 238Q386 215 419 245L362 251Z');
    fill(c,ink,'M332 235Q369 246 418 243Q376 253 350 242L340 241L346 239Z');
    fill(c,'#978c69','M462 244Q481 222 522 233L511 249L466 250Z');
    fill(c,skin,'M465 244Q483 228 513 239L507 250L470 248Z');
    fill(c,ink,'M465 245L500 244L522 235Q512 252 465 245');
    line(c,'#63533e',1.18,'M356 233Q386 223 406 236M472 237Q492 227 507 235');
  }
  if(!talk) return;
  fill(c,skin,'M406 336L434 319L484 317L493 341L471 375L439 369L412 354Z');
  if(diction(c,talk,453,336,70,-.056,'#7a6c49'))return;
  const open=talk===2;
  const rim=open?'M414 340Q441 324 469 325Q478 325 486 336L468 355Q454 363 439 353Z'
    :'M414 340Q456 316 486 336Q464 345 437 339Z';
  fill(c,'#3e141a',rim);
  fill(c,'#eee2c8',open?'M424 336Q466 316 482 335Q450 331 427 340Z':'M424 337Q456 322 478 333L452 332Z');
  if(open)fill(c,'#96433f','M438 350Q461 345 472 351Q459 366 438 350');
  line(c,'#201316',2.13,rim);
  fill(c,'#61533e',open?'M441 363L477 360L466 369Z':'M445 350L475 345Q469 360 445 350');
}

function general(c:Ink,blink:boolean,talk:Mouth) {
  const skin='#c1b788';
  if(blink){
    fill(c,'#837650','M1025 237Q1073 221 1091 237L1105 247L1049 253Z');
    fill(c,skin,'M1028 239Q1075 226 1102 246L1062 254Z');
    fill(c,'#161115','M1027 237Q1055 247 1103 246Q1055 256 1027 237');
    line(c,'#625237',1.28,'M1044 235Q1069 230 1093 239');
  }
  if(!talk)return;
  fill(c,skin,'M1077 343L1107 330L1167 331L1187 351L1170 381L1120 385L1081 367Z');
  if(diction(c,talk,1133,345,80,.022,'#72644a'))return;
  const open=talk===2;
  const rim=open?'M1082 351C1102 328 1152 333 1180 351Q1163 355 1154 365Q1120 375 1100 365Z'
    :'M1082 351Q1114 324 1180 351L1157 349Q1119 355 1082 351';
  fill(c,'#370f1b',rim);
  fill(c,'#e5d8bd',open?'M1088 351Q1107 329 1170 348Q1139 342 1093 353Z':'M1093 348Q1120 331 1162 346L1126 343Z');
  if(open)fill(c,'#88403f','M1099 362Q1128 351 1153 365Q1120 372 1099 362');
  line(c,'#231115',2.46,rim);
  fill(c,'#554831',open?'M1100 376Q1125 371 1151 375L1131 382L1114 381Z':'M1101 362Q1128 354 1152 363L1138 368L1113 368Z');
}

function commander(c:Ink,blink:boolean,talk:Mouth) {
  const skin='#c7b88f',ink='#181119';
  if(blink){
    fill(c,'#958762','M327 309Q374 273 415 301L421 311L346 328Z');
    fill(c,skin,'M334 309Q383 283 417 307L351 327Z');
    line(c,'#6b563f',1.3,'M342 305Q376 286 407 301');
    fill(c,ink,'M326 307Q357 320 418 307Q371 327 347 318L337 320L340 316Z');
    fill(c,ink,'M355 316L342 323L361 319L355 326L374 318Z');
    fill(c,'#827451','M476 287Q505 246 567 252L588 253L566 276L524 289L474 296Z');
    fill(c,skin,'M476 295Q512 249 572 265L553 285L484 296Z');
    line(c,'#5c503b',1.52,'M486 280Q525 248 565 260');
    fill(c,ink,'M473 295Q542 277 581 250L572 262L590 254L565 272L573 272L552 280Z');
    fill(c,ink,'M535 280L567 282L559 276L570 276L563 269Z');
  }
  if(!talk) return;
  const open=talk===2;
  fill(c,skin,'M407 422L443 400L465 398L521 410L514 433L465 476L432 462Z');
  if(diction(c,talk,460,424,78,-.139,'#7a6d51','#6a2a2a','#a5564a'))return;
  const rim=open?'M422 432Q444 407 466 413Q490 414 509 421Q482 423 464 450Q440 453 422 432'
    :'M422 432Q449 412 465 415L508 420Q487 420 464 431Q449 438 422 432';
  fill(c,'#501f23','M421 433Q437 406 449 409L466 404L514 420Q464 418 421 433');
  fill(c,'#a45648',open?'M422 432Q462 413 508 420Q445 492 422 432':'M422 432L509 420Q455 457 422 432');
  fill(c,'#300c1a',rim);
  fill(c,'#ffe7d3',open?'M427 431Q451 404 495 420Q456 419 436 434Z':'M432 428Q459 412 493 420Q462 419 439 430Z');
  if(open)fill(c,'#9c4442','M434 443Q452 432 467 444Q455 461 434 443');
  line(c,ink,2.06,rim);
  fill(c,'#736046',open?'M444 465L472 460L455 472Z':'M443 446L480 439Q466 455 443 446');
}

export const bridge:Partial<Record<CastId,Art>> = {
  adeyemi:{file:earth,frame:[0,0,768,1024],bust:[90,0,566,566],features:[247,189,204,170],draw:director},
  elias:{file:earth,frame:[768,0,768,1024],bust:[90,0,563,563],features:[1034,181,198,167],draw:firstOfficer},
  vael:{file:regents,frame:[0,0,768,1024],bust:[94,0,615,615],features:[329,212,197,168],draw:regent},
  corvane:{file:regents,frame:[768,0,768,1024],bust:[77,0,615,615],features:[1021,214,180,176],draw:general},
  tessaly:{file:tessaly,bust:[47,0,873,873],features:[321,245,275,237],draw:commander},
  pip:{file:pip,bust:[30,0,986,986],features:[417,328,339,288],draw:display},
  ilma:{file:ilma,bust:[177,0,844,844],features:[483,307,276,201],draw:weaver},
  maro:{file:maro,bust:[86,0,831,831],features:[369,262,303,225],draw:captain},
};
