const express = require('express');
const router = express.Router();
const multer = require('multer');
const mongoose = require('mongoose');
const { auth, memAnalytics } = require('./auth');
const InterviewSession = require('../models/InterviewSession');
const StudentAnalytics = require('../models/StudentAnalytics');
const { analyzeResume, generateResume, extractText } = require('../utils/resumeAnalyzer');
const {
  isGeminiConfigured,
  analyzeResumeWithGemini,
  generateResumeQuestionsWithGemini,
  evaluateAnswerWithGemini,
  generateOpeningQuestionWithGemini,
  generateNextInterviewQuestionWithGemini,
  evaluateFullInterviewWithGemini
} = require('../services/geminiService');

const upload = multer({ limits: { fileSize: 5000000 } }); // Limit 5MB files

const memSessions = [];

// Comprehensive Question Bank by Core Topic
const questionBank = {
  Java: [
    { text: "Explain the memory management model in Java, focusing on Heap, Stack, and Garbage Collection algorithms (G1, ZGC).", topic: "Java", difficulty: "Medium" },
    { text: "What is the difference between fail-fast and fail-safe iterators in Concurrent Collections?", topic: "Java", difficulty: "Hard" },
    { text: "How does the synchronized keyword differ from ReentrantLock in terms of concurrency control?", topic: "Java", difficulty: "Medium" },
    { text: "Explain Java Streams API and how parallel Streams achieve internal concurrency.", topic: "Java", difficulty: "Easy" }
  ],
  Python: [
    { text: "How does Python handle memory management using reference counting and generational garbage collection?", topic: "Python", difficulty: "Medium" },
    { text: "Explain the Global Interpreter Lock (GIL) in Python and its impact on multi-threaded CPU-bound programs.", topic: "Python", difficulty: "Hard" },
    { text: "What are decorators, context managers, and generator expressions in Python?", topic: "Python", difficulty: "Easy" },
    { text: "Compare list comprehension vs generator expressions in terms of memory efficiency.", topic: "Python", difficulty: "Easy" }
  ],
  "C++": [
    { text: "Explain RAII (Resource Acquisition Is Initialization) and smart pointers (unique_ptr, shared_ptr, weak_ptr) in C++.", topic: "C++", difficulty: "Medium" },
    { text: "What is virtual table (vtable) mechanism in C++ for runtime polymorphism?", topic: "C++", difficulty: "Hard" },
    { text: "Explain move semantics, rvalue references (&&), and std::move in modern C++11.", topic: "C++", difficulty: "Medium" }
  ],
  JavaScript: [
    { text: "Explain Event Loop, Microtask Queue, and Macrotask Queue execution order in JavaScript.", topic: "JavaScript", difficulty: "Medium" },
    { text: "How do closures work in JavaScript, and what are common memory leak scenarios?", topic: "JavaScript", difficulty: "Easy" },
    { text: "Compare Promises, Async/Await, and Callbacks regarding error handling and event loops.", topic: "JavaScript", difficulty: "Easy" }
  ],
  DSA: [
    { text: "How would you detect a cycle in a Directed Graph vs an Undirected Graph?", topic: "DSA", difficulty: "Hard" },
    { text: "Explain the time and space complexity trade-offs between QuickSort, MergeSort, and HeapSort.", topic: "DSA", difficulty: "Medium" },
    { text: "How do Trie (Prefix Tree) data structures optimize autocomplete and dictionary lookup queries?", topic: "DSA", difficulty: "Medium" },
    { text: "Explain how a HashMap handles hash collisions internally using chaining and treeification (Red-Black Trees).", topic: "DSA", difficulty: "Medium" },
    { text: "How does Dijkstra's algorithm find the shortest path in a weighted graph, and why does it fail with negative edge weights?", topic: "DSA", difficulty: "Hard" }
  ],
  OOP: [
    { text: "Explain SOLID design principles with concrete code examples.", topic: "OOP", difficulty: "Medium" },
    { text: "What is the difference between Composition and Inheritance? Why is Composition preferred?", topic: "OOP", difficulty: "Medium" },
    { text: "Explain Factory, Singleton, and Observer design patterns and when to use them.", topic: "OOP", difficulty: "Easy" },
    { text: "How do you implement a thread-safe Singleton pattern in Java or C++ using Double-Checked Locking?", topic: "OOP", difficulty: "Hard" }
  ],
  DBMS: [
    { text: "Explain ACID properties in relational databases and how isolation levels (Read Committed, Repeatable Read, Serializable) impact concurrency.", topic: "DBMS", difficulty: "Hard" },
    { text: "Compare B-Tree and B+ Tree indexes with Hash indexes in database storage engines.", topic: "DBMS", difficulty: "Medium" },
    { text: "What is database normalization (1NF, 2NF, 3NF, BCNF) and when is denormalization justified?", topic: "DBMS", difficulty: "Medium" }
  ],
  SQL: [
    { text: "Write and explain a complex query involving INNER JOIN, LEFT JOIN, GROUP BY, HAVING, and window functions (ROW_NUMBER, DENSE_RANK).", topic: "SQL", difficulty: "Medium" },
    { text: "How do database execution plans help diagnose slow queries and missing indexes?", topic: "SQL", difficulty: "Hard" },
    { text: "Explain database transactions, SAVEPOINTs, and pessimistic vs optimistic locking.", topic: "SQL", difficulty: "Medium" }
  ],
  "Operating Systems": [
    { text: "Explain Process vs Thread, context switching overhead, and inter-process communication (IPC) methods.", topic: "Operating Systems", difficulty: "Medium" },
    { text: "What is Deadlock? Explain the 4 necessary conditions and Banker's algorithm for deadlock avoidance.", topic: "Operating Systems", difficulty: "Hard" },
    { text: "How does Virtual Memory with Page Faults and LRU Page Replacement work in OS kernel?", topic: "Operating Systems", difficulty: "Medium" }
  ],
  "Computer Networks": [
    { text: "Explain the TCP 3-way handshake, 4-way teardown, and flow control (Sliding Window & Congestion Control).", topic: "Computer Networks", difficulty: "Medium" },
    { text: "What happens when you type a URL in browser? Detail DNS, TCP, TLS handshake, HTTP request/response.", topic: "Computer Networks", difficulty: "Hard" },
    { text: "Compare HTTP/1.1 vs HTTP/2 (Multiplexing) vs HTTP/3 (QUIC/UDP).", topic: "Computer Networks", difficulty: "Medium" }
  ],
  "Computer Architecture": [
    { text: "Explain CPU Instruction Pipelining, Data Hazards, Control Hazards, and Branch Prediction.", topic: "Computer Architecture", difficulty: "Hard" },
    { text: "How does Cache Hierarchy (L1, L2, L3) and Cache Coherence (MESI Protocol) function in multi-core processors?", topic: "Computer Architecture", difficulty: "Hard" }
  ],
  "Web Development": [
    { text: "Explain CORS (Cross-Origin Resource Sharing), Preflight requests, and how to secure REST APIs against XSS and CSRF attacks.", topic: "Web Development", difficulty: "Medium" },
    { text: "Compare Server-Side Rendering (SSR), Static Site Generation (SSG), and Client-Side Rendering (CSR).", topic: "Web Development", difficulty: "Easy" },
    { text: "How do WebSockets differ from HTTP Long Polling for real-time bi-directional streaming?", topic: "Web Development", difficulty: "Medium" }
  ],
  HR: [
    { text: "Tell me about yourself, your technical background, and what inspired you to pursue this engineering track.", topic: "HR", difficulty: "Easy" },
    { text: "Tell me about a time you faced a difficult conflict within an engineering team. How did you handle it?", topic: "HR", difficulty: "Medium" },
    { text: "Where do you see yourself in 3 to 5 years, and how does this role align with your long-term career roadmap?", topic: "HR", difficulty: "Easy" },
    { text: "Describe a project or technical initiative where you took ownership outside your assigned responsibilities.", topic: "HR", difficulty: "Medium" }
  ],
  Behavioral: [
    { text: "Describe a situation where you had to work under severe pressure to meet a critical deadline.", topic: "Behavioral", difficulty: "Medium" },
    { text: "Give an example of a technical initiative or project decision you took that failed. What did you learn and how did you adapt?", topic: "Behavioral", difficulty: "Medium" },
    { text: "Describe how you prioritize competing tasks and trade-offs when multiple stakeholders demand urgent delivery.", topic: "Behavioral", difficulty: "Easy" },
    { text: "Tell me about a time you had to deliver bad news (such as an unavoidable delay or technical obstacle) to a lead or client.", topic: "Behavioral", difficulty: "Hard" }
  ],
  Coding: [
    { text: "Implement a function to find the Longest Substring Without Repeating Characters. Discuss time and space complexity.", topic: "Coding", difficulty: "Medium" },
    { text: "Given an array of integers, find two numbers such that they add up to a target sum. Optimize for O(N) runtime.", topic: "Coding", difficulty: "Easy" },
    { text: "Implement LRU Cache (Least Recently Used) with O(1) get and put operations.", topic: "Coding", difficulty: "Hard" },
    { text: "Given a collection of intervals, merge all overlapping intervals into non-overlapping intervals.", topic: "Coding", difficulty: "Medium" }
  ]
};

