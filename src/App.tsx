/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { SameRoadCanvas, Scene } from './components/SameRoadCanvas';
import { ambientAudio } from './components/AudioEngine';
import { 
  Volume2, 
  VolumeX, 
  ChevronRight, 
  RotateCcw, 
  Sparkles, 
  Terminal,
  Play,
  Heart
} from 'lucide-react';

// Unified Narrative Director Keyframes Mapped to coordinates and reading pace (3-5s each)
const STORY_FRAMES = [
  {
    text: "Two people started on the same road.",
    scene: Scene.BEGINNING,
    targetProgress: 395,
    duration: 4800,
  },
  {
    text: "They shared stories.",
    scene: Scene.TOGETHER,
    targetProgress: 580,
    duration: 4000,
  },
  {
    text: "They shared time.",
    scene: Scene.TOGETHER,
    targetProgress: 765,
    duration: 4000,
  },
  {
    text: "They shared a part of their lives.",
    scene: Scene.TOGETHER,
    targetProgress: 950,
    duration: 4850,
  },
  {
    text: "Time passed.",
    scene: Scene.CROSSROADS,
    targetProgress: 1010,
    duration: 3800,
  },
  {
    text: "People change.",
    scene: Scene.CROSSROADS,
    targetProgress: 1070,
    duration: 3800,
  },
  {
    text: "Dreams change.",
    scene: Scene.CROSSROADS,
    targetProgress: 1135,
    duration: 3800,
  },
  {
    text: "Directions change.",
    scene: Scene.CROSSROADS,
    targetProgress: 1200,
    duration: 4850,
  },
  {
    text: "They arrived at the crossroads.",
    scene: Scene.SEPARATION,
    targetProgress: 1325,
    duration: 4200,
  },
  {
    text: "Without anger, without failure.",
    scene: Scene.SEPARATION,
    targetProgress: 1475,
    duration: 4200,
  },
  {
    text: "Their paths slowly, gracefully split into different arcs.",
    scene: Scene.SEPARATION,
    targetProgress: 1610,
    duration: 4800,
  },
  {
    text: "Drifting apart, the glowing bond stretching thinner into the void...",
    scene: Scene.SEPARATION,
    targetProgress: 1750,
    duration: 5800,
  },
  {
    text: "Sometimes two good people simply stop walking in the same direction.",
    scene: Scene.COSMIC_REVEAL,
    targetProgress: 2500,
    duration: 4800,
  },
  {
    text: "That doesn't make either of them wrong.",
    scene: Scene.COSMIC_REVEAL,
    targetProgress: 2500,
    duration: 4800,
  },
  {
    text: "They thank each other for the part of the journey they shared.",
    scene: Scene.COSMIC_REVEAL,
    targetProgress: 2500,
    duration: 8500,
  }
];

