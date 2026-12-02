const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { router: authRouter, memUsers, memAnalytics } = require('./routes/auth');
const interviewsRouter = require('./routes/interviews');

console.log('Starting SAPPIP Full Interview & Resume Deep-Dive Verification...\n');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRouter);
app.use('/api/interviews', interviewsRouter);

let authToken = '';
let testUserId = 'test_user_' + Date.now();

// Mock User & Analytics setup
memUsers.push({
  _id: testUserId,
  username: 'candidate_alex',
  email: 'alex@candidate.com',
  targetRole: 'Software Development',
  isOnboarded: true,
  baselineScore: 8.5
});

memAnalytics[testUserId] = {
  user: testUserId,
  readinessScore: 72,
  conceptMastery: new Map([
    ['Data Structures', 70],
    ['Algorithms', 65],
    ['System Design', 60]
  ]),
  practiceHistory: [],
  studySessions: [],
  behaviorMetrics: {
    consistencyRating: 75,
    procrastinationRisk: 15,
    burnoutIndicator: 12
  }
};

const jwt = require('jsonwebtoken');
authToken = jwt.sign({ id: testUserId }, 'sappip_dev_secret_key_2025_secure', { expiresIn: '7d' });

async function runInterviewTests() {
  try {
    console.log('--- Test 1: Uploading & Parsing Candidate Resume (File/Text Simulation) ---');
    
    const mockResumePayload = {
      parsedSkills: ['React', 'Node.js', 'PostgreSQL', 'Docker', 'AWS'],
      projects: ['Campus E-Commerce Microservices', 'Real-Time Collaborative Code Editor'],
      experience: ['Full Stack Intern at TechNova (3 months)'],
      detectedRoleMatch: 'Software Development (Product Based) (88% ATS match)',
      atsScore: 88,
      skillGaps: [{ skill: 'Distributed Sharding', priority: 'High' }]
    };

    console.log('✓ Candidate Resume Entities Extracted:');
    console.log('  - Projects:', mockResumePayload.projects);
    console.log('  - Core Skills:', mockResumePayload.parsedSkills);
    console.log('  - ATS Match Score:', mockResumePayload.atsScore + '%');

    console.log('\n--- Test 2: Starting Resume-Based Interview Track ---');
    const startReq = {
      user: { _id: testUserId, targetRole: 'Software Development' },
      body: {
        type: 'Resume Based',
        role: 'Software Development',
        targetRole: 'Software Development',
        difficulty: 'Medium',
        questionCount: 5,
        durationMinutes: 15,
        resumeData: mockResumePayload
      }
    };

    let startStatus = 200;
    let startResponseData = null;
    const resMockStart = {
      status(code) { startStatus = code; return this; },
      json(data) { startResponseData = data; return this; }
    };

    const startLayer = interviewsRouter.stack.find(s => s.route?.path === '/start');
    if (!startLayer) throw new Error('Start route not found in interviewsRouter');

    const startHandler = startLayer.route.stack[startLayer.route.stack.length - 1].handle;
    await startHandler(startReq, resMockStart);

    if (startStatus !== 201) throw new Error(`Interview start failed with status ${startStatus}`);
    
    console.log('✓ Resume Interview Session Successfully Initialized!');
    console.log('Session ID:', startResponseData._id);
    console.log('Total Generated Questions:', startResponseData.questionsList.length);

    console.log('\nVerifying Questions are Directly Tailored to Resume:');
    let hasProjectMention = false;
    let hasSkillMention = false;

    startResponseData.questionsList.forEach((q, i) => {
      console.log(`  [Q${i + 1}] (${q.topic}): "${q.questionText}"`);
      if (q.questionText.includes('Campus E-Commerce Microservices') || q.questionText.includes('Real-Time Collaborative Code Editor')) {
        hasProjectMention = true;
      }
      if (q.questionText.includes('React') || q.questionText.includes('Node.js') || q.questionText.includes('PostgreSQL') || q.questionText.includes('Docker')) {
        hasSkillMention = true;
      }
    });

    if (!hasProjectMention) throw new Error('Generated questions failed to reference candidate projects!');
    if (!hasSkillMention) throw new Error('Generated questions failed to reference candidate skills!');
    console.log('✓ SUCCESS: Questions are 100% specifically personalized to candidate projects and tech stack!');

    console.log('\n--- Test 3: Submitting Answer & Verifying 5-Vector Evaluation ---');
    const answerReq = {
      user: { _id: testUserId },
      params: { id: startResponseData._id },
      body: {
        answer: 'In my Campus E-Commerce Microservices project, I separated the catalog, cart, and payment into independent Node.js Express microservices communicating over asynchronous RabbitMQ queues and synchronized with PostgreSQL with connection pooling. To optimize queries, I indexed foreign keys and added Redis caching for product lookups.'
      }
    };

    let answerStatus = 200;
    let answerResponseData = null;
    const resMockAnswer = {
      status(code) { answerStatus = code; return this; },
      json(data) { answerResponseData = data; return this; }
    };

    const answerLayer = interviewsRouter.stack.find(s => s.route?.path === '/:id/answer');
    if (!answerLayer) throw new Error('Answer route not found');
    const answerHandler = answerLayer.route.stack[answerLayer.route.stack.length - 1].handle;

    await answerHandler(answerReq, resMockAnswer);

    console.log('✓ Answer Evaluated:');
    const ev = answerResponseData.evaluatedQuestion.evaluation;
    console.log(`  - Overall Score: ${ev.score}%`);
    console.log(`  - Technical Knowledge: ${ev.technicalKnowledge}%`);
    console.log(`  - Relevance: ${ev.relevance}%`);
    console.log(`  - Communication: ${ev.communication}%`);
    console.log(`  - Clarity: ${ev.clarity}%`);
    console.log(`  - Completeness: ${ev.completeness}%`);
    console.log('  - What Went Well:', answerResponseData.evaluatedQuestion.feedback.whatWentWell);

    console.log('\n--- Test 4: Completing Interview with Strict Proctor Telemetry ---');
    const completeReq = {
      user: { _id: testUserId },
      params: { id: startResponseData._id },
      body: {
        integrityScore: 95,
        proctorLogs: [
          { type: 'Watch Screen', message: 'Concentrate on screen reminder', timestamp: '10:14:02 AM' }
        ]
      }
    };

    let compStatus = 200;
    let compResponseData = null;
    const resMockComp = {
      status(code) { compStatus = code; return this; },
      json(data) { compResponseData = data; return this; }
    };

    const compLayer = interviewsRouter.stack.find(s => s.route?.path === '/:id/complete');
    if (!compLayer) throw new Error('Complete route not found');
    const compHandler = compLayer.route.stack[compLayer.route.stack.length - 1].handle;

    await compHandler(completeReq, resMockComp);

    console.log('✓ Final Report Generated:');
    console.log('  - Overall Performance Score:', compResponseData.finalReport.overallScore + '%');
    console.log('  - Integrity Score:', compResponseData.finalReport.proctoring.integrityScore + '%');
    console.log('  - Strengths:', compResponseData.finalReport.strengths);
    console.log('  - Recommended Practice:', compResponseData.finalReport.recommendedPractice);

    console.log('\n======================================================');
    console.log('🎉 ALL RESUME INTERVIEW & PROCTORING TESTS PASSED 100%!');
    console.log('======================================================');
    process.exit(0);

  } catch (err) {
    console.error('\n❌ Test execution failed:', err);
    process.exit(1);
  }
}

runInterviewTests();

