import React, {useRef, useState} from 'react';
import {AlertCircle, CheckCircle2, Mail, Send} from 'lucide-react';
import {Breadcrumbs} from '../components/Breadcrumbs';

export const ContactPage: React.FC = () => {
  const formLoadedAtRef = useRef<number>(Date.now());
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          name,
          email,
          subject,
          message,
          website,
          formLoadedAt: formLoadedAtRef.current,
        }),
      });
      const data = (await res.json()) as {ticketId?: string; error?: string};
      if (!res.ok) {
        setError(data.error || 'Could not send message.');
      } else {
        setTicketId(data.ticketId || 'RECEIVED');
        setName('');
        setEmail('');
        setSubject('');
        setMessage('');
      }
    } catch {
      setError('Network error while contacting server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: 'Home', to: '/'}, {label: 'Contact'}]} />

      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-[#06B6D4]">
          <Mail className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            Contact DROPX
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#94A3B8]">
            Questions, feedback, or responsible security disclosures.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800/90 dark:bg-[#101A2B]">
        {ticketId ? (
          <div className="space-y-3 py-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-[#F8FAFC]">
              Message Received
            </h2>
            <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
              Reference ID: <span className="font-mono font-semibold">{ticketId}</span>. Thank you for reaching out.
            </p>
            <button
              type="button"
              onClick={() => setTicketId(null)}
              className="mt-2 inline-flex min-h-[42px] items-center rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:border-cyan-500/50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Send Another Message
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {/* Spam honeypot field hidden from human users */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="website">Website</label>
              <input
                id="website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                  Your Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  maxLength={120}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-subject" className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                Subject
              </label>
              <input
                id="contact-subject"
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. TURN configuration question or security disclosure"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
              />
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                Message
              </label>
              <textarea
                id="contact-message"
                required
                minLength={10}
                maxLength={2500}
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Never include sharing passwords or private transfer keys."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
              />
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-cyan-600 px-6 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? 'Sending...' : 'Send Message'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
