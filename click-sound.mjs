// A dry, sharp plastic-switch snap: a very short, high-frequency contact
// transient with a second mechanical impact and a little body resonance.
export function clickWave(sampleRate,snapped=true){
 const duration=.112,samples=new Float32Array(Math.ceil(sampleRate*duration));
 let seed=17461,previous=0,low=0,peak=0;
 for(let i=0;i<samples.length;i++){
  const t=i/sampleRate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const noise=seed/4294967295*2-1;low=low*.82+noise*.18;
  const sharp=(noise-low)*.70+(noise-previous)*.30;previous=noise;
  const u=t-.009,second=u>=0?Math.exp(-u*350):0;
  const impact=(Math.exp(-t*510)*.92+second*.54)*sharp;
  const f=snapped?1:1.16;
  const hard=(Math.sin(2*Math.PI*1730*f*t)*.32+Math.sin(2*Math.PI*2840*f*t)*.28+Math.sin(2*Math.PI*3860*f*t)*.16)*Math.exp(-t*142);
  const body=(Math.sin(2*Math.PI*680*f*t)*.17+Math.sin(2*Math.PI*465*f*t)*.10)*Math.exp(-t*94);
  const contact=u>=0?(Math.sin(2*Math.PI*1950*f*u)*.37+Math.sin(2*Math.PI*3270*f*u)*.15)*Math.exp(-u*240):0;
  const attack=Math.min(1,t/.00028),tail=Math.min(1,(duration-t)/.006);
  samples[i]=(impact+hard+body+contact)*attack*tail;
  peak=Math.max(peak,Math.abs(samples[i]));
 }
 const target=snapped?.76:.61;
 if(peak>0)for(let i=0;i<samples.length;i++)samples[i]*=target/peak;
 return samples;
}
