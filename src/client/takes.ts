import type { CastId } from '../story/cast.ts';
import type { Feel } from './three/heads.ts';
import { captainLip, diction, fill, line, type Art, type Ink, type Mouth } from './ink.ts';
import vigil from './art/painted/vigil.webp';
import reckoning from './art/painted/reckoning.webp';
import distress from './art/painted/distress.webp';
import command from './art/painted/command.webp';
import flight from './art/painted/blue-flight.webp';

export type Mark = [x:number,y:number,side:-1|1,span:number];
export interface Key extends Art {
  mark: Mark;
  /** A shoulder cropped by the gate needs a tighter lens. */
  close?: boolean;
}

function flightLead(c:Ink,blink:boolean,talk:Mouth) {
  const skin='#ac5a35',ink='#180f17';
  if(blink) {
    fill(c,skin,'M455 494L508 470L540 501L646 547L609 569L475 566Z');
    fill(c,'#7e3f24','M473 503Q568 496 626 548Q561 518 473 503');
    fill(c,'#20131d','M449 483C525 454 598 495 661 539L649 543C575 506 524 465 449 483');
    fill(c,ink,'M465 515Q520 547 627 552Q566 563 508 546L476 548L486 541L458 531L489 535Z');
    fill(c,ink,'M503 541L481 555L502 548L493 560L516 550L521 557L531 550Z');
    fill(c,skin,'M717 557L813 483L832 496L808 556L747 565Z');
    fill(c,'#83432c','M723 552Q746 518 819 505Q760 527 723 552');
    fill(c,ink,'M720 555Q782 543 818 509L813 519L830 511L811 530L815 534Q780 556 720 555Z');
    fill(c,ink,'M795 541L818 547L804 539L816 539L802 534Z');
  }
  if(!talk) return;
  fill(c,skin,'M591 702L698 684L744 700L719 766L669 786L612 763Z');
  if(diction(c,talk,685,716,136,-.147,'#693824','#54191b','#943535'))return;
  const open=talk===2;
  const edge=open
    ? 'M603 732Q664 677 736 714Q725 734 715 757Q676 771 637 753Q622 742 603 732'
    : 'M610 725Q674 683 733 714L707 732Q648 737 610 725';
  fill(c,'#591820',open?'M598 734Q648 688 672 694Q706 680 739 716Z':'M605 726Q642 699 684 696L711 695L738 715Z');
  fill(c,'#903737',open?'M606 732Q689 776 735 714Q719 829 606 732':'M606 725Q689 718 735 714Q672 783 606 725');
  fill(c,'#300c23',edge);
  if(open){
    fill(c,'#a43b47','M632 748Q674 721 713 756Q659 779 632 748Z');
    fill(c,'#ffe8d8','M610 730Q664 681 731 714L720 722Q672 710 623 733Z');
    fill(c,'#dcb9bc','M644 754L716 751L713 758Q676 767 644 754Z');
    line(c,'#d88064',3,'M659 768L676 772');
  } else {
    fill(c,'#fff1dc','M618 724Q671 687 728 715Q672 709 627 727Z');
    fill(c,'#d9b8b6','M629 726Q690 728 715 721L707 730Z');
    fill(c,'#692e20','M652 749L716 741L694 765Z');
  }
  line(c,ink,4,edge);
}

export const blueFlight:Key = {
  file:flight,features:[441,452,407,341],bust:[0,0,1145,1145],mark:[603,531,1,40.7],draw:flightLead,
};

function order(c:Ink,blink:boolean,talk:Mouth) {
  const skin='#e59160', ink='#160e17';
  if (blink) {
    fill(c,'#cf7651','M211 301L238 291L282 299L300 310L240 330L219 322Z');
    fill(c,skin,'M218 310Q259 294 297 312L247 326Z');
    fill(c,ink,'M211 306L238 317Q270 318 296 311Q254 330 216 317L225 316Z');
    fill(c,ink,'M245 316L226 327L249 320L242 327L258 320Z');
    line(c,'#984d39',1.7,'M234 305Q264 298 291 308');
    fill(c,'#d57d53','M351 297Q388 244 433 252L449 249L427 278L403 294Z');
    fill(c,skin,'M353 297Q392 256 429 265L409 287L385 291Z');
    line(c,'#932b28',4,'M410 250Q415 272 423 291');
    fill(c,ink,'M350 297Q403 283 442 257L435 267L445 264L426 276L432 279L417 281Q383 297 350 297');
    line(c,'#512f25',1.65,'M368 281Q400 254 429 258');
  }
  if(!talk) return;
  fill(c,skin,'M292 420L329 396L377 395L399 407L399 434L360 466L317 459Z');
  captainLip(c,talk,'command');
}

