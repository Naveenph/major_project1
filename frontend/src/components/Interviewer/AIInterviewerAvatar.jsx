import React, { useState, useEffect, useRef } from 'react';

/**
 * AI Bot Human Recruiter Avatar
 * Renders an interactive, animated digital human interviewer with:
 * - Synchronized lip/mouth animations during speech
 * - Blinking eyes and attentive listening nod gestures
 * - Web Speech Synthesis TTS engine that speaks interview questions and confirmation prompts
 * - Calm, structured interaction flow that waits for candidate without spamming
 */
export default function AIInterviewerAvatar({
  questionText,
  dialogueText = null, // e.g. "Can I move to the next question?"
  role = 'Software Development',
  isListening = false,
  onSpeechEnd,
  onSpeechStart,
  customWarningMessage = null,
  isMuted = false,
  onToggleMute
}) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [mouthPhase, setMouthPhase] = useState(0); // 0: closed, 1: slightly open, 2: wide open, 3: round
  const [isBlinking, setIsBlinking] = useState(false);
  const [avatarMood, setAvatarMood] = useState('attentive'); // attentive, speaking, listening, warning
  const synthRef = useRef(window.speechSynthesis);
  const lastSpokenRef = useRef('');

  // Synchronized mouth movement loop when speaking
  useEffect(() => {
    let interval;
    if (isSpeaking) {
      interval = setInterval(() => {
        setMouthPhase(prev => (prev + 1) % 4);
      }, 140);
    } else {
      setMouthPhase(0);
    }
    return () => clearInterval(interval);
  }, [isSpeaking]);

  // Periodic natural eye blink loop
  useEffect(() => {
    const blinkInterval = setInterval(() => {
      setIsBlinking(true);
      setTimeout(() => setIsBlinking(false), 160);
    }, 4200);
    return () => clearInterval(blinkInterval);
  }, []);

  // Update mood based on state
  useEffect(() => {
    if (customWarningMessage) {
      setAvatarMood('warning');
    } else if (isSpeaking) {
      setAvatarMood('speaking');
    } else if (isListening) {
      setAvatarMood('listening');
    } else {
      setAvatarMood('attentive');
    }
  }, [isSpeaking, isListening, customWarningMessage]);

  // Central speech executor to prevent overlapping voice loops
  const speakText = (text, rate = 0.94, pitch = 1.05) => {
    if (!text || isMuted || !synthRef.current) return;
    if (lastSpokenRef.current === text && synthRef.current.speaking) return;

    synthRef.current.cancel();
    lastSpokenRef.current = text;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    utterance.pitch = pitch;

    const voices = synthRef.current.getVoices();
    const naturalVoice = voices.find(v => (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Karen') || v.name.includes('Zira')) && v.lang.startsWith('en')) || voices.find(v => v.lang.startsWith('en'));
    if (naturalVoice) utterance.voice = naturalVoice;

    utterance.onstart = () => {
      setIsSpeaking(true);
      if (onSpeechStart) onSpeechStart();
    };

    utterance.onend = () => {
      setIsSpeaking(false);
      setMouthPhase(0);
      if (onSpeechEnd) onSpeechEnd();
    };

    utterance.onerror = () => {
      setIsSpeaking(false);
      setMouthPhase(0);
      if (onSpeechEnd) onSpeechEnd();
    };

    synthRef.current.speak(utterance);
  };

  // Speak question or confirmation dialogue
  useEffect(() => {
    const textToSpeak = dialogueText || questionText;
    if (textToSpeak) {
      speakText(textToSpeak, 0.94, 1.05);
    }
    return () => {
      if (synthRef.current) {
        synthRef.current.cancel();
      }
    };
  }, [questionText, dialogueText, isMuted]);

  // Handle rare proctor warning speech (debounced)
  useEffect(() => {
    if (customWarningMessage && !isMuted) {
      speakText(customWarningMessage, 1.0, 1.0);
    }
  }, [customWarningMessage]);

  const replayCurrentSpeech = () => {
    const textToSpeak = dialogueText || questionText;
    if (textToSpeak) {
      speakText(textToSpeak, 0.94, 1.05);
    }
  };

  const getMouthD = () => {
    if (avatarMood === 'warning') {
      return "M 88 128 Q 100 120 112 128";
    }
    if (!isSpeaking) {
      return isListening
        ? "M 88 126 Q 100 132 112 126"
        : "M 88 127 Q 100 130 112 127";
    }
    switch (mouthPhase) {
      case 1:
        return "M 88 126 Q 100 136 112 126 Q 100 132 88 126";
      case 2:
        return "M 86 124 Q 100 144 114 124 Q 100 134 86 124";
      case 3:
        return "M 90 125 Q 100 138 110 125 Q 100 135 90 125";
      default:
        return "M 88 127 Q 100 129 112 127";
    }
  };

  return (
    <div className="glass-card" style={{
      display: 'flex',
      alignItems: 'center',
      gap: '1.25rem',
      padding: '1rem 1.25rem',
      background: avatarMood === 'warning'
        ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.15), rgba(15, 23, 42, 0.8))'
        : 'linear-gradient(135deg, rgba(139, 92, 246, 0.12), rgba(6, 182, 212, 0.08))',
      border: avatarMood === 'warning' ? '1px solid var(--danger)' : '1px solid var(--glass-border)',
      borderRadius: '16px',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Background glow effect */}
      <div style={{
        position: 'absolute',
        top: '-40px',
        left: '20px',
        width: '140px',
        height: '140px',
        borderRadius: '50%',
        background: avatarMood === 'warning' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(139, 92, 246, 0.25)',
        filter: 'blur(35px)',
        pointerEvents: 'none'
      }} />

      {/* Human Avatar Portrait Box */}
      <div style={{
        position: 'relative',
        width: '95px',
        height: '95px',
        borderRadius: '50%',
        padding: '3px',
        background: avatarMood === 'warning'
          ? 'linear-gradient(135deg, #ef4444, #f97316)'
          : isSpeaking
            ? 'linear-gradient(135deg, #06b6d4, #8b5cf6)'
            : 'linear-gradient(135deg, #8b5cf6, #3b82f6)',
        boxShadow: isSpeaking
          ? '0 0 20px rgba(6, 182, 212, 0.5)'
          : '0 4px 15px rgba(0, 0, 0, 0.4)',
        flexShrink: 0
      }}>
        {isSpeaking && (
          <div style={{
            position: 'absolute',
            inset: '-6px',
            borderRadius: '50%',
            border: '2px solid rgba(6, 182, 212, 0.6)',
            animation: 'pulseGlow 1.2s infinite'
          }} />
        )}

        <svg
          viewBox="0 0 200 200"
          style={{
            width: '100%',
            height: '100%',
            borderRadius: '50%',
            background: '#0f172a'
          }}
        >
          <defs>
            <linearGradient id="avatarSkin" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fcd34d" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
            <linearGradient id="suitGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id="hairGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
          </defs>

          {/* Business Suit / Shirt */}
          <path d="M 40 200 L 40 160 Q 60 145 100 145 Q 140 145 160 160 L 160 200 Z" fill="url(#suitGrad)" />
          {/* Inner Shirt Collar */}
          <path d="M 85 145 L 100 170 L 115 145 Z" fill="#ffffff" />
          {/* Tie */}
          <path d="M 97 165 L 103 165 L 106 195 L 94 195 Z" fill={avatarMood === 'warning' ? '#ef4444' : '#8b5cf6'} />

          {/* Neck */}
          <rect x="88" y="120" width="24" height="28" rx="6" fill="#f59e0b" />

          {/* Head Shape */}
          <ellipse cx="100" cy="95" rx="42" ry="48" fill="url(#avatarSkin)" />

          {/* Hair Style */}
          <path d="M 55 90 C 55 50 75 42 100 42 C 125 42 145 50 145 90 C 135 70 120 62 100 62 C 80 62 65 70 55 90 Z" fill="url(#hairGrad)" />

          {/* Eyebrows */}
          {avatarMood === 'warning' ? (
            <>
              <line x1="72" y1="78" x2="88" y2="84" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
              <line x1="128" y1="78" x2="112" y2="84" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
            </>
          ) : (
            <>
              <path d="M 72 80 Q 80 76 88 80" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" fill="none" />
              <path d="M 112 80 Q 120 76 128 80" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" fill="none" />
            </>
          )}

          {/* Eyes (Blinking animation) */}
          {isBlinking ? (
            <>
              <line x1="74" y1="92" x2="86" y2="92" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
              <line x1="114" y1="92" x2="126" y2="92" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="80" cy="92" rx="6" ry="6" fill="#ffffff" />
              <circle cx="81" cy="92" r="3" fill="#1e293b" />
              <circle cx="82" cy="90" r="1" fill="#ffffff" />
              <ellipse cx="120" cy="92" rx="6" ry="6" fill="#ffffff" />
              <circle cx="119" cy="92" r="3" fill="#1e293b" />
              <circle cx="120" cy="90" r="1" fill="#ffffff" />
            </>
          )}

          {/* Glasses Frame */}
          <rect x="68" y="82" width="24" height="20" rx="4" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.8" />
          <rect x="108" y="82" width="24" height="20" rx="4" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.8" />
          <line x1="92" y1="90" x2="108" y2="90" stroke="rgba(255,255,255,0.7)" strokeWidth="1.8" />

          {/* Nose */}
          <path d="M 100 95 L 98 110 L 103 110" stroke="#d97706" strokeWidth="2" strokeLinecap="round" fill="none" />

          {/* Dynamic Animated Mouth */}
          <path
            d={getMouthD()}
            stroke="#92400e"
            strokeWidth="3.2"
            fill={isSpeaking ? '#b91c1c' : 'none'}
            strokeLinecap="round"
          />
        </svg>

        {/* Live Speaking Badge */}
        <div style={{
          position: 'absolute',
          bottom: '-2px',
          right: '-2px',
          width: '24px',
          height: '24px',
          borderRadius: '50%',
          background: avatarMood === 'warning'
            ? 'var(--danger)'
            : isSpeaking
              ? 'var(--secondary)'
              : isListening
                ? 'var(--accent)'
                : 'var(--success)',
          border: '2px solid #0f172a',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '11px',
          color: '#fff'
        }}>
          {avatarMood === 'warning' ? '⚠️' : isSpeaking ? '🗣️' : isListening ? '👂' : '✓'}
        </div>
      </div>

      {/* Recruiter Details & Interaction State */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <h4 style={{ margin: 0, color: '#fff', fontSize: '1.05rem', fontWeight: 700 }}>
                Dr. Sarah Mitchell
              </h4>
              <span className="badge badge-primary" style={{ fontSize: '0.7rem' }}>
                AI Senior Recruiter
              </span>
            </div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {role} Interview Panel Lead • SAPPIP Proctored Examiner
            </span>
          </div>

          {/* Speech Control Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
              onClick={replayCurrentSpeech}
              title="Replay Voice"
            >
              🔁 Replay Audio
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
              onClick={onToggleMute}
              title={isMuted ? 'Unmute AI Voice' : 'Mute AI Voice'}
            >
              {isMuted ? '🔇 Unmute' : '🔊 Voice On'}
            </button>
          </div>
        </div>

        {/* Live Status Bar */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          background: 'rgba(0, 0, 0, 0.25)',
          padding: '0.35rem 0.75rem',
          borderRadius: '8px',
          border: '1px solid var(--glass-border)',
          fontSize: '0.8rem',
          marginTop: '0.2rem'
        }}>
          {avatarMood === 'warning' ? (
            <span style={{ color: 'var(--danger)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              ⚠️ {customWarningMessage || 'Proctoring Notice'}
            </span>
          ) : dialogueText ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--secondary)', fontWeight: 600 }}>
              <span>💬 {dialogueText}</span>
            </div>
          ) : isSpeaking ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--secondary)', fontWeight: 600 }}>
              <span>🗣️ Asking Question...</span>
              <div style={{ display: 'flex', gap: '3px', alignItems: 'center' }}>
                <span style={{ width: '3px', height: '10px', background: 'var(--secondary)', animation: 'float 0.5s infinite' }} />
                <span style={{ width: '3px', height: '16px', background: 'var(--secondary)', animation: 'float 0.7s infinite 0.1s' }} />
                <span style={{ width: '3px', height: '12px', background: 'var(--secondary)', animation: 'float 0.4s infinite 0.2s' }} />
                <span style={{ width: '3px', height: '18px', background: 'var(--secondary)', animation: 'float 0.6s infinite 0.15s' }} />
              </div>
            </div>
          ) : isListening ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--accent)', fontWeight: 600 }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent)', animation: 'pulseGlow 1s infinite' }} />
              <span>👂 Listening to your response... Take your time.</span>
            </div>
          ) : (
            <span style={{ color: 'var(--text-muted)' }}>
              🟢 Attentive • Awaiting your response
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
