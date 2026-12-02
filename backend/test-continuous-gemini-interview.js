// backend/test-continuous-gemini-interview.js
// Verifies continuous real-world Gemini-monitored interview flow:
// 1. Starts without fixed question count (asks until Submit Interview)
// 2. Advances through unique, non-repeated questions WITHOUT mid-interview evaluation popups
// 3. Evaluates strictly at end on /complete with Gemini API, producing hiringVerdict, improvementPlan & questionBreakdown

const http = require('http');
const express = require('express');
const { router: authRoutes } = require('./routes/auth');
const interviewRoutes = require('./routes/interviews');

const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/interviews', interviewRoutes);

async function runTest() {
  console.log('🚀 Starting Continuous Gemini-Monitored Interview Verification...\n');

  const server = http.createServer(app);
  await new Promise(resolve => server.listen(5101, '127.0.0.1', resolve));
  const baseUrl = 'http://127.0.0.1:5101';

  // 1. Register user
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'RealWorld Candidate',
      email: `rw_${Date.now()}@example.com`,
      password: 'Password123!',
      targetRole: 'Software Development'
    })
  });
  const { token } = await regRes.json();

  // 2. Start continuous Resume Based interview (no questionCount sent)
  const startRes = await fetch(`${baseUrl}/api/interviews/start`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      type: 'Resume Based',
      role: 'Software Development',
      difficulty: 'Medium',
      continuousMode: true,
      durationMinutes: 15,
      resumeData: {
        parsedSkills: ['React', 'Node.js', 'PostgreSQL', 'Redis'],
        projects: ['Distributed Task Queue (Node.js, Redis, PostgreSQL)'],
        experience: ['Backend Intern at CloudScale']
      }
    })
  });
  const session = await startRes.json();
  if (!startRes.ok) throw new Error('Start failed: ' + JSON.stringify(session));

  const q1 = session.questionsList[0]?.questionText;
  console.log('✓ 1. Started Continuous Session:', session._id);
  console.log('   - Continuous Mode:', session.continuousMode, '| Initial Question Count Limit:', session.questionCount);
  console.log('   - Opening Question (Q1):', q1);

  // 3. Answer Q1 strongly & confirm no mid-interview score returned + unique Q2
  const a1 = "I built the Distributed Task Queue using Node.js worker pools backed by Redis Streams and PostgreSQL for durable state persistence. For idempotency we used a unique deduplication key per job, and dead-letter queues handled poison-pill tasks after 3 exponential-backoff retries.";
  const ans1Res = await fetch(`${baseUrl}/api/interviews/${session._id}/answer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ answer: a1 })
  });
  const ans1Data = await ans1Res.json();
  if (ans1Data.evaluatedQuestion !== null) {
    throw new Error('Expected evaluatedQuestion to be null mid-interview in continuous mode!');
  }
  const q2 = ans1Data.nextQuestion?.questionText;
  if (!q2 || q2 === q1) throw new Error('Q2 missing or repeated Q1!');
  console.log('✓ 2. Answered Q1 (Held evaluation back for final submission).');
  console.log('   - Next Unique Question (Q2):', q2);

  // 4. Answer Q2 with gibberish / completely off-topic text to test STRICT evaluation!
  const a2 = "asdfghjkl pizza beach qwertyuiop";
  const ans2Res = await fetch(`${baseUrl}/api/interviews/${session._id}/answer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ answer: a2 })
  });
  const ans2Data = await ans2Res.json();
  const q3 = ans2Data.nextQuestion?.questionText;
  if (!q3 || q3 === q1 || q3 === q2) throw new Error('Q3 missing or repeated prior question!');
  console.log('✓ 3. Answered Q2 with off-topic gibberish -> Generated Unique Q3:', q3);

  // 5. Hit Finish & Submit Interview (/complete) with a weak draft in Q3
  const compRes = await fetch(`${baseUrl}/api/interviews/${session._id}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      integrityScore: 95,
      proctorLogs: [],
      currentDraftAnswer: "Not sure, maybe restart the server."
    })
  });
  const completed = await compRes.json();
  const report = completed.finalReport;

  console.log('\n✓ 4. Final Strict Report Compiled Upon Submission:');
  console.log('   - Gemini Audited:', report.geminiEvaluated);
  console.log('   - Overall Score:', report.overallScore + '/100');
  console.log('   - Hiring Verdict:', report.hiringVerdict);
  console.log('   - Executive Summary:', report.executiveSummary);
  console.log('   - What You Must Improve:', report.improvementPlan);
  console.log('   - Question Breakdown Scores:', report.questionBreakdown.map((b, i) => `Q${i + 1}: ${b.score}%`).join(' | '));

  if (report.questionBreakdown.length !== 3) {
    throw new Error(`Expected 3 questions in breakdown, got ${report.questionBreakdown.length}`);
  }
  const q2Score = report.questionBreakdown[1].score;
  if (q2Score > 20) {
    throw new Error(`Strict grading violation: gibberish Q2 scored ${q2Score}%, expected <= 20%!`);
  }
  if (!report.improvementPlan || report.improvementPlan.length === 0) {
    throw new Error('Missing improvementPlan!');
  }

  server.close();
  console.log('\n==============================================================');
  console.log('🎉 CONTINUOUS GEMINI-MONITORED STRICT INTERVIEW PASSED 100%!');
  console.log('==============================================================\n');
}

runTest().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
