import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as Slider from '@radix-ui/react-slider';
import * as Toggle from '@radix-ui/react-toggle';
import { Play, Pause, Maximize, Minimize, AudioLines, Check, ArrowRight, Volume2, VolumeX, SquareCheckBig, RotateCcw } from 'lucide-react';
import levels from './waveform.json';

// Heights are peaks from the narration in feedback.mp4.
const wave = levels.map((h,i)=>`M${2+i*4} ${14-h/2}v${h}`).join('');
const stamp = seconds => '0:0' + Math.floor(seconds);

function VoiceTrack({time,duration,seek}) {
  return <Slider.Root className="voice-track" max={duration} step={0.05}
    value={[time]} onValueChange={([value])=>seek(value)}>
    <Slider.Track>
      <svg viewBox="0 0 376 28" preserveAspectRatio="none" aria-hidden="true">
        <path d={wave}/>
        <path d={wave} className="played-audio" style={{clipPath:`inset(0 ${100-time*100/duration}% 0 0)`}}/>
      </svg>
    </Slider.Track>
    <Slider.Thumb aria-label="Seek button review" aria-valuetext={stamp(time)} />
  </Slider.Root>;
}

function Task({done}) {
  return <div className={'clip-task'+(done?' applied':'')}>
    <span className="task-icon">{done?<Check/>:<SquareCheckBig/>}</span>
    <div><strong>{done?'Button updated':'Rename button'}</strong>
      <div className="edit-label"><s>Continue</s><ArrowRight/><b>Continue to payment</b></div>
    </div>
  </div>;
}

function Showcase() {
  const video=useRef(null);
  const box=useRef(null);
  const [playing,setPlaying]=useState(false);
  const [time,setTime]=useState(0);
  const [duration,setDuration]=useState(6.83);
  const [muted,setMuted]=useState(false);
  const [expanded,setExpanded]=useState(false);
  const [error,setError]=useState(false);
  const ended=time>=duration-.02;
  const label=playing?'Pause example':ended?'Replay example':'Play example';
  const Icon=playing?Pause:ended?RotateCcw:Play;

  useEffect(()=>{
    const clip=video.current;
    const stop=()=>clip.pause();
    const exclusive=e=>{if(e.target!==clip) stop()};
    const changed=()=>setExpanded(document.fullscreenElement===box.current);
    const observer=new IntersectionObserver(([e])=>{if(!e.isIntersecting) stop()});
    observer.observe(clip);
    document.addEventListener('play',exclusive,true);
    document.addEventListener('fullscreenchange',changed);
    const actions=['record','open','watch','preview','help'].map(id=>document.getElementById(id));
    actions.forEach(el=>el.addEventListener('click',stop));
    return ()=>{
      observer.disconnect();
      document.removeEventListener('play',exclusive,true);
      document.removeEventListener('fullscreenchange',changed);
      actions.forEach(el=>el.removeEventListener('click',stop));
    };
  },[]);

  function toggle(){
    const clip=video.current;
    if(!clip.paused) return clip.pause();
    document.getElementById('video').pause();
    if(ended) clip.currentTime=0;
    clip.play().catch(e=>{if(e.name!=='AbortError')setError(true)});
  }
  async function expand(){
    try{
      if(document.fullscreenElement) await document.exitFullscreen();
      else if(box.current.requestFullscreen) await box.current.requestFullscreen();
      else video.current.webkitEnterFullscreen?.();
    }catch{video.current.webkitEnterFullscreen?.()}
  }
  function seek(value){
    video.current.currentTime=value;
    setTime(value);
  }
  return <div className="clip-frame" ref={box} role="group" aria-label="Sample design feedback">
    <div className="clip-chrome">
      <div className="window-dots" aria-hidden="true"><i/><i/><i/></div>
      <span><AudioLines/> Button review</span>
      <button aria-label={expanded?'Exit full screen':'Expand example'} onClick={expand}>
        {expanded?<Minimize/>:<Maximize/>}
      </button>
    </div>
    <div className="clip-screen">
      <video ref={video} id="feedbackClip" preload="none" playsInline poster="/feedback.webp"
        src="/feedback.mp4" muted={muted} aria-label="Reviewer asks to rename the Continue button"
        onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)}
        onTimeUpdate={e=>setTime(e.target.currentTime)}
        onLoadedMetadata={e=>setDuration(e.target.duration)} onError={()=>setError(true)}>
        <track src="/feedback.vtt" kind="captions" srcLang="en" label="English"/>
      </video>
      <button tabIndex={-1} aria-label={label} onClick={toggle} className="play-surface" disabled={error}/>
      {time>0&&!ended&&<div className="clip-captions">{time<3.28?'Change this button to “Continue to payment”.':'That way, I know I’m not placing the order yet.'}</div>}
    </div>
    <div className="clip-deck">
      {error?<a href="/#demo">Watch the full demo instead</a>:<>
        <button className="clip-play" aria-label={label} onClick={toggle}><Icon fill={ended?'none':'currentColor'}/></button>
        <VoiceTrack time={time} duration={duration} seek={seek}/>
        <span>{stamp(time)} / 0:07</span>
        <Toggle.Root aria-label="Mute example" pressed={muted} onPressedChange={setMuted}>
          {muted?<VolumeX/>:<Volume2/>}
        </Toggle.Root>
      </>}
    </div>
    <Task done={time>=4.95}/>
  </div>;
}
createRoot(document.getElementById('showcase')).render(<Showcase/>);
