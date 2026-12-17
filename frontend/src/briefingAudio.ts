import synthesize from 'espeak-ng';
import wasmUrl from 'espeak-ng/dist/espeak-ng.wasm?url';

export async function createBriefingAudio(
  context:AudioContext, text:string, language:'en'|'hi'|'kn', variant:string, rate:number,
){
  const wordsPerMinute=language==='en'?150:126;
  const engine=await synthesize({
    arguments:['-b','1','-v',language+variant,'-s',String(Math.round(wordsPerMinute*rate)),'-g','2','-w','briefing.wav','--',text],
    locateFile:()=>wasmUrl,
  });
  const wav=engine.FS.readFile('briefing.wav');
  return context.decodeAudioData(wav.slice().buffer);
}