function bereaved(c:Ink,blink:boolean,talk:Mouth) {
  const skin='#e19161',ink='#22131b';
  if(blink){
    fill(c,skin,'M1132 359L1169 348L1224 349L1251 371Q1228 391 1187 390Z');
    fill(c,'#b66345','M1152 360Q1192 344 1247 371Q1191 354 1152 360');
    line(c,'#733e2f',1.29,'M1164 354Q1205 344 1238 364');
    fill(c,ink,'M1135 361Q1181 385 1247 372Q1203 392 1163 376L1150 377L1157 372Z');
    fill(c,'#f3e7d7','M1188 383L1221 381L1213 384L1185 385Z');
    fill(c,'#bf6c46','M1293 376Q1306 350 1348 352L1367 354L1355 374L1338 388Z');
    fill(c,skin,'M1295 376Q1320 353 1359 361L1340 384Z');
    line(c,'#9a3129',3,'M1351 349L1338 389');
    fill(c,ink,'M1294 376Q1337 377 1362 356L1355 368L1361 368L1345 375L1344 379Z');
    fill(c,'#ffe2cf','M1304 379L1334 380L1321 382Z');
  }
  if(!talk) return;
  fill(c,skin,'M1201 483L1239 478L1290 480L1292 496L1268 530L1223 520L1203 499Z');
  captainLip(c,talk,'log');
}

const alarm:Key = {
  file:command,frame:[0,0,768,1024],features:[199,243,252,229],bust:[32,0,618,618],
  mark:[328,294,-1,44.6],draw:order,close:true,
};
const grief:Key = {
  file:command,frame:[768,0,768,1024],features:[1126,345,248,195],bust:[117,0,644,644],
  mark:[480,372,1,44.7],draw:bereaved,close:true,
};

function relay(c:Ink,blink:boolean,talk:Mouth) {
  const skin='#ed935c', ink='#1a0d15';
  if(blink) {
    fill(c,skin,'M374 369L420 355L469 358L494 381L450 396L401 396Z');
    fill(c,'#ba6940','M393 373Q443 341 482 372Q448 357 393 373');
    fill(c,ink,'M371 372Q426 397 486 378Q443 402 391 382L378 383L386 380Z');
    line(c,ink,1.83,'M400 354Q397 379 409 397');
    line(c,'#763a26',1.49,'M401 373Q446 353 473 368');
    fill(c,skin,'M545 377Q559 338 595 326L607 327L593 366L566 376Z');
    fill(c,'#af623b','M544 376Q578 323 602 333L594 339Q570 342 544 376');
    fill(c,ink,'M545 373Q570 367 598 341Q590 366 545 373');
  }
  if(!talk) return;
  const open=talk===2;
  fill(c,skin,'M466 494L513 471L559 473L562 492L541 536L509 539L474 520Z');
  if(diction(c,talk,524,497,84,-.25,'#90492d'))return;
  const rim=open?'M477 509C503 473 548 475 558 491Q548 522 516 528Q501 523 477 509'
    :'M479 505Q510 477 558 486L549 498Q525 499 509 506Z';
  fill(c,'#461326',rim);
  fill(c,'#ffe6cf',open?'M482 506Q511 477 553 489L548 496Q523 486 491 511Z':'M484 504Q523 480 554 487L547 490Q516 488 491 505Z');
  if(open) {
    fill(c,'#ab4141','M507 523Q521 506 543 511Q526 536 507 523Z');
    fill(c,'#e0b098','M505 522L533 519L517 526Z');
  }
  line(c,ink,2.64,rim);
  fill(c,'#924c2e',open?'M510 535L537 527L526 541Z':'M514 519L544 507L534 520Z');
}