// Role-Specific Technical Question Banks
const roleQuestionBank = {
  'Software Development': [
    { text: "Explain the time and space complexity trade-offs between QuickSort, MergeSort, and HeapSort.", topic: "DSA", difficulty: "Medium" },
    { text: "How would you detect a cycle in a Directed Graph vs an Undirected Graph?", topic: "DSA", difficulty: "Hard" },
    { text: "How do Trie (Prefix Tree) data structures optimize autocomplete and dictionary lookup queries?", topic: "DSA", difficulty: "Medium" },
    { text: "Design a URL shortener service like TinyURL. How do you generate unique short keys, handle high read volume, and partition the database?", topic: "System Design (HLD/LLD)", difficulty: "Medium" },
    { text: "Design a Distributed Rate Limiter. Compare Token Bucket, Leaky Bucket, and Sliding Window Counter algorithms across a Redis cluster.", topic: "System Design (HLD/LLD)", difficulty: "Hard" },
    { text: "Explain horizontal scaling vs vertical scaling, and how a reverse proxy and load balancer distribute incoming traffic.", topic: "System Design (HLD/LLD)", difficulty: "Easy" },
    { text: "Explain SOLID design principles with concrete code examples.", topic: "OOP & Design Patterns", difficulty: "Medium" },
    { text: "What is the difference between Composition and Inheritance? Why is Composition preferred in modern architecture?", topic: "OOP & Design Patterns", difficulty: "Medium" },
    { text: "How do you implement a thread-safe Singleton pattern in Java using Double-Checked Locking with volatile variables?", topic: "OOP & Design Patterns", difficulty: "Hard" },
    { text: "Explain ACID properties in relational databases and how isolation levels impact concurrency and dirty reads.", topic: "DBMS & SQL", difficulty: "Hard" },
    { text: "Compare B-Tree and B+ Tree indexes with Hash indexes in database storage engines.", topic: "DBMS & SQL", difficulty: "Medium" },
    { text: "Explain Process vs Thread, context switching overhead, and inter-process communication (IPC) methods.", topic: "Operating Systems", difficulty: "Medium" },
    { text: "What is Deadlock? Explain the 4 necessary Coffman conditions and Banker's algorithm for deadlock avoidance.", topic: "Operating Systems", difficulty: "Hard" },
    { text: "Explain the TCP 3-way handshake, 4-way teardown, and flow control (Sliding Window & Congestion Control).", topic: "Computer Networks", difficulty: "Medium" }
  ],
  'AI/ML': [
    { text: "Explain the mathematical difference between L1 (Lasso) and L2 (Ridge) regularization and how L1 induces feature sparsity.", topic: "Machine Learning", difficulty: "Medium" },
    { text: "What is the Bias-Variance tradeoff, and how do Bagging (Random Forest) and Boosting (XGBoost/LightGBM) differ in addressing it?", topic: "Machine Learning", difficulty: "Hard" },
    { text: "Why is Accuracy a misleading metric for imbalanced datasets, and how do Precision, Recall, F1-score, and ROC-AUC solve this?", topic: "Machine Learning", difficulty: "Easy" },
    { text: "Explain how Gradient Descent works and compare Batch, Mini-batch, and Stochastic Gradient Descent (SGD) with Adam optimizer.", topic: "Machine Learning", difficulty: "Medium" },
    { text: "What is the vanishing and exploding gradient problem in deep backpropagation, and how do Residual connections (ResNet) and LayerNorm mitigate it?", topic: "Deep Learning & Neural Networks", difficulty: "Hard" },
    { text: "Explain how the Self-Attention mechanism in Transformers works. Detail Query, Key, Value vectors and Scaled Dot-Product computation.", topic: "Deep Learning & Neural Networks", difficulty: "Hard" },
    { text: "What are activation functions (ReLU, GELU, Swish, Softmax) and why is non-linearity critical in multi-layer perceptrons?", topic: "Deep Learning & Neural Networks", difficulty: "Easy" },
    { text: "Explain Retrieval-Augmented Generation (RAG). How do vector databases, embedding similarity, and rerankers reduce hallucinations?", topic: "NLP & Transformers", difficulty: "Medium" },
    { text: "Compare Full Fine-Tuning vs Parameter-Efficient Fine-Tuning (PEFT/LoRA) for Large Language Models. What are the memory and compute trade-offs?", topic: "NLP & Transformers", difficulty: "Hard" },
    { text: "Explain tokenization algorithms: Byte-Pair Encoding (BPE), WordPiece, and SentencePiece. What is the Out-Of-Vocabulary (OOV) problem?", topic: "NLP & Transformers", difficulty: "Easy" },
    { text: "Explain how Convolutional layers, Kernel filters, Strides, and Pooling extract spatial hierarchies in CNNs.", topic: "Computer Vision", difficulty: "Easy" },
    { text: "What is Data Drift vs Concept Drift in production ML models, and how do you monitor and trigger automated retraining pipelines?", topic: "MLOps & Deployment", difficulty: "Medium" },
    { text: "How do you optimize deep learning models for low-latency inference? Discuss Quantization (INT8/FP4), Pruning, and ONNX/TensorRT.", topic: "MLOps & Deployment", difficulty: "Hard" },
    { text: "Explain how PyTorch dynamic computation graphs (Autograd) track tensors and compute backward gradients.", topic: "PyTorch & TensorFlow", difficulty: "Medium" }
  ],
  'DevOps': [
    { text: "What is the difference between a Docker Image, Container, and Volume? Explain the Union File System and copy-on-write layering.", topic: "Docker & Containers", difficulty: "Easy" },
    { text: "How do you design an optimized multi-stage Dockerfile to minimize image size and eliminate build tool security vulnerabilities in production?", topic: "Docker & Containers", difficulty: "Medium" },
    { text: "How do Linux cgroups (control groups) and namespaces provide resource limiting and process isolation for Docker containers?", topic: "Docker & Containers", difficulty: "Hard" },
    { text: "Explain the core Kubernetes architecture: API Server, etcd, Controller Manager, Kube-Scheduler, Kubelet, and Kube-Proxy.", topic: "Kubernetes & Orchestration", difficulty: "Hard" },
    { text: "Compare Kubernetes Deployments, StatefulSets, DaemonSets, and Jobs. When would you use a StatefulSet over a Deployment?", topic: "Kubernetes & Orchestration", difficulty: "Medium" },
    { text: "How does Kubernetes handle traffic routing with ClusterIP, NodePort, LoadBalancer, and Ingress Controllers?", topic: "Kubernetes & Orchestration", difficulty: "Medium" },
    { text: "Explain Continuous Integration, Continuous Delivery, and Continuous Deployment. What are the key stages in an enterprise pipeline?", topic: "CI/CD Pipelines", difficulty: "Easy" },
    { text: "How do you implement Blue-Green Deployments and Canary Releases with automated canary analysis and rollback triggers?", topic: "CI/CD Pipelines", difficulty: "Medium" },
    { text: "How do you securely manage secrets (API keys, DB credentials) in CI/CD pipelines using HashiCorp Vault or AWS Secrets Manager?", topic: "CI/CD Pipelines", difficulty: "Hard" },
    { text: "How does Terraform manage state, state locking, and state drift? How do you recover from a corrupted remote state file?", topic: "Infrastructure as Code (Terraform)", difficulty: "Hard" },
    { text: "How do you troubleshoot high CPU, high memory load, and disk I/O bottlenecks on a Linux server using top, vmstat, iostat, and lsof?", topic: "Linux & Shell Scripting", difficulty: "Medium" },
    { text: "Explain the 3 pillars of Observability: Metrics, Logs, and Distributed Tracing. How do they complement each other?", topic: "Monitoring & Observability", difficulty: "Easy" },
    { text: "How does Prometheus pull-based metric collection differ from push-based systems? Explain counters, gauges, histograms, and PromQL queries.", topic: "Monitoring & Observability", difficulty: "Medium" }
  ],
  'Cloud': [
    { text: "Explain AWS global infrastructure: Regions, Availability Zones (AZs), and Edge Locations (CloudFront).", topic: "AWS Architecture", difficulty: "Easy" },
    { text: "Design a highly available, multi-AZ, fault-tolerant 3-tier web application architecture on AWS with zero single points of failure.", topic: "AWS Architecture", difficulty: "Medium" },
    { text: "Explain Disaster Recovery strategies on AWS: Backup & Restore, Pilot Light, Warm Standby, and Multi-Region Active-Active. Compare RTO and RPO.", topic: "AWS Architecture", difficulty: "Hard" },
    { text: "What is an Amazon VPC? Explain CIDR blocks, Public Subnets, Private Subnets, Route Tables, and Internet Gateways.", topic: "VPC & Networking", difficulty: "Easy" },
    { text: "What is the difference between a NAT Gateway and a NAT Instance? Why is a NAT Gateway placed in a public subnet?", topic: "VPC & Networking", difficulty: "Medium" },
    { text: "Compare VPC Peering, AWS Transit Gateway, and AWS PrivateLink. When should you architect a hub-and-spoke model using Transit Gateway?", topic: "VPC & Networking", difficulty: "Hard" },
    { text: "What is AWS Lambda? Explain its execution model, cold starts, and how RDS Proxy prevents database connection pool exhaustion.", topic: "Serverless & Lambda", difficulty: "Medium" },
    { text: "Architect an asynchronous event-driven microservice using API Gateway, Lambda, SQS FIFO, SNS, and DynamoDB with Dead Letter Queues.", topic: "Serverless & Lambda", difficulty: "Hard" },
    { text: "Explain the AWS Shared Responsibility Model. What is AWS responsible for, and what is the customer responsible for?", topic: "Cloud Security & IAM", difficulty: "Easy" },
    { text: "Explain IAM Users, Groups, Roles, Policies, and STS. How do you implement least-privilege using permission boundaries and SCPs?", topic: "Cloud Security & IAM", difficulty: "Medium" },
    { text: "Compare AWS S3, EBS (Elastic Block Store), and EFS (Elastic File System). What are their primary use cases and throughput limits?", topic: "Storage & S3", difficulty: "Medium" },
    { text: "Explain Amazon S3 Storage Classes (Standard, Intelligent-Tiering, Glacier Flexible) and Lifecycle management rules for cost reduction.", topic: "Storage & S3", difficulty: "Easy" },
    { text: "Compare EC2 pricing models: On-Demand, Savings Plans, Reserved Instances (RI), and Spot Instances. How do you safely leverage Spot fleets?", topic: "Cost Optimization & Scaling", difficulty: "Medium" }
  ],
  'Full Stack': [
    { text: "Explain the React Virtual DOM, reconciliation algorithm (Fiber), and how component re-rendering works.", topic: "Frontend & React", difficulty: "Medium" },
    { text: "Explain React Hooks: useState, useEffect, useMemo, useCallback, and useRef. When would you use useMemo versus useCallback?", topic: "Frontend & React", difficulty: "Easy" },
    { text: "How do you optimize performance in a large React single-page application? Discuss code splitting, lazy loading, and memoization.", topic: "Frontend & React", difficulty: "Hard" },
    { text: "Compare Client-Side Rendering (CSR), Server-Side Rendering (SSR), Static Site Generation (SSG), and React Server Components (RSC) in Next.js.", topic: "Frontend & React", difficulty: "Hard" },
    { text: "Explain Express.js middleware chaining, error-handling middleware, and how next() controls the execution cycle.", topic: "Backend & Express APIs", difficulty: "Easy" },
    { text: "How do you design a production REST API? Discuss HTTP methods, idempotency, status codes, pagination, and versioning.", topic: "Backend & Express APIs", difficulty: "Medium" },
    { text: "Compare REST APIs with GraphQL and WebSockets. When would you choose WebSockets over HTTP polling?", topic: "Backend & Express APIs", difficulty: "Medium" },
    { text: "When should you choose MongoDB (document database) over PostgreSQL (relational database), and vice-versa? Discuss ACID vs BASE.", topic: "Database Design (SQL & NoSQL)", difficulty: "Medium" },
    { text: "How do database indexes work in MongoDB and PostgreSQL? What is a compound index and how does index prefixing affect query planning?", topic: "Database Design (SQL & NoSQL)", difficulty: "Hard" },
    { text: "Compare local component state, React Context API, Redux Toolkit, and lightweight state managers like Zustand.", topic: "State Management", difficulty: "Easy" },
    { text: "Explain JWT authentication architecture: Access Token vs Refresh Token, token rotation, and HttpOnly cookies vs localStorage security.", topic: "Authentication & Web Security", difficulty: "Medium" },
    { text: "How do you secure a Full Stack web application against Cross-Site Scripting (XSS), Cross-Site Request Forgery (CSRF), and SQL Injection?", topic: "Authentication & Web Security", difficulty: "Hard" }
  ]
};

// Role-Specific Coding Problem Banks
const roleCodingBank = {
  'Software Development': [
    { text: "Two Sum: Given an array of integers nums and an integer target, return indices of the two numbers that add up to target with O(N) runtime.", topic: "Coding", difficulty: "Easy" },
    { text: "Longest Substring Without Repeating Characters: Find the length of the longest substring with all unique characters using Sliding Window.", topic: "Coding", difficulty: "Medium" },
    { text: "LRU Cache: Implement a Least Recently Used (LRU) Cache data structure supporting O(1) get and put operations.", topic: "Coding", difficulty: "Hard" },
    { text: "Merge Overlapping Intervals: Given an array of intervals [start, end], merge all overlapping intervals and return non-overlapping intervals.", topic: "Coding", difficulty: "Medium" }
  ],
  'AI/ML': [
    { text: "MSE & MAE Loss Functions: Write a Python/NumPy function to compute Mean Squared Error (MSE) and Mean Absolute Error (MAE) between predictions y_pred and ground truth y_true.", topic: "Coding", difficulty: "Easy" },
    { text: "Sigmoid & Binary Cross-Entropy: Implement the Sigmoid activation function and Binary Cross-Entropy loss with numerical stability clipping.", topic: "Coding", difficulty: "Medium" },
    { text: "Scaled Dot-Product Attention: Implement single-head Scaled Dot-Product Attention: softmax((Q * K^T) / sqrt(d_k)) * V using NumPy or PyTorch tensor operations.", topic: "Coding", difficulty: "Hard" },
    { text: "K-Means Assignment Step: Given data points X and k centroids, write an algorithm to assign each point to its nearest centroid based on Euclidean distance.", topic: "Coding", difficulty: "Medium" }
  ],
  'DevOps': [
    { text: "Log Analysis Shell Script: Write a Bash script/command to parse an Nginx access.log, extract all unique client IPs, and print the top 10 most frequent IPs with counts.", topic: "Coding", difficulty: "Easy" },
    { text: "Production Multi-Stage Dockerfile: Write a secure multi-stage Dockerfile for a Node.js or Python backend application using a non-root user and minimal image footprint.", topic: "Coding", difficulty: "Medium" },
    { text: "Kubernetes YAML Manifest: Write a complete Kubernetes YAML manifest containing a Deployment with 3 replicas, resource limits, liveness/readiness probes, and a ClusterIP Service.", topic: "Coding", difficulty: "Hard" },
    { text: "Automated Service Healthcheck: Write a Bash script that queries a /health endpoint 5 times with a 3-second delay; trigger an alert if 3 consecutive failures occur.", topic: "Coding", difficulty: "Medium" }
  ],
  'Cloud': [
    { text: "S3 Public Bucket Audit Script: Write a script using AWS SDK (Boto3 or JS SDK) to inspect all S3 buckets in an account and flag any bucket permitting public read access.", topic: "Coding", difficulty: "Easy" },
    { text: "Event-Driven Lambda SQS Consumer: Write an AWS Lambda handler function that reads a batch of messages from an SQS queue, validates the JSON schema, and stores items in DynamoDB.", topic: "Coding", difficulty: "Medium" },
    { text: "Terraform HA Architecture: Write a Terraform HCL configuration defining a VPC with 2 public subnets, an Application Load Balancer, and an Auto Scaling Group.", topic: "Coding", difficulty: "Hard" },
    { text: "CloudWatch CPU Alarm: Write an AWS SDK or IaC snippet that configures a CloudWatch Metric Alarm for EC2 CPU > 85%, triggering an SNS notification topic.", topic: "Coding", difficulty: "Medium" }
  ],
  'Full Stack': [
    { text: "Custom useDebounce Hook: Write a custom React hook `useDebounce(value, delay)` that delays updating a debounced value until after the specified timeout.", topic: "Coding", difficulty: "Easy" },
    { text: "JWT Authentication Middleware: Write an Express.js middleware function that extracts the Bearer token from headers, verifies it with jsonwebtoken, and handles expired token errors.", topic: "Coding", difficulty: "Medium" },
    { text: "Infinite Scrolling Feed: Implement a React component that loads paginated items and uses the IntersectionObserver API on a sentinel element to fetch the next page.", topic: "Coding", difficulty: "Hard" },
    { text: "In-Memory Rate Limiting: Write an Express middleware that limits clients to a maximum of 100 requests per 15-minute window per IP address, returning HTTP 429 when exceeded.", topic: "Coding", difficulty: "Medium" }
  ]
};

