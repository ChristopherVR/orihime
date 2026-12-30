import type { HeroId } from '../sim/types.ts';
import { fill, line, type Art } from './ink.ts';
import first from './art/painted/return-1.webp';
import second from './art/painted/return-2.webp';

/** Hold the hand over the heart through the vote, including a long blink
 * when the rescue tally appears. Each lid follows the actor's eyeline. */
export const salute: Record<HeroId,Art> = {
  kaito:{
    file:first,frame:[0,0,768,1024],bust:[92,0,576,576],features:[371,165,174,79],
    draw(c,shut) {
      if(!shut)return;
      fill(c,'#eda56e','M384 181 Q411 173 438 183 L454 201 432 208 399 199Z M492 212 Q506 192 524 210 L524 227 Q505 228 492 216Z');
      line(c,'#b56a45',2.2,'M395 182 Q427 177 441 191 M495 209 Q506 201 520 210');
      fill(c,'#291418','M382 187 Q413 202 447 198 Q419 206 389 193 L380 188 L392 191Z M492 215 Q509 223 526 218 Q520 228 492 217Z');
    }
  },
  mira:{
    file:first,frame:[768,0,768,1024],bust:[94,0,582,582],features:[1136,178,200,86],
    draw(c,shut) {
      if(!shut)return;
      fill(c,'#f6ad81','M1145 197 Q1171 183 1202 191 Q1228 203 1223 222 L1196 222 Q1166 220 1145 197 M1265 230 Q1276 206 1298 216 L1314 229 1294 244 1269 239Z');
      line(c,'#ac5231',2.1,'M1164 195 Q1194 190 1217 207 M1272 228 Q1284 218 1299 223');
      fill(c,'#22111b','M1148 201 Q1178 218 1216 217 Q1189 225 1160 213 L1147 210 1158 210 1148 204 1159 206Z M1266 231 Q1284 241 1312 225 L1308 232 1314 231 Q1299 239 1292 239 Q1277 240 1266 233');
    }
  },
  juno:{
    file:second,frame:[0,0,768,1024],bust:[105,0,610,610],features:[370,195,176,77],
    draw(c,shut) {
      if(!shut)return;
      fill(c,'#af603b','M379 209 Q409 204 437 210 L462 230 455 239 406 237Z M497 244 Q507 225 531 232 L535 254 507 250Z');
      line(c,'#733d27',2,'M398 212 Q431 207 451 225 M502 243 Q516 232 527 240');
      fill(c,'#221018','M381 214 Q400 226 420 227 Q443 229 458 234 Q430 236 402 228 L386 226 399 225 384 219 395 220Z M498 244 Q518 252 538 241 L534 247 539 246 Q521 257 498 246');
    }
  },
  reyes:{
    file:second,frame:[768,0,768,1024],bust:[88,0,578,578],features:[1124,187,159,64],
    draw(c,shut) {
      if(!shut)return;
      fill(c,'#db8c58','M1135 199 L1155 194 1184 198 1190 208 1182 214 1144 211Z M1232 211 Q1244 200 1264 210 L1259 224 1233 222Z');
      line(c,'#784029',1.7,'M1146 199 Q1169 196 1181 204 M1235 209 Q1247 206 1257 211');
      line(c,'#301b1b',3.5,'M1139 201 Q1155 210 1182 209 M1231 215 Q1245 222 1261 218');
    }
  },
};
