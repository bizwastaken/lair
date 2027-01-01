import type {PortraitCrop} from './webParty';

export async function cropPortrait(data:string,crop:PortraitCrop){
  const image=new Image();
  image.src=data;
  await image.decode();
  // Wayfarer measures x, y and the square size in units of the image width.
  const {naturalWidth:width,naturalHeight:height}=image;
  const size=Math.min(crop.size*width,width,height);
  const x=Math.max(0,Math.min(crop.x*width,width-size));
  const y=Math.max(0,Math.min(crop.y*width,height-size));
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=Math.max(1,Math.min(384,Math.round(size)));
  const context=canvas.getContext('2d');
  if(!context)throw Error('Could not crop the portrait');
  context.drawImage(image,x,y,size,size,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/png');
}