// Role-Specific Behavioral & HR Question Banks
const roleBehavioralBank = {
  'Software Development': {
    behavioral: [
      { text: "Tell me about a time you had a technical disagreement with a senior engineer or architect about system design or coding standards. How did you resolve it?", topic: "Behavioral", difficulty: "Medium" },
      { text: "Describe a complex bug or production incident you investigated. What was your systematic debugging process to pinpoint the root cause?", topic: "Behavioral", difficulty: "Medium" },
      { text: "Tell me about a time you had to meet a tight release deadline while managing technical debt and code quality.", topic: "Behavioral", difficulty: "Hard" }
    ],
    hr: [
      { text: "What motivated you to specialize in Software Engineering, and what types of engineering cultures do you thrive in?", topic: "HR", difficulty: "Easy" },
      { text: "Where do you see yourself as a software engineer in 3 to 5 years, and what technical domains do you plan to master?", topic: "HR", difficulty: "Easy" },
      { text: "Tell me about a time you mentored a junior peer or teammate to help them overcome a technical hurdle.", topic: "HR", difficulty: "Medium" }
    ]
  },
  'AI/ML': {
    behavioral: [
      { text: "Describe a machine learning project where your model achieved high accuracy on validation data but failed or degraded in production. How did you diagnose data leakage or drift?", topic: "Behavioral", difficulty: "Medium" },
      { text: "How do you communicate complex machine learning metrics, probabilistic confidence scores, and model trade-offs to non-technical business stakeholders?", topic: "Behavioral", difficulty: "Medium" },
      { text: "Tell me about a time you had to make a critical decision between model interpretability versus maximum performance.", topic: "Behavioral", difficulty: "Hard" }
    ],
    hr: [
      { text: "What exciting development in generative AI or machine learning research are you following closely, and how do you stay updated with research papers?", topic: "HR", difficulty: "Easy" },
      { text: "How do you ensure ethical AI practices, fairness, and bias prevention in datasets and model training pipelines?", topic: "HR", difficulty: "Medium" },
      { text: "Why do you want to work as an AI/ML Engineer, and what kinds of problems excite you most?", topic: "HR", difficulty: "Easy" }
    ]
  },
  'DevOps': {
    behavioral: [
      { text: "Describe a high-severity production outage you responded to. Walk me through how you triaged the issue under pressure, coordinated incident response, and led the blameless post-mortem.", topic: "Behavioral", difficulty: "Hard" },
      { text: "Tell me about a situation where software developers resisted adopting new CI/CD testing gates or strict security scan policies. How did you advocate for DevOps best practices and achieve buy-in?", topic: "Behavioral", difficulty: "Medium" },
      { text: "Describe how you balance infrastructure automation and innovation against maintaining rock-solid 99.99% uptime and system stability.", topic: "Behavioral", difficulty: "Medium" }
    ],
    hr: [
      { text: "What does a healthy DevOps and SRE culture mean to you compared to traditional separate Dev and Ops silos?", topic: "HR", difficulty: "Easy" },
      { text: "How do you handle being on an on-call rotation, and what proactive measures do you implement to prevent alert fatigue?", topic: "HR", difficulty: "Medium" },
      { text: "Where do you see your career heading in platform engineering and cloud-native automation over the next few years?", topic: "HR", difficulty: "Easy" }
    ]
  },
  'Cloud': {
    behavioral: [
      { text: "Describe an incident where unexpected cloud resource allocation led to a massive billing spike. How did you audit the leak, fix the resource provisioning, and implement FinOps cost guardrails?", topic: "Behavioral", difficulty: "Medium" },
      { text: "Tell me about a complex migration project where you transitioned an on-premises workload or monolithic application to AWS with minimal or zero downtime.", topic: "Behavioral", difficulty: "Hard" },
      { text: "Describe a scenario where a business requirement conflicted with cloud security best practices (e.g., requests for public S3 buckets or unrestricted CIDR ingress). How did you negotiate a secure alternative?", topic: "Behavioral", difficulty: "Medium" }
    ],
    hr: [
      { text: "What attracted you to Cloud Architecture, and how do you stay current with rapidly evolving AWS and multi-cloud services?", topic: "HR", difficulty: "Easy" },
      { text: "How do you approach designing solutions with the AWS Well-Architected Framework?", topic: "HR", difficulty: "Medium" },
      { text: "Where do you see yourself contributing most as a Cloud Solutions Architect in the near future?", topic: "HR", difficulty: "Easy" }
    ]
  },
  'Full Stack': {
    behavioral: [
      { text: "Tell me about a project where you had to balance feature delivery speed against refactoring legacy technical debt in a fast-paced sprint.", topic: "Behavioral", difficulty: "Medium" },
      { text: "Describe a scenario where frontend UI development was blocked because the backend API specification was delayed or constantly changing. How did you coordinate with the backend team or use mock servers to keep making progress?", topic: "Behavioral", difficulty: "Medium" },
      { text: "Tell me about a time a major web performance issue (slow initial render, memory leak, or high layout shifts) degraded user experience. How did you profile and resolve it?", topic: "Behavioral", difficulty: "Hard" }
    ],
    hr: [
      { text: "Do you naturally lean more towards frontend user experience or backend distributed systems, and how do you maintain balance across the entire stack?", topic: "HR", difficulty: "Easy" },
      { text: "How do you keep up with the fast-moving JavaScript/TypeScript and web development ecosystem without getting overwhelmed by framework churn?", topic: "HR", difficulty: "Easy" },
      { text: "Tell me about a time you collaborated with product designers and product managers to clarify vague feature specifications.", topic: "HR", difficulty: "Medium" }
    ]
  }
};

// Templates for role gaps and recommendations
const roleTemplates = {
  'Software Development': {
    parsedSkills: ['Java', 'Python', 'Git', 'Data Structures', 'SQL', 'System Design'],
    detectedRoleMatch: 'Software Development - Product Based (85% Match)',
    projects: ['Distributed Task Scheduler', 'Real-time Chat App'],
    skillGaps: [
      { skill: 'Low-Level & High-Level System Design (HLD/LLD)', priority: 'High' },
      { skill: 'Distributed Caching (Redis/Memcached)', priority: 'Medium' }
    ],
    roadmapRecommendations: [
      'Learn SOLID Design principles and design patterns (Singleton, Factory, Observer).',
      'Solve system design problems on Scalability, Load Balancers, and Database Sharding.'
    ]
  },
  'AI/ML': {
    parsedSkills: ['Python', 'PyTorch', 'TensorFlow', 'Scikit-Learn', 'Pandas', 'NumPy'],
    detectedRoleMatch: 'AI/ML Engineering (88% Match)',
    projects: ['RAG Knowledge Assistant', 'Computer Vision Defect Classifier'],
    skillGaps: [
      { skill: 'MLOps & Containerized Serving (Triton/vLLM/FastAPI)', priority: 'High' },
      { skill: 'Transformer Architecture & Fine-Tuning (PEFT/LoRA)', priority: 'High' }
    ],
    roadmapRecommendations: [
      'Master LoRA and QLoRA fine-tuning workflows for open-source LLMs.',
      'Implement automated data drift and model monitoring pipelines using MLflow.'
    ]
  },
  'DevOps': {
    parsedSkills: ['Docker', 'Kubernetes', 'CI/CD Pipelines', 'Linux', 'Terraform', 'Git'],
    detectedRoleMatch: 'DevOps & Cloud Engineering (86% Match)',
    projects: ['GitOps Continuous Delivery Pipeline', 'K8s Cluster Autoscaling'],
    skillGaps: [
      { skill: 'Infrastructure as Code (Terraform Multi-Env State)', priority: 'High' },
      { skill: 'Observability & Distributed Tracing (Prometheus/OpenTelemetry)', priority: 'Medium' }
    ],
    roadmapRecommendations: [
      'Build automated Canary release workflows with ArgoCD and Prometheus metrics.',
      'Deepen knowledge of Linux namespaces, cgroups, and container runtime security.'
    ]
  },
  'Cloud': {
    parsedSkills: ['AWS', 'VPC', 'EC2', 'S3', 'IAM', 'Lambda', 'CloudFormation'],
    detectedRoleMatch: 'Cloud Solutions Architect (84% Match)',
    projects: ['Serverless E-Commerce Backend', 'Multi-Region Disaster Recovery Architecture'],
    skillGaps: [
      { skill: 'Multi-VPC Transit Gateway & Hybrid Cloud Networking', priority: 'High' },
      { skill: 'FinOps Cloud Cost Optimization & Tagging Governance', priority: 'Medium' }
    ],
    roadmapRecommendations: [
      'Design fault-tolerant architectures complying with the AWS Well-Architected Framework.',
      'Implement least-privilege IAM security policies with AWS Organizations SCPs.'
    ]
  },
  'Full Stack': {
    parsedSkills: ['ReactJS', 'NodeJS', 'Express', 'JavaScript', 'MongoDB', 'REST APIs'],
    detectedRoleMatch: 'Full Stack Web Developer (87% Match)',
    projects: ['E-Commerce Portal', 'Task Management Dashboard'],
    skillGaps: [
      { skill: 'Next.js Server Side Rendering (SSR) & Static Site Gen', priority: 'High' },
      { skill: 'Web Security vulnerabilities (CORS, CSRF, XSS protection)', priority: 'High' }
    ],
    roadmapRecommendations: [
      'Convert a standard React app into Next.js App Router with Server Components.',
      'Implement custom security middleware to sanitize inputs and enforce JWT rotation.'
    ]
  }
};

// Helper to normalize user role string to canonical key
function normalizeRole(role) {
  if (!role) return 'Software Development';
  const r = role.toLowerCase();
  if (r.includes('ai') || r.includes('ml') || r.includes('machine') || r.includes('intelligence') || r.includes('data sci')) {
    return 'AI/ML';
  }
  if (r.includes('devops') || r.includes('sre') || r.includes('site reliability')) {
    return 'DevOps';
  }
  if (r.includes('cloud') || r.includes('aws') || r.includes('architect')) {
    return 'Cloud';
  }
  if (r.includes('full') || r.includes('stack') || r.includes('mern') || r.includes('web dev') || r.includes('frontend')) {
    return 'Full Stack';
  }
  return 'Software Development';
}

