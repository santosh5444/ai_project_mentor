import { useEffect, useRef, useState } from 'react';
import { Send, GraduationCap, MessageSquare, RotateCcw, Award } from 'lucide-react';
import { apiRequest } from '../api';
import MarkdownView from '../components/MarkdownView';

export default function StudentMentorVivaPage({ project }) {
  const [activeTab, setActiveTab] = useState('chat');

  // Chat state
  const [messages, setMessages] = useState([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [sendingChat, setSendingChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatError, setChatError] = useState('');
  const chatEndRef = useRef(null);

  // Viva simulator state
  const [vivaQIdx, setVivaQIdx] = useState(0);
  const [vivaActiveQ, setVivaActiveQ] = useState('');
  const [vivaAnswer, setVivaAnswer] = useState('');
  const [vivaLogs, setVivaLogs] = useState([]);
  const [vivaLoading, setVivaLoading] = useState(false);
  const [vivaError, setVivaError] = useState('');

  useEffect(() => {
    if (!project?.id) return;
    let mounted = true;
    setLoadingChat(true);
    setVivaQIdx(0);
    setVivaActiveQ('');
    setVivaLogs([]);
    setVivaAnswer('');

    apiRequest(`/api/projects/${project.id}/chat`)
      .then((data) => {
        if (mounted) setMessages(data.messages || []);
      })
      .catch(() => {
        if (mounted) setMessages([]);
      })
      .finally(() => {
        if (mounted) setLoadingChat(false);
      });

    return () => {
      mounted = false;
    };
  }, [project?.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sendingChat]);

  if (!project) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Please select or create a project first.
      </div>
    );
  }

  const sendMessage = async (text) => {
    const clean = text.trim();
    if (!clean || sendingChat) return;
    setChatError('');
    setSendingChat(true);
    setChatInput('');

    const optimistic = { id: `tmp-${Date.now()}`, role: 'user', content: clean };
    setMessages((prev) => [...prev, optimistic]);

    try {
      const data = await apiRequest(`/api/projects/${project.id}/chat`, {
        method: 'POST',
        body: { message: clean },
      });
      setMessages(data.messages || []);
    } catch (err) {
      setChatError(err.message || 'Failed to get AI Mentor response.');
    } finally {
      setSendingChat(false);
    }
  };

  const handleStartViva = async () => {
    setVivaError('');
    setVivaLoading(true);
    try {
      const data = await apiRequest(`/api/projects/${project.id}/viva`, {
        method: 'POST',
        body: { current_q_index: 0, user_answer: '' },
      });
      setVivaQIdx(0);
      setVivaLogs([]);
      setVivaActiveQ(data.next_question || '');
      setVivaAnswer('');
    } catch (err) {
      setVivaError(err.message || 'Failed to start Viva simulator.');
    } finally {
      setVivaLoading(false);
    }
  };

  const handleSubmitVivaAnswer = async (e) => {
    e.preventDefault();
    if (!vivaAnswer.trim() || vivaLoading) return;
    setVivaError('');
    setVivaLoading(true);
    try {
      const data = await apiRequest(`/api/projects/${project.id}/viva`, {
        method: 'POST',
        body: { current_q_index: vivaQIdx, user_answer: vivaAnswer.trim() },
      });
      const entry = {
        q_num: vivaQIdx + 1,
        question: vivaActiveQ,
        answer: vivaAnswer.trim(),
        score: data.score ?? 7,
        evaluation: data.evaluation || '',
      };
      setVivaLogs((prev) => [...prev, entry]);
      setVivaQIdx((prev) => prev + 1);
      setVivaActiveQ(data.next_question || '');
      setVivaAnswer('');
    } catch (err) {
      setVivaError(err.message || 'Failed to submit defense answer.');
    } finally {
      setVivaLoading(false);
    }
  };

  const avgVivaScore =
    vivaLogs.length > 0 ? vivaLogs.reduce((acc, item) => acc + item.score, 0) / vivaLogs.length : 0;

  const finalGrade =
    avgVivaScore >= 9
      ? 'A+ (Outstanding)'
      : avgVivaScore >= 7.5
      ? 'A (Very Good)'
      : avgVivaScore >= 6
      ? 'B (Satisfactory)'
      : 'Needs Revision';

  const quickPrompts = [
    {
      label: 'Explain a Concept',
      text: 'Explain how REST APIs, authentication tokens, and databases work together in simple terms with an example.',
    },
    {
      label: 'Debug Code / Error',
      text: 'Help me understand and fix a bug step by step — what info should I share with you?',
    },
    {
      label: 'Project Ideas & Help',
      text: `Suggest practical features or clean improvements I can build for "${project.title}".`,
    },
    {
      label: 'Viva / Interview Prep',
      text: 'Give me clear, confident sample answers for common technical questions about my project.',
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">AI Chat &amp; Viva Prep</h1>
        <p className="text-sm text-slate-500 mt-1">
          {project.title} • Phase {project.current_phase}/8 • {Math.round(Number(project.progress_percent || 0))}% complete
        </p>
      </div>

      {/* Segmented Control */}
      <div className="inline-flex bg-slate-200/70 p-1 rounded-xl gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
            activeTab === 'chat' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <MessageSquare className="w-4 h-4" /> AI Chat
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('viva')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
            activeTab === 'viva' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <GraduationCap className="w-4 h-4" /> Mock Viva Simulator
        </button>
      </div>

      {activeTab === 'chat' ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">AI Assistant Chat</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ask anything — normal study doubts, coding &amp; debugging help, concepts, or questions about your project.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {quickPrompts.map((qp) => (
              <button
                key={qp.label}
                type="button"
                disabled={sendingChat}
                onClick={() => sendMessage(qp.text)}
                className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition cursor-pointer text-left disabled:opacity-60"
              >
                {qp.label}
              </button>
            ))}
          </div>

          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1 py-3 border-y border-slate-100">
            {loadingChat ? (
              <div className="text-xs text-slate-500 py-4 text-center">Loading conversation history...</div>
            ) : messages.length === 0 ? (
              <div className="text-xs text-slate-500 py-8 text-center">
                Ask a question below or pick a quick starter prompt above.
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                      m.role === 'user'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-50 border border-slate-200 text-slate-800'
                    }`}
                  >
                    {m.role === 'user' ? (
                      <div className="whitespace-pre-wrap">{m.content}</div>
                    ) : (
                      <MarkdownView content={m.content} />
                    )}
                  </div>
                </div>
              ))
            )}
            {sendingChat && (
              <div className="text-xs text-slate-500 font-medium animate-pulse">AI Assistant is replying...</div>
            )}
            <div ref={chatEndRef} />
          </div>

          {chatError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {chatError}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(chatInput);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask anything — coding, study doubts, debugging, or your project..."
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              disabled={sendingChat || !chatInput.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm px-4 py-2.5 disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-4 h-4" /> Send
            </button>
          </form>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                External Examiner Viva Simulation
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                5-question oral defense rehearsal with structured grading (1–10) and readiness certificate.
              </p>
            </div>
            <button
              type="button"
              disabled={vivaLoading}
              onClick={handleStartViva}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 shadow-xs cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {vivaLoading && !vivaActiveQ ? 'Preparing Question 1...' : 'Start / Reset Viva'}
            </button>
          </div>

          {/* 5-Question Progress Stepper */}
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((num) => {
              const done = vivaLogs.length >= num;
              const current = vivaActiveQ && vivaQIdx + 1 === num;
              return (
                <div
                  key={num}
                  className={`h-2 rounded-full transition ${
                    done ? 'bg-emerald-500' : current ? 'bg-blue-600' : 'bg-slate-200'
                  }`}
                />
              );
            })}
          </div>

          {vivaLogs.length > 0 && (
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
              <span>
                Average Score: <strong className="text-slate-900 tabular-nums">{avgVivaScore.toFixed(1)} / 10</strong>
              </span>
              <span>
                Completed: <strong className="text-slate-900 tabular-nums">{vivaLogs.length} / 5</strong>
              </span>
            </div>
          )}

          {vivaError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {vivaError}
            </div>
          )}

          {vivaActiveQ && vivaQIdx < 5 ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 border-l-4 border-l-slate-900 bg-slate-50 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Question {vivaQIdx + 1} of 5 • External Examiner
                </div>
                <div className="text-base font-semibold text-slate-900 mt-1.5 leading-snug">{vivaActiveQ}</div>
              </div>

              <form onSubmit={handleSubmitVivaAnswer} className="space-y-3">
                <textarea
                  rows={4}
                  required
                  value={vivaAnswer}
                  onChange={(e) => setVivaAnswer(e.target.value)}
                  placeholder="Explain your architecture choices, trade-offs, edge cases, and implementation details..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600"
                />
                <button
                  type="submit"
                  disabled={vivaLoading}
                  className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold px-5 py-2.5 disabled:opacity-60 cursor-pointer"
                >
                  {vivaLoading ? 'Examiner Evaluating...' : 'Submit Defense Response'}
                </button>
              </form>
            </div>
          ) : vivaQIdx >= 5 && vivaLogs.length > 0 ? (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-6 text-center space-y-2">
              <Award className="w-10 h-10 text-emerald-600 mx-auto" />
              <div className="text-base font-extrabold text-emerald-950 uppercase tracking-wider">
                Mock Viva Voce Readiness Certificate
              </div>
              <p className="text-xs text-emerald-800">
                Defense completed across all 5 core university evaluation areas.
              </p>
              <div className="text-4xl font-extrabold text-emerald-700 tabular-nums pt-1">
                {avgVivaScore.toFixed(1)} / 10
              </div>
              <div className="text-sm font-bold text-emerald-900">Estimated Standing: {finalGrade}</div>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-600">
              Click <strong>Start / Reset Viva</strong> above to begin your 5-question oral defense simulation.
            </div>
          )}

          {vivaLogs.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Examiner Evaluation Breakdown
              </h3>
              {[...vivaLogs].reverse().map((item) => (
                <div key={item.q_num} className="rounded-xl border border-slate-200 p-4 space-y-2 bg-slate-50/50">
                  <div className="text-xs font-bold text-slate-900">
                    Question {item.q_num} — Score: {item.score}/10
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>Question:</strong> {item.question}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Your Answer:</strong> {item.answer}
                  </div>
                  <div className="pt-2 border-t border-slate-200">
                    <MarkdownView content={item.evaluation} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
