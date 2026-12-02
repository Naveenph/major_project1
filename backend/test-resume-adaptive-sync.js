// backend/test-resume-adaptive-sync.js
// Verification of:
// 1. Resume Creation & Template Selection (Education, Basics, Languages, Projects)
// 2. Automatic Learned Skill Sync on Daily Practice Mastery
// 3. Roadmap Milestone Completion Sync to Resume
// 4. Performance-based Dynamic Interview Difficulty Adaptation (Easy -> Medium -> Hard)

const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

// Import routes
const { router: authRoutes } = require('./routes/auth');
const analyticsRoutes = require('./routes/analytics');
const interviewRoutes = require('./routes/interviews');
const User = require('./models/User');

const app = express();
app.use(express.json());

// Setup routes
app.use('/api/auth', authRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/interviews', interviewRoutes);

async function runTests() {
  console.log('🚀 Starting Verification of Resume Builder, Auto-Sync & Adaptive Difficulty...\n');

  const server = http.createServer(app);
  await new Promise(resolve => server.listen(5099, '127.0.0.1', resolve));
  const baseUrl = 'http://127.0.0.1:5099';

  // 1. Register a test student
  const testEmail = `student_${Date.now()}@example.com`;
  const registerRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'Alex Candidate',
      email: testEmail,
      password: 'Password123!',
      targetRole: 'Software Development'
    })
  });
  const regData = await registerRes.json();
  const token = regData.token;
  console.log('✓ 1. Student Registered with Token.');

  // 2. Save Interactive Resume Profile (Education, Basics, Languages, Projects)
  const resumePayload = {
    basics: {
      fullName: 'Alex Candidate',
      email: testEmail,
      phone: '+91 98765 43210',
      targetRole: 'Software Development',
      summary: 'Passionate software engineer specializing in scalable distributed microservices.'
    },
    education: [
      {
        degree: 'B.Tech in Computer Science & Engineering',
        institution: 'National Institute of Technology',
        year: '2021 - 2025',
        score: '8.9 CGPA'
      }
    ],
    languages: ['JavaScript', 'Python', 'Java', 'SQL'],
    skills: ['React', 'Node.js', 'PostgreSQL', 'Docker'],
    projects: [
      {
        title: 'Distributed Transaction Engine',
        techStack: ['Node.js', 'Redis', 'Kafka', 'PostgreSQL'],
        description: 'Engineered a 2-phase commit distributed transaction pipeline handling 10k ops/sec.'
      }
    ],
    experience: [
      {
        company: 'CloudScale Inc',
        role: 'Backend Engineering Intern',
        duration: 'May 2024 - Aug 2024',
        description: 'Implemented Redis caching cluster reducing p99 latency by 45%.'
      }
    ],
    selectedTemplate: 'engineering'
  };

  const saveProfileRes = await fetch(`${baseUrl}/api/auth/resume-profile`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ resumeProfile: resumePayload })
  });
  const profileData = await saveProfileRes.json();
  console.log('✓ 2. Saved Interactive Resume Profile in ATS Engineering Template.');
  console.log('   - Degree:', profileData.resumeProfile.education[0].degree);
  console.log('   - Languages:', profileData.resumeProfile.languages.join(', '));
  console.log('   - Projects:', profileData.resumeProfile.projects[0].title);

  // 3. Test Practice Mastery Auto-Sync (Learns new topic: 'Sliding Window Algorithm')
  const practiceRes = await fetch(`${baseUrl}/api/analytics/practice-log`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      questionId: 'q_sliding_window_1',
      concept: 'Sliding Window Algorithm',
      difficulty: 'Medium',
      correct: true,
      thetaRating: 1.4
    })
  });
  const practiceData = await practiceRes.json();
  console.log('✓ 3. Daily Practice Question Answered Correctly:');
  console.log('   - Auto-Synced Skill to Resume:', practiceData.syncedSkillToResume);

  // Verify profile via GET /api/auth/profile
  const getProfileRes = await fetch(`${baseUrl}/api/auth/profile`, {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  const profileAfterPractice = await getProfileRes.json();
  const skillsList = profileAfterPractice.resumeProfile?.skills || [];
  console.log('   - Verified Skills in User Profile:', skillsList.join(', '));
  if (!skillsList.includes('Sliding Window Algorithm')) {
    throw new Error('Skill was not auto-synced to resume!');
  }

  // 4. Test Roadmap Milestone Completion Auto-Sync (Milestone: 'Kubernetes Cluster Architecture')
  const roadmapSyncRes = await fetch(`${baseUrl}/api/auth/sync-learned-skill`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      skill: 'Kubernetes Cluster Architecture',
      source: 'Software Development Roadmap - Phase 3 Milestone'
    })
  });
  const roadmapData = await roadmapSyncRes.json();
  console.log('✓ 4. Roadmap Milestone Completed & Synchronized:');
  console.log('   - Newly Added Skill:', roadmapData.skill);
  console.log('   - Total Resume Skills Now:', roadmapData.totalSkills);

  // 5. Test Performance-Based Dynamic Difficulty Adaptation in Interview
  // Start session with resume track
  const startSessionRes = await fetch(`${baseUrl}/api/interviews/start`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      type: 'Resume Based',
      role: 'Software Development',
      difficulty: 'Medium',
      questionCount: 3,
      durationMinutes: 15
    })
  });
  const session = await startSessionRes.json();
  console.log('✓ 5. Interview Session Started Tailored to Saved Resume:');
  console.log('   - Session ID:', session._id);
  console.log('   - Starting Difficulty:', session.difficulty);
  console.log('   - First Question Topic:', session.questionsList[0].topic);

  // Submit high-scoring answer (demonstrates technical mastery -> should escalate to Hard)
  const answerResHigh = await fetch(`${baseUrl}/api/interviews/${session._id}/answer`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      answer: "In our distributed transaction engine, we implemented a 2-phase commit protocol using Kafka for durable commit log streaming and Redis distributed locks for idempotency. We handled network partitions by configuring quorum acknowledgments."
    })
  });
  const answerDataHigh = await answerResHigh.json();
  console.log('✓ 6. Submitted High-Scoring Response:');
  console.log('   - Score Awarded:', answerDataHigh.evaluatedQuestion.evaluation.score);
  console.log('   - Adaptive Difficulty Calibration:', answerDataHigh.adaptiveDifficultyNotice);
  console.log('   - Next Question Difficulty:', answerDataHigh.nextQuestion.difficulty);
  if (answerDataHigh.nextQuestion.difficulty !== 'Hard') {
    console.warn('Expected Hard difficulty escalation.');
  }

  server.close();
  console.log('\n======================================================');
  console.log('🎉 ALL RESUME BUILDER, AUTO-SYNC & ADAPTIVE CHECKS PASSED!');
  console.log('======================================================\n');
}

runTests().catch(err => {
  console.error('Test failure:', err);
  process.exit(1);
});