// Specialized Resume Question Generator based on parsed skills, projects, and experience
function generateResumeSpecificQuestions(resumeData, normRole, count, difficulty) {
  const skills = resumeData?.parsedSkills || [];
  const projects = resumeData?.projects || [];
  const skillGaps = resumeData?.skillGaps || [];
  const experience = resumeData?.profile?.sections?.experience || resumeData?.experience || [];

  const projectQuestions = [];
  const skillQuestions = [];
  const expQuestions = [];

  // 1. Primary Project deep dive
  if (projects.length > 0) {
    projectQuestions.push({
      text: `In your resume, you highlighted the project "${projects[0]}". Walk me through its architectural design, your personal contribution, and how data flows through the system.`,
      topic: "Project Architecture",
      difficulty: "Medium"
    });
    projectQuestions.push({
      text: `For your project "${projects[0]}", what were the major technical trade-offs you made, and what was the toughest performance or concurrency bottleneck you resolved?`,
      topic: "Technical Hurdles & Trade-offs",
      difficulty: "Hard"
    });
    projectQuestions.push({
      text: `If "${projects[0]}" suddenly experienced a 10x surge in concurrent traffic, where would the architecture break first, and what caching or database partitioning would you implement?`,
      topic: "Scalability & Resilience",
      difficulty: "Hard"
    });
  } else {
    projectQuestions.push({
      text: `Walk me through the most technically complex engineering project listed on your resume. What was your personal contribution and architectural design?`,
      topic: "Project Walkthrough",
      difficulty: "Medium"
    });
  }

  // 2. Secondary Project deep dive (if present)
  if (projects.length > 1) {
    projectQuestions.push({
      text: `You also developed "${projects[1]}". How did you approach error handling, logging, and data persistence in this application?`,
      topic: "System Reliability",
      difficulty: "Medium"
    });
  }

  // 3. Candidate's Specific Tech Stack Deep-Dives
  if (skills.length > 0) {
    const topSkills = skills.slice(0, 3);
    skillQuestions.push({
      text: `Your resume demonstrates hands-on expertise with ${topSkills.join(', ')}. Why did you choose this technology stack for your implementations over competing alternatives?`,
      topic: "Tech Stack Decisions",
      difficulty: "Easy"
    });

    skills.forEach(skill => {
      const sLower = skill.toLowerCase();
      if (sLower.includes('react') || sLower.includes('frontend')) {
        skillQuestions.push({
          text: `You listed React on your resume. How do you prevent unnecessary component re-renders, manage complex asynchronous application state, and optimize Virtual DOM reconciliation?`,
          topic: "React & Frontend Architecture",
          difficulty: "Medium"
        });
      } else if (sLower.includes('node') || sLower.includes('express')) {
        skillQuestions.push({
          text: `In your backend work with Node.js/Express, how do you handle unhandled promise rejections, database connection pooling, and CPU-intensive tasks without blocking the event loop?`,
          topic: "Node.js Backend Design",
          difficulty: "Medium"
        });
      } else if (sLower.includes('python') || sLower.includes('fastapi') || sLower.includes('django')) {
        skillQuestions.push({
          text: `Your resume features Python. How do you optimize memory consumption and execution speed, and how do you navigate Python's GIL when designing multi-threaded or async workflows?`,
          topic: "Python Architecture",
          difficulty: "Medium"
        });
      } else if (sLower.includes('sql') || sLower.includes('postgres') || sLower.includes('dbms')) {
        skillQuestions.push({
          text: `You listed relational database experience. How do you design indexes for complex queries, resolve slow full-table scans, and maintain ACID compliance across distributed transactions?`,
          topic: "Database Indexing & Concurrency",
          difficulty: "Hard"
        });
      } else if (sLower.includes('docker') || sLower.includes('kubernetes') || sLower.includes('container')) {
        skillQuestions.push({
          text: `You listed Docker/Kubernetes in your toolkit. How do you structure multi-stage builds to minimize image sizes, and how do you manage secret configs across production pods?`,
          topic: "Containerization & Orchestration",
          difficulty: "Medium"
        });
      } else if (sLower.includes('aws') || sLower.includes('cloud')) {
        skillQuestions.push({
          text: `You have cloud experience with AWS. How do you architect for high availability and fault tolerance across multiple Availability Zones while keeping cloud infrastructure costs optimized?`,
          topic: "Cloud Architecture",
          difficulty: "Medium"
        });
      } else if (sLower.includes('ml') || sLower.includes('machine learning') || sLower.includes('pytorch') || sLower.includes('tensorflow')) {
        skillQuestions.push({
          text: `Your resume mentions machine learning experience. Walk me through your model evaluation pipeline: how did you prevent data leakage, evaluate precision/recall tradeoffs, and handle class imbalance?`,
          topic: "ML Model Engineering",
          difficulty: "Hard"
        });
      }
    });
  }

  // 4. Past Experience & Internships
  if (experience.length > 0) {
    expQuestions.push({
      text: `Reflecting on your past professional experience or internships highlighted on your resume, describe a situation where you had to push a critical fix to production or navigate an ambiguous technical requirement.`,
      topic: "Practical Engineering Experience",
      difficulty: "Medium"
    });
  }

  // 5. Skill Gaps & Growth
  if (skillGaps.length > 0) {
    const topGap = typeof skillGaps[0] === 'string' ? skillGaps[0] : (skillGaps[0]?.skill || "System Design at scale");
    expQuestions.push({
      text: `For a competitive ${normRole} role, mastery of ${topGap} is highly valued. How are you currently expanding your depth in this area, and how would you apply it to production systems?`,
      topic: "Skill Growth & Adaptability",
      difficulty: "Medium"
    });
  }

  // Interleave logically: Project 1 Walkthrough -> Top Skills Choice -> Project Hurdles -> Tech Stack Deep-Dive -> Experience/Scaling
  const interleaved = [];
  if (projectQuestions[0]) interleaved.push(projectQuestions[0]);
  if (skillQuestions[0]) interleaved.push(skillQuestions[0]);
  if (projectQuestions[1]) interleaved.push(projectQuestions[1]);
  if (skillQuestions[1]) interleaved.push(skillQuestions[1]);
  if (projectQuestions[2]) interleaved.push(projectQuestions[2]);
  if (expQuestions[0]) interleaved.push(expQuestions[0]);
  if (projectQuestions[3]) interleaved.push(projectQuestions[3]);
  if (skillQuestions[2]) interleaved.push(skillQuestions[2]);

  const remaining = [...projectQuestions.slice(3), ...skillQuestions.slice(2), ...expQuestions.slice(1)];
  for (const q of remaining) {
    if (!interleaved.some(x => x.text === q.text)) {
      interleaved.push(q);
    }
  }

  // Fallbacks if pool is small
  if (interleaved.length < 5) {
    interleaved.push({
      text: `Tell me about a time during one of the projects on your resume where you encountered an unexpected bug or system failure. How did you diagnose the root cause and resolve it?`,
      topic: "Debugging & Root Cause Analysis",
      difficulty: "Medium"
    });
    interleaved.push({
      text: `How do you approach automated testing (unit, integration, end-to-end) and CI/CD deployment for the applications you develop?`,
      topic: "Software Quality & Testing",
      difficulty: "Medium"
    });
  }

  return interleaved;
}

// Question Generator Helper based on Track, Role, Topics, and Difficulty
function generateQuestionsForTrack({ type, role, difficulty, questionCount, topics, resumeData }) {
  const normRole = normalizeRole(role);
  const count = Math.min(Math.max(questionCount || 5, 1), 15);
  let pool = [];

  if (type === 'HR') {
    const roleHr = roleBehavioralBank[normRole]?.hr || [];
    pool = [...roleHr, ...questionBank.HR];
  } else if (type === 'Behavioral') {
    const roleBeh = roleBehavioralBank[normRole]?.behavioral || [];
    pool = [...roleBeh, ...questionBank.Behavioral];
  } else if (type === 'Coding') {
    const roleCoding = roleCodingBank[normRole] || [];
    pool = roleCoding.length > 0 ? [...roleCoding] : [...questionBank.Coding];
  } else if (type === 'Resume Based') {
    const resumePool = generateResumeSpecificQuestions(resumeData, normRole, count, difficulty);
    return resumePool.slice(0, count).map((qItem, i) => ({
      questionId: `q_res_${Date.now()}_${i + 1}_${Math.random().toString(36).substr(2, 4)}`,
      questionText: qItem.text,
      topic: qItem.topic || "Resume Based",
      difficulty: qItem.difficulty || difficulty || 'Medium',
      userAnswer: '',
      isFollowUp: false,
      evaluation: null,
      feedback: null
    }));
  } else if (type === 'Mixed') {
    const techPool = roleQuestionBank[normRole] || roleQuestionBank['Software Development'];
    const codingPool = roleCodingBank[normRole] || roleCodingBank['Software Development'];
    const behPool = [...(roleBehavioralBank[normRole]?.behavioral || []), ...(roleBehavioralBank[normRole]?.hr || [])];
    
    pool = [...techPool.slice(0, 6), ...codingPool.slice(0, 3), ...behPool.slice(0, 3)];
  } else {
    // Technical Interview Track (Role-aligned)
    const roleQuestions = roleQuestionBank[normRole] || roleQuestionBank['Software Development'];

    if (topics && topics.length > 0) {
      // Filter role questions that match selected topics
      const matched = roleQuestions.filter(q =>
        topics.some(t => q.topic.toLowerCase().includes(t.toLowerCase()) || t.toLowerCase().includes(q.topic.toLowerCase()))
      );
      // Also look up any core questionBank topics if selected (e.g. Java, Python, DSA, SQL)
      topics.forEach(top => {
        if (questionBank[top]) {
          matched.push(...questionBank[top]);
        }
      });
      pool = matched.length > 0 ? matched : roleQuestions;
    } else {
      pool = [...roleQuestions];
    }
  }

  // Filter by requested difficulty if sufficient pool exists
  if (difficulty && difficulty !== 'All') {
    const diffPool = pool.filter(q => q.difficulty === difficulty);
    if (diffPool.length >= 2) {
      pool = diffPool;
    }
  }

  // Shuffle pool to ensure varied questions across consecutive interview sessions
  const shuffled = [...pool].sort(() => 0.5 - Math.random());

  // Build the list
  const list = [];
  for (let i = 0; i < count; i++) {
    const qItem = shuffled[i % shuffled.length];
    list.push({
      questionId: `q_${Date.now()}_${i + 1}_${Math.random().toString(36).substr(2, 4)}`,
      questionText: qItem.text,
      topic: qItem.topic || normRole,
      difficulty: qItem.difficulty || difficulty || 'Medium',
      userAnswer: '',
      isFollowUp: false,
      evaluation: null,
      feedback: null
    });
  }
  return list;
}

