import React, {useEffect} from 'react';
import {useLocation} from 'react-router-dom';
import {Link, useParams} from 'react-router-dom';
import {ArrowLeft} from 'lucide-react';
import {ReceivePanel} from '../components/ReceivePanel';
import {SendPanel} from '../components/SendPanel';
import {TransferMonitor} from '../components/TransferMonitor';
import {useTransfer} from '../context/TransferContext';

export const SessionPage: React.FC = () => {
  const {id} = useParams<{id: string}>();
  const location = useLocation();
  const requestedMode = new URLSearchParams(location.search).get('mode') === 'local' ? 'local' : 'long-distance';
  const {senderSession, receiverState, joinSession} = useTransfer();

  const normalizedId = (id || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const isSenderHost = Boolean(senderSession && senderSession.sessionId === normalizedId);

  useEffect(() => {
    if (!normalizedId || isSenderHost) return;
    if (!receiverState || receiverState.sessionId !== normalizedId) {
      joinSession(normalizedId, undefined, requestedMode);
    }
  }, [normalizedId, isSenderHost, receiverState, joinSession, requestedMode]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-600 hover:underline dark:text-[#06B6D4]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Dashboard</span>
          </Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-[#F8FAFC]">
            Active Session · <span className="font-mono">{normalizedId || 'Unknown'}</span>
          </h1>
        </div>
      </div>

      {isSenderHost ? <SendPanel /> : <ReceivePanel />}
      <TransferMonitor />
    </div>
  );
};
