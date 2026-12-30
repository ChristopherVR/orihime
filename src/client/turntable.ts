import type { TrackId } from '../sim/stages.ts';
import { RECORDS, recording } from '../story/records.ts';

type Channel = { ctx: AudioContext; destination: AudioNode };
type Needle = { src: AudioBufferSourceNode; gain: GainNode; ctx: AudioContext; began: number };

/** Downsample the actual performance for the seek control. Cost is independent
 * of track length. This never runs on the animation or audio thread per tick. */
export function peaks(buffer: AudioBuffer, count=115) {
  const data=buffer.getChannelData(0), width=data.length/count;
  const out:number[]=[];
  let peak=.0001;
  for(let i=0;i<count;i++) {
    let sum=0;
    for(let n=0;n<128;n++) sum+=(data[Math.floor((i+(n+.5)/128)*width)] ?? 0)**2;
    const rms=Math.sqrt(sum/128);
    peak=Math.max(peak,rms);
    out.push(rms);
  }
  return out.map(v=>(v/peak)**.62);
}

/** Separate from the adaptive battle score. The cursor follows Web Audio
 * time, including application suspends. Returning to the deck releases the
 * source and the buffer reference while retaining a position in seconds. */
export class Turntable {
  id: TrackId | null=null;
  paused=false;
  repeat=false;
  failed=false;
  private active=false;
  private pending=false;
  private token=0;
  private offset=0;
  private needle: Needle | null=null;
  private buffer: AudioBuffer | null=null;
  private queue=RECORDS.map(t=>t.id);
  waveform:number[]=[];
  private readonly outlet:()=>Channel|null;
  private readonly load:(id:TrackId)=>Promise<AudioBuffer|null>;

  constructor(outlet:()=>Channel|null, load:(id:TrackId)=>Promise<AudioBuffer|null>) {
    this.outlet=outlet;
    this.load=load;
  }

  get running() {return this.needle!==null;}
  get length() {return this.buffer?.duration ?? (this.id ? recording(this.id).seconds : 0);}
  get position() {
    const n=this.needle;
    return n ? Math.min(this.length,Math.max(0,n.ctx.currentTime-n.began)) : this.offset;
  }
  private lift() {
    const n=this.needle;
    if (!n) return;
    this.offset=this.position;
    this.needle=null;
    n.src.onended=null;
    n.gain.gain.setTargetAtTime(0,n.ctx.currentTime,.018);
    n.src.stop(n.ctx.currentTime+.1);
  }
  private release() {
    this.lift();
    this.token++;
    this.pending=false;
    this.buffer=null;
  }
  stop() {
    this.release();
    this.id=null;
    this.offset=0;
    this.paused=this.failed=false;
    this.waveform=[];
  }
  play(id:TrackId,list?:TrackId[]) {
    this.stop();
    if (list?.length && list.includes(id)) this.queue=[...list];
    this.id=id;
    this.start();
  }
  step(delta:-1|1) {
    const i=this.id ? this.queue.indexOf(this.id) : -1;
    const index=i<0 ? (delta===1?0:this.queue.length-1) : (i+delta+this.queue.length)%this.queue.length;
    this.play(this.queue[index]!);
  }
  toggle() {
    if (!this.id) return;
    if (this.failed) { this.failed=false; this.paused=false; }
    else this.paused=!this.paused;
    if (this.paused) this.lift();
    else this.start();
  }
  seek(at:number) {
    if(!this.id || !Number.isFinite(at)) return;
    this.lift();
    this.offset=Math.max(0,Math.min(at,this.length-.04));
    this.start();
  }
  /** True only while the listener is in range and a record is selected. */
  listen(present:boolean) {
    if(this.active && !present) this.release();
    this.active=present;
    if(present && !this.needle && !this.pending && this.id && !this.paused && !this.failed) this.start();
  }
  private start() {
    if(!this.active || this.paused || this.failed || !this.id || this.pending || this.needle) return;
    const output=this.outlet();
    if(!output) return;
    if(!this.buffer) {
      const token=++this.token;
      this.pending=true;
      void this.load(this.id).catch(()=>null).then(b=>{
        if (token!==this.token) return;
        this.pending=false;
        if(!b) {this.failed=true; return;}
        this.buffer=b;
        this.waveform=peaks(b);
        this.start();
      });
      return;
    }
    const {ctx,destination}=output;
    const at=ctx.currentTime;
    const src=new AudioBufferSourceNode(ctx,{buffer:this.buffer});
    const gain=new GainNode(ctx,{gain:0});
    src.connect(gain).connect(destination);
    gain.gain.setTargetAtTime(1,at,.019);
    const pos=Math.min(this.offset,Math.max(0,this.buffer.duration-.04));
    this.needle={src,gain,ctx,began:at-pos};
    src.onended=()=>{
      if(this.needle?.src!==src || !this.id || !this.active) return;
      this.needle=null;
      if(this.repeat || this.queue.length===1) {this.offset=0;this.start();}
      else this.step(1);
    };
    src.start(at,pos);
  }
}
