import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as Slider from '@radix-ui/react-slider';
import * as Toggle from '@radix-ui/react-toggle';
import { Play, Pause, Maximize, Minimize, AudioLines, Check, ArrowRight, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import levels from './waveform.json';

// Each recording includes one spoken request and a preview of the change.
const clips = [
  {id:'feedback', label:'Button review', title:'Rename button', before:'Continue', after:'Continue to payment',
    appliesAt:4.95, duration:6.83},
  {id:'finish', label:'Typography review', title:'Bold selected finish', before:'Sand', after:'Sand',
    appliesAt:3.59, duration:6},
  {id:'trail', label:'Layout review', title:'Move availability', before:'Below heading', after:'Above heading',
    appliesAt:3.53, duration:6}
].map(clip=>({...clip,wave:levels[clip.id].map((h,i)=>`M${2+i*4} ${14-h/2}v${h}`).join('')}));
const stamp = seconds => '00:'+String(Math.floor(seconds)).padStart(2,'0');

function VoiceTrack({clip,time,duration,seek}) {
  return <Slider.Root className="voice-track" max={duration} step={0.05}
    value={[time]} onValueChange={([value])=>seek(value)}>
    <Slider.Track>
      <svg viewBox="0 0 376 28" preserveAspectRatio="none" aria-hidden="true">
        <path d={clip.wave}/>
        <path d={clip.wave} className="played-audio" style={{clipPath:`inset(0 ${100-time*100/duration}% 0 0)`}}/>
      </svg>
    </Slider.Track>
    <Slider.Thumb aria-label={'Seek '+clip.label.toLowerCase()} aria-valuetext={stamp(time)} />
  </Slider.Root>;
}

function Examples({selected,choose,playing}) {
  return <div className="examples-strip" role="group" aria-label="Choose a review">
    {clips.map(clip=><button key={clip.id} type="button" aria-pressed={selected===clip}
      aria-label={clip.label} title={clip.label} onClick={()=>choose(clip)}>
      <img src={'/'+clip.id+'-thumb.webp'} alt=""/>
      {selected===clip && playing && <AudioLines/>}
    </button>)}
  </div>;
}

function Task({clip,done,play,disabled}) {
  return <button type="button" className={'clip-task'+(done?' applied':'')} onClick={play}
      disabled={disabled}>
    <span className="replay-label">Replay request</span>
    <span className="task-icon">{done?<Check/>:<Play/>}</span>
    <span className="task-text">
      <strong>{clip.title}</strong>
      <span className="edit-label">
        <span className="old-label">{clip.before}</span><ArrowRight/><b>{clip.after}</b>
      </span>
    </span>
  </button>;
}

function Showcase() {
  const video=useRef(null);
  const box=useRef(null);
  const [clip,setClip]=useState(clips[0]);
  const [playing,setPlaying]=useState(false);
  const [time,setTime]=useState(0);
  const [duration,setDuration]=useState(clip.duration);
  const [caption,setCaption]=useState('');
  const [muted,setMuted]=useState(false);
  const [expanded,setExpanded]=useState(false);
  const [error,setError]=useState(false);
  const ended=time>=duration-.02;
  const label=playing?'Pause example':ended?'Replay example':'Play example';
  const Icon=playing?Pause:ended?RotateCcw:Play;

  useEffect(()=>{
    const player=video.current;
    const stop=()=>player.pause();
    const exclusive=e=>{if(e.target!==player) stop()};
    const changed=()=>setExpanded(document.fullscreenElement===box.current);
    const observer=new IntersectionObserver(([e])=>{if(!e.isIntersecting) stop()});
    observer.observe(player);
    const captions=player.textTracks[0];
    const showCaption=()=>setCaption(captions.activeCues?.[0]?.text||'');
    captions.mode='hidden';
    captions.addEventListener('cuechange',showCaption);
    document.addEventListener('play',exclusive,true);
    document.addEventListener('fullscreenchange',changed);
    const actions=['record','open','watch','preview','help','trySample'].map(id=>document.getElementById(id)).filter(Boolean);
    actions.forEach(el=>el.addEventListener('click',stop));
    return ()=>{
      observer.disconnect();
      captions.removeEventListener('cuechange',showCaption);
      document.removeEventListener('play',exclusive,true);
      document.removeEventListener('fullscreenchange',changed);
      actions.forEach(el=>el.removeEventListener('click',stop));
    };
  },[clip]);

  function choose(next){
    if(next===clip)return;
    video.current.pause();
    setPlaying(false);
    setTime(0);
    setCaption('');
    setError(false);
    setDuration(next.duration);
    setClip(next);
  }
  function play(restart){
    const player=video.current;
    document.getElementById('video').pause();
    if(restart||ended) player.currentTime=0;
    player.play().catch(e=>{if(player===video.current && e.name!=='AbortError')setError(true)});
  }
  function toggle(){
    if(video.current.paused) play(false);
    else video.current.pause();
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
  const length=Math.round(duration);
  return <div className="clip-frame" ref={box} role="group" aria-label="Sample design feedback" data-example={clip.id}>
    <div className="clip-chrome">
      <div className="window-dots" aria-hidden="true"><i/><i/><i/></div>
      <span aria-live="polite"><AudioLines/> {clip.label}</span>
      <button aria-label={expanded?'Exit full screen':'Expand example'} onClick={expand}>
        {expanded?<Minimize/>:<Maximize/>}
      </button>
    </div>
    <div className="clip-screen">
      <video key={clip.id} ref={video} id="feedbackClip" preload="none" playsInline poster={'/'+clip.id+'.webp'}
        src={'/'+clip.id+'.mp4'} muted={muted} aria-label={clip.title}
        onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)}
        onTimeUpdate={e=>setTime(e.target.currentTime)}
        onLoadedMetadata={e=>setDuration(e.target.duration)} onError={()=>setError(true)}>
        <track src={'/'+clip.id+'.vtt'} kind="captions" srcLang="en" label="English"/>
      </video>
      <button tabIndex={-1} aria-label={label} onClick={toggle} className="play-surface" disabled={error}/>
      {caption&&!ended&&<div className="clip-captions">{caption}</div>}
    </div>
    <div className="clip-deck">
      {error?<a href="/#demo">Watch the full demo instead</a>:<>
        <button className="clip-play" aria-label={label} onClick={toggle}><Icon fill={ended?'none':'currentColor'}/></button>
        <VoiceTrack clip={clip} time={time} duration={duration} seek={seek}/>
        <span>{stamp(ended?length:time)} / {stamp(length)}</span>
        <Toggle.Root aria-label="Mute example" pressed={muted} onPressedChange={setMuted}>
          {muted?<VolumeX/>:<Volume2/>}
        </Toggle.Root>
      </>}
    </div>
    <div className="clip-examples">
      <Examples selected={clip} choose={choose} playing={playing}/>
      <Task clip={clip} done={time>=clip.appliesAt} play={()=>play(true)} disabled={error}/>
    </div>
  </div>;
}
createRoot(document.getElementById('showcase')).render(<Showcase/>);
