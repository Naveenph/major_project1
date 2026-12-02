import React from 'react';

export default function FinalReportView({ report, session, onReturnToCenter }) {
  if (!report) {
    return (
      <div className="glass-card" style={{ textAlign: 'center', padding: '3rem' }}>
        <h3>Compiling Interview Performance Report...</h3>
      </div>
    );
  }

  const categories = report.categories || {
    technicalKnowledge: 75,
    communication: 70,
    problemSolving: 78,
    relevance: 80,
    clarity: 72,
    completeness: 70
  };

  const overall = typeof report.overallScore === 'number' ? report.overallScore : 0;
  const verdict = report.hiringVerdict || (overall >= 85 ? 'Strong Hire' : overall >= 72 ? 'Hire' : overall >= 58 ? 'Lean Hire' : overall >= 40 ? 'Lean No Hire' : 'No Hire');
  const verdictColor = verdict.includes('Strong Hire') || verdict === 'Hire'
    ? 'var(--success)'
    : verdict === 'Lean Hire'
    ? 'var(--warning)'
    : 'var(--danger)';

  return (
    <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      {/* Report Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--glass-border)', paddingBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
            <span className="badge badge-accent">🎯 {session?.targetRole || session?.role || 'Software Development'}</span>
            <span className="badge badge-primary">{session?.type || 'Resume Based'} Track Report</span>
            <span style={{
              fontSize: '0.74rem',
              fontWeight: 800,
              padding: '2px 10px',
              borderRadius: '999px',
              background: `${verdictColor}22`,
              color: verdictColor,
              border: `1px solid ${verdictColor}55`
            }}>
              🏛️ Verdict: {verdict}
            </span>
            {report.geminiEvaluated && (
              <span className="badge badge-secondary">🤖 Strictly Audited by Gemini AI</span>
            )}
          </div>
          <h1 style={{ margin: 0, background: 'linear-gradient(to right, #fff, var(--secondary))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Final Interview Evaluation Report
          </h1>
          <p style={{ margin: 0, fontSize: '0.88rem' }}>Real-world bar-raiser assessment compiled strictly across your entire interview</p>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '2.8rem', fontWeight: 800, color: overall >= 75 ? 'var(--success)' : overall >= 50 ? 'var(--warning)' : 'var(--danger)', textShadow: '0 0 15px rgba(139,92,246,0.3)' }}>
            {overall}/100
          </div>
          <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>
            Strict Overall Score
          </span>
        </div>
      </div>

      {/* Executive Summary */}
      {report.executiveSummary && (
        <div className="glass-card" style={{ borderLeft: `4px solid ${verdictColor}`, background: 'rgba(255,255,255,0.03)', padding: '1rem 1.25rem' }}>
          <h4 style={{ margin: '0 0 0.4rem 0', color: '#fff', fontSize: '0.95rem' }}>📋 Interviewer Executive Assessment</h4>
          <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.6, color: '#e2e8f0' }}>{report.executiveSummary}</p>
        </div>
      )}

      {/* 6 Category Vector Ratings */}
      <div>
        <h4 style={{ marginBottom: '1rem', color: '#fff' }}>Evaluation Performance Vectors</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
          
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
              <span>Technical Knowledge</span>
              <strong style={{ color: '#fff' }}>{categories.technicalKnowledge}%</strong>
            </div>
            <div className="readiness-bar-outer" style={{ height: '8px' }}>
              <div className="readiness-bar-inner" style={{ width: `${categories.technicalKnowledge}%`, background: 'linear-gradient(90deg, var(--secondary), var(--primary))' }} />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
              <span>Communication & Fluency</span>
              <strong style={{ color: '#fff' }}>{categories.communication}%</strong>
            </div>
            <div className="readiness-bar-outer" style={{ height: '8px' }}>
              <div className="readiness-bar-inner" style={{ width: `${categories.communication}%`, background: 'linear-gradient(90deg, var(--primary), var(--accent))' }} />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
              <span>Problem Solving & Logic</span>
              <strong style={{ color: '#fff' }}>{categories.problemSolving}%</strong>
            </div>
            <div className="readiness-bar-outer" style={{ height: '8px' }}>
              <div className="readiness-bar-inner" style={{ width: `${categories.problemSolving}%`, background: 'linear-gradient(90deg, var(--accent), var(--secondary))' }} />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
              <span>Answer Relevance</span>
              <strong style={{ color: '#fff' }}>{categories.relevance}%</strong>
            </div>
            <div className="readiness-bar-outer" style={{ height: '8px' }}>
              <div className="readiness-bar-inner" style={{ width: `${categories.relevance}%`, background: 'var(--success)' }} />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
              <span>Answer Clarity</span>
              <strong style={{ color: '#fff' }}>{categories.clarity}%</strong>
            </div>
            <div className="readiness-bar-outer" style={{ height: '8px' }}>
              <div className="readiness-bar-inner" style={{ width: `${categories.clarity}%`, background: 'var(--secondary)' }} />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
              <span>Completeness & Depth</span>
              <strong style={{ color: '#fff' }}>{categories.completeness}%</strong>
            </div>
            <div className="readiness-bar-outer" style={{ height: '8px' }}>
              <div className="readiness-bar-inner" style={{ width: `${categories.completeness}%`, background: 'var(--warning)' }} />
            </div>
          </div>

        </div>
      </div>

      {/* Strengths & Weak Areas Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
        {/* Strengths */}
        <div className="glass-card" style={{ borderLeft: '4px solid var(--success)', background: 'rgba(16, 185, 129, 0.05)' }}>
          <h4 style={{ color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            💪 Core Strengths
          </h4>
          <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.88rem', color: '#fff' }}>
            {(report.strengths || ["Strong technical foundation", "Good project understanding"]).map((str, idx) => (
              <li key={idx}>{str}</li>
            ))}
          </ul>
        </div>

        {/* Weak Areas */}
        <div className="glass-card" style={{ borderLeft: '4px solid var(--accent)', background: 'rgba(236, 72, 153, 0.05)' }}>
          <h4 style={{ color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            ⚠️ Areas for Improvement
          </h4>
          <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.88rem', color: '#fff' }}>
            {(report.weakAreas || ["Communication clarity under time pressure", "Deep dive into edge case handling"]).map((weak, idx) => (
              <li key={idx}>{weak}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* What You Should Improve (Concrete Coaching Plan) */}
      {Array.isArray(report.improvementPlan) && report.improvementPlan.length > 0 && (
        <div className="glass-card" style={{ borderLeft: '4px solid var(--warning)', background: 'rgba(245, 158, 11, 0.06)' }}>
          <h4 style={{ color: 'var(--warning)', marginBottom: '0.75rem' }}>
            🛠️ Specific Feedback: What You Must Improve Before a Real Interview
          </h4>
          <ol style={{ paddingLeft: '1.35rem', margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.9rem', color: '#fff' }}>
            {report.improvementPlan.map((step, idx) => (
              <li key={idx} style={{ lineHeight: 1.5 }}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      {/* Question-by-Question Strict Analysis */}
      {Array.isArray(report.questionBreakdown) && report.questionBreakdown.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <h4 style={{ margin: 0, color: '#fff' }}>📝 Question-by-Question Strict Breakdown ({report.questionBreakdown.length} Questions)</h4>
          {report.questionBreakdown.map((item, idx) => {
            const qScore = typeof item.score === 'number' ? item.score : 0;
            const qColor = qScore >= 75 ? 'var(--success)' : qScore >= 50 ? 'var(--warning)' : 'var(--danger)';
            return (
              <div key={idx} className="glass-card" style={{ padding: '1rem 1.25rem', borderLeft: `4px solid ${qColor}`, background: 'rgba(255,255,255,0.02)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
                  <strong style={{ color: '#fff', fontSize: '0.95rem', flex: 1 }}>
                    Q{idx + 1}. {item.questionText}
                  </strong>
                  <span style={{
                    padding: '2px 10px',
                    borderRadius: '999px',
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    background: `${qColor}22`,
                    color: qColor,
                    border: `1px solid ${qColor}55`
                  }}>
                    Score: {qScore}%
                  </span>
                </div>

                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', background: 'rgba(0,0,0,0.28)', padding: '0.6rem 0.85rem', borderRadius: '8px' }}>
                  <strong style={{ color: '#cbd5e1' }}>Your Answer:</strong> {item.userAnswer || '(No answer recorded)'}
                </div>

                {item.strictCritique && (
                  <div style={{ fontSize: '0.85rem', color: '#fca5a5' }}>
                    <strong>🔍 Strict Critique:</strong> {item.strictCritique}
                  </div>
                )}

                {item.whatShouldBeImproved && (
                  <div style={{ fontSize: '0.85rem', color: '#fde68a' }}>
                    <strong>📈 How to Improve:</strong> {item.whatShouldBeImproved}
                  </div>
                )}

                {item.modelAnswer && (
                  <div style={{ fontSize: '0.84rem', color: '#6ee7b7', background: 'rgba(16, 185, 129, 0.06)', padding: '0.55rem 0.85rem', borderRadius: '8px' }}>
                    <strong>💡 Ideal Real-World Answer:</strong> {item.modelAnswer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Recommended Practice */}
      <div className="glass-card" style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.1), rgba(6,182,212,0.1))' }}>
        <h4 style={{ color: 'var(--secondary)', marginBottom: '0.75rem' }}>
          🎯 Recommended Targeted Practice
        </h4>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          {(report.recommendedPractice || ["SQL Joins", "Database Normalization", "System Architecture"]).map((rec, idx) => (
            <div key={idx} style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid var(--glass-border)', padding: '0.5rem 1rem', borderRadius: '12px', fontSize: '0.88rem', color: '#fff', fontWeight: 600 }}>
              ⚡ {rec}
            </div>
          ))}
        </div>
      </div>

      {/* Proctoring & Examination Security Integrity Card */}
      {(() => {
        const proctor = report.proctoring || {};
        const integrity = proctor.integrityScore !== undefined ? proctor.integrityScore : 95;
        const logs = proctor.proctorLogs || [];
        const isHighIntegrity = integrity >= 85;

        return (
          <div className="glass-card" style={{
            borderLeft: `4px solid ${isHighIntegrity ? 'var(--success)' : 'var(--danger)'}`,
            background: isHighIntegrity ? 'rgba(16, 185, 129, 0.05)' : 'rgba(239, 68, 68, 0.05)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span style={{ fontSize: '1.4rem' }}>{isHighIntegrity ? '🛡️' : '⚠️'}</span>
                <div>
                  <h4 style={{ margin: 0, color: '#fff' }}>Proctoring & Exam Integrity Report</h4>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Continuous AI webcam gaze, full-screen lock, and tab vigilance monitoring
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span style={{
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  padding: '4px 12px',
                  borderRadius: '20px',
                  background: isHighIntegrity ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                  color: isHighIntegrity ? '#34d399' : '#f87171',
                  border: `1px solid ${isHighIntegrity ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`
                }}>
                  {isHighIntegrity ? '✓ High Integrity Verified' : '⚠️ Proctor Flags Detected'}
                </span>
                <span style={{ fontSize: '1.4rem', fontWeight: 800, color: isHighIntegrity ? 'var(--success)' : 'var(--danger)' }}>
                  {integrity}%
                </span>
              </div>
            </div>

            {/* Proctor Metrics Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem' }}>
              <div style={{ background: 'rgba(0,0,0,0.3)', padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--glass-border)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Fullscreen Status</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: proctor.fullscreenExits > 0 ? 'var(--danger)' : 'var(--success)', marginTop: '0.2rem' }}>
                  {proctor.fullscreenExits > 0 ? `⚠️ Exited ${proctor.fullscreenExits}x` : '✓ 100% Locked'}
                </div>
              </div>
              <div style={{ background: 'rgba(0,0,0,0.3)', padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--glass-border)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Tab Focus / Alt-Tab</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: proctor.tabSwitches > 0 ? 'var(--danger)' : 'var(--success)', marginTop: '0.2rem' }}>
                  {proctor.tabSwitches > 0 ? `⚠️ ${proctor.tabSwitches} Switches` : '✓ Zero Switches'}
                </div>
              </div>
              <div style={{ background: 'rgba(0,0,0,0.3)', padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--glass-border)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Gaze & Attention</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: proctor.gazeWarnings > 0 ? 'var(--warning)' : 'var(--success)', marginTop: '0.2rem' }}>
                  {proctor.gazeWarnings > 0 ? `⚠️ ${proctor.gazeWarnings} Look Aways` : '✓ Focused on Screen'}
                </div>
              </div>
              <div style={{ background: 'rgba(0,0,0,0.3)', padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--glass-border)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Audio / Silence Checks</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: proctor.silenceWarnings > 0 ? 'var(--warning)' : 'var(--success)', marginTop: '0.2rem' }}>
                  {proctor.silenceWarnings > 0 ? `⚠️ ${proctor.silenceWarnings} Silence Warnings` : '✓ Clear Audio'}
                </div>
              </div>
            </div>

            {/* Audit Log Trail */}
            {logs.length > 0 && (
              <div style={{ marginTop: '0.25rem' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)' }}>Proctoring Event Trail:</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginTop: '0.4rem', maxHeight: '140px', overflowY: 'auto' }}>
                  {logs.map((log, lIdx) => (
                    <div key={lIdx} style={{
                      background: 'rgba(0,0,0,0.4)',
                      padding: '0.4rem 0.75rem',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      borderLeft: `3px solid ${log.type.includes('Fullscreen') || log.type.includes('Tab') ? 'var(--danger)' : 'var(--warning)'}`
                    }}>
                      <span style={{ color: '#fff' }}><strong>{log.type}:</strong> {log.message}</span>
                      <span style={{ color: 'var(--text-muted)' }}>{log.timestamp}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Return Control */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <button className="btn btn-primary" style={{ padding: '0.75rem 2.5rem' }} onClick={onReturnToCenter}>
          Return to Interview Center
        </button>
      </div>
    </div>
  );
}
