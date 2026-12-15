import {Input,BlobSource,MP4,WEBM,Output,BufferTarget,Mp4OutputFormat,Conversion} from 'mediabunny';

// MediaRecorder produces fragmented MP4 or WebM. Repackage the encoded tracks
// in memory so the regular upload validator can read the complete sample table.
export async function packageRecording(blob) {
  const input=new Input({source:new BlobSource(blob),formats:[MP4,WEBM]});
  try {
    if (!await input.getPrimaryVideoTrack() || !await input.getPrimaryAudioTrack()) throw Error('Missing track');
    const output=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target:new BufferTarget()});
    const job=await Conversion.init({input,output,tracks:'primary'});
    if (!job.isValid || job.discardedTracks.length) throw Error('Unsupported tracks');
    await job.execute();
    return new File([output.target.buffer],'Screen review.mp4',{type:'video/mp4'});
  } finally {input.dispose()}
}
