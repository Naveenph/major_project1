const {
  isGeminiConfigured,
  analyzeResumeWithGemini,
  generateResumeQuestionsWithGemini,
  evaluateAnswerWithGemini
} = require('./services/geminiService');

console.log('Testing Google Gemini Live Integration with User API Key...\n');
console.log('isGeminiConfigured:', isGeminiConfigured());

async function runLiveTest() {
  const sampleResume = `
Alex Johnson
Email: alex.johnson@email.com | LinkedIn: linkedin.com/in/alexj | GitHub: github.com/alexj

Technical Skills:
- Languages: JavaScript, TypeScript, Python, SQL
- Frameworks: React, Node.js, Express, Next.js, Redux Toolkit
- Databases & Cloud: PostgreSQL, MongoDB, Redis, AWS (S3, EC2, Lambda), Docker, Git

Projects:
1. Campus E-Commerce Microservices Platform
- Designed and built a multi-tenant microservices architecture with Node.js and Express handling 1,500 daily active users.
- Implemented RabbitMQ message queues for order processing and PostgreSQL with connection pooling.
- Deployed services using Docker containers with NGINX reverse proxy.

2. Collaborative Real-Time Code Canvas
- Developed an interactive online code editor using React, Monaco Editor, and WebSockets.
- Integrated Redis pub/sub for low-latency synchronization (<50ms) across concurrent coding sessions.

Work Experience:
Software Engineering Intern at TechNova Solutions (Jun 2024 - Aug 2024)
- Optimized database indexing in PostgreSQL reducing slow query times by 35%.
- Contributed to CI/CD automated test pipelines using GitHub Actions.
`;

  try {
    console.log('\n--- 1. Testing Live Gemini Resume Analysis ---');
    console.log('Sending resume to Google Gemini...');
    const resumeAnalysis = await analyzeResumeWithGemini(sampleResume, 'Software Development');
    console.log('✓ Gemini Resume Analysis Succeeded!');
    console.log('  Candidate Name:', resumeAnalysis.candidateName);
    console.log('  Role Match:', resumeAnalysis.detectedRoleMatch);
    console.log('  ATS Score:', resumeAnalysis.atsScore);
    console.log('  Parsed Skills:', resumeAnalysis.parsedSkills?.slice(0, 8));
    console.log('  Projects Extracted:', resumeAnalysis.projects);
    console.log('  Skill Gaps:', resumeAnalysis.skillGaps?.map(g => g.skill));

    console.log('\n--- 2. Testing Live Gemini Interview Question Generation ---');
    console.log('Generating customized interview questions from parsed resume...');
    const questions = await generateResumeQuestionsWithGemini(resumeAnalysis, 'Software Development', 3, 'Medium');
    console.log(`✓ Gemini Generated ${questions.length} Personalized Questions:`);
    questions.forEach((q, i) => {
      console.log(`  [Q${i + 1}] (${q.topic}): "${q.questionText}"`);
    });

    console.log('\n--- 3. Testing Live Gemini Candidate Answer Evaluation ---');
    const sampleQuestion = questions[0]?.questionText || "Walk me through the architecture of your E-Commerce Microservices project.";
    const sampleAnswer = "In the Campus E-Commerce project, I decoupled the services into auth, product catalog, cart, and orders. Each service has its own bounded context and PostgreSQL database. We used RabbitMQ to asynchronously communicate order events so the order placement never blocks the payment processing. We also used Redis to cache hot product queries, which brought read latencies below 20 milliseconds.";

    console.log('Evaluating answer with Gemini...');
    const evaluationResult = await evaluateAnswerWithGemini(sampleQuestion, sampleAnswer, 'Software Development', 'Project Architecture');
    console.log('✓ Gemini Answer Evaluation Succeeded!');
    console.log('  Overall Score:', evaluationResult.evaluation?.score + '%');
    console.log('  Technical Knowledge:', evaluationResult.evaluation?.technicalKnowledge + '%');
    console.log('  Relevance:', evaluationResult.evaluation?.relevance + '%');
    console.log('  Communication:', evaluationResult.evaluation?.communication + '%');
    console.log('  What Went Well:', evaluationResult.feedback?.whatWentWell);
    console.log('  Suggested Answer:', evaluationResult.feedback?.suggestedAnswer);
    console.log('  Dynamic Follow-up Question:', evaluationResult.followUpQuestion);

    console.log('\n======================================================');
    console.log('🎉 GOOGLE GEMINI IS FULLY OPERATIONAL AND VERIFIED!');
    console.log('======================================================');
    process.exit(0);

  } catch (err) {
    console.error('❌ Live Gemini test error:', err);
    process.exit(1);
  }
}

runLiveTest();

