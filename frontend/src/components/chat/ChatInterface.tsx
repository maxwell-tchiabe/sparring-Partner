'use client';
import { useTimer } from '@/app/hooks/hook';
import { Button } from '@/components/common/Button';
import { useApp } from '@/contexts/AppContext';
import { useNotification } from '@/contexts/NotificationContext';
import { MAX_CHAT_ATTACHMENT_BYTES, MAX_CHAT_INPUT_CHARACTERS } from '@/lib/guardrails';
import { MessageContent } from '@/types';
import { Mic, PaperclipIcon, Send, StopCircle, X, BrainCircuit } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { MessageList } from './MessageList';
import Link from 'next/link';

export function ChatInterface() {
  const {
    messages,
    showUpgrade,
    addMessage,
    isLoading,
    sessionId,
    startNewSession,
  } = useApp();
  const { showNotification } = useNotification();
  const [inputValue, setInputValue] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [attachments, setAttachments] = useState<
    { file: File; preview: string; type: 'image' | 'audio'; mimeType?: string }[]
  >([]);
  const shouldAttachRef = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);
  const { duration: recordingDuration, reset: resetTimer } = useTimer(isRecording);
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [waveformData, setWaveformData] = useState<Uint8Array | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [volume, setVolume] = useState(0);
  const waveformRef = useRef<HTMLCanvasElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const animationRef = useRef<number | null>(null);

  const initAudioAnalyzer = async (stream: MediaStream) => {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const analyzer = audioCtx.createAnalyser();
    analyzer.fftSize = 256;
    const source = audioCtx.createMediaStreamSource(stream);
    source.connect(analyzer);
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    setAudioContext(audioCtx);
    setAnalyser(analyzer);
    
    // Add volume analysis
    const dataArray = new Uint8Array(analyzer.frequencyBinCount);
    const updateVolume = () => {
      // Check if we are still analyzing (if analyser is still the same)
      if (analyzer.context.state === 'closed') return;
      
      analyzer.getByteFrequencyData(dataArray);
      let values = 0;
      for (let i = 0; i < dataArray.length; i++) {
        values += dataArray[i];
      }
      const average = values / dataArray.length;
      setVolume(average);
      requestAnimationFrame(updateVolume);
    };
    updateVolume();
    visualizeWaveform();
  };

  const visualizeWaveform = () => {
    if (!analyser || !waveformRef.current) return;
    const canvas = waveformRef.current;
    const canvasCtx = canvas.getContext('2d');
    if (!canvasCtx) return;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);
      analyser.getByteTimeDomainData(dataArray);
      setWaveformData(dataArray);
      // Dark waveform style
      canvasCtx.fillStyle = 'rgba(15, 17, 26, 0)';
      canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
      canvasCtx.lineWidth = 2;
      canvasCtx.strokeStyle = 'rgba(6, 182, 212, 0.8)';
      canvasCtx.beginPath();
      const sliceWidth = (canvas.width * 1.0) / bufferLength;
      let x = 0;
      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = (v * canvas.height) / 2;
        if (i === 0) canvasCtx.moveTo(x, y);
        else canvasCtx.lineTo(x, y);
        x += sliceWidth;
      }
      canvasCtx.lineTo(canvas.width, canvas.height / 2);
      canvasCtx.stroke();
    };
    draw();
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Detect the actual MIME type the browser supports for MediaRecorder
  const getSupportedMimeType = (): string => {
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/ogg',
      'audio/mp4',
    ];
    for (const type of candidates) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }
    return '';
  };

  const toggleRecording = async () => {
    if (!isRecording) {
      if (attachments.length > 0) {
        showNotification('error', 'Remove the current attachment before recording audio.');
        return;
      }
      try {
        resetTimer();
        setAudioChunks([]);
        setAudioPreviewUrl(null);
        shouldAttachRef.current = true;
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Log track status
        stream.getAudioTracks().forEach(track => {
          console.log(`[Microphone] Track: "${track.label}" State: ${track.readyState} Muted: ${track.muted}`);
          track.onmute = () => console.warn(`[Microphone] Track muted: ${track.label}`);
          track.onunmute = () => console.log(`[Microphone] Track unmuted: ${track.label}`);
        });
        // Detect real browser MIME type (not 'audio/wav' which is never natively recorded)
        const mimeType = getSupportedMimeType();
        const recorderOptions = mimeType ? { mimeType } : {};
        const recorder = new MediaRecorder(stream, recorderOptions);
        const actualMime = recorder.mimeType || mimeType || 'audio/webm';
        // Derive a sensible file extension
        const ext = actualMime.includes('ogg') ? 'ogg' : actualMime.includes('mp4') ? 'mp4' : 'webm';
        console.log(`[MediaRecorder] Initializing with mimeType: ${actualMime}`);
        let recordingChunks: Blob[] = [];
        await initAudioAnalyzer(stream);
        recorder.ondataavailable = (e) => { 
          if (e.data.size > 0) {
            recordingChunks.push(e.data); 
            console.log(`[MediaRecorder] Chunk received: ${e.data.size} bytes. Total chunks: ${recordingChunks.length}`);
          } 
        };
        recorder.onstop = () => {
          console.log(`[MediaRecorder] Stopped. Total chunks collected: ${recordingChunks.length}`);
          if (shouldAttachRef.current && recordingChunks.length > 0) {
            const audioBlob = new Blob(recordingChunks, { type: actualMime });
            const audioUrl = URL.createObjectURL(audioBlob);
            console.log(`[MediaRecorder] Blob created. Size: ${audioBlob.size} bytes. URL: ${audioUrl}`);
              setAttachments(() => [{
                file: new File([audioBlob], `recording.${ext}`, { type: actualMime }),
                preview: audioUrl,
                type: 'audio',
                mimeType: actualMime,
              }]);
          } else {
            console.warn(`[MediaRecorder] No recording to attach. shouldAttach: ${shouldAttachRef.current}, chunks: ${recordingChunks.length}`);
          }
          if (audioContext && audioContext.state !== 'closed') audioContext.close().catch(console.error);
          setAudioContext(null);
          setAnalyser(null);
          setWaveformData(null);
          stream.getTracks().forEach((track) => track.stop());
          shouldAttachRef.current = false;
        };
        // Request data every 250ms so we always have chunks even for short recordings
        recorder.start(250);
        setMediaRecorder(recorder);
        setIsRecording(true);
      } catch (error) {
        console.error('Error accessing microphone:', error);
        alert('Could not access microphone. Please check permissions.');
      }
    } else {
      if (mediaRecorder) { setIsRecording(false); mediaRecorder.stop(); }
    }
  };

  const cancelRecording = () => {
    shouldAttachRef.current = false;
    if (mediaRecorder && mediaRecorder.stream) {
      mediaRecorder.stream.getTracks().forEach((track) => track.stop());
      mediaRecorder.stop();
    }
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (animationRef.current) { cancelAnimationFrame(animationRef.current); animationRef.current = null; }
    if (audioContext && audioContext.state !== 'closed') audioContext.close().catch(console.error);
    setIsRecording(false);
    setMediaRecorder(null);
    setWaveformData(null);
    setAudioContext(null);
    setAnalyser(null);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (animationRef.current) { cancelAnimationFrame(animationRef.current); animationRef.current = null; }
      if (audioContext && audioContext.state !== 'closed') audioContext.close().catch(console.error);
    };
  }, [audioContext]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
    },
    maxFiles: 1,
    maxSize: MAX_CHAT_ATTACHMENT_BYTES,
    onDropRejected: (rejections) => {
      const error = rejections[0]?.errors[0];
      showNotification(
        'error',
        error?.code === 'file-too-large'
          ? 'Attachments must be 10 MiB or smaller.'
          : error?.code === 'too-many-files'
            ? 'Attach one image at a time.'
            : 'Only JPEG, PNG, or WebP images are supported.'
      );
    },
    onDrop: (acceptedFiles) => {
      if (attachments.length > 0) {
        showNotification('error', 'Remove the current attachment before adding another.');
        return;
      }
      const newAttachments = acceptedFiles.map((file) => {
        const type = 'image' as const;
        return { file, preview: URL.createObjectURL(file), type };
      });
      setAttachments(newAttachments);
    },
  });

  const handleSendMessage = async () => {
    if ((!inputValue.trim() && attachments.length === 0) || isLoading) return;
    let currentSessionId = sessionId;
    if (!currentSessionId) {
      try {
        currentSessionId = await startNewSession();
        if (!currentSessionId) return;
      } catch (error) { console.error('Error creating new session:', error); return; }
    }

    let content: MessageContent;
    if (attachments.length > 0) {
      const attachment = attachments[0];
      if (attachment.type === 'image') {
        content = { type: 'image', imageFile: attachment.file, text: inputValue || 'Uploaded image' };
      } else {
        content = { type: 'audio', audioFile: attachment.file, text: inputValue || '' };
      }
    } else {
      content = { type: 'conversation', text: inputValue };
    }

    addMessage({ sender: 'user', content, sessionId: currentSessionId });
    setInputValue('');
    attachments.forEach(attachment => {
      if (attachment.preview && !attachment.preview.startsWith('data:')) {
        URL.revokeObjectURL(attachment.preview);
      }
    });
    setAttachments([]);
    if (inputRef.current) inputRef.current.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => {
      const newAttachments = [...prev];
      if (newAttachments[index].preview) URL.revokeObjectURL(newAttachments[index].preview);
      newAttachments.splice(index, 1);
      return newAttachments;
    });
  };

  return (
    <div className="flex h-full flex-col bg-transparent">
      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-transparent">
        <MessageList messages={messages} isLoading={isLoading} />
        <div ref={messagesEndRef} />
      </div>

      {/* Attachment preview */}
      {attachments.length > 0 && (
        <div className="border-t border-slate-200 bg-white px-4 py-2">
          <div className="flex flex-wrap gap-2">
            {attachments.map((attachment, index) => (
              <div key={index} className="relative">
                {attachment.type === 'image' ? (
                  <div className="relative h-20 w-20 rounded-xl overflow-hidden border border-slate-200">
                    <img src={attachment.preview} alt="Preview" className="h-full w-full object-cover" />
                  </div>
                ) : attachment.type === 'audio' ? (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-3 bg-white border border-slate-200 rounded-xl min-w-[240px] sm:min-w-[320px] shadow-sm animate-in zoom-in-95 duration-200">
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <div className="flex-shrink-0 bg-indigo-50 border border-indigo-200 p-2 rounded-lg relative">
                        <Mic className="h-4 w-4 text-indigo-700" />
                        <div className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-indigo-600 animate-pulse"></div>
                      </div>
                      <span className="text-xs md:text-sm font-medium text-slate-700 truncate">Recording ({formatTime(recordingDuration)})</span>
                    </div>
                    <div className="w-full sm:flex-1">
                      <audio 
                        controls 
                        className="h-8 w-full opacity-90 transition-opacity hover:opacity-100"
                        onError={(e) => {
                          const target = e.target as HTMLAudioElement;
                          console.error(`[AudioPreview] Error code: ${target.error?.code}. Message: ${target.error?.message}`);
                        }}
                        onPlay={() => console.log(`[AudioPreview] Playing preview: ${attachment.preview}`)}
                      >
                        <source src={attachment.preview} type={attachment.mimeType || 'audio/webm'} />
                      </audio>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-20 w-20 bg-slate-100 border border-slate-200 rounded-xl">
                    <span className="text-xs text-slate-600 font-mono">PDF</span>
                  </div>
                )}
                <button
                  className="absolute -top-2 -right-2 h-6 w-6 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-600 hover:text-slate-950 hover:bg-slate-100 cursor-pointer transition-colors"
                  onClick={() => removeAttachment(index)}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Input area */}
      <div className="border-t border-slate-200 bg-white p-4">
        <div
          className={`border ${isDragActive ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200 hover:border-slate-300'
            } bg-slate-50 rounded-2xl p-3 transition-all duration-200`}
        >
          {/* Recording indicator */}
          {isRecording && (
            <div className="flex items-center justify-between bg-red-500/10 border border-red-500/20 p-3 rounded-xl mb-3">
              <div className="flex items-center">
                <div className="h-2.5 w-2.5 bg-red-400 rounded-full animate-pulse mr-2"></div>
                <span className="text-sm font-medium text-red-800 font-mono">
                  {formatTime(recordingDuration)}
                </span>
              </div>
              <canvas
                ref={waveformRef}
                width="200"
                height="30"
                className="w-32 h-8 rounded-lg"
              />
              <div className="flex-1 px-4 hidden sm:block">
                <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-75 ${volume > 50 ? 'bg-indigo-500' : 'bg-indigo-600'}`}
                    style={{ 
                      width: `${Math.min(100, (volume / 128) * 100)}%`,
                      boxShadow: volume > 30 ? '0 0 10px rgba(234, 106, 26, 0.25)' : 'none'
                    }}
                  ></div>
                </div>
              </div>
              <button
                onClick={cancelRecording}
                className="ml-3 px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <textarea
                ref={inputRef}
                value={inputValue}
                maxLength={MAX_CHAT_INPUT_CHARACTERS}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message EvoChat..."
                className="w-full resize-none border-0 focus:ring-0 focus:outline-none p-2 max-h-32 bg-transparent text-slate-900 placeholder-slate-500 text-sm"
                rows={1}
              />
            </div>

            <div className="flex items-center gap-1">
              {/* File attachment */}
              <div {...getRootProps()}>
                <input {...getInputProps()} />
                <button
                  type="button"
                  disabled={isRecording}
                  className="flex items-center justify-center h-9 w-9 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition-colors disabled:opacity-40 cursor-pointer"
                  title="Attach file"
                >
                  <PaperclipIcon className="h-5 w-5" />
                </button>
              </div>

              {/* Recording button */}
              <button
                type="button"
                onClick={toggleRecording}
                className={`flex items-center justify-center h-9 w-9 rounded-xl transition-all cursor-pointer ${isRecording
                  ? 'text-red-400 bg-red-500/10 border border-red-500/20'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200'
                  }`}
                title={isRecording ? 'Stop recording' : 'Record audio'}
              >
                {isRecording ? <StopCircle className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>

              {/* Send button */}
              <button
                type="button"
                disabled={(!inputValue.trim() && attachments.length === 0) || isLoading || isRecording}
                onClick={handleSendMessage}
                className="flex items-center justify-center h-9 w-9 rounded-xl bg-indigo-700 text-white shadow-sm hover:bg-indigo-800 hover:scale-105 transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 cursor-pointer"
                title="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-slate-500 mt-2">
          EvoChat may produce errors. Verify important information.
        </p>
      </div>

      {/* Upgrade Banner */}
      {showUpgrade && (
        <div className="flex flex-col sm:flex-row justify-center items-center bg-indigo-50 border border-indigo-200 rounded-2xl p-4 mx-4 mb-4 gap-3 sm:gap-0">
          <span className="text-indigo-950 font-semibold mb-2 sm:mb-0 sm:mr-4 text-sm">
            You've reached the free limit. Go Premium for unlimited access.
          </span>
          <Link href="/upgrade" className="w-full sm:w-auto">
            <button className="w-full sm:w-auto px-5 py-2 rounded-xl bg-indigo-700 text-white font-bold text-sm hover:bg-indigo-800 transition-all cursor-pointer shadow-sm">
              Upgrade to Premium
            </button>
          </Link>
        </div>
      )}
    </div>
  );
}
