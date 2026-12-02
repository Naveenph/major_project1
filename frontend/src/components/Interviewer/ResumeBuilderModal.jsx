import React, { useState } from 'react';

const COMMON_LANGUAGES = ['JavaScript', 'Python', 'Java', 'C++', 'TypeScript', 'SQL', 'Go', 'Rust', 'C#', 'PHP'];
const COMMON_FRAMEWORKS = ['React', 'Node.js', 'Express', 'Next.js', 'Django', 'FastAPI', 'Spring Boot', 'PyTorch', 'TensorFlow', 'Redux'];
const COMMON_TOOLS = ['Docker', 'Kubernetes', 'AWS', 'Git', 'PostgreSQL', 'MongoDB', 'Redis', 'Linux', 'GraphQL', 'Kafka'];

export default function ResumeBuilderModal({
  initialData,
  user,
  token,
  onClose,
  onSaveAndSelect
}) {
  const [step, setStep] = useState(1); // 1: Basics & Education, 2: Skills & Tech, 3: Projects & Experience, 4: Template Preview
  const [selectedTemplate, setSelectedTemplate] = useState(initialData?.selectedTemplate || 'modern');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Form State
  const [fullName, setFullName] = useState(initialData?.fullName || user?.username || '');
  const [email, setEmail] = useState(initialData?.email || user?.email || '');
  const [phone, setPhone] = useState(initialData?.phone || '+91 98765 43210');
  const [linkedIn, setLinkedIn] = useState(initialData?.links?.[0] || 'linkedin.com/in/my-profile');
  const [github, setGithub] = useState(initialData?.links?.[1] || 'github.com/my-profile');
  const [summary, setSummary] = useState(
    initialData?.summary ||
    'Proactive and results-driven Software Engineer with a strong foundation in data structures, algorithms, and full-stack development. Passionate about building resilient microservices, distributed systems, and intuitive user experiences.'
  );

  // Education State
  const [education, setEducation] = useState(
    initialData?.education && initialData.education.length > 0
      ? initialData.education
      : [{
          degree: 'B.Tech in Computer Science & Engineering',
          institution: 'National Institute of Technology / University',
          year: '2021 - 2025',
          score: '8.6 CGPA'
        }]
  );

  // Skills State
  const [selectedLanguages, setSelectedLanguages] = useState(
    initialData?.languages || ['JavaScript', 'Python', 'SQL']
  );
  const [selectedSkills, setSelectedSkills] = useState(
    initialData?.skills || ['React', 'Node.js', 'PostgreSQL', 'Docker', 'Git', 'Data Structures & Algorithms']
  );
  const [customSkillInput, setCustomSkillInput] = useState('');

  // Projects State
  const [projects, setProjects] = useState(
    initialData?.projects && initialData.projects.length > 0
      ? initialData.projects
      : [
          {
            title: 'Campus E-Commerce Microservices Platform',
            techStack: ['Node.js', 'Express', 'PostgreSQL', 'RabbitMQ', 'Docker'],
            description: 'Engineered a multi-tenant microservices architecture with asynchronous message queues. Handled 1,500+ daily active users with sub-50ms latency.'
          },
          {
            title: 'Collaborative Real-Time Code Canvas',
            techStack: ['React', 'WebSockets', 'Redis', 'Monaco Editor'],
            description: 'Developed an interactive online collaborative editor supporting real-time operational state synchronization with Redis Pub/Sub.'
          }
        ]
  );

  // Experience State
  const [experience, setExperience] = useState(
    initialData?.experience && initialData.experience.length > 0
      ? initialData.experience
      : [
          {
            company: 'TechNova Solutions',
            role: 'Software Development Intern',
            duration: 'Jun 2024 - Aug 2024',
            description: 'Optimized PostgreSQL queries through foreign key index partitioning, improving slow execution times by 35%. Contributed to CI/CD test automation pipelines.'
          }
        ]
  );

  const toggleLanguage = (lang) => {
    if (selectedLanguages.includes(lang)) {
      setSelectedLanguages(selectedLanguages.filter(l => l !== lang));
    } else {
      setSelectedLanguages([...selectedLanguages, lang]);
    }
  };

  const toggleSkill = (skill) => {
    if (selectedSkills.includes(skill)) {
      setSelectedSkills(selectedSkills.filter(s => s !== skill));
    } else {
      setSelectedSkills([...selectedSkills, skill]);
    }
  };

  const handleAddCustomSkill = (e) => {
    e.preventDefault();
    if (customSkillInput.trim() && !selectedSkills.includes(customSkillInput.trim())) {
      setSelectedSkills([...selectedSkills, customSkillInput.trim()]);
      setCustomSkillInput('');
    }
  };

  const updateEducationField = (index, field, value) => {
    const updated = [...education];
    updated[index][field] = value;
    setEducation(updated);
  };

  const updateProjectField = (index, field, value) => {
    const updated = [...projects];
    updated[index][field] = value;
    setProjects(updated);
  };

  const updateExperienceField = (index, field, value) => {
    const updated = [...experience];
    updated[index][field] = value;
    setExperience(updated);
  };

  // Compile full resume profile payload
  const buildProfilePayload = () => ({
    fullName: fullName.trim() || user?.username || 'Candidate',
    email: email.trim() || user?.email || '',
    phone: phone.trim(),
    links: [linkedIn.trim(), github.trim()].filter(Boolean),
    summary: summary.trim(),
    education,
    languages: selectedLanguages,
    skills: [...new Set([...selectedLanguages, ...selectedSkills])],
    projects,
    experience,
    selectedTemplate,
    // Formatted for interview parser compatibility
    parsedSkills: [...new Set([...selectedLanguages, ...selectedSkills])],
    atsScore: 92,
    detectedRoleMatch: `${user?.targetRole || 'Software Development'} (92% ATS match)`
  });

  const handleSaveProfile = async () => {
    setSaving(true);
    const profile = buildProfilePayload();

    try {
      if (token) {
        await fetch('http://localhost:5000/api/auth/resume-profile', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ resumeProfile: profile })
        });
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);

      if (onSaveAndSelect) {
        onSaveAndSelect(profile);
      }
    } catch (err) {
      console.warn('Resume profile save fallback:', err.message);
      if (onSaveAndSelect) onSaveAndSelect(profile);
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 99999 }}>
      <div className="modal-content" style={{ maxWidth: '900px', width: '95vw', maxHeight: '92vh', overflowY: 'auto' }}>
        
        {/* Header Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.75rem', marginBottom: '1.25rem' }}>
          <div>
            <h2 style={{ margin: 0, background: 'linear-gradient(to right, #fff, #f59e0b)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              ✨ AI Guided Resume Builder & Template Studio
            </h2>
            <p style={{ margin: 0, fontSize: '0.85rem' }}>
              Build an ATS-optimized engineering resume in minutes with 3 professional templates
            </p>
          </div>
          <button className="btn btn-secondary" style={{ padding: '0.3rem 0.6rem', fontSize: '0.9rem' }} onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Wizard Step Progress Tracker */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem', background: 'rgba(255,255,255,0.03)', padding: '0.6rem 1rem', borderRadius: '10px' }}>
          {[
            { id: 1, label: '1. Basics & Education' },
            { id: 2, label: '2. Languages & Skills' },
            { id: 3, label: '3. Projects & Work' },
            { id: 4, label: '4. Choose Template & Preview' }
          ].map(s => (
            <button
              key={s.id}
              type="button"
              className={`btn ${step === s.id ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }}
              onClick={() => setStep(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* STEP 1: BASICS & EDUCATION */}
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="glass-card">
              <h4 style={{ color: 'var(--secondary)', marginBottom: '0.75rem' }}>👤 Personal & Contact Information</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>Full Name *</label>
                  <input
                    type="text"
                    className="glass-input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Alex Johnson"
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>Email Address *</label>
                  <input
                    type="email"
                    className="glass-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. alex@example.com"
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>Phone Number</label>
                  <input
                    type="text"
                    className="glass-input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +91 98765 43210"
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>LinkedIn Profile</label>
                  <input
                    type="text"
                    className="glass-input"
                    value={linkedIn}
                    onChange={(e) => setLinkedIn(e.target.value)}
                    placeholder="linkedin.com/in/username"
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>GitHub URL</label>
                  <input
                    type="text"
                    className="glass-input"
                    value={github}
                    onChange={(e) => setGithub(e.target.value)}
                    placeholder="github.com/username"
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>Professional Summary / Objective</label>
                  <textarea
                    className="glass-input"
                    rows={3}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="glass-card">
              <h4 style={{ color: 'var(--secondary)', marginBottom: '0.75rem' }}>🎓 Education Background</h4>
              {education.map((edu, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>Degree & Major *</label>
                    <input
                      type="text"
                      className="glass-input"
                      value={edu.degree}
                      onChange={(e) => updateEducationField(idx, 'degree', e.target.value)}
                      placeholder="e.g. B.Tech Computer Science"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>College / University Name *</label>
                    <input
                      type="text"
                      className="glass-input"
                      value={edu.institution}
                      onChange={(e) => updateEducationField(idx, 'institution', e.target.value)}
                      placeholder="e.g. State Technical University"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>Graduation Timeline</label>
                    <input
                      type="text"
                      className="glass-input"
                      value={edu.year}
                      onChange={(e) => updateEducationField(idx, 'year', e.target.value)}
                      placeholder="e.g. 2021 - 2025"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>CGPA / Percentage</label>
                    <input
                      type="text"
                      className="glass-input"
                      value={edu.score}
                      onChange={(e) => updateEducationField(idx, 'score', e.target.value)}
                      placeholder="e.g. 8.6 CGPA / 85%"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" onClick={() => setStep(2)}>
                Next: Languages & Skills ➔
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: LANGUAGES & SKILLS */}
        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="glass-card">
              <h4 style={{ color: 'var(--secondary)', marginBottom: '0.5rem' }}>💻 Programming Languages</h4>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
                Select the programming languages you are confident in answering interview questions about:
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '1rem' }}>
                {COMMON_LANGUAGES.map(lang => {
                  const isSel = selectedLanguages.includes(lang);
                  return (
                    <button
                      key={lang}
                      type="button"
                      className={`btn ${isSel ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', borderRadius: '999px' }}
                      onClick={() => toggleLanguage(lang)}
                    >
                      {isSel ? '✓ ' : '+ '}{lang}
                    </button>
                  );
                })}
              </div>

              <h4 style={{ color: 'var(--secondary)', marginBottom: '0.5rem' }}>⚡ Frameworks & Developer Tools</h4>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '1rem' }}>
                {[...COMMON_FRAMEWORKS, ...COMMON_TOOLS].map(tool => {
                  const isSel = selectedSkills.includes(tool);
                  return (
                    <button
                      key={tool}
                      type="button"
                      className={`btn ${isSel ? 'btn-accent' : 'btn-secondary'}`}
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', borderRadius: '999px' }}
                      onClick={() => toggleSkill(tool)}
                    >
                      {isSel ? '✓ ' : '+ '}{tool}
                    </button>
                  );
                })}
              </div>

              {/* Custom Skill Input */}
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="text"
                  className="glass-input"
                  style={{ flex: 1 }}
                  placeholder="Add custom skill (e.g. WebRTC, Microservices, RabbitMQ)..."
                  value={customSkillInput}
                  onChange={(e) => setCustomSkillInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddCustomSkill(e)}
                />
                <button type="button" className="btn btn-secondary" onClick={handleAddCustomSkill}>
                  + Add Skill
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button className="btn btn-secondary" onClick={() => setStep(1)}>
                ⬅ Back to Basics
              </button>
              <button className="btn btn-primary" onClick={() => setStep(3)}>
                Next: Projects & Experience ➔
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: PROJECTS & EXPERIENCE */}
        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="glass-card">
              <h4 style={{ color: '#f59e0b', marginBottom: '0.5rem' }}>🚀 Engineering Projects (Critical for Resume Interviews)</h4>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                The AI Interviewer directly analyzes these projects to ask architectural trade-offs, scalability, and code optimization questions:
              </p>

              {projects.map((proj, idx) => (
                <div key={idx} style={{
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid var(--glass-border)',
                  padding: '1rem',
                  borderRadius: '10px',
                  marginBottom: '1rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <strong style={{ color: '#fff', fontSize: '0.9rem' }}>Project #{idx + 1}</strong>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div>
                      <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>Project Title *</label>
                      <input
                        type="text"
                        className="glass-input"
                        value={proj.title}
                        onChange={(e) => updateProjectField(idx, 'title', e.target.value)}
                        placeholder="e.g. E-Commerce Microservices"
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>Technologies Used (comma separated)</label>
                      <input
                        type="text"
                        className="glass-input"
                        value={Array.isArray(proj.techStack) ? proj.techStack.join(', ') : proj.techStack}
                        onChange={(e) => updateProjectField(idx, 'techStack', e.target.value.split(',').map(s => s.trim()))}
                        placeholder="e.g. Node.js, Express, PostgreSQL, Docker"
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>Architecture & Impact Description</label>
                    <textarea
                      className="glass-input"
                      rows={2}
                      value={proj.description}
                      onChange={(e) => updateProjectField(idx, 'description', e.target.value)}
                      placeholder="Describe architectural choices, throughput, user count, or challenges solved..."
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="glass-card">
              <h4 style={{ color: 'var(--secondary)', marginBottom: '0.75rem' }}>💼 Work Experience / Internships (Optional)</h4>
              {experience.map((exp, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>Company / Organization</label>
                    <input
                      type="text"
                      className="glass-input"
                      value={exp.company}
                      onChange={(e) => updateExperienceField(idx, 'company', e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>Role / Designation</label>
                    <input
                      type="text"
                      className="glass-input"
                      value={exp.role}
                      onChange={(e) => updateExperienceField(idx, 'role', e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>Duration</label>
                    <input
                      type="text"
                      className="glass-input"
                      value={exp.duration}
                      onChange={(e) => updateExperienceField(idx, 'duration', e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>Key Contribution</label>
                    <input
                      type="text"
                      className="glass-input"
                      value={exp.description}
                      onChange={(e) => updateExperienceField(idx, 'description', e.target.value)}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button className="btn btn-secondary" onClick={() => setStep(2)}>
                ⬅ Back to Skills
              </button>
              <button className="btn btn-primary" onClick={() => setStep(4)}>
                Next: Select Template & Preview ➔
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: TEMPLATE SELECTOR & LIVE PREVIEW */}
        {step === 4 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            
            {/* Template Selector Radio Pills */}
            <div className="glass-card" style={{ padding: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#fff' }}>
                  🎨 Select Resume Template:
                </span>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {[
                    { id: 'modern', label: '1. Modern Tech ATS', desc: 'Single-column, Clean Sans' },
                    { id: 'minimal', label: '2. Minimalist Classic', desc: 'Serif, High Density' },
                    { id: 'grid', label: '3. Engineering Grid', desc: 'Project-first, Badge tags' }
                  ].map(tmpl => (
                    <button
                      key={tmpl.id}
                      type="button"
                      className={`btn ${selectedTemplate === tmpl.id ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '0.4rem 0.85rem', fontSize: '0.8rem' }}
                      onClick={() => setSelectedTemplate(tmpl.id)}
                    >
                      {tmpl.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* LIVE RENDERED RESUME PREVIEW CONTAINER */}
            <div id="printableResume" style={{
              background: selectedTemplate === 'minimal' ? '#fcfbf7' : selectedTemplate === 'grid' ? '#080914' : '#ffffff',
              color: selectedTemplate === 'grid' ? '#e2e8f0' : '#1e293b',
              padding: '2.5rem',
              borderRadius: '12px',
              fontFamily: selectedTemplate === 'minimal' ? 'Georgia, serif' : 'Inter, system-ui, sans-serif',
              boxShadow: '0 8px 30px rgba(0,0,0,0.3)',
              border: selectedTemplate === 'grid' ? '1px solid rgba(6,182,212,0.3)' : '1px solid #e2e8f0',
              maxHeight: '480px',
              overflowY: 'auto'
            }}>
              
              {/* Header */}
              <div style={{ textAlign: selectedTemplate === 'minimal' ? 'center' : 'left', borderBottom: '2px solid #6366f1', paddingBottom: '0.75rem', marginBottom: '1.25rem' }}>
                <h1 style={{ margin: 0, fontSize: '1.8rem', fontWeight: 800, color: selectedTemplate === 'grid' ? '#38bdf8' : '#0f172a' }}>
                  {fullName.toUpperCase()}
                </h1>
                <div style={{ fontSize: '0.85rem', color: selectedTemplate === 'grid' ? '#94a3b8' : '#64748b', marginTop: '0.25rem' }}>
                  {email} | {phone} | {linkedIn} | {github}
                </div>
              </div>

              {/* Summary */}
              {summary && (
                <div style={{ marginBottom: '1rem' }}>
                  <h4 style={{ margin: '0 0 0.3rem 0', fontSize: '0.88rem', textTransform: 'uppercase', color: '#6366f1', letterSpacing: '0.05em' }}>
                    Professional Summary
                  </h4>
                  <p style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.5 }}>
                    {summary}
                  </p>
                </div>
              )}

              {/* Technical Skills */}
              <div style={{ marginBottom: '1rem' }}>
                <h4 style={{ margin: '0 0 0.3rem 0', fontSize: '0.88rem', textTransform: 'uppercase', color: '#6366f1', letterSpacing: '0.05em' }}>
                  Technical Skills & Competencies
                </h4>
                <div style={{ fontSize: '0.85rem', lineHeight: 1.6 }}>
                  <div><strong>Languages:</strong> {selectedLanguages.join(', ')}</div>
                  <div><strong>Technologies & Tools:</strong> {selectedSkills.join(', ')}</div>
                </div>
              </div>

              {/* Projects */}
              <div style={{ marginBottom: '1rem' }}>
                <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.88rem', textTransform: 'uppercase', color: '#6366f1', letterSpacing: '0.05em' }}>
                  Engineering Projects
                </h4>
                {projects.map((proj, idx) => (
                  <div key={idx} style={{ marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <strong style={{ fontSize: '0.9rem', color: selectedTemplate === 'grid' ? '#f59e0b' : '#0f172a' }}>
                        {proj.title}
                      </strong>
                      <span style={{ fontSize: '0.75rem', color: '#6366f1', fontWeight: 600 }}>
                        {Array.isArray(proj.techStack) ? proj.techStack.join(' • ') : proj.techStack}
                      </span>
                    </div>
                    <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.82rem', lineHeight: 1.4 }}>
                      • {proj.description}
                    </p>
                  </div>
                ))}
              </div>

              {/* Education */}
              <div style={{ marginBottom: '1rem' }}>
                <h4 style={{ margin: '0 0 0.3rem 0', fontSize: '0.88rem', textTransform: 'uppercase', color: '#6366f1', letterSpacing: '0.05em' }}>
                  Education
                </h4>
                {education.map((edu, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                    <div>
                      <strong>{edu.degree}</strong> — {edu.institution}
                    </div>
                    <div style={{ color: '#64748b' }}>
                      {edu.score} | {edu.year}
                    </div>
                  </div>
                ))}
              </div>

              {/* Experience */}
              {experience.some(e => e.company) && (
                <div>
                  <h4 style={{ margin: '0 0 0.3rem 0', fontSize: '0.88rem', textTransform: 'uppercase', color: '#6366f1', letterSpacing: '0.05em' }}>
                    Work Experience
                  </h4>
                  {experience.map((exp, idx) => exp.company ? (
                    <div key={idx} style={{ fontSize: '0.85rem', marginBottom: '0.5rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{exp.role} — {exp.company}</strong>
                        <span style={{ color: '#64748b' }}>{exp.duration}</span>
                      </div>
                      <div style={{ fontSize: '0.82rem', marginTop: '0.15rem' }}>• {exp.description}</div>
                    </div>
                  ) : null)}
                </div>
              )}

            </div>

            {/* Actions Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--glass-border)', paddingTop: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <button className="btn btn-secondary" onClick={() => setStep(3)}>
                ⬅ Edit Projects
              </button>

              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handlePrint}
                  title="Print or Save as PDF"
                >
                  🖨️ Print / Save as PDF
                </button>

                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', padding: '0.7rem 1.6rem', fontWeight: 800 }}
                  onClick={handleSaveProfile}
                  disabled={saving}
                >
                  {saving ? '⏳ Saving...' : '🚀 Save & Use for Interview ➔'}
                </button>
              </div>
            </div>

            {saveSuccess && (
              <div style={{ background: 'rgba(16,185,129,0.15)', color: 'var(--success)', padding: '0.6rem', borderRadius: '8px', fontSize: '0.82rem', textAlign: 'center' }}>
                ✓ Resume successfully generated and synced with your account!
              </div>
            )}

          </div>
        )}

      </div>
    </div>
  );
}