// Calibrated, Strict Evaluation Engine for submitted answer (fallback when Gemini is offline)
function evaluateAnswer(questionText, userAnswer, type) {
  const answerStr = (userAnswer || '').trim();
  const lower = answerStr.toLowerCase();
  const words = answerStr.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  // 1. Empty response
  if (wordCount === 0) {
    return {
      evaluation: { technicalKnowledge: 0, relevance: 0, communication: 0, clarity: 0, completeness: 0, confidence: 0, score: 0 },
      feedback: {
        whatWentWell: "No submission detected.",
        whatWasMissing: "The question was left blank without any technical response.",
        whatCouldBeImproved: "Provide a comprehensive answer covering principles, architecture, and trade-offs.",
        suggestedAnswer: "An optimal answer directly defines the core principle, implementation steps, and production trade-offs.",
        topicsToRevise: [type || "Core Fundamentals"]
      }
    };
  }

  // 2. Obvious gibberish or character spamming
  const hasSpamPattern = /(.)\1{4,}/.test(lower); // e.g. aaaaa, asssss
  const hasNoVowels = wordCount > 2 && !/[aeiouy]/.test(lower);
  const uniqueWords = new Set(words.map(w => w.toLowerCase()));
  const lexicalDiversity = uniqueWords.size / wordCount;

  if (hasSpamPattern || hasNoVowels || (wordCount > 8 && lexicalDiversity < 0.25)) {
    return {
      evaluation: { technicalKnowledge: 5, relevance: 5, communication: 10, clarity: 10, completeness: 5, confidence: 10, score: 7 },
      feedback: {
        whatWentWell: "Text input received, but repetitive or nonsensical patterns were detected.",
        whatWasMissing: "The answer completely lacked coherent technical content, semantics, or relevance to the question.",
        whatCouldBeImproved: "Submit genuine technical explanations instead of placeholder or random keystrokes.",
        suggestedAnswer: "State the core definition, technical mechanics, complexity analysis, and concrete engineering examples.",
        topicsToRevise: ["Technical Communication", "Core Concepts"]
      }
    };
  }

  // 3. Extract key terms from Question & Topic to measure semantic relevance
  const stopWords = new Set([
    'the', 'and', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
    'do', 'does', 'did', 'can', 'could', 'should', 'would', 'will', 'shall',
    'may', 'might', 'must', 'i', 'you', 'he', 'she', 'it', 'we', 'they',
    'my', 'your', 'his', 'her', 'its', 'our', 'their', 'this', 'that', 'these', 'those',
    'what', 'which', 'who', 'whom', 'whose', 'when', 'where', 'why', 'how',
    'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such',
    'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very',
    'just', 'don', 'now', 'explain', 'describe', 'difference', 'between', 'work',
    'using', 'compare', 'versus', 'detail', 'give', 'example', 'tell', 'discuss',
    'one', 'two', 'over', 'into', 'use', 'focus', 'based'
  ]);

  const qTokens = new Set(
    (questionText || '')
      .toLowerCase()
      .replace(/[^a-z0-9+#]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 2 && !stopWords.has(w))
  );

  const candidateTokens = new Set(
    lower
      .replace(/[^a-z0-9+#]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 2 && !stopWords.has(w))
  );

  // Domain concept synonyms
  const domainKeywords = [];
  const combinedContext = (questionText + ' ' + (type || '')).toLowerCase();

  if (combinedContext.includes('react') || lower.includes('react')) {
    domainKeywords.push('fiber', 'reconciliation', 'virtual dom', 'vdom', 'usestate', 'useeffect', 'hook', 'render', 'state', 'props', 'memo', 'rerender');
  }
  if (combinedContext.includes('tcp') || combinedContext.includes('udp') || combinedContext.includes('network')) {
    domainKeywords.push('udp', 'handshake', 'syn', 'ack', 'reliable', 'unreliable', 'connection', 'packet', 'flow', 'congestion', 'sliding window', 'loss', 'latency');
  }
  if (combinedContext.includes('docker') || combinedContext.includes('container') || combinedContext.includes('devops')) {
    domainKeywords.push('container', 'image', 'layer', 'caching', 'multi-stage', 'dockerfile', 'volume', 'daemon', 'kubernetes', 'cluster');
  }
  if (combinedContext.includes('database') || combinedContext.includes('sql') || combinedContext.includes('dbms')) {
    domainKeywords.push('index', 'b-tree', 'acid', 'transaction', 'isolation', 'lock', 'join', 'query', 'normalization', 'sharding', 'replica', 'postgres', 'mongo');
  }
  if (combinedContext.includes('python')) {
    domainKeywords.push('gil', 'interpreter', 'garbage collection', 'reference counting', 'generator', 'decorator', 'bytecode', 'memory');
  }
  if (combinedContext.includes('java')) {
    domainKeywords.push('jvm', 'heap', 'stack', 'garbage collection', 'g1', 'thread', 'synchronized', 'interface', 'polymorphism', 'concurrency');
  }

  // Count question keywords matched (word-boundary token matching)
  let matchedQWords = 0;
  for (const qw of qTokens) {
    if (candidateTokens.has(qw)) matchedQWords++;
  }

  // Count domain keywords matched
  let matchedDomain = 0;
  for (const dk of domainKeywords) {
    if (candidateTokens.has(dk) || lower.includes(dk)) matchedDomain++;
  }

  // 4. Determine Relevance Score
  const qKeywordRatio = qTokens.size > 0 ? (matchedQWords / qTokens.size) : 0;
  let relevance = 0;
  if (matchedQWords === 0 && matchedDomain === 0) {
    relevance = 0; // Completely off-topic
  } else {
    relevance = Math.min(95, Math.round(25 + (qKeywordRatio * 50) + (matchedDomain * 12)));
  }

  // If off-topic (< 25 relevance), FAIL with low score (5-18%)
  if (relevance < 25) {
    const lowScore = matchedQWords > 0 ? 20 : Math.max(5, Math.min(18, wordCount * 2));
    const sampleWords = Array.from(qTokens).slice(0, 3).join(', ');
    return {
      evaluation: {
        technicalKnowledge: lowScore,
        relevance: lowScore,
        communication: Math.min(25, wordCount > 15 ? 20 : 10),
        clarity: Math.min(25, wordCount > 15 ? 20 : 10),
        completeness: Math.min(12, lowScore),
        confidence: Math.min(20, lowScore),
        score: lowScore
      },
      feedback: {
        whatWentWell: wordCount > 5 ? "Submission was entered, but it did not address the technical question asked." : "Submission received.",
        whatWasMissing: `The answer lacks technical terms and concepts related to "${(questionText || '').slice(0, 50)}...".`,
        whatCouldBeImproved: "Answer the specific technical question asked rather than providing generic or unrelated text.",
        suggestedAnswer: `A direct answer should explain key concepts and trade-offs regarding ${sampleWords || type}.`,
        topicsToRevise: [type || "Core Computer Science"]
      }
    };
  }

  // 5. Calculate technical depth, completeness, clarity, and communication
  let tech = Math.min(92, Math.round(20 + (matchedDomain * 15) + (matchedQWords * 10)));
  let completeness = Math.min(90, Math.round(15 + (wordCount > 60 ? 40 : wordCount * 0.6) + (matchedDomain * 10)));
  let comm = Math.min(90, Math.round(30 + (lexicalDiversity * 30) + (wordCount > 30 ? 25 : wordCount * 0.7)));
  let clarity = Math.min(90, Math.round(35 + (wordCount > 20 && wordCount < 120 ? 35 : 15)));
  let confidence = Math.min(90, Math.round(25 + (tech * 0.4) + (comm * 0.3)));

  // Severe penalty for very short answers (< 15 words)
  if (wordCount < 15) {
    tech = Math.min(tech, 30);
    completeness = Math.min(completeness, 25);
    comm = Math.min(comm, 35);
  }

  const score = Math.round((tech + relevance + comm + clarity + completeness + confidence) / 6);

  let whatWentWell = "Demonstrated understanding of core terminology and addressed the question.";
  let whatWasMissing = "Could elaborate further on internal runtime mechanics, trade-offs, and scalability.";
  let whatCouldBeImproved = "Structure the explanation with: 1. Core concept, 2. Implementation specifics, 3. Edge-case trade-offs.";
  let suggestedAnswer = `An elite answer articulates the exact mechanism, memory/time complexity bounds, and real-world production considerations.`;
  let topicsToRevise = Array.from(qTokens).slice(0, 2);

  if (score < 40) {
    whatWentWell = "Mentioned surface-level terms related to the question.";
    whatWasMissing = "Missing in-depth technical explanation, mechanisms, and clear structure.";
    whatCouldBeImproved = "Provide concrete technical definitions and elaborate on how the system actually behaves under the hood.";
  } else if (score >= 75) {
    whatWentWell = "Strong, articulated technical response with good coverage of domain concepts.";
    whatWasMissing = "Could expand on high-scale distributed constraints or benchmark measurements.";
    whatCouldBeImproved = "Incorporate real-world production edge cases or quantifiable latency/memory metrics.";
  }

  return {
    evaluation: { technicalKnowledge: tech, relevance, communication: comm, clarity, completeness, confidence, score },
    feedback: { whatWentWell, whatWasMissing, whatCouldBeImproved, suggestedAnswer, topicsToRevise }
  };
}

// Generate Dynamic Follow-up Question based on candidate's answer keywords
function generateDynamicFollowUp(userAnswer, topic) {
  const text = (userAnswer || '').toLowerCase();
  
  if (text.includes('react') || text.includes('frontend') || text.includes('view') || text.includes('component')) {
    return "You mentioned React components. How did you manage global state (e.g., Redux, Context API, Zustand) and prevent unnecessary component re-renders?";
  }
  if (text.includes('mongodb') || text.includes('nosql') || text.includes('database')) {
    return "Since you utilized MongoDB, why did you choose document-based storage over a relational SQL database? How did you handle schema validation and indexing?";
  }
  if (text.includes('cache') || text.includes('redis') || text.includes('memory')) {
    return "Regarding the caching strategy you noted, how do you handle cache stampedes and cache invalidation when data updates frequently under heavy traffic?";
  }
  if (text.includes('auth') || text.includes('jwt') || text.includes('token') || text.includes('security')) {
    return "How did you handle token refresh mechanisms and prevent Cross-Site Scripting (XSS) or CSRF attacks during user authentication?";
  }
  if (text.includes('conflict') || text.includes('team') || text.includes('teammate')) {
    return "That's an interesting approach to team dynamic. How did your teammate react to your suggested resolution, and what concrete compromise was achieved?";
  }
  if (text.includes('model') || text.includes('loss') || text.includes('dataset') || text.includes('training')) {
    return "You noted model training details. How did you validate against data leakage, and what regularization strategy did you employ to prevent overfitting?";
  }
  if (text.includes('docker') || text.includes('container') || text.includes('kubernetes') || text.includes('k8s')) {
    return "Regarding the containerized infrastructure you mentioned, how did you configure health checks, resource limits, and automated rollbacks?";
  }
  if (text.includes('aws') || text.includes('cloud') || text.includes('lambda') || text.includes('s3') || text.includes('vpc')) {
    return "You touched upon cloud architecture. How did you handle least-privilege IAM access and ensure high availability across multi-AZ deployments?";
  }
  
  return `Building on your response regarding ${topic || 'system architecture'}, what specific edge cases or production failure scenarios did you test for?`;
}

// 1. Upload resume: real text extraction + Gemini AI / keyword match + ATS checks
router.post('/upload-resume', auth, upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please upload a resume file.' });
    }
    const text = await extractText(req.file);
    const targetRole = req.body.targetRole || (req.user && req.user.targetRole) || 'Software Development';

    // Try Gemini AI for intelligent deep entity parsing if configured
    if (isGeminiConfigured()) {
      try {
        const geminiResult = await analyzeResumeWithGemini(text, targetRole);
        if (geminiResult && geminiResult.parsedSkills) {
          return res.json({
            fileName: req.file.originalname,
            isGeminiPowered: true,
            ...geminiResult
          });
        }
      } catch (geminiErr) {
        console.warn('Gemini resume analysis fallback to rule engine:', geminiErr.message);
      }
    }

    // Deterministic rule engine fallback
    const result = analyzeResume({
      text,
      role: targetRole,
      company: req.body.company || '',
      jobDescription: req.body.jobDescription || ''
    });
    res.json({ fileName: req.file.originalname, isGeminiPowered: false, ...result });
  } catch (err) {
    res.status(422).json({ message: err.message || 'Could not analyse this resume.' });
  }
});

// 1b. Generate a new ATS-friendly resume from the analysed profile
router.post('/generate-resume', auth, (req, res) => {
  try {
    const { profile, role, company, extraKeywords } = req.body || {};
    if (!profile || typeof profile !== 'object') {
      return res.status(400).json({ message: 'Analyse a resume first, then generate.' });
    }
    res.json(generateResume({
      profile,
      role,
      company: typeof company === 'string' ? company.slice(0, 80) : '',
      extraKeywords: Array.isArray(extraKeywords) ? extraKeywords.slice(0, 40) : []
    }));
  } catch (err) {
    res.status(500).json({ message: 'Resume generation error: ' + err.message });
  }
});

// Anti-repetition check: compares normalized token sets to block duplicate or rephrased questions
function isDuplicateQuestion(candidateText, askedList = []) {
  if (!candidateText) return true;
  const normalize = (str) =>
    new Set(
      str
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter(w => w.length > 3)
    );
  const candClean = candidateText.trim().toLowerCase();
  const candTokens = normalize(candidateText);

  for (const prev of askedList) {
    if (!prev) continue;
    const prevClean = prev.trim().toLowerCase();
    if (candClean === prevClean) return true;
    const prevTokens = normalize(prev);
    if (candTokens.size === 0 || prevTokens.size === 0) continue;
    let overlap = 0;
    for (const t of candTokens) {
      if (prevTokens.has(t)) overlap++;
    }
    const similarity = overlap / Math.min(candTokens.size, prevTokens.size);
    if (similarity >= 0.68) return true;
  }
  return false;
}

// Guaranteed unique fallback question selector when Gemini is unavailable or duplicates occur
function pickUniqueFallbackQuestion({ type, role, difficulty, resumeData, askedQuestions = [], lastAnswer = '' }) {
  const normRole = normalizeRole(role);
  const candidates = [];

  if (type === 'Resume Based') {
    candidates.push(...generateResumeSpecificQuestions(resumeData, normRole, 12, difficulty));
  } else if (type === 'HR') {
    candidates.push(...(roleBehavioralBank[normRole]?.hr || []), ...questionBank.HR);
  } else if (type === 'Behavioral') {
    candidates.push(...(roleBehavioralBank[normRole]?.behavioral || []), ...questionBank.Behavioral);
  } else {
    candidates.push(...(roleQuestionBank[normRole] || []), ...(roleBehavioralBank[normRole]?.behavioral || []));
  }

  // Additional rich scenario bank for HR / Behavioral / Resume so long interviews never run dry
  const deepScenarioExtras = {
    HR: [
      { text: "What motivates you to perform your best work, and what kind of engineering culture brings out your strongest output?", topic: "Culture & Motivation", difficulty: "Easy" },
      { text: "Tell me about a piece of tough, constructive feedback you received from a mentor or manager. How did you react and improve?", topic: "Coachability & Growth", difficulty: "Medium" },
      { text: "How do you manage stress, competing deadlines, and work-life boundaries during intense release cycles?", topic: "Resilience & Balance", difficulty: "Medium" },
      { text: "What makes you want to join a product engineering team right now, and what specific impact do you hope to deliver in your first 90 days?", topic: "Role Alignment", difficulty: "Medium" },
      { text: "Describe a time you had to learn a completely unfamiliar tool or framework under a tight deadline. How did you structure your ramp-up?", topic: "Adaptability", difficulty: "Medium" }
    ],
    Behavioral: [
      { text: "Tell me about a time you strongly disagreed with a senior engineer or team lead's decision. How did you voice your concern and what happened?", topic: "Conflict Resolution (STAR)", difficulty: "Hard" },
      { text: "Describe a situation where requirements changed halfway through an important milestone. How did you adapt your plan and communicate with stakeholders?", topic: "Handling Ambiguity (STAR)", difficulty: "Medium" },
      { text: "Give an example of when you noticed a recurring bottleneck or flaw in a team workflow and fixed it proactively without being asked.", topic: "Ownership & Initiative (STAR)", difficulty: "Medium" },
      { text: "Tell me about a major mistake or bug you shipped or nearly shipped. How did you handle accountability and prevent it from happening again?", topic: "Accountability (STAR)", difficulty: "Hard" },
      { text: "Describe a time you had to mentor or unblock a struggling teammate while still delivering your own critical tasks.", topic: "Collaboration & Mentorship (STAR)", difficulty: "Medium" }
    ],
    'Resume Based': [
      { text: "Looking across all the projects on your resume, which architectural decision would you redesign today if you started over with higher traffic requirements?", topic: "Architectural Reflection", difficulty: "Hard" },
      { text: "How did you verify data integrity, handle invalid edge-case inputs, and structure automated tests in your main project?", topic: "Reliability & Testing", difficulty: "Medium" },
      { text: "Walk me through the security considerations in your resume projects—authentication, authorization, input sanitization, and secret management.", topic: "Application Security", difficulty: "Medium" },
      { text: "When integrating external APIs, databases, or third-party services in your projects, how did you handle timeouts, retries, and graceful degradation?", topic: "Resilience & Fault Tolerance", difficulty: "Hard" }
    ]
  };

  candidates.push(...(deepScenarioExtras[type] || deepScenarioExtras['Resume Based']));

  for (const item of candidates) {
    if (!isDuplicateQuestion(item.text, askedQuestions)) {
      return {
        questionId: `q_uniq_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        questionText: item.text,
        topic: item.topic || type,
        difficulty: difficulty || item.difficulty || 'Medium',
        userAnswer: '',
        isFollowUp: false,
        evaluation: null,
        feedback: null
      };
    }
  }

  // Dynamic context synthesis if candidate has answered many questions
  const roundNum = askedQuestions.length + 1;
  const followUpAngle = lastAnswer && lastAnswer.trim().length > 15
    ? `Follow-up #${roundNum}: Thinking back on your earlier explanation, what measurable trade-off, failure scenario, or concrete outcome best validates your approach?`
    : `Scenario #${roundNum} (${normRole}): Describe a challenging real-world problem in ${type === 'HR' ? 'team communication' : type === 'Behavioral' ? 'project ownership' : 'system reliability'} and walk through your exact decision process.`;

  return {
    questionId: `q_dyn_${Date.now()}_${roundNum}`,
    questionText: followUpAngle,
    topic: type,
    difficulty: difficulty || 'Medium',
    userAnswer: '',
    isFollowUp: true,
    evaluation: null,
    feedback: null
  };
}

// 2. Start Interview Session (POST /start & POST /session)
const handleStartInterview = async (req, res) => {
  const { type, difficulty, questionCount, durationMinutes, topics, resumeData, resumeText, targetRole, role, continuousMode } = req.body;
  const userRole = targetRole || role || (req.user && req.user.targetRole) || 'Software Development';
  const userTrack = type || 'Resume Based';
  const userDiff = difficulty || 'Medium';
  const isContinuous = continuousMode !== undefined ? Boolean(continuousMode) : !questionCount;
  const qCount = isContinuous ? 0 : (parseInt(questionCount, 10) || 5);
  const dur = parseInt(durationMinutes, 10) || 15;
  const selectedTopics = topics;

  let activeResumeData = resumeData;
  if (!activeResumeData && resumeText && resumeText.trim().length > 30) {
    try {
      activeResumeData = analyzeResume({
        text: resumeText,
        role: userRole,
        company: req.body.company || ''
      });
    } catch (e) {
      console.warn('On-the-fly resume analysis fallback:', e.message);
    }
  }

  // Automatic profile fallback if user has created a resume profile in DB
  if (!activeResumeData && req.user?.resumeProfile && (req.user.resumeProfile.skills?.length > 0 || req.user.resumeProfile.projects?.length > 0 || req.user.resumeProfile.education?.length > 0)) {
    const prof = req.user.resumeProfile;
    activeResumeData = {
      detectedRoleMatch: `${prof.basics?.targetRole || userRole} (ATS Optimized)`,
      atsScore: prof.atsScore || 90,
      parsedSkills: prof.skills || prof.languages || [],
      projects: (prof.projects || []).map(p => typeof p === 'object' ? `${p.title}${p.techStack?.length ? ' (' + (Array.isArray(p.techStack) ? p.techStack.join(', ') : p.techStack) + ')' : ''}` : p),
      experience: prof.experience || [],
      skillGaps: []
    };
  }

  let questionsList = [];
  if (isContinuous) {
    let openingQ = null;
    if (isGeminiConfigured()) {
      try {
        const gemStart = await generateOpeningQuestionWithGemini(userTrack, userRole, userDiff, activeResumeData);
        if (gemStart && gemStart.questionText) {
          openingQ = {
            questionId: `q_gemini_${Date.now()}_1`,
            questionText: gemStart.questionText,
            topic: gemStart.topic || userTrack,
            difficulty: gemStart.difficulty || userDiff,
            userAnswer: '',
            isFollowUp: false,
            evaluation: null,
            feedback: null
          };
        }
      } catch (gErr) {
        console.warn('Gemini opening question fallback:', gErr.message);
      }
    }
    if (!openingQ) {
      openingQ = pickUniqueFallbackQuestion({
        type: userTrack,
        role: userRole,
        difficulty: userDiff,
        resumeData: activeResumeData,
        askedQuestions: []
      });
    }
    questionsList = [openingQ];
  } else if (userTrack === 'Resume Based' && activeResumeData && isGeminiConfigured()) {
    try {
      questionsList = await generateResumeQuestionsWithGemini(activeResumeData, userRole, qCount, userDiff);
    } catch (gErr) {
      console.warn('Gemini question generation fallback to template engine:', gErr.message);
      questionsList = generateQuestionsForTrack({
        type: userTrack,
        role: userRole,
        difficulty: userDiff,
        questionCount: qCount,
        topics: selectedTopics,
        resumeData: activeResumeData
      });
    }
  } else {
    questionsList = generateQuestionsForTrack({
      type: userTrack,
      role: userRole,
      difficulty: userDiff,
      questionCount: qCount,
      topics: selectedTopics,
      resumeData: activeResumeData
    });
  }

  const firstQuestionText = questionsList[0] ? questionsList[0].questionText : "Tell me about yourself and your relevant background.";

  const newSessionData = {
    user: req.user._id,
    type: userTrack,
    targetRole: userRole,
    difficulty: userDiff,
    questionCount: qCount,
    continuousMode: isContinuous,
    durationMinutes: dur,
    topics: selectedTopics || [],
    resumeData: activeResumeData || null,
    status: 'in_progress',
    questionsList,
    currentQuestionIndex: 0,
    chatHistory: [{
      sender: 'AI',
      message: firstQuestionText,
      timestamp: new Date()
    }],
    createdAt: new Date()
  };

  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    let session;

    if (isDbConnected) {
      try {
        const dbSession = new InterviewSession(newSessionData);
        session = await dbSession.save();
      } catch (dbErr) {
        console.warn('DB session save failed, using in-memory store:', dbErr.message);
        session = {
          _id: new mongoose.Types.ObjectId().toString(),
          ...newSessionData
        };
        memSessions.push(session);
      }
    } else {
      session = {
        _id: new mongoose.Types.ObjectId().toString(),
        ...newSessionData
      };
      memSessions.push(session);
    }

    res.status(201).json(session);
  } catch (err) {
    res.status(500).json({ message: 'Server interview start error: ' + err.message });
  }
};

router.post('/start', auth, handleStartInterview);
router.post('/session', auth, handleStartInterview);

// 3. Get Interview History (GET /history)
router.get('/history', auth, async (req, res) => {
  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    let history = [];

    if (isDbConnected) {
      history = await InterviewSession.find({ user: req.user._id }).sort({ createdAt: -1 });
    } else {
      history = memSessions.filter(s => s.user.toString() === req.user._id.toString());
    }

    // Calculate overall statistics
    const completed = history.filter(h => h.status === 'completed');
    const totalCount = completed.length;
    let avgScore = 0;
    let bestScore = 0;

    if (totalCount > 0) {
      const scores = completed.map(c => (c.finalReport?.overallScore || c.feedback?.overallScore || 70));
      avgScore = Math.round(scores.reduce((a, b) => a + b, 0) / totalCount);
      bestScore = Math.max(...scores);
    }

    res.json({
      history,
      stats: {
        totalCompleted: totalCount,
        averageScore: avgScore,
        bestScore,
        recentImprovement: totalCount > 1 ? '+12%' : 'Baseline set'
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Error fetching history: ' + err.message });
  }
});

// 4. Submit Question Answer (POST /:id/answer & POST /session/:id/respond)
const handleAnswerQuestion = async (req, res) => {
  const { id } = req.params;
  const { message, answer } = req.body;
  const userAnswerText = answer || message;

  if (!userAnswerText) {
    return res.status(400).json({ message: 'Answer string is required.' });
  }

  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    let session;

    if (isDbConnected && mongoose.Types.ObjectId.isValid(id)) {
      session = await InterviewSession.findById(id);
    }
    if (!session) {
      session = memSessions.find(s => s._id.toString() === id.toString());
    }

    // Auto-register session in memory if client started locally or server restarted
    if (!session) {
      session = {
        _id: id,
        user: req.user._id,
        type: req.body.type || 'Technical',
        targetRole: req.body.role || req.user?.targetRole || 'Software Development',
        difficulty: 'Medium',
        questionCount: 5,
        currentQuestionIndex: 0,
        questionsList: [{
          questionId: `q_${Date.now()}`,
          questionText: req.body.questionText || "Explain your technical background and engineering projects.",
          topic: "Technical",
          difficulty: "Medium"
        }],
        chatHistory: []
      };
      memSessions.push(session);
    }

    if (session.status === 'completed') {
      return res.status(400).json({ message: 'Session is already completed.' });
    }

    // Add candidate chat message
    session.chatHistory.push({
      sender: 'Candidate',
      message: userAnswerText,
      timestamp: new Date()
    });

    const currentIndex = session.currentQuestionIndex || 0;
    let currentQuestion = session.questionsList && session.questionsList[currentIndex];

    if (!currentQuestion) {
      currentQuestion = {
        questionId: `q_${Date.now()}`,
        questionText: "Question",
        topic: session.type,
        difficulty: session.difficulty,
        userAnswer: userAnswerText
      };
      if (!session.questionsList) session.questionsList = [];
      session.questionsList.push(currentQuestion);
    }

    // Branch A: Continuous Real-World Gemini-Monitored Mode (evaluates strictly upon final submission)
    const isContinuousSession = Boolean(session.continuousMode || !session.questionCount);
    if (isContinuousSession) {
      currentQuestion.userAnswer = userAnswerText;
      const askedQuestions = (session.questionsList || []).map(q => q.questionText).filter(Boolean);
      const currDiff = currentQuestion.difficulty || session.difficulty || 'Medium';

      let nextQ = null;
      if (isGeminiConfigured()) {
        try {
          const gemNext = await generateNextInterviewQuestionWithGemini({
            trackType: session.type || 'Resume Based',
            role: session.targetRole || session.role || 'Software Development',
            difficulty: currDiff,
            resumeData: session.resumeData || null,
            askedQuestions,
            lastQuestion: currentQuestion.questionText,
            lastAnswer: userAnswerText
          });

          if (gemNext && gemNext.questionText && !isDuplicateQuestion(gemNext.questionText, askedQuestions)) {
            nextQ = {
              questionId: `q_gemini_${Date.now()}_${askedQuestions.length + 1}`,
              questionText: gemNext.questionText.trim(),
              topic: gemNext.topic || session.type,
              difficulty: gemNext.nextDifficulty || currDiff,
              userAnswer: '',
              isFollowUp: Boolean(gemNext.isFollowUp),
              followUpContext: gemNext.isFollowUp ? `Follow-up probing ${currentQuestion.topic || session.type}` : '',
              evaluation: null,
              feedback: null
            };
          }
        } catch (gErr) {
          console.warn('Gemini continuous question generation fallback:', gErr.message);
        }
      }

      // Guaranteed non-repeating fallback if Gemini is offline or echoed an asked question
      if (!nextQ) {
        // Compute quick silent difficulty direction
        const quickEval = evaluateAnswer(currentQuestion.questionText, userAnswerText, session.type);
        const quickScore = quickEval?.evaluation?.score || 50;
        const nextDiff = quickScore >= 80 ? 'Hard' : quickScore < 45 ? 'Easy' : 'Medium';

        nextQ = pickUniqueFallbackQuestion({
          type: session.type || 'Resume Based',
          role: session.targetRole || session.role || 'Software Development',
          difficulty: nextDiff,
          resumeData: session.resumeData || null,
          askedQuestions,
          lastAnswer: userAnswerText
        });
      }

      session.questionsList.push(nextQ);
      session.currentQuestionIndex = currentIndex + 1;
      session.chatHistory.push({
        sender: 'AI',
        message: nextQ.questionText,
        timestamp: new Date()
      });

      if (isDbConnected && typeof session.save === 'function') {
        try {
          await session.save();
        } catch (saveErr) {
          console.warn('Continuous answer DB save warning:', saveErr.message);
        }
      }

      const answeredCount = session.questionsList.filter(q => (q.userAnswer || '').trim().length > 0).length;

      return res.json({
        evaluatedQuestion: null, // Held back until final submission for real-world experience
        nextQuestion: nextQ,
        currentQuestionIndex: session.currentQuestionIndex,
        totalQuestions: session.questionsList.length,
        answeredCount,
        isCompleted: false,
        continuousMode: true,
        geminiMonitored: isGeminiConfigured(),
        chatHistory: session.chatHistory,
        status: session.status
      });
    }

    // Branch B: Fixed-length legacy session flow
    currentQuestion.userAnswer = userAnswerText;
    let evalResult = null;
    let customFollowUpText = null;

    if (isGeminiConfigured()) {
      try {
        const geminiEval = await evaluateAnswerWithGemini(
          currentQuestion.questionText,
          userAnswerText,
          session.targetRole || session.role || 'Software Development',
          currentQuestion.topic || session.type
        );
        if (geminiEval && geminiEval.evaluation) {
          evalResult = {
            evaluation: geminiEval.evaluation,
            feedback: geminiEval.feedback
          };
          if (geminiEval.followUpQuestion) {
            customFollowUpText = geminiEval.followUpQuestion;
          }
        }
      } catch (gErr) {
        console.warn('Gemini answer evaluation fallback to rule engine:', gErr.message);
      }
    }

    if (!evalResult) {
      evalResult = evaluateAnswer(currentQuestion.questionText, userAnswerText, session.type);
    }

    currentQuestion.evaluation = evalResult.evaluation;
    currentQuestion.feedback = evalResult.feedback;

    // Check if we should insert a dynamic follow-up question
    let followUpCreated = false;
    let nextQuestion = null;

    if (!currentQuestion.isFollowUp && (currentIndex + 1 < session.questionCount)) {
      const followUpText = customFollowUpText || generateDynamicFollowUp(userAnswerText, currentQuestion.topic);
      const followUpObj = {
        questionId: `followup_${Date.now()}`,
        questionText: followUpText,
        topic: currentQuestion.topic,
        difficulty: currentQuestion.difficulty,
        userAnswer: '',
        isFollowUp: true,
        followUpContext: `Follow-up on previous answer regarding ${currentQuestion.topic}`,
        evaluation: null,
        feedback: null
      };

      // Insert follow up right after current question
      session.questionsList.splice(currentIndex + 1, 0, followUpObj);
      followUpCreated = true;
    }

    // Advance question index
    session.currentQuestionIndex = currentIndex + 1;
    const isCompleted = session.currentQuestionIndex >= session.questionsList.length;

    let aiNextMessage = "";
    let adaptiveDifficultyNotice = null;

    if (isCompleted) {
      aiNextMessage = "Thank you! You have completed all questions in this session. Please click 'View Final Report' to see your comprehensive breakdown.";
    } else {
      nextQuestion = session.questionsList[session.currentQuestionIndex];
      // Dynamic performance-based difficulty adaptation
      const score = currentQuestion.evaluation?.score || 70;
      if (score >= 80) {
        nextQuestion.difficulty = 'Hard';
        adaptiveDifficultyNotice = '🚀 Escalated to Hard (Candidate demonstrated strong technical mastery)';
      } else if (score < 60) {
        nextQuestion.difficulty = 'Easy';
        adaptiveDifficultyNotice = '🌱 Calibrated to Foundational (Reviewing core concepts)';
      } else {
        nextQuestion.difficulty = 'Medium';
        adaptiveDifficultyNotice = '⚡ Balanced at Medium difficulty';
      }
      aiNextMessage = nextQuestion.questionText;
    }

    session.chatHistory.push({
      sender: 'AI',
      message: aiNextMessage,
      timestamp: new Date()
    });

    if (isDbConnected && typeof session.save === 'function') {
      try {
        await session.save();
      } catch (saveErr) {
        console.warn('Answer DB save warning:', saveErr.message);
      }
    }

    res.json({
      evaluatedQuestion: currentQuestion,
      nextQuestion: isCompleted ? null : session.questionsList[session.currentQuestionIndex],
      currentQuestionIndex: session.currentQuestionIndex,
      totalQuestions: session.questionsList.length,
      isCompleted,
      chatHistory: session.chatHistory,
      status: session.status,
      adaptiveDifficultyNotice
    });
  } catch (err) {
    res.status(500).json({ message: 'Answer evaluation error: ' + err.message });
  }
};

router.post('/:id/answer', auth, handleAnswerQuestion);
router.post('/session/:id/respond', auth, handleAnswerQuestion);

// 5. Complete Interview & Compile Final Strict Report (POST /:id/complete & POST /session/:id/complete)
const handleCompleteInterview = async (req, res) => {
  const { id } = req.params;
  const { proctorLogs, integrityScore, currentDraftAnswer, answeredTranscript } = req.body || {};

  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    let session;

    if (isDbConnected && mongoose.Types.ObjectId.isValid(id)) {
      session = await InterviewSession.findById(id);
    }
    if (!session) {
      session = memSessions.find(s => s._id.toString() === id.toString());
    }

    // Auto-register session in memory if client started locally or server restarted
    if (!session) {
      session = {
        _id: id,
        user: req.user._id,
        type: req.body.type || 'Resume Based',
        targetRole: req.body.role || req.user?.targetRole || 'Software Development',
        difficulty: req.body.difficulty || 'Medium',
        questionCount: 0,
        continuousMode: true,
        currentQuestionIndex: 0,
        questionsList: Array.isArray(answeredTranscript) && answeredTranscript.length > 0
          ? answeredTranscript.map((item, idx) => ({
              questionId: item.questionId || `q_${Date.now()}_${idx}`,
              questionText: item.questionText,
              topic: item.topic || 'Interview',
              difficulty: item.difficulty || 'Medium',
              userAnswer: item.userAnswer || ''
            }))
          : [{
              questionId: `q_${Date.now()}`,
              questionText: req.body.questionText || "Tell me about your background and engineering projects.",
              topic: req.body.type || "Resume Based",
              difficulty: "Medium",
              userAnswer: ''
            }],
        chatHistory: []
      };
      memSessions.push(session);
    }

    // Capture any typed answer still in the active input box when candidate hits Submit Interview
    if (currentDraftAnswer && currentDraftAnswer.trim().length > 0 && session.questionsList?.length > 0) {
      const activeIdx = Math.min(session.currentQuestionIndex || 0, session.questionsList.length - 1);
      if (!session.questionsList[activeIdx].userAnswer || !session.questionsList[activeIdx].userAnswer.trim()) {
        session.questionsList[activeIdx].userAnswer = currentDraftAnswer.trim();
        session.chatHistory.push({
          sender: 'Candidate',
          message: currentDraftAnswer.trim(),
          timestamp: new Date()
        });
      }
    }

    // Sync any extra transcript items if client kept local answers due to transient error
    if (Array.isArray(answeredTranscript) && answeredTranscript.length > 0) {
      answeredTranscript.forEach((item) => {
        if (!item?.userAnswer?.trim()) return;
        const existing = (session.questionsList || []).find(q => q.questionText === item.questionText);
        if (existing && (!existing.userAnswer || !existing.userAnswer.trim())) {
          existing.userAnswer = item.userAnswer.trim();
        } else if (!existing) {
          session.questionsList.push({
            questionId: item.questionId || `q_sync_${Date.now()}`,
            questionText: item.questionText,
            topic: item.topic || session.type,
            difficulty: item.difficulty || 'Medium',
            userAnswer: item.userAnswer.trim()
          });
        }
      });
    }

    session.status = 'completed';
    session.proctorLogs = proctorLogs || [];
    session.integrityScore = integrityScore !== undefined ? integrityScore : 100;

    // Collect all questions that the candidate actually answered
    const answeredList = (session.questionsList || []).filter(q => (q.userAnswer || '').trim().length > 0);
    const proctorSummary = {
      integrityScore: session.integrityScore,
      warningsCount: (session.proctorLogs || []).length,
      proctorLogs: session.proctorLogs || []
    };

    let tech = 0, comm = 0, prob = 0, rel = 0, clar = 0, comp = 0;
    let overallScore = 0;
    let hiringVerdict = 'No Hire';
    let executiveSummary = '';
    let strengths = [];
    let weakAreas = [];
    let improvementPlan = [];
    let recommendedPractice = [];
    let questionBreakdown = [];
    let geminiEvaluated = false;

    if (answeredList.length === 0) {
      executiveSummary = 'No answers were submitted before completing the interview. Answer at least one question thoroughly to receive a real-world evaluation.';
      strengths = ['No answered responses available for evaluation.'];
      weakAreas = ['Zero questions answered in the session.'];
      improvementPlan = [
        'Complete at least 3-5 questions before hitting Submit Interview.',
        'Provide structured, detailed answers using real examples or STAR format.'
      ];
      recommendedPractice = ['Practice structured mock responses before submitting.'];
    } else {
      // 1. Primary strict evaluation using Gemini API across the entire interview transcript
      if (isGeminiConfigured()) {
        try {
          const gemReport = await evaluateFullInterviewWithGemini({
            trackType: session.type || 'Resume Based',
            role: session.targetRole || session.role || 'Software Development',
            difficulty: session.difficulty || 'Medium',
            resumeData: session.resumeData || null,
            qaPairs: answeredList,
            proctoring: proctorSummary
          });

          if (gemReport && gemReport.categories && Array.isArray(gemReport.questionBreakdown)) {
            geminiEvaluated = true;
            tech = Math.min(100, Math.max(0, Math.round(gemReport.categories.technicalKnowledge || 0)));
            comm = Math.min(100, Math.max(0, Math.round(gemReport.categories.communication || 0)));
            prob = Math.min(100, Math.max(0, Math.round(gemReport.categories.problemSolving || 0)));
            rel = Math.min(100, Math.max(0, Math.round(gemReport.categories.relevance || 0)));
            clar = Math.min(100, Math.max(0, Math.round(gemReport.categories.clarity || 0)));
            comp = Math.min(100, Math.max(0, Math.round(gemReport.categories.completeness || 0)));
            overallScore = typeof gemReport.overallScore === 'number'
              ? Math.min(100, Math.max(0, Math.round(gemReport.overallScore)))
              : Math.round((tech + comm + prob + rel + clar + comp) / 6);

            hiringVerdict = gemReport.hiringVerdict || (overallScore >= 85 ? 'Strong Hire' : overallScore >= 72 ? 'Hire' : overallScore >= 58 ? 'Lean Hire' : overallScore >= 40 ? 'Lean No Hire' : 'No Hire');
            executiveSummary = gemReport.executiveSummary || '';
            strengths = Array.isArray(gemReport.strengths) ? gemReport.strengths : [];
            weakAreas = Array.isArray(gemReport.weakAreas) ? gemReport.weakAreas : [];
            improvementPlan = Array.isArray(gemReport.improvementPlan) ? gemReport.improvementPlan : [];
            recommendedPractice = Array.isArray(gemReport.recommendedPractice) ? gemReport.recommendedPractice : [];
            questionBreakdown = gemReport.questionBreakdown.map((qb, i) => ({
              questionText: qb.questionText || answeredList[i]?.questionText || `Question ${i + 1}`,
              userAnswer: qb.userAnswer || answeredList[i]?.userAnswer || '',
              score: Math.min(100, Math.max(0, Math.round(qb.score || 0))),
              strictCritique: qb.strictCritique || '',
              whatShouldBeImproved: qb.whatShouldBeImproved || '',
              modelAnswer: qb.modelAnswer || ''
            }));

            // Persist evaluated scores back onto session.questionsList items
            answeredList.forEach((qItem, idx) => {
              const bd = questionBreakdown[idx];
              if (bd) {
                qItem.evaluation = {
                  technicalKnowledge: tech,
                  relevance: rel,
                  communication: comm,
                  clarity: clar,
                  completeness: comp,
                  score: bd.score
                };
                qItem.feedback = {
                  whatWentWell: bd.score >= 70 ? 'Demonstrated solid grasp in this response.' : 'Attempted response.',
                  whatWasMissing: bd.strictCritique,
                  whatCouldBeImproved: bd.whatShouldBeImproved,
                  suggestedAnswer: bd.modelAnswer,
                  topicsToRevise: weakAreas.slice(0, 2)
                };
              }
            });
          }
        } catch (gErr) {
          console.warn('Gemini full interview evaluation fallback to strict local engine:', gErr.message);
        }
      }

      // 2. Strict local evaluation fallback (if Gemini offline or failed)
      if (!geminiEvaluated) {
        const evalList = [];
        questionBreakdown = answeredList.map((qItem) => {
          const ev = qItem.evaluation && typeof qItem.evaluation.score === 'number'
            ? { evaluation: qItem.evaluation, feedback: qItem.feedback || {} }
            : evaluateAnswer(qItem.questionText, qItem.userAnswer, qItem.topic || session.type);

          qItem.evaluation = ev.evaluation;
          qItem.feedback = ev.feedback;
          evalList.push(ev.evaluation);

          return {
            questionText: qItem.questionText,
            userAnswer: qItem.userAnswer,
            score: ev.evaluation.score,
            strictCritique: ev.feedback.whatWasMissing || 'Missing concrete technical/behavioral specifics.',
            whatShouldBeImproved: ev.feedback.whatCouldBeImproved || 'Structure your response clearly with concrete examples and measurable outcomes.',
            modelAnswer: ev.feedback.suggestedAnswer || ''
          };
        });

        tech = Math.round(evalList.reduce((acc, e) => acc + (typeof e.technicalKnowledge === 'number' ? e.technicalKnowledge : (e.score || 0)), 0) / evalList.length);
        comm = Math.round(evalList.reduce((acc, e) => acc + (typeof e.communication === 'number' ? e.communication : (e.score || 0)), 0) / evalList.length);
        rel = Math.round(evalList.reduce((acc, e) => acc + (typeof e.relevance === 'number' ? e.relevance : (e.score || 0)), 0) / evalList.length);
        clar = Math.round(evalList.reduce((acc, e) => acc + (typeof e.clarity === 'number' ? e.clarity : (e.score || 0)), 0) / evalList.length);
        comp = Math.round(evalList.reduce((acc, e) => acc + (typeof e.completeness === 'number' ? e.completeness : (e.score || 0)), 0) / evalList.length);
        prob = Math.round((tech + comp) / 2);
        overallScore = Math.round((tech + comm + prob + rel + clar + comp) / 6);

        hiringVerdict = overallScore >= 85 ? 'Strong Hire' : overallScore >= 72 ? 'Hire' : overallScore >= 58 ? 'Lean Hire' : overallScore >= 40 ? 'Lean No Hire' : 'No Hire';
        executiveSummary = overallScore >= 70
          ? `Candidate completed ${answeredList.length} question(s) with an overall score of ${overallScore}%, showing solid domain relevance and articulation.`
          : `Candidate completed ${answeredList.length} question(s) with a strict score of ${overallScore}%. Responses lacked direct depth, measurable evidence, or structural rigor expected in real interviews.`;
      }
    }

    // Apply proctor penalty if integrity violations logged
    if (session.integrityScore < 85 && overallScore > 0) {
      const penalty = Math.round((100 - session.integrityScore) * 0.4);
      tech = Math.max(0, tech - penalty);
      comm = Math.max(0, comm - penalty);
      overallScore = Math.max(0, Math.round((tech + comm + prob + rel + clar + comp) / 6));
      if (overallScore < 60 && (hiringVerdict === 'Hire' || hiringVerdict === 'Strong Hire')) {
        hiringVerdict = 'Lean No Hire';
      }
    }

    // Populate fallback coaching arrays if empty
    if (strengths.length === 0) {
      if (tech >= 75) strengths.push("Strong domain knowledge and relevant terminology.");
      if (rel >= 75) strengths.push("Answers directly addressed the interviewer's prompts.");
      if (comm >= 75) strengths.push("Clear communication structure and concise flow.");
      if (strengths.length === 0) {
        strengths.push(overallScore >= 40 ? "Completed responses across the interview session." : "Needs foundational preparation before live company interviews.");
      }
    }

    if (weakAreas.length === 0) {
      if (tech < 70) weakAreas.push("Core Domain Depth & Precision");
      if (rel < 70) weakAreas.push("Direct Question Relevance (avoid off-topic or vague filler)");
      if (comm < 70) weakAreas.push("Structured Articulation (STAR method / architectural breakdown)");
      if (comp < 70) weakAreas.push("Completeness, Edge Cases & Measurable Outcomes");
      if (weakAreas.length === 0) weakAreas.push("High-Scale Edge Cases & Metric Quantification");
    }

    if (improvementPlan.length === 0) {
      if (rel < 60) improvementPlan.push("Read/listen carefully to the exact question before answering and anchor directly to what was asked.");
      if (comm < 70) improvementPlan.push("Structure every Behavioral/HR story with STAR (Situation, Task, Action, quantifiable Result).");
      if (tech < 70) improvementPlan.push("Include concrete technical trade-offs, bottlenecks, and why you chose specific tools/designs.");
      if (comp < 70) improvementPlan.push("Go beyond 1-sentence summaries—walk through edge cases, failure modes, and measurable impact.");
    }

    if (recommendedPractice.length === 0) {
      recommendedPractice.push(`${session.type || 'Interview'} Structured Mock Drills`, "STAR Storytelling & Concise Framing");
    }

    const finalReport = {
      overallScore,
      hiringVerdict,
      executiveSummary,
      geminiEvaluated,
      categories: {
        technicalKnowledge: tech,
        communication: comm,
        problemSolving: prob,
        relevance: rel,
        clarity: clar,
        completeness: comp
      },
      strengths,
      weakAreas,
      improvementPlan,
      recommendedPractice,
      questionBreakdown,
      proctoring: {
        integrityScore: session.integrityScore,
        proctorLogs: session.proctorLogs || [],
        warningsCount: (session.proctorLogs || []).length
      }
    };

    session.finalReport = finalReport;
    session.feedback = {
      overallScore,
      whyDidIFail: executiveSummary || (overallScore < 75
        ? `Primary areas for improvement: ${weakAreas.join(', ')}. Focus on structured, concrete answers.`
        : `Solid performance (${overallScore}%). Review the improvement plan below to reach Strong Hire calibration.`),
      categories: {
        technicalAccuracy: tech,
        communication: comm,
        structureAndApproach: prob
      },
      actionableTips: improvementPlan
    };

    // Integrate results with StudentAnalytics
    try {
      let analytics;
      if (isDbConnected) {
        analytics = await StudentAnalytics.findOne({ user: req.user._id });
        if (analytics) {
          weakAreas.forEach(area => {
            const cleanTopic = area.replace(' Concepts', '');
            if (analytics.conceptMastery.has(cleanTopic)) {
              const prevMastery = analytics.conceptMastery.get(cleanTopic);
              analytics.conceptMastery.set(cleanTopic, Math.max(25, prevMastery - 5));
            }
          });
          analytics.updatedAt = new Date();
          await analytics.save();
        }
      } else {
        analytics = memAnalytics[req.user._id];
        if (analytics) {
          weakAreas.forEach(area => {
            const cleanTopic = area.replace(' Concepts', '');
            if (analytics.conceptMastery && analytics.conceptMastery.has(cleanTopic)) {
              const prevMastery = analytics.conceptMastery.get(cleanTopic);
              analytics.conceptMastery.set(cleanTopic, Math.max(25, prevMastery - 5));
            }
          });
          analytics.updatedAt = new Date();
        }
      }
    } catch (aErr) {
      console.warn('StudentAnalytics sync note:', aErr.message);
    }

    if (isDbConnected && typeof session.save === 'function') {
      try {
        await session.save();
      } catch (saveErr) {
        console.warn('Answer DB save warning:', saveErr.message);
      }
    }

    res.json(session);
  } catch (err) {
    res.status(500).json({ message: 'Interview completion error: ' + err.message });
  }
};

router.post('/:id/complete', auth, handleCompleteInterview);
router.post('/session/:id/complete', auth, handleCompleteInterview);

// 6. Get Interview by ID (GET /:id)
router.get('/:id', auth, async (req, res) => {
  const { id } = req.params;
  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    let session;

    if (isDbConnected && mongoose.Types.ObjectId.isValid(id)) {
      session = await InterviewSession.findById(id);
    }
    if (!session) {
      session = memSessions.find(s => s._id.toString() === id.toString());
    }

    // Auto-register session in memory if client started locally or server restarted
    if (!session) {
      session = {
        _id: id,
        user: req.user._id,
        type: req.body.type || 'Technical',
        targetRole: req.body.role || req.user?.targetRole || 'Software Development',
        difficulty: 'Medium',
        questionCount: 5,
        currentQuestionIndex: 0,
        questionsList: [{
          questionId: `q_${Date.now()}`,
          questionText: req.body.questionText || "Explain your technical background and engineering projects.",
          topic: "Technical",
          difficulty: "Medium"
        }],
        chatHistory: []
      };
      memSessions.push(session);
    }

    res.json(session);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching interview session: ' + err.message });
  }
});

// 7. Get Interview Report (GET /:id/report & GET /session/:id/feedback)
router.get('/:id/report', auth, async (req, res) => {
  const { id } = req.params;
  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    let session;

    if (isDbConnected) {
      session = await InterviewSession.findById(id);
    } else {
      session = memSessions.find(s => s._id.toString() === id);
    }

    if (!session) {
      return res.status(404).json({ message: 'Interview report not found.' });
    }

    res.json(session.finalReport || session.feedback || null);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching report: ' + err.message });
  }
});

router.get('/session/:id/feedback', auth, async (req, res) => {
  const { id } = req.params;
  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    let session;

    if (isDbConnected) {
      session = await InterviewSession.findById(id);
    } else {
      session = memSessions.find(s => s._id.toString() === id);
    }

    if (!session) {
      return res.status(404).json({ message: 'Session feedback not found.' });
    }

    res.json(session.feedback || session.finalReport || null);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching feedback: ' + err.message });
  }
});

router.evaluateAnswer = evaluateAnswer;
router.generateQuestionsForTrack = generateQuestionsForTrack;

module.exports = router;
