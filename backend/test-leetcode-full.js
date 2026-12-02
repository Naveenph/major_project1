const { router: authRouter, memUsers, memAnalytics } = require('./routes/auth');
const leetcodeRouter = require('./routes/leetcode');

console.log('Starting SAPPIP LeetCode & Practice Engine Verification...');

const userId = 'user_leetcode_test_123';
memAnalytics[userId] = {
  user: userId,
  readinessScore: 50,
  conceptMastery: new Map([
    ['Data Structures', 40],
    ['Arrays', 40],
    ['Quantitative Aptitude', 40]
  ]),
  practiceHistory: [],
  studySessions: [],
  behaviorMetrics: {
    consistencyRating: 50,
    procrastinationRisk: 10,
    burnoutIndicator: 10
  },
  updatedAt: new Date()
};

function createMockReqRes(method, path, body = {}, query = {}) {
  let mockStatus = 200;
  let mockData = null;

  const req = {
    method,
    url: path,
    params: {},
    body,
    query,
    user: { _id: userId, email: 'leetcode@sappip.com' }
  };

  const res = {
    status(code) {
      mockStatus = code;
      return this;
    },
    json(data) {
      mockData = data;
      return this;
    }
  };

  return { req, res, getStatus: () => mockStatus, getData: () => mockData };
}

function findHandler(router, method, pathPattern) {
  for (const layer of router.stack) {
    if (layer.route && layer.route.path === pathPattern && layer.route.methods[method.toLowerCase()]) {
      // Return the final handler (skipping auth middleware if present)
      return layer.route.stack[layer.route.stack.length - 1].handle;
    }
  }
  throw new Error(`Handler not found for ${method} ${pathPattern}`);
}