function farewell(c:Ink,blink:boolean,talk:Mouth) {
  const skin='#e58b57',ink='#1a0c13';
  if(blink) {
    fill(c,'#ca7747','M970 366L1009 345L1034 345L1048 356L1010 384L990 383Z');
    fill(c,skin,'M983 368Q1016 343 1044 354L1001 381Z');
    fill(c,ink,'M970 371Q994 373 1043 354Q1011 378 989 377Z');
    fill(c,'#fff4dc','M996 377L1023 368L1004 378L998 381Z');
    fill(c,'#bf7347','M1093 332Q1134 296 1189 290L1172 315L1123 334Z');
    fill(c,skin,'M1095 334Q1137 301 1177 301L1160 324L1121 332Z');
    line(c,'#733922',1.33,'M1110 318Q1142 298 1171 300');
    fill(c,ink,'M1094 334Q1151 314 1189 293Q1173 316 1094 334');
    fill(c,'#ffe6da','M1124 327L1171 309Q1162 321 1124 327Z');
  }
  if(!talk) return;
  fill(c,skin,'M1069 467L1116 438L1164 437L1172 451L1143 487L1118 498L1079 483Z');
  if(diction(c,talk,1115,460,70,-.292,'#894528'))return;
  const open=talk===2;
  const edge=open?'M1077 471Q1095 451 1159 445Q1148 454 1141 467Q1115 465 1102 472Q1089 471 1077 471'
    :'M1077 470Q1098 455 1161 446Q1123 461 1100 468Z';
  fill(c,'#3a0d19',edge);
  fill(c,'#efd9bc',open?'M1086 466Q1104 453 1151 448L1142 454Q1112 456 1094 467Z':'M1090 465Q1117 453 1146 450L1133 455L1097 466Z');
  if(open)fill(c,'#9b393e','M1104 470Q1123 459 1142 466Z');
  line(c,ink,2.34,edge);
  fill(c,'#844429',open?'M1106 486L1142 474L1130 487L1119 491Z':'M1103 483L1133 473L1127 483Z');
}

const signal:Key = {
  file:distress,frame:[0,0,768,1024],features:[362,317,252,235],bust:[109,0,636,636],
  mark:[500,367,1,51.3],draw:relay,close:true,
};
const goodbye:Key = {
  file:distress,frame:[768,0,768,1024],features:[959,286,241,224],bust:[35,0,654,654],
  mark:[301,339,-1,44.6],draw:farewell,close:true,
};

function urgency(c:Ink,blink:boolean,talk:Mouth) {
  const skin='#f49e72', ink='#221119';
  if(blink){
    fill(c,'#d47b52','M448 299Q482 290 519 298L547 321L548 344L479 330Z');
    fill(c,skin,'M453 303Q513 302 541 329L546 340L482 330Z');
    line(c,'#9d4f3b',1.3,'M467 311Q509 304 541 332');
    fill(c,ink,'M440 298Q489 331 545 338Q503 339 473 324L454 322L467 319L442 311L457 311Z');
    fill(c,ink,'M470 318L463 333L479 325L478 334L487 329L491 334L501 330Z');
    fill(c,'#ca7650','M612 356Q640 327 678 344L671 367L653 380L614 365Z');
    fill(c,skin,'M617 357Q639 340 667 355L656 375L617 365Z');
    line(c,'#984f38',1.33,'M620 357Q647 344 664 362');
    fill(c,ink,'M615 359Q645 377 678 357L670 368L681 367L663 373L670 379L655 375Q632 375 615 359Z');
  }
  if(!talk) return;
  fill(c,skin,'M530 464L546 451L619 447L631 475L610 507L564 507Z');
  if(diction(c,talk,587,466,79,-.032,'#9f5140','#ad4436','#e67458'))return;
  const open=talk===2;
  const rim=open?'M540 474Q584 441 619 468Q618 485 595 504Q562 498 540 474'
    :'M541 472Q582 449 618 471Q598 479 587 476Q568 470 541 472';
  fill(c,'#b4503f',open?'M537 474Q557 452 583 452Q612 448 622 469L610 477Z':'M539 472Q564 453 595 456Q613 454 621 474Z');
  fill(c,'#dc7056',open?'M538 474Q576 495 619 468Q610 543 538 474':'M541 472Q591 451 619 472Q589 507 541 472');
  fill(c,'#3b0f1f',rim);
  fill(c,'#fff8ea',open?'M545 473Q582 445 614 468L609 474Q588 462 553 476Z':'M550 470Q582 451 615 470L599 469Q587 463 550 470');
  if(open) {
    fill(c,'#a03a40','M561 490Q575 473 604 493L593 503Z');
    fill(c,'#ffe4cd','M575 495L603 495L595 502L584 500Z');
  }
  line(c,ink,2.5,rim);
  fill(c,'#ffe0ba',open?'M578 503L592 507L584 507Z':'M579 480L592 483L579 482Z');
  fill(c,'#9f5140',open?'M577 517L604 512L590 521Z':'M574 491L608 487L602 497Z');
}

