import React, { useState, useEffect, useRef } from 'react';
import VoiceInputComponent from './VoiceInputComponent';
import AIInterviewerAvatar from './AIInterviewerAvatar';

export default function ActiveInterviewScreen({ session, token, onCompleteInterview, onCancelSession }) {
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [userAnswerText, setUserAnswerText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [secondsRemaining, setSecondsRemaining] = useState((session?.durationMinutes || 15) * 60);
  const [isCompleted, setIsCompleted] = useState(false);

  // Interview Progression Phases: 'answering' | 'evaluating'
  const [phase, setPhase] = useState('answering');
  const [botDialogue, setBotDialogue] = useState(null);
  const answeredTranscriptRef = useRef([]);

  // AI Voice & Speech Controls
  const [isAIBotSpeaking, setIsAIBotSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [speechWarning, setSpeechWarning] = useState(null);
  const [silencePromptBanner, setSilencePromptBanner] = useState(false);

  // Proctoring States
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showFullscreenOverlay, setShowFullscreenOverlay] = useState(false);
  const [integrityScore, setIntegrityScore] = useState(100);
  const [proctorLogs, setProctorLogs] = useState([]);
  const [activeWarningBanner, setActiveWarningBanner] = useState(null);

  // Violation Counters
  const [fullscreenExits, setFullscreenExits] = useState(0);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [gazeWarnings, setGazeWarnings] = useState(0);
  const [cameraStatus, setCameraStatus] = useState('centered'); // 'centered' | 'looking_away' | 'no_face' | 'multiple_faces'

  // Webcam & Audio Stream Refs
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const [camEnabled, setCamEnabled] = useState(false);
  const [micVolume, setMicVolume] = useState(0);
  const [isFaceDetected, setIsFaceDetected] = useState(true);

  // Anti-false alarm consecutive fault tick counters (~1 tick = 1.1s)
  const noFaceTicksRef = useRef(0);
  const gazeAwayTicksRef = useRef(0);
  const multipleFacesTicksRef = useRef(0);
  const silenceSecondsRef = useRef(0);
  const lastWarningTimeRef = useRef(0);
  const lastSpokenWarningTimeRef = useRef(0);

  // 1. Initialize current question
  useEffect(() => {
    if (session?.questionsList && session.questionsList.length > 0) {
      const idx = session.currentQuestionIndex || 0;
      setCurrentQuestion(session.questionsList[idx] || session.questionsList[0]);
    }
  }, [session]);

  // 2. Countdown timer effect
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsRemaining(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // 3. Request Fullscreen on mount & listen to changes
  useEffect(() => {
    const enterFullscreen = async () => {
      try {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
          setIsFullscreen(true);
        }
      } catch (err) {
        console.warn('Initial fullscreen request suppressed by browser policy:', err);
      }
    };

    enterFullscreen();

    const handleFullscreenChange = () => {
      const isFull = !!document.fullscreenElement;
      setIsFullscreen(isFull);
      if (!isFull && !isCompleted) {
        setShowFullscreenOverlay(true);
        recordViolation('Fullscreen Exited', 'Warning: Fullscreen exited! Please remain in full screen during the interview.');
      } else {
        setShowFullscreenOverlay(false);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [isCompleted]);

  // 4. Tab Switch & Window Blur Detection
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && !isCompleted) {
        recordViolation('Tab Switch', 'Warning: Tab switch detected! Please stay focused on the interview screen.');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isCompleted]);

  // 5. Initialize Webcam & Audio Stream for Proctoring
  useEffect(() => {
    let audioContext = null;
    let analyser = null;
    let microphone = null;
    let animFrameId = null;

    const startMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user' },
          audio: true
        });

        mediaStreamRef.current = stream;
        setCamEnabled(true);

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        // Web Audio API for Live Volume Meter
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          audioContext = new AudioCtx();
          analyser = audioContext.createAnalyser();
          analyser.fftSize = 256;
          microphone = audioContext.createMediaStreamSource(stream);
          microphone.connect(analyser);

          const dataArray = new Uint8Array(analyser.frequencyBinCount);

          const checkAudioLevel = () => {
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
              sum += dataArray[i];
            }
            const avg = sum / dataArray.length;
            const normalized = Math.min(Math.round((avg / 128) * 100), 100);
            setMicVolume(normalized);

            // If candidate is speaking, reset silence timer & dismiss banner
            if (normalized > 14) {
              silenceSecondsRef.current = 0;
              setSilencePromptBanner(false);
            }

            animFrameId = requestAnimationFrame(checkAudioLevel);
          };

          checkAudioLevel();
        }
      } catch (err) {
        console.warn('Webcam/Microphone access not available or denied:', err);
        setCamEnabled(false);
      }
    };

    startMedia();

    return () => {
      if (animFrameId) cancelAnimationFrame(animFrameId);
      if (audioContext && audioContext.state !== 'closed') {
        try { audioContext.close(); } catch (e) {}
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  // 6. Strict Computer Vision & Face/Gaze Presence Proctoring Engine
  useEffect(() => {
    const camCheckInterval = setInterval(async () => {
      if (!camEnabled || !videoRef.current || isCompleted || videoRef.current.readyState < 2) return;

      const video = videoRef.current;
      if (!canvasRef.current) return;

      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      canvas.width = 100;
      canvas.height = 75;
      ctx.drawImage(video, 0, 0, 100, 75);

      let detectedCount = -1;
      let faceCentroidX = 0.5;

      // Tier 1: Hardware-accelerated Shape Detection API (Chrome / Edge)
      if (window.FaceDetector) {
        try {
          const detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
          const faces = await detector.detect(video);
          detectedCount = faces.length;
          if (faces.length > 0) {
            const f = faces[0];
            faceCentroidX = (f.boundingBox.x + f.boundingBox.width / 2) / (video.videoWidth || 320);
          }
        } catch (e) {
          detectedCount = -1;
        }
      }

      // Tier 2: Biometric Human Skin Chroma & Geometric Centroid Analysis Fallback
      if (detectedCount === -1) {
        const frame = ctx.getImageData(0, 0, 100, 75);
        const data = frame.data;
        let skinPixels = 0;
        let sumX = 0;
        let leftQuarter = 0;
        let rightQuarter = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2];
          // Standard Biometric Human Skin Tone Filter
          if (r > 60 && g > 40 && b > 25 && r > g && r > b && (r - g) > 12) {
            const pixelIdx = i / 4;
            const px = pixelIdx % 100;
            skinPixels++;
            sumX += px;

            if (px < 30) leftQuarter++;
            if (px > 70) rightQuarter++;
          }
        }

        const skinRatio = skinPixels / (100 * 75);

        if (skinRatio < 0.035) {
          detectedCount = 0; // Face missing
        } else if (leftQuarter > 220 && rightQuarter > 220 && skinRatio > 0.22) {
          detectedCount = 2; // Multiple distinct human face clusters
        } else {
          detectedCount = 1;
          faceCentroidX = sumX / (skinPixels * 100);
        }
      }

      // 7. Evaluate Detection with Consecutive Frame Debouncing (~3.3 seconds sustained)
      if (detectedCount === 0) {
        noFaceTicksRef.current += 1;
        gazeAwayTicksRef.current = 0;
        multipleFacesTicksRef.current = 0;

        if (noFaceTicksRef.current >= 3) {
          setCameraStatus('no_face');
          setIsFaceDetected(false);
          recordViolation('Face Not Detected', 'Please remain seated and centered in front of the camera.');
          triggerAudibleVoiceWarning('Candidate face not detected. Please remain in front of the camera.');
        }
      } else if (detectedCount > 1) {
        multipleFacesTicksRef.current += 1;
        noFaceTicksRef.current = 0;

        if (multipleFacesTicksRef.current >= 2) {
          setCameraStatus('multiple_faces');
          recordViolation('Multiple Faces Detected', 'Only the candidate is permitted in view during the interview.');
          triggerAudibleVoiceWarning('Multiple faces detected. Only the candidate may be in view.');
        }
      } else {
        // Exactly 1 face detected
        noFaceTicksRef.current = 0;
        multipleFacesTicksRef.current = 0;
        setIsFaceDetected(true);

        // Centering / Gaze Check (normalized X must stay between 0.22 and 0.78)
        if (faceCentroidX < 0.22 || faceCentroidX > 0.78) {
          gazeAwayTicksRef.current += 1;
          if (gazeAwayTicksRef.current >= 3) {
            setCameraStatus('looking_away');
            recordViolation('Watch Screen', 'Concentrate on screen! Please look directly at the interview screen.');
            triggerAudibleVoiceWarning('Please concentrate on the screen and look directly at the camera.');
          }
        } else {
          gazeAwayTicksRef.current = 0;
          setCameraStatus('centered');
        }
      }
    }, 1100);

    return () => clearInterval(camCheckInterval);
  }, [camEnabled, isCompleted, isMuted]);

  // 8. Silence & Non-Response Monitor (Prompts if candidate does not answer for > 18 seconds)
  useEffect(() => {
    const silenceInterval = setInterval(() => {
      if (phase !== 'answering' || isAIBotSpeaking || isCompleted) return;

      // If user has typed an answer, they are active
      if (userAnswerText.trim().length > 4) {
        silenceSecondsRef.current = 0;
        setSilencePromptBanner(false);
        return;
      }

      silenceSecondsRef.current += 1;

      if (silenceSecondsRef.current >= 18) {
        setSilencePromptBanner(true);
        triggerAudibleVoiceWarning('We are unable to hear you. Please speak up or check your microphone.');
        silenceSecondsRef.current = -12; // Wait 30 seconds before reminding again
      }
    }, 1000);

    return () => clearInterval(silenceInterval);
  }, [phase, isAIBotSpeaking, isCompleted, userAnswerText, isMuted]);

  // Voice Warning Dispatcher with Cool-Down
  const triggerAudibleVoiceWarning = (voiceText) => {
    const now = Date.now();
    if (now - lastSpokenWarningTimeRef.current > 20000 && !isMuted) {
      lastSpokenWarningTimeRef.current = now;
      setSpeechWarning(voiceText);
      setTimeout(() => setSpeechWarning(null), 5000);
    }
  };

  // Debounced Violation Dispatcher (Logs event and updates score)
  const recordViolation = (type, message) => {
    const now = Date.now();
    if (now - lastWarningTimeRef.current < 20000) {
      return; // Cool-down active
    }
    lastWarningTimeRef.current = now;

    const timestamp = new Date().toLocaleTimeString();
    setProctorLogs(prev => [
      ...prev,
      { type, message, timestamp }
    ]);

    setIntegrityScore(prev => Math.max(20, prev - 5));
    setActiveWarningBanner(`⚠️ ${type.toUpperCase()}: ${message}`);

    if (type.includes('Fullscreen')) {
      setFullscreenExits(prev => prev + 1);
    } else if (type.includes('Tab')) {
      setTabSwitches(prev => prev + 1);
    } else if (type.includes('Watch Screen')) {
      setGazeWarnings(prev => prev + 1);
    }

    setTimeout(() => {
      setActiveWarningBanner(null);
    }, 6000);
  };

  const handleReturnToFullscreen = async () => {
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
        setShowFullscreenOverlay(false);
      }
    } catch (e) {
      setShowFullscreenOverlay(false);
    }
  };

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Step 1: Candidate Submits Current Answer & Immediately Advances to Next Real-World Question
  const handleAnswerSubmit = async (answerPayload) => {
    const answerStr = (answerPayload || userAnswerText || '').trim();
    if (!answerStr || isSubmitting || isFinalizing) return;

    setIsSubmitting(true);
    setPhase('evaluating');
    setSilencePromptBanner(false);
    silenceSecondsRef.current = 0;

    // Record local transcript copy safely
    answeredTranscriptRef.current = [
      ...answeredTranscriptRef.current,
      {
        questionId: currentQuestion?.questionId || `q_${Date.now()}`,
        questionText: currentQuestion?.questionText,
        topic: currentQuestion?.topic || session?.type,
        difficulty: currentQuestion?.difficulty || session?.difficulty,
        userAnswer: answerStr
      }
    ];

    try {
      const response = await fetch(`http://localhost:5000/api/interviews/${session._id}/answer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          answer: answerStr,
          role: session?.targetRole || session?.role,
          questionText: currentQuestion?.questionText,
          topic: currentQuestion?.topic
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not record response.');

      if (data.nextQuestion) {
        setCurrentQuestion(data.nextQuestion);
        setAnsweredCount(prev => prev + 1);
        setUserAnswerText('');
        setBotDialogue(null);
        setPhase('answering');
      } else {
        // Only if server explicitly ended a non-continuous session
        handleFinishAndReport('');
      }
    } catch (err) {
      console.warn('Backend transition fallback, selecting unique local question:', err.message);
      const askedSet = new Set(answeredTranscriptRef.current.map(x => x.questionText));
      askedSet.add(currentQuestion?.questionText);

      const pool = session?.offlinePool || session?.questionsList || [];
      let nextQ = pool.find(q => !askedSet.has(q.questionText));

      if (!nextQ) {
        const idx = answeredTranscriptRef.current.length + 1;
        nextQ = {
          questionId: `q_local_${Date.now()}`,
          questionText: `Follow-up #${idx}: Building on what you just shared, what specific measurable impact, obstacle, or edge-case decision made the biggest difference?`,
          topic: session?.type || 'Interview',
          difficulty: currentQuestion?.difficulty || 'Medium'
        };
      }

      setCurrentQuestion(nextQ);
      setAnsweredCount(prev => prev + 1);
      setUserAnswerText('');
      setBotDialogue(null);
      setPhase('answering');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step 2: Candidate Clicks "Finish & Submit Interview" -> Triggers Strict End-of-Session Gemini Analysis
  const handleFinishAndReport = (draftOverride = undefined) => {
    if (isFinalizing) return;
    setIsCompleted(true);
    setIsFinalizing(true);

    const draftText = draftOverride !== undefined ? draftOverride : userAnswerText.trim();
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }

    if (onCompleteInterview) {
      onCompleteInterview({
        integrityScore,
        warningsCount: fullscreenExits + tabSwitches + gazeWarnings,
        fullscreenExits,
        tabSwitches,
        gazeWarnings,
        silenceWarnings: 0,
        proctorLogs,
        answeredTranscript: answeredTranscriptRef.current,
        currentDraftAnswer: draftText
      });
    }
  };

  // Auto-submit when timer expires
  useEffect(() => {
    if (secondsRemaining === 0 && !isCompleted && !isFinalizing) {
      handleFinishAndReport();
    }
  }, [secondsRemaining, isCompleted, isFinalizing]);

  const currentQuestionNumber = answeredCount + 1;
  const totalWarnings = fullscreenExits + tabSwitches + gazeWarnings;

  return (
    <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', position: 'relative' }}>
      
      {/* Hidden off-screen canvas for camera frame computer vision sampling */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* FULLSCREEN ESCAPE BLOCKER OVERLAY */}
      {showFullscreenOverlay && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(9, 10, 24, 0.96)',
          backdropFilter: 'blur(16px)',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          textAlign: 'center'
        }}>
          <div style={{
            background: 'rgba(239, 68, 68, 0.12)',
            border: '2px solid var(--danger)',
            borderRadius: '20px',
            padding: '2.5rem',
            maxWidth: '540px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '1rem',
            boxShadow: '0 0 50px rgba(239, 68, 68, 0.35)'
          }}>
            <div style={{ fontSize: '3.5rem' }}>🚨</div>
            <h2 style={{ color: 'var(--danger)', margin: 0 }}>STRICT FULLSCREEN REQUIRED</h2>
            <p style={{ color: '#fff', fontSize: '1rem', lineHeight: 1.6, margin: 0 }}>
              To maintain strict proctored exam conditions, please keep full-screen mode active.
            </p>
            <button
              className="btn btn-accent"
              style={{ padding: '0.85rem 2.5rem', fontSize: '1.05rem', fontWeight: 800, marginTop: '0.5rem' }}
              onClick={handleReturnToFullscreen}
            >
              🔒 Return to Fullscreen
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE WARNING BANNER */}
      {activeWarningBanner && (
        <div style={{
          background: 'linear-gradient(90deg, rgba(239, 68, 68, 0.95), rgba(220, 38, 38, 0.95))',
          color: '#fff',
          padding: '0.75rem 1.25rem',
          borderRadius: '10px',
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.92rem',
          boxShadow: '0 4px 20px rgba(239, 68, 68, 0.4)'
        }}>
          <span>{activeWarningBanner}</span>
          <span style={{ fontSize: '0.75rem', background: 'rgba(0,0,0,0.3)', padding: '2px 8px', borderRadius: '6px' }}>
            Strict Proctor Alert
          </span>
        </div>
      )}

      {/* SILENCE / UNABLE TO HEAR YOU BANNER */}
      {silencePromptBanner && phase === 'answering' && (
        <div style={{
          background: 'linear-gradient(90deg, rgba(245, 158, 11, 0.95), rgba(217, 119, 6, 0.95))',
          color: '#fff',
          padding: '0.7rem 1.25rem',
          borderRadius: '10px',
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.9rem',
          boxShadow: '0 4px 20px rgba(245, 158, 11, 0.35)'
        }}>
          <span>🎙️ We are unable to hear you — please speak your answer into the microphone or type below.</span>
          <button
            className="btn btn-secondary"
            style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', background: 'rgba(0,0,0,0.3)', border: 'none' }}
            onClick={() => setSilencePromptBanner(false)}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Header Bar */}
      <div className="active-interview-header" style={{ alignItems: 'flex-start' }}>
        <div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
            <span className="badge badge-accent">🎯 {session?.targetRole || session?.role || 'Software Development'}</span>
            <span className="badge badge-primary">{session?.type || 'Resume Based'} Interview</span>
            <span style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: '6px',
              background: 'rgba(6, 182, 212, 0.18)',
              color: '#67e8f9',
              border: '1px solid rgba(6, 182, 212, 0.4)'
            }}>
              🤖 Gemini AI Monitored
            </span>
            <span style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: '6px',
              background: integrityScore > 80 ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
              color: integrityScore > 80 ? '#34d399' : '#f87171',
              border: `1px solid ${integrityScore > 80 ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`
            }}>
              🛡️ Integrity Score: {integrityScore}%
            </span>
            {totalWarnings > 0 && (
              <span style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '6px',
                background: 'rgba(239, 68, 68, 0.25)',
                color: '#fca5a5',
                border: '1px solid rgba(239, 68, 68, 0.4)'
              }}>
                ⚠️ Warnings: {totalWarnings} / 5
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h4 style={{ margin: 0, color: '#fff' }}>Question #{currentQuestionNumber}</h4>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '2px 8px',
              borderRadius: '6px',
              background: 'rgba(16, 185, 129, 0.16)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              color: '#6ee7b7',
              fontSize: '0.74rem',
              fontWeight: 600
            }}>
              ✓ {answeredCount} Answered
            </span>
          </div>
        </div>

        {/* Timer & Top Submit Interview Action */}
        <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: secondsRemaining < 180 ? 'var(--danger)' : 'var(--secondary)' }}>
              ⏱️ {formatTime(secondsRemaining)}
            </div>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Remaining</span>
          </div>

          <button
            type="button"
            className="btn btn-accent"
            style={{
              padding: '0.55rem 1.25rem',
              fontSize: '0.85rem',
              fontWeight: 800,
              background: 'linear-gradient(135deg, #10b981, #059669)',
              border: 'none',
              boxShadow: '0 4px 16px rgba(16, 185, 129, 0.3)'
            }}
            onClick={() => handleFinishAndReport()}
            disabled={isFinalizing || (answeredCount === 0 && !userAnswerText.trim())}
            title={answeredCount === 0 && !userAnswerText.trim() ? 'Answer at least one question before submitting' : 'Finish interview and generate strict Gemini analysis'}
          >
            {isFinalizing ? '⏳ Evaluating Strictly...' : '🏁 Submit Interview'}
          </button>
        </div>
      </div>

      {/* AI BOT HUMAN RECRUITER AVATAR */}
      <AIInterviewerAvatar
        questionText={currentQuestion?.questionText}
        dialogueText={botDialogue}
        role={session?.targetRole || session?.role || 'Interviewer'}
        isListening={phase === 'answering' && !isAIBotSpeaking && !isFinalizing}
        onSpeechStart={() => setIsAIBotSpeaking(true)}
        onSpeechEnd={() => setIsAIBotSpeaking(false)}
        customWarningMessage={speechWarning}
        isMuted={isMuted}
        onToggleMute={() => setIsMuted(!isMuted)}
      />

      {/* Question Statement Box with Picture-in-Picture Candidate Webcam */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: '1.25rem', alignItems: 'stretch' }}>
        
        {/* Left: Question Box */}
        <div className="glass-card" style={{
          borderLeft: '4px solid var(--secondary)',
          background: 'rgba(6, 182, 212, 0.05)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center'
        }}>
          {currentQuestion?.isFollowUp && (
            <div className="followup-badge" style={{ marginBottom: '0.5rem' }}>
              ⚡ Dynamic AI Follow-Up Question (Generated from your previous context)
            </div>
          )}
          {session?.type === 'Resume Based' && (
            <div style={{ marginBottom: '0.4rem', fontSize: '0.78rem', color: '#f59e0b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              📄 Tailored to Your Resume & Projects:
            </div>
          )}
          <h4 style={{ color: 'var(--secondary)', fontSize: '0.85rem', marginBottom: '0.35rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Question Statement:
          </h4>
          <p style={{ color: '#fff', fontSize: '1.08rem', fontWeight: 600, lineHeight: 1.5, margin: 0 }}>
            "{currentQuestion?.questionText || 'Loading question statement...'}"
          </p>
        </div>

        {/* Right: Candidate Live Webcam & Mic Card */}
        <div className="glass-card" style={{
          padding: '0.65rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.4rem',
          background: '#04030a',
          border: '1px solid var(--glass-border)',
          borderRadius: '12px',
          position: 'relative'
        }}>
          <div style={{
            position: 'relative',
            width: '100%',
            height: '115px',
            background: '#0f172a',
            borderRadius: '8px',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transform: 'scaleX(-1)'
              }}
            />

            {/* Strict Focus Status Indicator */}
            <div style={{
              position: 'absolute',
              top: '6px',
              left: '6px',
              fontSize: '0.65rem',
              fontWeight: 700,
              padding: '2px 6px',
              borderRadius: '4px',
              background: cameraStatus === 'centered'
                ? 'rgba(16, 185, 129, 0.85)'
                : cameraStatus === 'looking_away'
                ? 'rgba(245, 158, 11, 0.9)'
                : 'rgba(239, 68, 68, 0.95)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#fff' }} />
              {cameraStatus === 'centered'
                ? 'Focused & Centered'
                : cameraStatus === 'looking_away'
                ? 'Watch Screen ⚠️'
                : cameraStatus === 'multiple_faces'
                ? 'Multiple Faces 🚨'
                : 'Face Missing ⚠️'}
            </div>
          </div>

          {/* Real-time Mic Audio Level Visualizer */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
              <span>🎙️ Mic Level</span>
              <span style={{ color: micVolume > 15 ? 'var(--success)' : 'var(--text-muted)' }}>
                {micVolume > 15 ? 'Speaking...' : 'Listening'}
              </span>
            </div>
            <div style={{ width: '100%', height: '5px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px', overflow: 'hidden' }}>
              <div style={{
                width: `${micVolume}%`,
                height: '100%',
                background: micVolume > 65 ? 'var(--danger)' : micVolume > 15 ? 'var(--success)' : 'var(--secondary)',
                transition: 'width 0.1s ease'
              }} />
            </div>
          </div>

          <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textAlign: 'center' }}>
            🔒 Strict Proctor Active
          </div>
        </div>

      </div>

      {/* Answer Input Area */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <VoiceInputComponent
          value={userAnswerText}
          onChange={(txt) => {
            setUserAnswerText(txt);
            silenceSecondsRef.current = 0;
            setSilencePromptBanner(false);
          }}
          onSubmit={() => handleAnswerSubmit(userAnswerText)}
          disabled={isSubmitting || isFinalizing}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.25rem' }}>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            🔒 Real-world simulation: feedback and strict Gemini grading are compiled after you submit the interview.
          </span>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '0.65rem 1.6rem', fontSize: '0.9rem', fontWeight: 700 }}
              onClick={() => handleAnswerSubmit(userAnswerText)}
              disabled={isSubmitting || isFinalizing || !userAnswerText.trim()}
            >
              {isSubmitting ? '⏳ Generating Next Question...' : 'Save Answer & Next Question ➔'}
            </button>
            <button
              type="button"
              className="btn btn-accent"
              style={{
                padding: '0.65rem 1.8rem',
                fontSize: '0.9rem',
                fontWeight: 800,
                background: 'linear-gradient(135deg, #10b981, #059669)',
                border: 'none'
              }}
              onClick={() => handleFinishAndReport()}
              disabled={isSubmitting || isFinalizing || (answeredCount === 0 && !userAnswerText.trim())}
            >
              {isFinalizing ? '⏳ Strict Gemini Evaluation...' : '🏁 Finish & Submit Interview'}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Exit Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--glass-border)', paddingTop: '1rem' }}>
        <button className="btn btn-secondary" onClick={onCancelSession} disabled={isFinalizing}>
          Cancel & Exit Session
        </button>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Questions answered so far: <strong style={{ color: '#fff' }}>{answeredCount}</strong>
        </span>
      </div>

    </div>
  );
}