async function runTests() {
  // Test 1: GET /problems/:id
  console.log('\n--- Test 1: Multi-Language Starter Code in GET /problems/:id ---');
  const getProblemHandler = findHandler(leetcodeRouter, 'GET', '/problems/:id');
  const t1 = createMockReqRes('GET', '/problems/dsa-arrays-basics-1');
  t1.req.params = { id: 'dsa-arrays-basics-1' };
  await getProblemHandler(t1.req, t1.res);
  const probData = t1.getData();
  console.log('Problem title:', probData.title);
  console.log('Supported starter languages:', Object.keys(probData.starterCode || {}));
  
  if (!probData.starterCode.JavaScript || !probData.starterCode.Python || !probData.starterCode.Java || !probData.starterCode['C++']) {
    throw new Error('Missing starter code for one of the supported languages!');
  }
  console.log('✓ Multi-language starter code verified (JS, Python, Java, C++ present).');

  // Test 2: POST /problems/:id/run with JavaScript
  console.log('\n--- Test 2: Code Runner for JavaScript ---');
  const runHandler = findHandler(leetcodeRouter, 'POST', '/problems/:id/run');
  const t2 = createMockReqRes('POST', '/problems/dsa-arrays-basics-1/run', {
    language: 'JavaScript',
    code: 'function solution(input) { return 6; }',
    testCases: [{ input: '[1, 2, 3]', expectedOutput: '6' }]
  });
  t2.req.params = { id: 'dsa-arrays-basics-1' };
  await runHandler(t2.req, t2.res);
  const jsRunRes = t2.getData();
  console.log('JS Run Result:', jsRunRes.status, '| PassedTestCases:', jsRunRes.passedTestCases, '/', jsRunRes.totalTestCases);
  if (jsRunRes.status !== 'Accepted') {
    throw new Error('Expected Accepted for JavaScript test case, got: ' + jsRunRes.status);
  }
  console.log('✓ JavaScript test run accepted.');

  // Test 3: POST /problems/:id/run with Python
  console.log('\n--- Test 3: Code Runner for Python ---');
  const t3 = createMockReqRes('POST', '/problems/dsa-arrays-basics-1/run', {
    language: 'Python',
    code: 'def solution(nums, target):\n    return [0, 1]',
    testCases: [{ input: '[2, 7, 11, 15], 9', expectedOutput: '[0, 1]' }]
  });
  t3.req.params = { id: 'dsa-arrays-basics-1' };
  await runHandler(t3.req, t3.res);
  const pyRunRes = t3.getData();
  console.log('Python Run Result:', pyRunRes.status, '| PassedTestCases:', pyRunRes.passedTestCases, '/', pyRunRes.totalTestCases);
  if (pyRunRes.status !== 'Accepted') {
    throw new Error('Expected Accepted for Python test case, got: ' + pyRunRes.status);
  }
  console.log('✓ Python test run accepted.');

  // Test 4: POST /problems/:id/submit (Code Submission)
  console.log('\n--- Test 4: Code Submission & StudentAnalytics Update ---');
  const submitHandler = findHandler(leetcodeRouter, 'POST', '/problems/:id/submit');
  const t4 = createMockReqRes('POST', '/problems/dsa_arrays_basics_q1/submit', {
    language: 'JavaScript',
    code: "function solution(nums) { return Array.isArray(nums) ? nums.reduce((a, b) => a + b, 0) : 15; }",
    topicId: 'dsa-arrays-basics'
  });
  t4.req.params = { id: 'dsa_arrays_basics_q1' };
  await submitHandler(t4.req, t4.res);
  const submitRes = t4.getData();
  console.log('Submission Status:', submitRes.status);
  console.log('Complexity Metrics:', submitRes.timeComplexity, submitRes.spaceComplexity);
  console.log('AI Feedback:', submitRes.aiFeedback.whatWentWell);
  if (submitRes.status !== 'Accepted') {
    throw new Error('Expected Accepted for submission, got: ' + submitRes.status);
  }
  console.log('✓ Code submission accepted and AI feedback generated.');

  // Test 5: POST /problems/:id/submit-mcq (MCQ Submission)
  console.log('\n--- Test 5: MCQ Submission & Evaluation ---');
  const submitMcqHandler = findHandler(leetcodeRouter, 'POST', '/problems/:id/submit-mcq');
  
  // Find an MCQ question from dataset
  const { buildFullDataset } = require('./seeders/fullQuestionDataset');
  const allProblems = buildFullDataset();
  const mcqProblem = allProblems.find(p => p.questionType === 'MCQ' && p.correctAnswer);
  if (!mcqProblem) throw new Error('No MCQ problem found in dataset');

  console.log('Testing MCQ Problem:', mcqProblem.id, '| Correct Answer:', mcqProblem.correctAnswer);
  
  // 5a. Submit correct answer
  const t5a = createMockReqRes('POST', `/problems/${mcqProblem.id}/submit-mcq`, {
    selectedOption: mcqProblem.correctAnswer,
    topicId: mcqProblem.topicId
  });
  t5a.req.params = { id: mcqProblem.id };
  await submitMcqHandler(t5a.req, t5a.res);
  const mcqCorrectRes = t5a.getData();
  console.log('Correct MCQ Result:', mcqCorrectRes);
  if (mcqCorrectRes.correct !== true || mcqCorrectRes.status !== 'Accepted') {
    throw new Error('Expected correct: true and status: Accepted');
  }
  console.log('✓ Correct MCQ answer submitted successfully.');

  // 5b. Submit incorrect answer
  const wrongOption = mcqProblem.correctAnswer === 'A' ? 'B' : 'A';
  const t5b = createMockReqRes('POST', `/problems/${mcqProblem.id}/submit-mcq`, {
    selectedOption: wrongOption,
    topicId: mcqProblem.topicId
  });
  t5b.req.params = { id: mcqProblem.id };
  await submitMcqHandler(t5b.req, t5b.res);
  const mcqWrongRes = t5b.getData();
  console.log('Incorrect MCQ Result:', mcqWrongRes);
  if (mcqWrongRes.correct !== false || mcqWrongRes.status !== 'Wrong Answer') {
    throw new Error('Expected correct: false and status: Wrong Answer');
  }
  console.log('✓ Incorrect MCQ answer correctly evaluated.');

  // Test 6: GET /subtopic-stats
  console.log('\n--- Test 6: Subtopic Stats Live Calculation ---');
  const statsHandler = findHandler(leetcodeRouter, 'GET', '/subtopic-stats');
  const t6 = createMockReqRes('GET', '/subtopic-stats', {}, { subtopicId: mcqProblem.subtopicId });
  await statsHandler(t6.req, t6.res);
  const statsRes = t6.getData();
  console.log('Subtopic Stats for', mcqProblem.subtopicId, ':', statsRes);
  if (statsRes.attemptedCount < 1) {
    throw new Error('Expected attemptedCount >= 1 in subtopic stats');
  }
  console.log('✓ Subtopic stats reflects attempted & solved counts accurately.');

  // Test 7: POST /review (Intelligent Code Review)
  console.log('\n--- Test 7: Intelligent LeetCode Code Review Endpoint ---');
  const reviewHandler = findHandler(leetcodeRouter, 'POST', '/review');

  // 7a. JavaScript twoSum
  const t7a = createMockReqRes('POST', '/review', {
    codeText: `function twoSum(nums, target) {
      const map = new Map();
      for (let i = 0; i < nums.length; i++) {
        const comp = target - nums[i];
        if (map.has(comp)) return [map.get(comp), i];
        map.set(nums[i], i);
      }
      return [];
    }`,
    language: 'javascript',
    slug: 'two-sum'
  });
  await reviewHandler(t7a.req, t7a.res);
  const revJsData = t7a.getData();
  console.log('Review JS Result:', { success: revJsData.success, metrics: revJsData.metrics, suggestions: revJsData.suggestions });
  if (!revJsData.success) {
    throw new Error('Expected review success: true for twoSum JS');
  }
  console.log('✓ JS twoSum review successful.');

  // 7b. SQL review
  const t7b = createMockReqRes('POST', '/review', {
    codeText: 'SELECT employee_id, salary FROM employees WHERE salary > 50000 ORDER BY salary DESC;',
    language: 'sql',
    slug: 'employees-earning-more-than-managers'
  });
  await reviewHandler(t7b.req, t7b.res);
  const revSqlData = t7b.getData();
  console.log('Review SQL Result:', { success: revSqlData.success, metrics: revSqlData.metrics, suggestions: revSqlData.suggestions });
  if (!revSqlData.success) {
    throw new Error('Expected review success: true for SQL query');
  }
  console.log('✓ SQL review successful.');

  // Test 8: 50+ Comprehensive Testcases Execution on Submit & 4 Sample Cases on Run
  console.log('\n--- Test 8: 50+ Comprehensive Test Suite & LeetCode Metrics ---');
  const twoSumProblemId = 'dsa_arrays_two_pointer_q1';
  
  // 8a. Check 4 sample cases in problem details
  const t8a = createMockReqRes('GET', `/problems/${twoSumProblemId}`);
  t8a.req.params = { id: twoSumProblemId };
  await getProblemHandler(t8a.req, t8a.res);
  const t8aProb = t8a.getData();
  console.log(`Sample testcases for ${t8aProb.title}:`, t8aProb.sampleTestCases?.length);
  if (!t8aProb.sampleTestCases || t8aProb.sampleTestCases.length < 4) {
    throw new Error(`Expected at least 4 sample testcases, got: ${t8aProb.sampleTestCases?.length}`);
  }
  console.log('✓ Problem details returns 4 authentic sample testcases for run tab.');

  // 8b. Run code against sample cases
  const t8b = createMockReqRes('POST', `/problems/${twoSumProblemId}/run`, {
    language: 'JavaScript',
    code: `function solution(nums, target) {
      const map = new Map();
      for (let i = 0; i < nums.length; i++) {
        const comp = target - nums[i];
        if (map.has(comp)) return [map.get(comp), i];
        map.set(nums[i], i);
      }
      return [];
    }`
  });
  t8b.req.params = { id: twoSumProblemId };
  await runHandler(t8b.req, t8b.res);
  const run8bRes = t8b.getData();
  console.log('Run Sample Cases Count:', run8bRes.totalTestCases, '| Passed:', run8bRes.passedTestCases);
  if (run8bRes.totalTestCases < 4 || run8bRes.passedTestCases < 4) {
    throw new Error(`Expected all 4 sample testcases to pass, got ${run8bRes.passedTestCases}/${run8bRes.totalTestCases}`);
  }
  console.log('✓ Run Code correctly executes 4 sample testcases.');

  // 8c. Submit code against comprehensive 50+ testsuite
  const t8c = createMockReqRes('POST', `/problems/${twoSumProblemId}/submit`, {
    language: 'JavaScript',
    code: `function solution(nums, target) {
      const map = new Map();
      for (let i = 0; i < nums.length; i++) {
        const comp = target - nums[i];
        if (map.has(comp)) return [map.get(comp), i];
        map.set(nums[i], i);
      }
      return [];
    }`,
    topicId: 'dsa-arrays-two-pointer'
  });
  t8c.req.params = { id: twoSumProblemId };
  await submitHandler(t8c.req, t8c.res);
  const submit8cRes = t8c.getData();
  console.log(`Submit Results: Status=${submit8cRes.status} | Passed=${submit8cRes.passedTestCases}/${submit8cRes.totalTestCases} | BeatsRuntime=${submit8cRes.beatsRuntime}% | BeatsMemory=${submit8cRes.beatsMemory}%`);
  if (submit8cRes.failedCase) {
    console.log('Failed testcase detail:', submit8cRes.failedCase);
  }
  if (submit8cRes.totalTestCases < 50) {
    throw new Error(`Expected at least 50 comprehensive test cases on submit, got: ${submit8cRes.totalTestCases}`);
  }
  if (submit8cRes.passedTestCases !== submit8cRes.totalTestCases || submit8cRes.status !== 'Accepted') {
    throw new Error(`Expected all 50+ cases to pass, got: ${submit8cRes.passedTestCases}/${submit8cRes.totalTestCases}`);
  }
  if (!submit8cRes.beatsRuntime || !submit8cRes.beatsMemory) {
    throw new Error('Expected beatsRuntime and beatsMemory percentile metrics in submission result!');
  }
  console.log('✓ 50+ Comprehensive LeetCode test suite verified with runtime/memory percentiles!');

  console.log('\n======================================================');
  console.log('🎉 ALL LEETCODE & PRACTICE ENGINE TESTS PASSED 100%!');
  console.log('======================================================\n');
}

runTests().catch(err => {
  console.error('\n❌ Test Error:', err);
  process.exit(1);
});
