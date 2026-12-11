import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  CalendarCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageCircle,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/authContext.tsx';
import type { ClinicSettings } from '../lib/types.ts';

interface CheckedScheduleData {
  doctorId: number;
  doctorName: string;
  date: string;
  availableSlots: string[];
  reason: string;
}

interface BookedResultData {
  appointment: {
    bookingCode: string;
    doctorName: string;
    serviceName: string;
    appointmentDate: string;
    timeSlot: string;
    status: string;
    patientName: string;
  };
  doctorWhatsappUrl: string;
  doctorWhatsappDelivery: {
    channel: string;
    deliveryStatus: 'delivered' | 'not_configured' | 'failed';
    detail: string;
  };
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  checkedSchedule?: CheckedScheduleData | null;
  bookedResult?: BookedResultData | null;
  isError?: boolean;
}

interface AiBookingAssistantProps {
  open: boolean;
  onClose: () => void;
  onOpen: () => void;
  settings: ClinicSettings | null;
  onBooked?: () => void;
  onNavigate: (path: string) => void;
}

const STARTER_PROMPTS = [
  "Check Dr. Narayan's open slots tomorrow",
  'Book Teeth Cleaning & notify doctor on WhatsApp',
  'I have a severe toothache — what service & slots are open?',
  'Check clinic timings and fees in Srikot',
];

export const AiBookingAssistant: React.FC<AiBookingAssistantProps> = ({
  open,
  onClose,
  onOpen,
  settings,
  onBooked,
  onNavigate,
}) => {
  const { user, apiFetch } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: `Namaste! I am the automated AI booking concierge for ${
        settings?.clinicName || 'Narayan Dental Care'
      } (${settings?.address || 'Srikot, Srinagar, Garhwal'}). I can check Dr. Narayan's live schedule, reserve your slot without double booking, and prepare your direct WhatsApp booking alert to the doctor.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const apiMessages = nextHistory
        .filter((m) => m.id !== 'welcome' && !m.isError)
        .map((m) => ({ role: m.role, text: m.text }));

      const data = await apiFetch<{
        reply: string;
        actionData?: {
          checkedSchedule?: CheckedScheduleData | null;
          bookedResult?: BookedResultData | null;
        };
      }>('/api/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({ messages: apiMessages }),
      });

      const botMsg: ChatMessage = {
        id: `m_${Date.now()}`,
        role: 'model',
        text: data.reply,
        checkedSchedule: data.actionData?.checkedSchedule ?? null,
        bookedResult: data.actionData?.bookedResult ?? null,
      };
      setMessages((prev) => [...prev, botMsg]);

      if (data.actionData?.bookedResult) {
        onBooked?.();
      }
    } catch (err: unknown) {
      const errText =
        err instanceof Error
          ? err.message
          : 'Unable to reach AI booking automation right now.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'model',
          text: errText,
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <>
      {/* Floating AI Automation Launcher */}
      {!open && (
        <button
          type="button"
          onClick={onOpen}
          aria-label="Open AI Booking & WhatsApp Automation"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-gradient-to-r from-[#0F4C81] to-teal-700 text-white shadow-xl shadow-sky-950/20 hover:shadow-2xl hover:scale-[1.02] transition-all cursor-pointer border border-white/20"
        >
          <Sparkles className="w-4 h-4 text-teal-200" />
          <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
            AI Instant Booking
          </span>
        </button>
      )}

      {/* Slide-over AI Automation Drawer */}
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-label="AI Appointment & WhatsApp Automation"
            className="w-full max-w-md bg-[#FAF9F6] h-full shadow-2xl border-l border-slate-200 flex flex-col animate-fade-in"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-[#0F4C81] to-teal-800 text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
                  <Bot className="w-5 h-5 text-teal-200" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold leading-tight">
                    AI Schedule &amp; WhatsApp Booking
                  </h2>
                  <p className="text-[11px] text-teal-100/90">
                    {user ? `Signed in as ${user.fullName}` : 'Live doctor slots · Direct WhatsApp handoff'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close AI assistant"
                className="p-2 rounded-lg hover:bg-white/15 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  } space-y-2`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#0F4C81] text-white rounded-br-sm'
                        : msg.isError
                        ? 'bg-rose-50 border border-rose-200 text-rose-900 rounded-bl-sm'
                        : 'bg-white border border-slate-200/90 text-slate-800 shadow-xs rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {/* Interactive Live Slots from Schedule Check */}
                  {msg.checkedSchedule && msg.checkedSchedule.availableSlots.length > 0 && (
                    <div className="w-full max-w-[92%] rounded-2xl bg-white border border-teal-200 p-3.5 space-y-2.5 shadow-xs">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-teal-700" />
                          {msg.checkedSchedule.doctorName} · {msg.checkedSchedule.date}
                        </span>
                        <span className="text-teal-800 font-medium tabular-nums">
                          {msg.checkedSchedule.availableSlots.length} open
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {msg.checkedSchedule.availableSlots.slice(0, 12).map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            disabled={sending}
                            onClick={() =>
                              void sendMessage(
                                `Please book the ${slot} slot on ${msg.checkedSchedule?.date}.`
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-teal-200 bg-teal-50/70 hover:bg-teal-700 hover:text-white text-teal-900 text-xs font-medium tabular-nums transition-colors cursor-pointer"
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Confirmed Booking + Direct Doctor WhatsApp Automation Card */}
                  {msg.bookedResult && (
                    <div className="w-full max-w-[94%] rounded-2xl bg-gradient-to-br from-teal-50 to-sky-50 border border-teal-300 p-4 space-y-3 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 text-teal-900 font-semibold text-sm">
                          <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                          <span>Booking Reserved</span>
                        </div>
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-white border border-teal-200 text-[#0F4C81]">
                          {msg.bookedResult.appointment.bookingCode}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 tabular-nums">
                        <div>
                          <span className="text-slate-500 block">Doctor</span>
                          <span className="font-semibold text-slate-900">
                            {msg.bookedResult.appointment.doctorName}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Date &amp; Slot</span>
                          <span className="font-semibold text-slate-900">
                            {msg.bookedResult.appointment.appointmentDate} ·{' '}
                            {msg.bookedResult.appointment.timeSlot}
                          </span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-slate-500 block">Treatment</span>
                          <span className="font-semibold text-slate-900">
                            {msg.bookedResult.appointment.serviceName}
                          </span>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        {msg.bookedResult.doctorWhatsappDelivery.detail}
                      </p>

                      <div className="flex flex-col gap-2 pt-1">
                        <a
                          href={msg.bookedResult.doctorWhatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                          Send Booking to Dr. Narayan on WhatsApp
                          <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onNavigate('/portal');
                          }}
                          className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                        >
                          <CalendarCheck className="w-3.5 h-3.5 text-[#0F4C81]" />
                          View in Patient Portal
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-slate-500 px-2">
                  <span className="w-2 h-2 rounded-full bg-teal-600 animate-pulse" />
                  <span>Checking live clinic schedule…</span>
                </div>
              )}

              {messages.length === 1 && !sending && (
                <div className="pt-2 space-y-2">
                  <p className="text-[11px] font-medium text-slate-500 px-1">
                    Try an automated request:
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="text-left text-xs px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-teal-400 hover:bg-sky-50/50 text-slate-700 transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSubmit}
              className="border-t border-slate-200 bg-white p-3 flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask schedule, service, or book a slot..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="p-2.5 rounded-xl bg-[#0F4C81] text-white hover:bg-[#0B3A63] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
