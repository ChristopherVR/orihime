import type { FilmId } from './films.ts';
import { NIGHT, PIER } from './nightforge.ts';

/** The four close-ups shared by the live chapter and the portrait viewer.
 * These are exact poses. Scene navigation starts a little earlier. */
export const nightforgeStills = {
  glove: 71.34, hands: 163.76, face: 169.11, tear: 241.17,
} as const;
export type NightforgeStill = keyof typeof nightforgeStills;

/** Start in the breath before a line. The still comes later, at a
 * readable pose. Only the archive offers these scene changes. */
export type Moment = readonly [from:number, frame:number, title:string];
export const programme:Partial<Record<FilmId,readonly Moment[]>> = {
  saturn:[
    [0,5.8,'The first ferry'],
    [10,20.39,'Seven warships'],
    [31,41.62,'Magpie to patrol'],
    [49,61.34,'The looms'],
    [70.5,79.32,'Eight minutes'],
    [89.2,91.61,'Earth under the Pall'],
    [111.15,119.7,'The call from Lys'],
    [126,129.62,'Thirty-one ships'],
    [139.75,146.38,'The Penelope'],
    [151.55,158.42,'Blue Flight'],
    [161.65,167.81,'The broadside'],
    [175.5,181.57,'The courier'],
  ],
  dawn:[
    [0,6.32,'Breakaway'],
    [10.64,15.83,'District Six'],
    [24.77,36.98,'Three seconds'],
    [39.54,45.28,'Overdrive'],
    [53.54,57.88,'Fire'],
    [62.86,71.37,'Blue Flight'],
    [85.99,90.53,'Ashfall'],
  ],
  forgeOut:[
    [0,1.48,'The surrender'],
    [10.86,20.31,'A race to the quay'],
    [NIGHT.ice,39.85,'The last ferry'],
    [54.64,58.19,'His coat'],
    [NIGHT.remember-.7,nightforgeStills.glove,'The empty seat'],
    [NIGHT.fleet,92.46,'The Regent’s offer'],
    [PIER.memoryOut,111.3,'The order'],
    [120.26,125.64,'The mains'],
    [134.11,139.24,'The broken catch'],
    [154.94,163.31,'Come with me'],
    [168.12,171.14,'At Jupiter'],
    [179.01,190.35,'The crossing'],
    [202.21,204.31,'Two knocks'],
    [209.51,216.93,'Cut the thread'],
    [PIER.light,nightforgeStills.tear,'First light'],
    [PIER.sun,253.04,'A break in the Pall'],
    [PIER.move,295.37,'The first fold'],
    [PIER.letter,325.4,'The letter'],
  ],
  reefIn:[
    [0,3.63,'The failed jump'],
    [7.95,12.76,'Engine three'],
    [16.89,21.52,'A distress call'],
    [32.32,40.85,'The wrecks'],
    [43.12,44.91,'The impact'],
    [52.39,58.34,'Dead astern'],
    [64.28,70.61,'Hard to port'],
  ],
  reefOut:[
    [0,3.28,'A silent watch'],
    [6.38,20.04,'The last order'],
    [26.36,35.26,'Open a channel'],
    [41.42,47.93,'Off watch'],
    [57.39,61.36,'The cracked lens'],
    [68.89,76.04,'The glass beaches'],
  ],
  crossing:[
    [0,7.31,'Last calls'],
    [10.28,17.87,'Juno’s sisters'],
    [22.81,27.48,'The Director'],
    [31.92,37.71,'Beyond the Rim'],
    [41.7,45.89,'The stitch'],
    [49.39,54.57,'Andromeda'],
  ],
  afterglow:[
    [0,2.6,'The signal'],
    [4.71,9.32,'The sisters'],
    [13.85,17.38,'The orange'],
    [21.24,24.23,'The logbook'],
    [28.73,31.15,'The lamp'],
    [40.14,43.46,'Outbound'],
    [47.6,50.37,'Honour flight'],
    [54.4,57.77,'The ledger'],
    [61.1,65.6,'The lookout'],
    [68.68,71.04,'A distant star'],
  ],
};
