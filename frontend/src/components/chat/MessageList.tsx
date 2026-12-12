import React from 'react';
import { formatTime } from '@/lib/utils';
import { Message, KnowledgeSource } from '@/types';
import { BrainCircuit, User, FileText, Mic } from 'lucide-react';

interface MessageListProps {
  messages: Message[];
  isLoading?: boolean;
}

export function MessageList({ messages, isLoading }: MessageListProps) {
  if (messages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-500 select-none">
        <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mb-5">
          <BrainCircuit className="h-8 w-8 text-indigo-700" />
        </div>
        <p className="text-base font-semibold text-slate-800">Start a conversation</p>
        <p className="text-sm text-slate-500 mt-1">Ask a question or upload content to begin</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6 py-4 w-full max-w-4xl mx-auto">
      {messages.map((message) => (
        <MessageItem key={message.id} message={message} />
      ))}

      {/* Typing indicator */}
      {isLoading && (
        <div className="flex justify-start">
          <div className="flex items-end gap-3 max-w-[80%]">
            {/* Bot avatar */}
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-indigo-700 flex items-center justify-center shadow-sm">
              <BrainCircuit className="w-4 h-4 text-white" />
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-5 py-4 shadow-sm">
              <div className="flex space-x-1.5 items-center h-4">
                <div className="w-2 h-2 bg-indigo-600/70 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-indigo-600/70 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                <div className="w-2 h-2 bg-indigo-600/70 rounded-full animate-bounce [animation-delay:0.4s]"></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MessageItem({ message }: { message: Message }) {
  const isUser = message.sender === 'user';
  const sources = message.content.sources ?? [];

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
      <div className={`flex ${isUser ? 'flex-row-reverse' : 'flex-row'} items-end gap-2 md:gap-3 max-w-[92%] sm:max-w-[85%] md:max-w-[80%]`}>
        {/* Avatar */}
        <div className="flex-shrink-0 mb-1">
          {isUser ? (
            <div className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center">
              <User className="w-3.5 h-3.5 md:w-4 md:h-4 text-slate-600" />
            </div>
          ) : (
            <div className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-indigo-700 flex items-center justify-center">
              <BrainCircuit className="w-3.5 h-3.5 md:w-4 md:h-4 text-white" />
            </div>
          )}
        </div>

        {/* Bubble + timestamp */}
        <div className={`flex flex-col gap-1.5 ${isUser ? 'items-end' : 'items-start'}`}>
          <div
            className={
              isUser
                ? 'bg-indigo-700 text-white rounded-2xl rounded-tr-sm px-3.5 py-2.5 md:px-4 md:py-3 shadow-sm'
                : 'bg-white border border-slate-200 text-slate-800 rounded-2xl rounded-tl-sm px-3.5 py-2.5 md:px-4 md:py-3 shadow-sm'
            }
          >
            <div className="text-sm md:text-base leading-relaxed">
              {renderMessageContent(message, isUser)}
            </div>
          </div>

          {!isUser && sources.length > 0 && (
            <SourceList sources={sources} messageId={message.id} />
          )}

          {/* Timestamp */}
          <span className="text-[10px] md:text-xs text-slate-500 px-1 font-medium opacity-70">
            {formatTime(message.timestamp)}
          </span>
        </div>
      </div>
    </div>
  );
}

function AudioPlayer({ audioData, audioFile, isUser }: { audioData?: string; audioFile?: File; isUser: boolean }) {
  const [url, setUrl] = React.useState<string>('');
  const [mimeType, setMimeType] = React.useState<string>('audio/wav');
  const audioRef = React.useRef<HTMLAudioElement>(null);

  React.useEffect(() => {
    let objectUrl = '';
    if (audioData) {
      // Heuristic to detect MIME type from base64 if possible
      const header = audioData.substring(0, 32);
      const detectedMime = audioData.startsWith('GkXfo') ? 'audio/webm' : 
                          audioData.startsWith('SUQz') ? 'audio/mpeg' : 
                          audioData.startsWith('RIFF') ? 'audio/wav' :
                          'audio/wav';
      
      console.log(`[AudioPlayer] Loading base64 audio. Header: ${header.substring(0, 10)}... Detected Mime: ${detectedMime}`);
      setMimeType(detectedMime);
      setUrl(`data:${detectedMime};base64,${audioData}`);
    } else if (audioFile) {
      objectUrl = URL.createObjectURL(audioFile);
      console.log(`[AudioPlayer] Loading File object: ${audioFile.name} (${audioFile.type}) Size: ${audioFile.size} bytes`);
      setMimeType(audioFile.type);
      setUrl(objectUrl);
    }

    return () => {
      if (objectUrl) {
        console.log(`[AudioPlayer] Revoking URL: ${objectUrl}`);
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [audioData, audioFile]);

  const handleAudioError = (e: React.SyntheticEvent<HTMLAudioElement, Event>) => {
    const target = e.target as HTMLAudioElement;
    console.error(`[AudioPlayer] Error code: ${target.error?.code}. Message: ${target.error?.message}. Source: ${target.src}`);
  };

  if (!url) return null;

  return (
    <div className="w-full min-w-[200px] sm:min-w-[280px]">
      <div className={`flex items-center gap-3 p-2 rounded-xl ${isUser ? 'bg-indigo-50' : 'bg-slate-50'} border border-slate-200`}>
        <div className={`flex-shrink-0 p-2 rounded-lg ${isUser ? 'bg-indigo-100 border border-indigo-200' : 'bg-white border border-slate-200'} shadow-sm`}>
          <div className="relative">
            <Mic className={`h-4 w-4 ${isUser ? 'text-indigo-800' : 'text-slate-600'}`} />
            <div className={`absolute -top-1 -right-1 h-2 w-2 rounded-full ${isUser ? 'bg-indigo-400' : 'bg-cyan-400'} animate-pulse`}></div>
          </div>
        </div>
        
        <div className="flex-1 flex flex-col gap-1">
          <audio 
            ref={audioRef}
            controls 
            className="h-8 w-full opacity-90 transition-opacity hover:opacity-100"
            onError={handleAudioError}
            onPlay={() => console.log(`[AudioPlayer] Started playing: ${url.substring(0, 50)}...`)}
          >
            <source src={url} type={mimeType} />
            Your browser does not support the audio element.
          </audio>
        </div>
      </div>
    </div>
  );
}

function ImageMessage({ imageData, imageFile, alt }: { imageData?: string; imageFile?: File; alt?: string }) {
  const [url, setUrl] = React.useState<string>('');

  React.useEffect(() => {
    let objectUrl = '';
    if (imageData) {
      // Check if imageData already has a data URL prefix
      const hasPrefix = imageData.startsWith('data:');
      if (hasPrefix) {
        setUrl(imageData);
      } else {
        // Fallback to PNG if no prefix, but most browsers are forgiving with the header
        setUrl(`data:image/png;base64,${imageData}`);
      }
    } else if (imageFile) {
      objectUrl = URL.createObjectURL(imageFile);
      setUrl(objectUrl);
    }

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [imageData, imageFile]);

  if (!url) {
    return <p className="text-red-700">Image data not available</p>;
  }

  return (
    <img
      src={url}
      alt={alt || 'Image'}
      className="max-w-full rounded-xl border border-slate-200"
    />
  );
}

function SourceList({
  sources,
  messageId,
}: {
  sources: KnowledgeSource[];
  messageId: string;
}) {
  return (
    <div className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
        Sources
      </p>
      <ol className="mt-1.5 space-y-1">
        {sources.map((source) => (
          <li
            key={`${messageId}-${source.index}`}
            id={`source-${messageId}-${source.index}`}
            className="scroll-mt-20 text-xs leading-5 text-slate-600"
          >
            <span className="font-semibold text-slate-800">[{source.index}]</span>{' '}
            {source.sourceUrl ? (
              <a
                href={source.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-indigo-800 underline-offset-2 hover:underline"
              >
                {source.title}
              </a>
            ) : (
              <span className="font-medium text-slate-800">{source.title}</span>
            )}
            {source.institution ? <span> · {source.institution}</span> : null}
            {source.publicationDate ? (
              <span> · {source.publicationDate}</span>
            ) : null}
            {source.pageNumbers?.length ? (
              <span> · pp. {source.pageNumbers.join(', ')}</span>
            ) : null}
            {source.legalValidity ? (
              <span> · {source.legalValidity}</span>
            ) : null}
            {source.version ? <span> · v{source.version}</span> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

function renderTextWithCitations(
  text: string,
  sources: KnowledgeSource[] | undefined,
  messageId: string,
) {
  if (!sources?.length) return text;

  const sourceByIndex = new Map(
    sources.map((source) => [source.index, source]),
  );
  const parts = text.split(/(\[\d+\])/g);

  return parts.map((part, index) => {
    const match = /^\[(\d+)\]$/.exec(part);
    const sourceIndex = match ? Number(match[1]) : null;
    const source =
      sourceIndex !== null ? sourceByIndex.get(sourceIndex) : undefined;

    if (sourceIndex === null || !source) {
      return (
        <React.Fragment key={`${messageId}-text-${index}`}>
          {part}
        </React.Fragment>
      );
    }

    return (
      <a
        key={`${messageId}-citation-${sourceIndex}-${index}`}
        href={`#source-${messageId}-${sourceIndex}`}
        className="font-semibold text-indigo-700 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-900"
        title={source.title}
      >
        {part}
      </a>
    );
  });
}

function renderMessageContent(message: Message, isUser: boolean) {
  const subtleText = isUser ? 'text-white/90' : 'text-slate-600';
  const linkClass = isUser
    ? 'text-white underline-offset-2 hover:underline'
    : 'text-indigo-800 hover:underline';

  switch (message.content.type) {
    case 'conversation':
      return (
        <div>
          {message.image && (
            <div className="mb-2">
              <ImageMessage 
                imageData={message.image} 
                imageFile={message.content.imageFile} 
                alt={message.content.text} 
              />
            </div>
          )}
          <p className="whitespace-pre-wrap">
            {renderTextWithCitations(
              message.content.text,
              message.content.sources,
              message.id,
            )}
          </p>
        </div>
      );

    case 'image': {
      return (
        <div>
          <ImageMessage 
            imageData={message.image} 
            imageFile={message.content.imageFile} 
            alt={message.content.text} 
          />
          {message.content.text && (
            <p className={`mt-2 text-sm ${subtleText}`}>
              {renderTextWithCitations(
                message.content.text,
                message.content.sources,
                message.id,
              )}
            </p>
          )}
        </div>
      );
    }

    case 'audio':
      return (
        <>
          <AudioPlayer 
            audioData={message.audio} 
            audioFile={message.content.audioFile} 
            isUser={isUser} 
          />
          {message.content.text && (
            <p className={`text-sm ${subtleText} mt-2`}>
              {renderTextWithCitations(
                message.content.text,
                message.content.sources,
                message.id,
              )}
            </p>
          )}
        </>
      );

    case 'pdf':
      return (
        <div className="flex flex-col">
          <div className={`flex items-center gap-3 p-3 rounded-xl ${isUser ? 'bg-indigo-800' : 'bg-slate-100'} border border-slate-200`}>
            <div className={`p-2 rounded-lg ${isUser ? 'bg-indigo-700' : 'bg-white border border-slate-200'}`}>
              <FileText className={`h-5 w-5 ${isUser ? 'text-white' : 'text-slate-600'}`} />
            </div>
            <a
              href={message.pdf}
              target="_blank"
              rel="noopener noreferrer"
              className={`text-sm font-medium ${linkClass}`}
            >
              {message.content.title || 'View PDF'}
            </a>
          </div>
          {message.content.pageCount != null && (
            <p className={`mt-1.5 text-xs ${subtleText}`}>
              {message.content.pageCount} {message.content.pageCount === 1 ? 'page' : 'pages'}
            </p>
          )}
        </div>
      );

    default:
      return <p className="text-slate-500 italic text-xs">Unsupported content type</p>;
  }
}