function casualty(c:Ink,blink:boolean,talk:Mouth) {
  const ink='#210d15',skin='#d98251';
  if(blink) {
    // Leave the reflection on his glasses. It crosses the skin below the lashes.
    fill(c,'#b56644','M1157 388L1191 383Q1232 383 1247 405L1217 412L1189 406Z');
    fill(c,'#d18560','M1165 391Q1203 390 1235 404L1213 408L1182 400Z');
    line(c,'#87482f',1.16,'M1179 389Q1209 386 1239 405');
    fill(c,ink,'M1156 385C1190 399 1202 404 1235 405L1226 408L1230 410Q1185 407 1156 385Z');
    fill(c,'#a15d40','M1298 407L1317 396L1355 396L1348 413L1325 421L1301 414Z');
    fill(c,'#d19c89','M1301 409Q1322 400 1346 408L1331 417L1304 414Z');
    fill(c,ink,'M1298 409Q1320 417 1356 400L1351 407L1355 406Q1330 423 1298 409Z');
    line(c,'#332022',1.6,'M1357 391L1341 424');
  }
  if(!talk) return;
  const open=talk===2;
  fill(c,skin,'M1174 524L1192 512L1256 516L1270 540L1254 564L1204 560Z');
  fill(c,'#a05e40','M1263 517L1279 515L1278 535L1259 567L1250 554L1264 541Z');
  if(diction(c,talk,1234,529,80,.023,'#683120'))return;
  const rim=open?'M1183 530Q1233 514 1272 531Q1260 544 1256 551Q1229 539 1183 530'
    :'M1188 529Q1236 519 1273 530Q1251 541 1232 534Z';
  fill(c,'#39101c',rim);
  fill(c,'#f7decb',open?'M1191 529Q1234 517 1267 531L1260 536Q1231 526 1207 531Z':'M1201 528Q1233 522 1267 530L1258 532L1236 529Z');
  if(open)fill(c,'#923c43','M1228 541Q1237 534 1259 545L1256 550Z');
  line(c,ink,2.55,rim);
  fill(c,'#633322',open?'M1222 555L1257 556L1252 564Z':'M1212 548L1256 546L1248 554Z');
}
const drive:Key = {
  file:reckoning,frame:[0,0,803,1024],features:[431,283,260,243],bust:[90,0,702,702],
  mark:[574,337,1,47],draw:urgency,close:true,
};
const losses:Key = {
  file:reckoning,frame:[804,0,732,1024],features:[1150,377,215,195],bust:[44,0,685,685],
  mark:[458,400,1,45],draw:casualty,close:true,
};

