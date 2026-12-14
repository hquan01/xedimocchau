import sharp from 'sharp';
import path from 'node:path';
import {copyFile} from 'node:fs/promises';
// Owner-uploaded artwork: preserve every element, never crop or stretch.
const root=process.cwd();
const source=path.join(root,'public','f83f46c9-8949-4041-b1d3-21bfe9f63410.png');
const output=path.join(root,'public','og-mocchau-travel-20261214.jpg');
await sharp(source).resize(1200,630,{fit:'contain',background:'#103c30'}).jpeg({quality:92,mozjpeg:true}).toFile(output);
const meta=await sharp(output).metadata();
if(meta.width!==1200||meta.height!==630)throw Error('Invalid share image size');
await copyFile(output,path.join(root,'public','og-mocchau-1200x630.jpg'));
console.log('Generated owner-approved social preview:',output);
