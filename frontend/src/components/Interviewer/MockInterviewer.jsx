import React, { useState, useEffect, useRef } from 'react';
import InterviewCenter from './InterviewCenter';
import InterviewConfigModal from './InterviewConfigModal';
import ActiveInterviewScreen from './ActiveInterviewScreen';
import FinalReportView from './FinalReportView';
import InterviewHistoryView from './InterviewHistoryView';
import FeedbackPanel from './FeedbackPanel';

export default function MockInterviewer({ user, token, onActionTriggered }) {
  const [viewState, setViewState] = useState('center'); // 'center', 'config', 'active', 'report', 'history', 'legacy'
  const [selectedTrack, setSelectedTrack] = useState(null);
  const [currentRole, setCurrentRole] = useState(user?.targetRole && user.targetRole !== 'None' ? user.targetRole : 'Software Development');
  const [activeSession, setActiveSession] = useState(null);
  const [finalReport, setFinalReport] = useState(null);
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState({ totalCompleted: 0, averageScore: 0, bestScore: 0, recentImprovement: 'Baseline set' });
  const [loading, setLoading] = useState(false);

  // Sync role if user profile updates
  useEffect(() => {
    if (user?.targetRole && user.targetRole !== 'None') {
      setCurrentRole(user.targetRole);
    }
  }, [user]);

  // Resume data parsed from state or local
  const [resumeData, setResumeData] = useState(null);

  // Proctor State & Refs (Preserving camera/proctor features)
  const [proctorLogs, setProctorLogs] = useState([]);
  const [integrityScore, setIntegrityScore] = useState(100);
  const proctorLogsRef = useRef([]);
  const integrityScoreRef = useRef(100);

  useEffect(() => {
    proctorLogsRef.current = proctorLogs;
  }, [proctorLogs]);

  useEffect(() => {
    integrityScoreRef.current = integrityScore;
  }, [integrityScore]);

  // Fetch past interview history & stats on load
  useEffect(() => {
    if (token) {
      fetchHistory();
    }
  }, [token]);

  const fetchHistory = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/interviews/history', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (response.ok) {
        setHistory(data.history || []);
        if (data.stats) setStats(data.stats);
      }
    } catch (err) {
      console.warn('History fetch fallback:', err.message);
      setHistory([]);
    }
  };

  const handleConfigureTrack = (track) => {
    setSelectedTrack({ ...track, role: track?.role || currentRole });
    setViewState('config');
  };

  const handleStartSession = async (configPayload) => {
    setLoading(true);
    const targetRole = configPayload.targetRole || configPayload.role || currentRole || 'Software Development';
    const finalResumeData = configPayload.resumeData || resumeData;
    if (finalResumeData) {
      setResumeData(finalResumeData);
    }
    try {
      const response = await fetch('http://localhost:5000/api/interviews/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...configPayload,
          targetRole,
          role: targetRole,
          resumeData: finalResumeData
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to start interview.');

      setActiveSession(data);
      setViewState('active');
    } catch (err) {
      console.error(err);
      // Fallback local session tailored to HR / Behavioral / Resume Based
      const trackType = configPayload.type || 'Resume Based';
      const fallbackByTrack = {
        'HR': [
          { questionId: 'hr1', questionText: `Tell me about yourself, your relevant background, and why you are targeting ${targetRole}.`, topic: 'Background & Motivation', difficulty: 'Easy' },
          { questionId: 'hr2', questionText: "Describe a time you received tough feedback. How did you respond and improve?", topic: 'Coachability', difficulty: 'Medium' },
          { questionId: 'hr3', questionText: "How do you prioritize conflicting deadlines and keep stakeholders aligned?", topic: 'Time Management', difficulty: 'Medium' }
        ],
        'Behavioral': [
          { questionId: 'bh1', questionText: "Using STAR, describe a time you faced a major technical disagreement or team conflict and how you resolved it.", topic: 'Conflict Resolution', difficulty: 'Medium' },
          { questionId: 'bh2', questionText: "Tell me about a project where you took ownership beyond your assigned role or unblocked a failing delivery.", topic: 'Ownership', difficulty: 'Medium' },
          { questionId: 'bh3', questionText: "Describe a time you made a critical mistake under pressure. How did you handle accountability?", topic: 'Accountability', difficulty: 'Hard' }
        ],
        'Resume Based': [
          { questionId: 'res1', questionText: "Walk me through the most complex project on your resume—its system architecture, your exact role, and key technical trade-offs.", topic: 'Project Architecture', difficulty: 'Medium' },
          { questionId: 'res2', questionText: "Why did you choose your listed tech stack for that project over competing alternatives?", topic: 'Tech Stack Decisions', difficulty: 'Medium' },
          { questionId: 'res3', questionText: "If your main project experienced a 10x traffic surge tomorrow, what component would fail first and how would you scale it?", topic: 'Scalability & Resilience', difficulty: 'Hard' }
        ]
      };

      const selectedQuestions = fallbackByTrack[trackType] || fallbackByTrack['Resume Based'];

      const fallbackSession = {
        _id: `session_${Date.now()}`,
        type: trackType,
        targetRole,
        difficulty: configPayload.difficulty || 'Medium',
        durationMinutes: configPayload.durationMinutes || 15,
        continuousMode: true,
        questionCount: 0,
        currentQuestionIndex: 0,
        questionsList: [selectedQuestions[0]],
        offlinePool: selectedQuestions
      };
      setActiveSession(fallbackSession);
      setViewState('active');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteSession = async (proctorData) => {
    setLoading(true);
    const logs = proctorData?.proctorLogs || proctorLogsRef.current || [];
    const integrity = proctorData?.integrityScore !== undefined ? proctorData.integrityScore : integrityScoreRef.current;
    const answeredTranscript = proctorData?.answeredTranscript || [];
    const currentDraftAnswer = proctorData?.currentDraftAnswer || '';

    try {
      if (activeSession?._id) {
        const response = await fetch(`http://localhost:5000/api/interviews/${activeSession._id}/complete`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            type: activeSession.type,
            role: activeSession.targetRole || currentRole,
            difficulty: activeSession.difficulty,
            proctorLogs: logs,
            integrityScore: integrity,
            currentDraftAnswer,
            answeredTranscript
          })
        });
        const data = await response.json();
        if (response.ok) {
          const rep = data.finalReport || data.feedback || {};
          rep.proctoring = proctorData || { integrityScore: integrity, proctorLogs: logs, warningsCount: logs.length };
          setFinalReport(rep);
        } else {
          throw new Error(data.message || 'Could not evaluate interview.');
        }
      }
    } catch (err) {
      console.warn('Completion fallback, calculating from actual evaluations:', err.message);
      const localItems = answeredTranscript.length > 0
        ? [...answeredTranscript]
        : (activeSession?.questionsList || []).filter(q => (q.userAnswer || '').trim().length > 0);

      if (currentDraftAnswer && currentDraftAnswer.trim().length > 0) {
        localItems.push({
          questionText: activeSession?.questionsList?.[activeSession.questionsList.length - 1]?.questionText || 'Current Question',
          userAnswer: currentDraftAnswer.trim()
        });
      }

      setFinalReport({
        overallScore: localItems.length === 0 ? 0 : 35,
        hiringVerdict: 'Lean No Hire',
        executiveSummary: localItems.length === 0
          ? 'No answers were recorded before submission.'
          : `Completed ${localItems.length} question(s), but backend/Gemini evaluation request failed (${err.message}).`,
        categories: { technicalKnowledge: 0, communication: 0, problemSolving: 0, relevance: 0, clarity: 0, completeness: 0 },
        strengths: localItems.length > 0 ? ["Submitted responses for evaluation."] : ["No answered questions recorded."],
        weakAreas: [`Evaluation error: ${err.message}`],
        improvementPlan: ["Ensure backend server on port 5000 is running and logged in, then submit again for strict Gemini assessment."],
        recommendedPractice: ["STAR Behavioral Framing", "Project Architecture Deep-Dives"],
        questionBreakdown: localItems.map(item => ({
          questionText: item.questionText,
          userAnswer: item.userAnswer,
          score: 0,
          strictCritique: `Could not complete Gemini audit: ${err.message}.`,
          whatShouldBeImproved: 'Ensure backend server on port 5000 is running with a valid login session.',
          modelAnswer: ''
        })),
        proctoring: proctorData || { integrityScore: integrity, proctorLogs: logs, warningsCount: logs.length }
      });
    } finally {
      setLoading(false);
      setViewState('report');
      fetchHistory();
      if (onActionTriggered) onActionTriggered();
    }
  };

  return (
    <div>
      {loading && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(9, 10, 24, 0.85)',
          backdropFilter: 'blur(8px)',
          zIndex: 99999,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1rem',
          textAlign: 'center',
          padding: '2rem'
        }}>
          <div style={{ fontSize: '2.5rem' }}>🤖</div>
          <h3 style={{ margin: 0, color: '#fff' }}>
            {viewState === 'active'
              ? 'Gemini AI is strictly auditing your complete interview...'
              : 'Preparing real-world interview session...'}
          </h3>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
            Generating honest bar-raiser feedback, per-question analysis, and an actionable improvement plan.
          </p>
        </div>
      )}

      {/* 1. Interview Center View (Default) */}
      {viewState === 'center' && (
        <InterviewCenter
          stats={stats}
          history={history}
          user={user}
          activeRole={currentRole}
          onRoleChange={setCurrentRole}
          onConfigureTrack={handleConfigureTrack}
          onViewHistory={() => setViewState('history')}
        />
      )}

      {/* 2. Configuration Modal */}
      {viewState === 'config' && (
        <InterviewConfigModal
          track={selectedTrack}
          user={user}
          token={token}
          initialRole={currentRole}
          initialResumeData={resumeData}
          onClose={() => setViewState('center')}
          onStart={handleStartSession}
        />
      )}

      {/* 3. Active Interview Session */}
      {viewState === 'active' && activeSession && (
        <ActiveInterviewScreen
          session={activeSession}
          token={token}
          onCompleteInterview={handleCompleteSession}
          onCancelSession={() => setViewState('center')}
        />
      )}

      {/* 4. Final Evaluation Report */}
      {viewState === 'report' && (
        <FinalReportView
          report={finalReport}
          session={activeSession}
          onReturnToCenter={() => {
            setActiveSession(null);
            setFinalReport(null);
            setViewState('center');
          }}
        />
      )}

      {/* 5. History & Transcripts View */}
      {viewState === 'history' && (
        <InterviewHistoryView
          history={history}
          onBack={() => setViewState('center')}
        />
      )}
    </div>
  );
}