function witness(c:Ink,blink:boolean,talk:Mouth) {
  const ink='#1c1015',skin='#b4603a';
  if(blink){
    fill(c,skin,'M397 329Q419 296 475 313L505 340L498 363L409 354Z');
    fill(c,'#8a442b','M403 328Q453 298 485 326Q440 320 403 338Z');
    line(c,'#783827',1.57,'M420 327Q467 306 495 348');
    fill(c,ink,'M388 320C419 337 438 348 498 356Q459 360 404 337L391 335L397 330L377 325Z');
    fill(c,ink,'M404 335L394 348L415 340L411 350L429 347L425 354L443 350L446 353L451 350Z');
    fill(c,'#a95533','M554 364Q581 339 607 346L604 392L562 381Z');
    fill(c,skin,'M556 374Q581 353 601 364L594 385Z');
    fill(c,ink,'M553 372Q589 387 613 358L605 374L611 372L601 382L602 390L593 383Q575 385 553 372Z');
    line(c,'#ffe395',2,'M594 383L603 383L608 380');
  }
  if(!talk)return;
  const open=talk===2;
  fill(c,skin,'M493 458L511 444L565 442L582 464L569 495L535 512L506 491Z');
  if(diction(c,talk,541,466,72,.047,'#60301d','#54191b','#913432'))return;
  const rim=open?'M503 470Q542 448 571 470Q561 494 546 498Q522 493 503 470'
    :'M510 468Q543 449 567 470L560 480L532 474Z';
  fill(c,'#561d1d',open?'M498 472Q531 444 549 450Q569 445 576 477Z':'M505 468Q539 441 554 451Q568 450 572 478Z');
  fill(c,'#833031',open?'M502 470L573 471Q558 539 502 470':'M509 467L571 469Q552 512 509 467');
  fill(c,'#330e1c',rim);
  fill(c,'#ffeedb',open?'M508 469Q542 451 567 469L561 475Q548 465 515 472Z':'M518 467Q541 454 563 469L559 470L538 464Z');
  if(open) fill(c,'#a63643','M522 488Q538 474 560 489Q544 502 522 488');
  line(c,ink,2.4,rim);
  line(c,'#d97763',2,open?'M537 500L545 502':'M533 482L542 483');
  fill(c,'#69301e',open?'M528 508L556 508L549 515Z':'M523 492L557 492L549 499Z');
}

function silence(c:Ink,blink:boolean,talk:Mouth) {
  const ink='#210e13',skin='#e59260';
  if(blink) {
    fill(c,'#c37650','M1147 374L1208 371L1236 386L1226 404L1179 400Z');
    fill(c,skin,'M1145 376Q1198 373 1226 401L1184 400Z');
    line(c,'#a45f3d',1.52,'M1169 382Q1199 382 1223 397');
    fill(c,ink,'M1137 366Q1176 396 1224 399L1218 401Q1169 400 1137 366');
    fill(c,skin,'M1294 412L1314 402L1345 409L1332 431L1296 418Z');
    fill(c,'#b96d43','M1295 414Q1315 391 1345 408L1343 414Q1313 408 1295 414');
    fill(c,ink,'M1294 415Q1318 426 1349 406Q1331 433 1294 415Z');
  }
  if(!talk) return;
  const open=talk===2;
  fill(c,skin,'M1192 516L1246 513L1279 524L1271 541L1256 561L1213 547Z');
  if(diction(c,talk,1243,525,67,.08,'#89452e'))return;
  const rim=open?'M1196 526Q1246 511 1274 530L1260 547Q1233 542 1196 526'
    :'M1199 524Q1249 518 1272 531L1258 533Z';
  fill(c,'#3c1120',rim);
  fill(c,'#ffe4cd',open?'M1203 526Q1245 514 1270 530L1261 532Q1243 525 1213 530Z':'M1210 524Q1246 520 1269 530L1241 526Z');
  if(open)fill(c,'#923440','M1233 539Q1246 534 1264 541L1261 547Z');
  line(c,ink,2.3,rim);
  fill(c,'#8a432d',open?'M1226 551L1259 554L1253 561Z':'M1221 542L1255 544L1245 551Z');
}

const recoil:Key = {
  file:vigil,frame:[0,0,768,1024],features:[369,299,251,224],bust:[32,0,727,727],
  mark:[520,351,1,48.4],draw:witness,close:true,
};
const homesick:Key = {
  file:vigil,frame:[768,0,768,1024],features:[1128,358,229,209],bust:[78,0,683,683],
  mark:[481,397,1,47],draw:silence,close:true,
};

export function keyFor(who:CastId, feel:Feel, flight:boolean):Key | undefined {
  if (who==='reyes' && (feel==='sad'||feel==='shock')) return losses;
  if (who==='mira' && (feel==='shout'||feel==='stern'||feel==='shock'||feel==='sad')) return drive;
  if (who==='maro') {
    if (feel==='stern'||feel==='shout'||feel==='shock') return alarm;
    if (feel==='sad') return grief;
  }
  if (who==='elias' && feel==='sad') return goodbye;
  if (who==='kaito' && (feel==='shout'||feel==='shock')) return signal;
  if (who==='kaito' && feel==='sad') return homesick;
  if (who==='juno' && flight) return blueFlight;
  if (who==='juno' && (feel==='shock'||feel==='sad'||feel==='stern')) return recoil;
}
