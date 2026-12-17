declare module 'espeak-ng' {
  export default function synthesize(options:{
    arguments:string[];
    locateFile:(path:string)=>string;
  }):Promise<{FS:{readFile:(name:string)=>Uint8Array<ArrayBuffer>}}>;
}
