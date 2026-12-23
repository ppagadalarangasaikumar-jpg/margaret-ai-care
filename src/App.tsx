import { useCallback, useEffect, useState } from 'react';
import type { HealthStatus, SessionState } from './types.ts';
import { TopBar, type AppView } from './components/TopBar.tsx';
import { PracticeView } from './components/PracticeView.tsx';
import { FeedbackView } from './components/FeedbackView.tsx';
import { DesignNoteView } from './components/DesignNoteView.tsx';
import { stopSpeaking } from './lib/speech.ts';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('practice');
  const [session, setSession] = useState<SessionState | null>(null);
  const [apiKeyConfigured, setApiKeyConfigured] = useState<boolean | null>(null);
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isGeneratingFeedback, setIsGeneratingFeedback] = useState(false);
  const [practiceError, setPracticeError] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const createSession = useCallback(async () => {
    stopSpeaking();
    setIsCreatingSession(true);
    setPracticeError(null);
    setFeedbackError(null);
    try {
      const response = await fetch('/api/sessions', { method: 'POST' });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not start a new session.');
      }
      setSession(data as SessionState);
    } catch (err) {
      setPracticeError(
        err instanceof Error ? err.message : 'Unable to start a session right now.'
      );
    } finally {
      setIsCreatingSession(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        const healthRes = await fetch('/api/health');
        if (healthRes.ok) {
          const health = (await healthRes.json()) as HealthStatus;
          setApiKeyConfigured(health.apiKeyConfigured);
        }
      } catch {
        setApiKeyConfigured(null);
      }
      await createSession();
    };
    void init();
  }, [createSession]);

  const handleNewSession = async () => {
    setActiveView('practice');
    await createSession();
  };

  const handleSendMessage = async (text: string): Promise<string | null> => {
    if (!session) return 'Session is not ready yet.';
    setIsSending(true);
    setPracticeError(null);
    try {
      const response = await fetch(`/api/sessions/${session.id}/turn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      });
      const data = (await response.json()) as { session?: SessionState; error?: string };
      if (data.session) {
        setSession(data.session);
      }
      if (!response.ok) {
        const msg = data.error || 'Could not send your message.';
        setPracticeError(msg);
        return msg;
      }
      return null;
    } catch {
      const msg = 'Network error while sending your message. Please try again.';
      setPracticeError(msg);
      return msg;
    } finally {
      setIsSending(false);
    }
  };

  const handleGenerateFeedback = async () => {
    if (!session) return;
    setIsGeneratingFeedback(true);
    setFeedbackError(null);
    try {
      const response = await fetch(`/api/sessions/${session.id}/feedback`, {
        method: 'POST',
      });
      const data = (await response.json()) as { session?: SessionState; error?: string };
      if (data.session) {
        setSession(data.session);
      }
      if (!response.ok) {
        setFeedbackError(data.error || 'Could not generate feedback right now.');
      }
    } catch {
      setFeedbackError('Network error while generating feedback. Please try again.');
    } finally {
      setIsGeneratingFeedback(false);
    }
  };

  const handleOpenFeedback = () => {
    setActiveView('feedback');
    const traineeCount = session?.messages.filter((m) => m.role === 'trainee').length ?? 0;
    if (session && traineeCount > 0 && !session.feedback && !isGeneratingFeedback) {
      void handleGenerateFeedback();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8F7] text-[#1C2422]">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onNewSession={() => void handleNewSession()}
        isCreatingSession={isCreatingSession}
      />

      <div className="flex-1">
        {activeView === 'practice' && (
          <PracticeView
            session={session}
            apiKeyConfigured={apiKeyConfigured}
            isSending={isSending}
            isCreatingSession={isCreatingSession}
            errorMessage={practiceError}
            onDismissError={() => setPracticeError(null)}
            onSendMessage={handleSendMessage}
            onOpenFeedback={handleOpenFeedback}
            onNewSession={() => void handleNewSession()}
          />
        )}

        {activeView === 'feedback' && (
          <FeedbackView
            session={session}
            isGenerating={isGeneratingFeedback}
            errorMessage={feedbackError}
            onGenerateFeedback={handleGenerateFeedback}
            onReturnToPractice={() => setActiveView('practice')}
            onNewSession={() => void handleNewSession()}
          />
        )}

        {activeView === 'design-note' && <DesignNoteView />}
      </div>

      <footer className="border-t border-[#DCE2E0] mt-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#52605C]">
          <span>
            Margaret · Care communication training simulator · In-memory sessions lost on restart
          </span>
          <span>
            AI judgements are not formal assessment · Do not enter real personal information
          </span>
        </div>
      </footer>
    </div>
  );
}
