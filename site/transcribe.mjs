// Module worker: speech to timed words, entirely on this device. The model is a
// public file from Hugging Face, pinned to one revision and cached by the browser.
import {pipeline,env} from '@huggingface/transformers';
import {stretches} from '../dist/voice-notes.mjs';
const rate=16000;
// Its own cache loads the runtime from a blob: script, which our security policy blocks.
env.useWasmCache=false;
env.backends.onnx.wasm.wasmPaths={mjs:'/ort-wasm-simd-threaded.mjs',wasm:'/ort-wasm-simd-threaded.wasm'};
self.onmessage=async({data:audio})=>{
  const parts=stretches(audio,rate);
  const words=[];
  let step='model';
  try {
    if(parts.length){
      const listen=await pipeline('automatic-speech-recognition','onnx-community/whisper-base.en_timestamped',{
        dtype:'q8',device:'wasm',revision:'fa239a41836c3305f6beec180e5940f3823ff5b8',
        progress_callback:p=>{if(p.status==='progress_total')self.postMessage({loaded:p.loaded,total:p.total})}
      });
      step='speech';
      for(const [start,end] of parts){
        self.postMessage({heard:start/audio.length});
        const {chunks}=await listen(audio.subarray(start,end),{return_timestamps:'word'});
        for(const {text,timestamp:[from,to]} of chunks)
          if(from!==null && !/[\[\]()♪*]/.test(text))words.push({text,start:start/rate+from,end:start/rate+(to??from)});
      }
    }
    self.postMessage({words});
  } catch(error) {
    console.error(error);
    self.postMessage({failed:step});
  }
};
