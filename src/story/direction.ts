import type { CastId } from './cast.ts';
import type { Line } from './scenes.ts';

/** A line with an absolute score time, delivered on the current set unless
 * a close-up is requested. Keeps the performance and shot on one clock. */
export function line(at:number,who:CastId,text:string,feel:NonNullable<Line['how']>['feel'],cut:NonNullable<Line['how']>['cut']='wide'):Line {
  return {at,who,text,how:{feel,cut}};
}

/** Seconds from the start of Maro's recorded line to the armrest click.
 * A negative offset picks up the key just before the first word. */
export function transmit(take:Line, offset=-.12, insert=false):Line {
  return {...take,channel:{offset,insert}};
}