export default function App() {
  const [started, setStarted] = useState<boolean>(false);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [currentScene, setCurrentScene] = useState<Scene>(Scene.BEGINNING);
  
  // Progress variables
  const [xProgress, setXProgress] = useState<number>(0);
  const [targetX, setTargetX] = useState<number>(0);
  const [actualDistance, setActualDistance] = useState<number>(0);
  
  // Narrative Text Sequence controller
  const [narrativeText, setNarrativeText] = useState<string>('');
  const [textOpacity, setTextOpacity] = useState<number>(1);
  const [currentFrameIndex, setCurrentFrameIndex] = useState<number>(0);
  
  // Settings
  const [isCinemaMode, setIsCinemaMode] = useState<boolean>(true);
  const [cinemaTimer, setCinemaTimer] = useState<number>(0);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(false);
  
  // Epilogue States
  const [showSpacePrompt, setShowSpacePrompt] = useState<boolean>(false);
  const [showEpilogue, setShowEpilogue] = useState<boolean>(false);
  const [epilogueStep, setEpilogueStep] = useState<number>(0);

  // References to keep animation loops accurate
  const requestRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  // Initialize audio when user starts the journey
  const handleStart = () => {
    ambientAudio.init();
    ambientAudio.resume();
    setAudioEnabled(true);
    setStarted(true);
    setCurrentFrameIndex(0);
    setXProgress(0);
  };

  // Reset helper
  const handleReset = () => {
    setCurrentScene(Scene.BEGINNING);
    setXProgress(0);
    setCurrentFrameIndex(0);
    setCinemaTimer(0);
    setShowEpilogue(false);
    setShowSpacePrompt(false);
    setEpilogueStep(0);
    setNarrativeText('');
    setTargetX(0);
    if (audioEnabled) {
      ambientAudio.updateStereoSeparation(0);
    }
  };

  // Handle keyboard listener for Space Epilogue
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showSpacePrompt && e.code === 'Space') {
        e.preventDefault();
        triggerEpilogue();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showSpacePrompt]);

  const triggerEpilogue = () => {
    setShowSpacePrompt(false);
    setShowEpilogue(true);
    setEpilogueStep(1);
    // Play warm little bell chime
    if (audioEnabled) {
      ambientAudio.playTinkle('left', 523.25, 1); // C5
      setTimeout(() => ambientAudio.playTinkle('right', 659.25, 2), 200); // E5
    }
  };

  // Step forward frame-by-frame
  const triggerNextScene = () => {
    if (currentFrameIndex < STORY_FRAMES.length - 1) {
      setCurrentFrameIndex(prev => prev + 1);
    } else {
      // Last frame step triggers Space Prompt
      setTextOpacity(0);
      setTimeout(() => {
        setNarrativeText('');
        setShowSpacePrompt(true);
      }, 550);
    }
  };

  // 1. MASTER PHYSICS SMOOTH SLIDER LOOP
  // Interpolates current xProgress mathematically towards targetX for butter 60fps
  useEffect(() => {
    if (!started) return;

    const animateX = (time: number) => {
      const dt = lastTimeRef.current ? (time - lastTimeRef.current) / 16.666 : 1;
      lastTimeRef.current = time;

      setXProgress(prev => {
        const delta = targetX - prev;
        
        // Steady constant moving velocity to keep movement perfectly uniform ("保持平均一点，不要忽快忽慢")
        const speed = 1.15 * dt; 
        
        if (Math.abs(delta) <= speed) {
          return targetX;
        }
        return prev + Math.sign(delta) * speed;
      });

      requestRef.current = requestAnimationFrame(animateX);
    };

    requestRef.current = requestAnimationFrame(animateX);
    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [targetX, started]);

  // Handle Director logic upon changing frame index
  useEffect(() => {
    if (!started) return;

    const frame = STORY_FRAMES[currentFrameIndex];
    if (!frame) return;

    // A. Play proper warm chiming when Scene changes dynamically!
    if (frame.scene !== currentScene) {
      setCurrentScene(frame.scene);
      if (audioEnabled && !isAudioMuted) {
        if (frame.scene === Scene.TOGETHER) {
          ambientAudio.playTinkle('right', 392.00, 3.5); // Warm G4 chime
        } else if (frame.scene === Scene.CROSSROADS) {
          ambientAudio.playTinkle('left', 293.66, 3.0); // Soft D4 transition chime
        } else if (frame.scene === Scene.SEPARATION) {
          ambientAudio.playTinkle('right', 440.00, 4.0); // Radiant A4 chime
        }
      }
    }

    // B. Set physics progression target
    setTargetX(frame.targetProgress);

    // C. Smooth narrative fade transitions
    setTextOpacity(0);
    const textTimer = setTimeout(() => {
      setNarrativeText(frame.text);
      setTextOpacity(1);
    }, 550);

    return () => clearTimeout(textTimer);
  }, [currentFrameIndex, started, audioEnabled, isAudioMuted, currentScene]);

  // 2. CINEMA AUTOPLAY SCENE TIMER SEQUENCER
  useEffect(() => {
    if (!started || !isCinemaMode || showEpilogue || showSpacePrompt) return;

    const frame = STORY_FRAMES[currentFrameIndex];
    if (!frame) return;

    const advanceTimer = setTimeout(() => {
      if (currentFrameIndex < STORY_FRAMES.length - 1) {
        setCurrentFrameIndex(prev => prev + 1);
      } else {
        // Automatically open the Epilogue terminal after final text completes!
        setTextOpacity(0);
        const exitTimer = setTimeout(() => {
          setNarrativeText("");
          triggerEpilogue();
        }, 550);
        return () => clearTimeout(exitTimer);
      }
    }, frame.duration);

    return () => clearTimeout(advanceTimer);
  }, [currentFrameIndex, started, isCinemaMode, showEpilogue, showSpacePrompt]);

  // Epilogue text typewriter printer simulator
  useEffect(() => {
    if (!showEpilogue) return;

    const timerLine1 = setTimeout(() => setEpilogueStep(2), 2500);
    const timerLine2 = setTimeout(() => setEpilogueStep(3), 5000);
    const timerLine3 = setTimeout(() => setEpilogueStep(4), 8500);
    const timerLine4 = setTimeout(() => setEpilogueStep(5), 11000);

    return () => {
      clearTimeout(timerLine1);
      clearTimeout(timerLine2);
      clearTimeout(timerLine3);
      clearTimeout(timerLine4);
    };
  }, [showEpilogue]);

  // Toggle Mute Audio
  const handleToggleMute = () => {
    const nextMuted = ambientAudio.toggleMute();
    setIsAudioMuted(nextMuted);
  };

  return (
    <div className="relative w-full h-screen min-h-screen justify-center items-center overflow-hidden font-sans select-none bg-[#02020a]">
      
      {/* 1. INTRO / ENTRANCE HERO LANDING FRAME */}
      {!started && (
        <div className="relative w-full h-full flex flex-col justify-center items-center z-50 px-6 text-center bg-radial from-[#04041e] via-[#020208] to-[#000000] transition-opacity duration-1000 ease-in-out">
          {/* Subtle floating background star design */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(17,24,60,0.15),transparent)] pointer-events-none" />

          <div className="max-w-2xl space-y-10">
            <div className="space-y-4">
              <span className="block text-xs uppercase tracking-[0.4em] text-cyan-400/60 font-mono">
                An Interactive Celestial Allegory
              </span>
              <h1 className="text-serif-cinzel text-5xl md:text-7xl font-light text-white tracking-[0.25em] leading-tight select-none">
                SAME ROAD
              </h1>
              <div className="w-16 h-[1px] bg-gradient-to-r from-transparent via-amber-400 to-transparent mx-auto mt-4" />
            </div>

            <p className="font-sans text-xs md:text-sm text-slate-300/85 font-light leading-relaxed max-w-lg mx-auto tracking-wide">
              &ldquo;Sometimes two good people simply stop walking in the same direction.&rdquo;
              <br />
              <br />
              An atmospheric reflection on growth, shared time, and elegant letting go. Built with cinematic particle simulations and dynamic stereophonic ambient synthesizers.
            </p>

            <div className="pt-4 space-y-4">
              <button
                id="btn-embark"
                onClick={handleStart}
                className="group relative inline-flex items-center justify-center px-8 py-3 bg-transparent text-xs text-amber-300 uppercase tracking-[0.3em] font-medium border border-amber-400/40 rounded-full cursor-pointer overflow-hidden transition-all duration-500 hover:border-amber-400 hover:text-white"
              >
                <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-amber-500/10 to-cyan-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                <Play className="w-3.5 h-3.5 mr-2 stroke-[1.5] group-hover:scale-110 transition-transform" />
                Embark Symmetrically
              </button>

              <span className="block text-[10px] font-mono text-slate-400/50">
                Recommended with headphones • Duration ~3 minutes
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 2. MAIN CORE STORY EXPERIENCE */}
      {started && (
        <div className="relative w-full h-full">
          
          {/* BACKGROUND INTERACTIVE CANVAS */}
          <SameRoadCanvas
            currentScene={currentScene}
            xProgress={xProgress}
            setActualDistance={setActualDistance}
            audioEnabled={audioEnabled && !isAudioMuted}
          />

          {/* HEADER TOP BAR (Minimalist, luxury styling) */}
          <header className="absolute top-0 left-0 w-full z-30 px-6 md:px-12 py-5 flex items-center justify-between pointer-events-none">
            <div className="flex flex-col select-none">
              <h2 className="text-serif-cinzel text-sm md:text-lg text-white font-medium tracking-[0.3em] pointer-events-auto">
                SAME ROAD
              </h2>
              <span className="text-[10px] uppercase font-mono tracking-[0.2em] text-slate-400/50 mt-1 pointer-events-auto">
                {currentScene === Scene.BEGINNING && "Scene I — Genesis"}
                {currentScene === Scene.TOGETHER && "Scene II — Merged Paths"}
                {currentScene === Scene.CROSSROADS && "Scene III — The Diverge Ahead"}
                {currentScene === Scene.SEPARATION && "Scene IV — Separation"}
                {(currentScene === Scene.COSMIC_REVEAL || currentScene === Scene.EPILOGUE) && "Scene V — Cosmic Structural Reveal"}
              </span>
            </div>

            <div className="flex items-center space-x-3 pointer-events-auto">
              {/* Cinema Auto Advance Toggle */}
              <button
                id="btn-cinema-toggle"
                onClick={() => {
                  setIsCinemaMode(!isCinemaMode);
                  // Play tiny confirmation ring
                  if (audioEnabled && !isAudioMuted) {
                    ambientAudio.playTinkle('left', 587.33, 0.5);
                  }
                }}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md border text-[10px] font-mono tracking-wider uppercase transition-all duration-300 ${
                  isCinemaMode 
                    ? 'bg-amber-400/10 border-amber-400/30 text-amber-300' 
                    : 'bg-transparent border-slate-700 text-slate-400 hover:border-slate-500'
                }`}
                title="When enabled, the story automates screen advances. When disabled, you step manually."
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isCinemaMode ? 'bg-amber-400 animate-pulse' : 'bg-slate-500'}`} />
                <span>{isCinemaMode ? "Cinema Mode / Active" : "Cinema Mode / Manual"}</span>
              </button>

              {/* Volume Switcher */}
              <button
                id="btn-volume-toggle"
                onClick={handleToggleMute}
                className="p-2.5 rounded-full border border-slate-800 bg-slate-950/60 text-slate-400 hover:text-white hover:border-slate-600 transition-all cursor-pointer"
                aria-label="Mute sound"
              >
                {isAudioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              {/* Restart */}
              <button
                id="btn-restart"
                onClick={handleReset}
                className="p-2.5 rounded-full border border-slate-800 bg-slate-950/60 text-slate-400 hover:text-white hover:border-slate-600 transition-all cursor-pointer"
                title="Restart Journey"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* 3. DYNAMIC CINEMATIC TEXT BANNER LAYER (Upper third of screen) */}
          <div className="absolute top-[28%] md:top-[25%] left-1/2 -translate-x-1/2 w-[90%] max-w-3xl text-center pointer-events-none z-20">
            <p 
              className="text-serif-cinzel font-light text-xl md:text-3xl text-white tracking-[0.2em] leading-relaxed select-none transition-all duration-1000 ease-out drop-shadow-[0_2px_15px_rgba(0,0,0,0.85)]"
              style={{ 
                opacity: textOpacity,
                transform: `translateY(${(1 - textOpacity) * 12}px)`
              }}
            >
              {narrativeText}
            </p>
          </div>

          {/* 4. SELECTION HUD / MANUAL PROGRESS BOARD (Bottom third of screen) */}
          <div className="absolute bottom-10 md:bottom-14 left-0 w-full z-30 flex flex-col items-center justify-center px-6">
            
            {/* Show manual "Next" button if cinema mode is disabled */}
            {!isCinemaMode && !showSpacePrompt && !showEpilogue && (
              <div className="flex flex-col items-center space-y-2 animate-fade-in">
                <button
                  id="btn-step-forward"
                  onClick={triggerNextScene}
                  className="group relative inline-flex items-center justify-center px-7 py-2.5 bg-slate-950/80 text-slate-200 text-[10px] uppercase tracking-[0.3em] font-mono border border-slate-800 hover:border-amber-400/40 hover:text-white rounded-full cursor-pointer overflow-hidden transition-all duration-300"
                >
                  <span>Step Forward</span>
                  <ChevronRight className="w-3.5 h-3.5 ml-1.5 group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            )}

            {/* SPACE EPILOGUE HOOK PROMPT */}
            {showSpacePrompt && (
              <div 
                className="flex flex-col items-center space-y-4 animate-fade-in"
                style={{ animationDuration: '2s' }}
              >
                <div className="w-1 h-8 bg-gradient-to-b from-amber-400/40 to-transparent" />
                
                <button
                  id="btn-reflect"
                  onClick={triggerEpilogue}
                  className="group relative inline-flex items-center justify-center px-10 py-3.5 bg-slate-950/80 text-amber-300/90 text-xs tracking-[0.3em] font-mono border border-amber-500/20 rounded hover:border-amber-400 hover:text-white cursor-pointer transition-all duration-300 max-w-xs text-center"
                >
                  <Sparkles className="w-4 h-4 mr-2 text-amber-400 animate-pulse" />
                  <span>REFLECT (SPACE)</span>
                </button>
                <span className="block text-[9px] font-mono text-slate-500 uppercase tracking-[0.15em]">
                  A quiet postscript awaits. Press Space or Click.
                </span>
              </div>
            )}

            {/* Micro progress line at very bottom edge */}
            <div className="w-28 h-[1px] bg-slate-900 rounded-full overflow-hidden mt-6">
              <div 
                className="h-full bg-gradient-to-r from-amber-400/40 to-cyan-400/40 transition-all duration-300"
                style={{ width: `${Math.min(100, (xProgress / 1750) * 100)}%` }}
              />
            </div>
          </div>

          {/* 5. FLOATING WARM TERMINAL EPILOGUE (Hidden System Message dialog modal) */}
          {showEpilogue && (
            <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
              <div className="w-full max-w-lg bg-[#05050f]/95 border border-amber-500/25 rounded-lg p-6 shadow-2xl space-y-6 relative transition-all duration-500 animate-slide-up">
                
                {/* Header detail */}
                <div className="flex items-center justify-between border-b border-slate-900 pb-3">
                  <div className="flex items-center space-x-2 text-amber-400">
                    <Terminal className="w-4 h-4 text-cyan-400" />
                    <span className="text-[11px] font-mono uppercase tracking-[0.25em]">
                      SYSTEM LOG // INTERNAL DATA
                    </span>
                  </div>
                  <div className="flex space-x-1.5">
                    <div className="w-2 h-2 rounded-full bg-slate-800" />
                    <div className="w-2 h-2 rounded-full bg-slate-800" />
                    <div className="w-2 h-2 rounded-full bg-amber-400/60" />
                  </div>
                </div>

                {/* Monospace body content - printed out sequentially with elegant delay steps */}
                <div className="space-y-4 text-xs font-mono tracking-wider leading-relaxed text-slate-300">
                  
                  {epilogueStep >= 1 && (
                    <div className="text-amber-500/70 border-l border-amber-500/20 pl-3 py-0.5 select-all">
                      &gt; cat friendship_manifest.log
                    </div>
                  )}

                  {epilogueStep >= 2 && (
                    <div className="text-slate-200 flex items-start space-x-2">
                      <span className="text-cyan-400 select-none">INFO:</span>
                      <p>One of your friends accidentally forgot tomorrow's plan.</p>
                    </div>
                  )}

                  {epilogueStep >= 3 && (
                    <div className="text-slate-300 flex items-start space-x-2 pl-3 bg-red-950/10 border-l border-red-500/20 py-1 rounded">
                      <span className="text-red-400 select-none">WARN:</span>
                      <p>She feels pretty bad about it.</p>
                    </div>
                  )}

                  {epilogueStep >= 4 && (
                    <div className="text-emerald-400 flex items-start space-x-2 bg-emerald-950/10 border-l border-emerald-500/20 py-1.5 rounded pl-3">
                      <Heart className="w-3.5 h-3.5 mt-0.5 fill-emerald-400/20 select-none" />
                      <p>But she's still looking forward to seeing you.</p>
                    </div>
                  )}

                  {epilogueStep >= 5 && (
                    <div className="mt-4 border-t border-slate-900 pt-3 flex items-center justify-between text-[11px] uppercase tracking-widest text-[#00ffcc] font-bold animate-pulse">
                      <span>Status: ERROR FIXED.</span>
                      <span className="text-[9px] font-normal text-slate-500 lowercase font-mono">
                        (ready for tomorrow)
                      </span>
                    </div>
                  )}
                </div>

                {/* System actions */}
                <div className="pt-3 border-t border-slate-900 flex justify-end space-x-3">
                  <button
                    id="btn-epilogue-restart"
                    onClick={handleReset}
                    className="px-4 py-1.5 text-[10px] font-mono uppercase tracking-widest text-slate-400 border border-slate-800 rounded hover:border-slate-600 hover:text-white cursor-pointer transition-colors"
                  >
                    Relive Journey
                  </button>
                  <button
                    id="btn-epilogue-close"
                    onClick={() => {
                      setShowEpilogue(false);
                      // Leave them on screen to gaze at the galaxy
                    }}
                    className="px-4 py-1.5 text-[10px] font-mono uppercase tracking-widest bg-cyan-950/60 text-cyan-300 border border-cyan-500/30 rounded hover:border-cyan-400 hover:text-white cursor-pointer transition-colors"
                  >
                    Gaze Outward
                  </button>
                </div>

              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
}
