async function renderCharacter(canvas, preset, age, color, resolve = x => x) {
  const load = path => new Promise((ok,fail)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>fail(new Error('Cannot load '+path));i.src=resolve(path)});
  const original=await load(preset.path), out=document.createElement('canvas');out.width=240;out.height=400;
  const ctx=out.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;ctx.drawImage(original,0,0);
  if(color){
    const mask=await load(preset.hair_mask);const mc=document.createElement('canvas');mc.width=240;mc.height=400;const mx=mc.getContext('2d',{willReadFrequently:true});mx.drawImage(mask,0,0);
    const md=mx.getImageData(0,0,240,400).data, img=ctx.getImageData(0,0,240,400), pix=img.data;
    const target=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)), [lo,hi]=preset.hair_luminance;
    for(let i=0;i<pix.length;i+=4){if(!md[i+3]||!pix[i+3])continue;const l=.299*pix[i]+.587*pix[i+1]+.114*pix[i+2];const w=Math.max(0,Math.min(1,(l-20)/18))*md[i+3]/255;const f=.58+.60*Math.max(-.55,Math.min(1.3,(l-lo)/(hi-lo)));for(let k=0;k<3;k++)pix[i+k]=Math.round(pix[i+k]*(1-w)+Math.max(0,Math.min(255,target[k]*f))*w);}
    ctx.putImageData(img,0,0);
  }
  canvas.width=240;canvas.height=400;const dest=canvas.getContext('2d');dest.imageSmoothingEnabled=false;dest.drawImage(out,0,0);
}