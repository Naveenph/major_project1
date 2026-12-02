// services/geminiService.js
// Google Gemini API integration for intelligent resume analysis, dynamic interview questions, and real-time answer evaluation.
// Built with a Hybrid Architecture: Uses Gemini when GEMINI_API_KEY is present, with seamless fallback to deterministic logic.

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config();

const CANDIDATE_MODELS = [
  process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'gemini-flash-latest'
];

/**
 * Checks if the Gemini API is configured in the environment
 */
function isGeminiConfigured() {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 10 && !key.includes('your_api_key'));
}

/**
 * Clean and parse JSON from Gemini response (handles optional markdown fences)
 */
function parseGeminiJSON(rawText) {
  if (!rawText) return null;
  let cleaned = rawText.trim();
  // Strip markdown code fences if present (```json ... ``` or ``` ...)
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }
  return JSON.parse(cleaned);
}

/**
 * Core caller for Google Generative Language API with automatic multi-model failover
 */
async function callGemini(prompt, systemInstruction = null) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in backend environment.');
  }

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }]
      }
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json'
    }
  };

  if (systemInstruction) {
    payload.systemInstruction = {
      parts: [{ text: systemInstruction }]
    };
  }

  let lastError = null;

  // Try candidate models in order if one experiences high demand (503) or rate limits (429)
  for (const model of CANDIDATE_MODELS) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorBody = await response.text();
        // If 503 (model overloaded) or 404 (not found in region), try next model
        if (response.status === 503 || response.status === 404 || response.status === 429) {
          console.warn(`Gemini model ${model} returned status ${response.status}. Attempting failover model...`);
          lastError = new Error(`Gemini API Error (${response.status}): ${errorBody}`);
          continue;
        }
        throw new Error(`Gemini API Error (${response.status}): ${errorBody}`);
      }

      const data = await response.json();
      const textOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!textOutput) {
        throw new Error('Gemini API returned an empty candidate output.');
      }

      return parseGeminiJSON(textOutput);
    } catch (err) {
      lastError = err;
      if (err.message && (err.message.includes('503') || err.message.includes('429') || err.message.includes('404'))) {
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error('All Gemini models failed to respond.');
}

/**
 * 1. Analyze Resume with Gemini AI
 */
async function analyzeResumeWithGemini(resumeText, targetRole = 'Software Development') {
  const systemInstruction = `You are a Principal Technical Recruiter and ATS Auditor specializing in ${targetRole} hiring.
Analyze the candidate's resume with high precision, extracting exact technical entities, architecture projects, and skill gaps.
Return pure JSON with the following exact structure:
{
  "candidateName": "string",
  "detectedRoleMatch": "string (e.g. Software Development (Product Based) - 88% Match)",
  "atsScore": 85,
  "atsSummary": "string (2-3 sentence overview)",
  "parsedSkills": ["string (exact skills, frameworks, tools, databases)"],
  "projects": ["string (names of projects extracted)"],
  "projectDetails": [
    {
      "name": "string",
      "techStack": ["string"],
      "description": "string",
      "architectureHighlights": "string"
    }
  ],
  "experience": ["string"],
  "skillGaps": [
    {
      "skill": "string",
      "priority": "High" | "Medium" | "Low",
      "reason": "string"
    }
  ],
  "roadmapRecommendations": ["string (4 structured learning milestones)"],
  "improvements": [
    {
      "text": "string",
      "priority": "High" | "Medium" | "Low"
    }
  ]
}`;

  const prompt = `Candidate Target Role: ${targetRole}\n\nCandidate Resume Text:\n${resumeText}`;

  return await callGemini(prompt, systemInstruction);
}

/**
 * 2. Generate Dynamic Interview Questions from Parsed Resume with Gemini AI
 */
async function generateResumeQuestionsWithGemini(resumeData, role = 'Software Development', count = 5, difficulty = 'Medium') {
  const systemInstruction = `You are an elite Senior Staff Engineering Interviewer conducting a ${difficulty} interview for a ${role} position.
Formulate exactly ${count} highly specific, non-generic interview questions based directly on the candidate's uploaded resume data.
Requirements:
1. Specifically reference the candidate's actual projects by name, asking about architectural trade-offs, scaling, and concurrency.
2. Probe their specific declared technologies (why they picked that stack, edge case handling, performance tuning).
3. Inquire about a difficult production debugging scenario, system resilience, or testing.
Return pure JSON array of objects:
[
  {
    "questionText": "string",
    "topic": "string (e.g. Project Architecture, Scalability & Resilience, React State & Reconciliation, Database Concurrency)",
    "difficulty": "Easy" | "Medium" | "Hard",
    "expectedKeyPoints": ["string"]
  }
]`;

  const prompt = `Candidate Target Role: ${role}
Requested Question Count: ${count}
Requested Difficulty: ${difficulty}
Extracted Resume Projects: ${JSON.stringify(resumeData.projects || [])}
Extracted Tech Stack / Skills: ${JSON.stringify(resumeData.parsedSkills || [])}
Extracted Experience: ${JSON.stringify(resumeData.experience || [])}
Identified Skill Gaps: ${JSON.stringify(resumeData.skillGaps || [])}`;

  const questions = await callGemini(prompt, systemInstruction);
  if (!Array.isArray(questions)) {
    throw new Error('Gemini did not return an array of questions.');
  }

  return questions.map((q, idx) => ({
    questionId: `q_gemini_${Date.now()}_${idx + 1}`,
    questionText: q.questionText,
    topic: q.topic || 'Resume Based',
    difficulty: q.difficulty || difficulty,
    expectedKeyPoints: q.expectedKeyPoints || [],
    userAnswer: '',
    isFollowUp: false,
    evaluation: null,
    feedback: null
  }));
}

/**
 * 3. Evaluate Candidate Interview Answer with Gemini AI (Calibrated, Strict & Objective)
 */
async function evaluateAnswerWithGemini(questionText, candidateAnswer, role = 'Software Development', topic = 'Technical') {
  const systemInstruction = `You are a strict, calibrated Senior Staff Technical Hiring Assessor evaluating a candidate's answer for a ${role} position.
You MUST be completely honest, objective, and unbiased:

STRICT GRADING RULES:
1. GIBBERISH / OFF-TOPIC / NONSENSE / EMPTY ANSWERS:
   - If the candidate submits random characters (e.g. "asdf", "qwerty"), spam, off-topic chat (e.g. "I like pizza", "what is your name"), or completely unrelated text, you MUST award 0 to 10 across ALL 5 dimensions. The overall score MUST be between 0 and 10.
   - Do NOT give polite passing scores for nonsensical or off-topic text!
   - whatWentWell: "Candidate submitted a response, but it contains no relevant technical content."
   - whatWasMissing: "The answer completely lacked any relevant technical substance, concepts, or terminology addressing the question."
2. SUPERFICIAL / TRIVIAL ANSWERS (< 15 words or repeating question):
   - Score: 15 to 35. Point out lack of technical depth.
3. PARTIAL / MEDIOCRE ANSWERS:
   - Score: 40 to 65. Candidate understands the basic idea but misses key mechanics, trade-offs, edge cases, or complexity.
4. COMPREHENSIVE / STRONG ANSWERS:
   - Score: 70 to 95. Candidate accurately articulates principles, architecture, syntax, complexity bounds, and real-world considerations.
5. Overall score must be the exact rounded average of the 5 categories (technicalKnowledge, relevance, communication, clarity, completeness).

Return pure JSON without markdown fences:
{
  "evaluation": {
    "technicalKnowledge": <integer between 0 and 100>,
    "relevance": <integer between 0 and 100>,
    "communication": <integer between 0 and 100>,
    "clarity": <integer between 0 and 100>,
    "completeness": <integer between 0 and 100>,
    "score": <integer between 0 and 100>
  },
  "feedback": {
    "whatWentWell": "string (honest, concise reflection of strengths)",
    "whatWasMissing": "string (concrete missing concepts, edge cases, trade-offs)",
    "whatCouldBeImproved": "string (actionable advice to elevate to staff level)",
    "suggestedAnswer": "string (ideal model answer showing optimal technical depth)",
    "topicsToRevise": ["string (1-3 specific topics)"]
  },
  "followUpQuestion": "string (contextual question probing deeper into what they said, or redirecting them if they failed)"
}`;

  const prompt = `Interview Role: ${role}
Question Topic: ${topic}
Question Asked: "${questionText}"
Candidate's Spoken/Written Answer: "${candidateAnswer || ''}"`;

  return await callGemini(prompt, systemInstruction);
}

/**
 * 4. Generate Real-World Opening Question with Gemini AI (HR, Behavioral, or Resume Based)
 */
async function generateOpeningQuestionWithGemini(trackType = 'Resume Based', role = 'Software Development', difficulty = 'Medium', resumeData = null) {
  const systemInstruction = `You are a real-world Senior Hiring Manager / Lead Engineer starting a live ${trackType} interview for a ${role} position at ${difficulty} difficulty.
Ask ONE natural, realistic opening question just like a real top-tier tech company interviewer would ask to begin the interview:
- If trackType is "Resume Based": Reference a specific project or primary tech stack from the candidate's resume and ask them to walk through the architecture, their exact contribution, and technical decisions.
- If trackType is "HR": Ask a natural opening question exploring their background, motivation for this ${role} role, and career alignment.
- If trackType is "Behavioral": Ask a sharp STAR-method situational question tailored to ${role} (ownership, conflict, ambiguity, or high-pressure delivery).

Return pure JSON without markdown fences:
{
  "questionText": "string",
  "topic": "string",
  "difficulty": "Easy" | "Medium" | "Hard"
}`;

  const prompt = `Track: ${trackType}
Target Role: ${role}
Initial Difficulty: ${difficulty}
Resume Context: ${resumeData ? JSON.stringify({
    projects: resumeData.projects || [],
    skills: resumeData.parsedSkills || [],
    experience: resumeData.experience || []
  }) : 'No resume provided'}`;

  return await callGemini(prompt, systemInstruction);
}

/**
 * 5. Live Gemini Interview Monitor: Generate Next Non-Repeated Question Based on Live Conversation
 */
async function generateNextInterviewQuestionWithGemini({
  trackType = 'Resume Based',
  role = 'Software Development',
  difficulty = 'Medium',
  resumeData = null,
  askedQuestions = [],
  lastQuestion = '',
  lastAnswer = ''
}) {
  const systemInstruction = `You are a real-world Senior Interviewer actively conducting and monitoring a live ${trackType} interview for a ${role} candidate.
You just heard the candidate's answer to your previous question.

YOUR TASK:
1. Silently assess how strong their last answer was ("strong", "moderate", "weak", or "off_topic_or_gibberish") solely to decide whether to escalate difficulty ("Hard"), keep ("Medium"), or simplify ("Easy") — DO NOT include grades or feedback in the question itself.
2. Formulate the NEXT real-world interview question that feels like an authentic human interviewer:
   - If their last answer introduced an interesting technical/behavioral claim, or missed a key detail, ask a natural, probing follow-up OR transition smoothly to a fresh area.
   - CRITICAL ANTI-REPETITION RULE: You MUST NEVER repeat, paraphrase, or ask the same core concept as ANY question listed in ALREADY_ASKED_QUESTIONS below! Every question must explore a genuinely new project, skill, scenario, or competency.
   - Track rules:
     * "Resume Based": Probe untested projects, tech stack choices, trade-offs, scalability, debugging, or production incidents from their resume.
     * "HR": Cover team collaboration, conflict handling, work ethic, feedback acceptance, adaptability, career vision, strengths/weaknesses, or salary/role expectations (strictly non-repeating).
     * "Behavioral": Ask distinct STAR scenarios (disagreement with lead, tight deadline failure, ambiguous requirements, mentoring/ownership, post-mortem mistake, high-stakes trade-off).
   - Keep the tone crisp, professional, and conversational like a real interviewer.

Return pure JSON without markdown fences:
{
  "observedAnswerQuality": "strong" | "moderate" | "weak" | "off_topic_or_gibberish",
  "nextDifficulty": "Easy" | "Medium" | "Hard",
  "isFollowUp": true | false,
  "topic": "string (concise 2-4 word topic label)",
  "questionText": "string (the next unique interview question)"
}`;

  const prompt = `Track: ${trackType}
Target Role: ${role}
Current Difficulty: ${difficulty}
Resume Context: ${resumeData ? JSON.stringify({
    projects: resumeData.projects || [],
    skills: resumeData.parsedSkills || [],
    experience: resumeData.experience || []
  }) : 'None'}

ALREADY_ASKED_QUESTIONS (DO NOT REPEAT OR PARAPHRASE ANY OF THESE):
${askedQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}

Last Question Asked: "${lastQuestion}"
Candidate's Last Answer: "${lastAnswer}"`;

  return await callGemini(prompt, systemInstruction);
}

/**
 * 6. Strict End-of-Interview Complete Analysis & Improvement Feedback with Gemini AI
 */
async function evaluateFullInterviewWithGemini({
  trackType = 'Resume Based',
  role = 'Software Development',
  difficulty = 'Medium',
  resumeData = null,
  qaPairs = [],
  proctoring = {}
}) {
  const systemInstruction = `You are a VERY STRICT, uncompromising Bar-Raiser & Principal Hiring Committee Assessor evaluating a completed ${trackType} interview for a ${role} position.

STRICT EVALUATION MANDATE (NO FAKE PASSING SCORES):
1. Grade EVERY single question and the overall interview ruthlessly and honestly:
   - Gibberish, random characters ("asdf", "qwerty"), one-line laziness, or completely off-topic replies MUST score 0 to 15 on that question and drag down the overall score sharply.
   - Vague buzzwords without concrete mechanics, examples, metrics, or STAR structure MUST score 25 to 50.
   - Decent answers missing edge cases, trade-offs, measurable results, or deep reasoning score 55 to 74.
   - Only truly clear, specific, well-structured, technically/behaviorally rigorous answers earn 78 to 95.
2. Factor in Proctoring Integrity telemetry (tab switches, fullscreen exits, gaze warnings) in your executive summary if violations occurred.
3. Provide concrete, honest, actionable coaching telling the candidate EXACTLY what they must improve before a real company interview.
4. Overall score MUST accurately reflect the candidate's true average across answered questions (do NOT inflate scores!).

Return pure JSON without markdown fences matching this exact schema:
{
  "overallScore": <integer 0-100>,
  "hiringVerdict": "Strong Hire" | "Hire" | "Lean Hire" | "Lean No Hire" | "No Hire",
  "executiveSummary": "string (3-4 candid sentences summarizing how they performed in this real-world simulation)",
  "categories": {
    "technicalKnowledge": <integer 0-100>,
    "communication": <integer 0-100>,
    "problemSolving": <integer 0-100>,
    "relevance": <integer 0-100>,
    "clarity": <integer 0-100>,
    "completeness": <integer 0-100>
  },
  "strengths": ["string (honest observed strengths; if poor performance, state honestly what little worked or 'Need foundational preparation')"],
  "weakAreas": ["string (2-5 specific weaknesses observed across their answers)"],
  "improvementPlan": ["string (3-5 concrete, specific steps on WHAT they must improve and HOW to fix their answers)"],
  "recommendedPractice": ["string (3-4 targeted skills or interview drills to practice)"],
  "questionBreakdown": [
    {
      "questionText": "string",
      "userAnswer": "string",
      "score": <integer 0-100>,
      "strictCritique": "string (honest evaluation of what was good or wrong/missing in this specific answer)",
      "whatShouldBeImproved": "string (specific improvement advice for this question)",
      "modelAnswer": "string (concise example of a strong real-world answer)"
    }
  ]
}`;

  const prompt = `Interview Track: ${trackType}
Target Role: ${role}
Base Difficulty: ${difficulty}
Candidate Resume Summary: ${resumeData ? JSON.stringify({
    projects: resumeData.projects || [],
    skills: resumeData.parsedSkills || []
  }) : 'None'}
Proctoring Telemetry: ${JSON.stringify(proctoring)}

FULL INTERVIEW TRANSCRIPT (${qaPairs.length} Questions Answered):
${qaPairs.map((qa, idx) => `
--- Q${idx + 1} [${qa.topic || trackType} | ${qa.difficulty || difficulty}] ---
Question: ${qa.questionText}
Candidate Answer: ${qa.userAnswer || '(No answer provided)'}
`).join('\n')}`;

  return await callGemini(prompt, systemInstruction);
}

module.exports = {
  isGeminiConfigured,
  analyzeResumeWithGemini,
  generateResumeQuestionsWithGemini,
  evaluateAnswerWithGemini,
  generateOpeningQuestionWithGemini,
  generateNextInterviewQuestionWithGemini,
  evaluateFullInterviewWithGemini
};

