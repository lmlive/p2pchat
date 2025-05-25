
"use client";

import type React from 'react';
import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Paperclip, SendHorizontal, Phone, Video, Mic, Square, UserCircle2, AlertTriangle, CheckCircle2, PlayCircle, PauseCircle } from 'lucide-react';
import type { Message } from '@/types';
import { formatDistanceToNowStrict } from 'date-fns';
import { useToast } from "@/hooks/use-toast";
import { cn } from '@/lib/utils';
import { useI18n } from '@/locales/client';

interface ChatWindowProps {
  messages: Message[];
  myPeerId: string | null;
  connectedRemotePeerId: string | null;
  onSendMessage: (text: string) => void;
  onSendFile: (file: File) => void;
  onSendVoiceMessage: (audioBlob: Blob, duration: number) => void;
  onStartVoiceCall: () => void;
  onStartVideoCall: () => void;
  isCallInProgress: boolean;
}

const getInitials = (name: string | undefined) => {
  if (!name) return 'P';
  const names = name.split(' ');
  if (names.length > 1) {
    return `${names[0][0]}${names[names.length - 1][0]}`.toUpperCase();
  }
  return names[0].substring(0, 2).toUpperCase();
};

const formatAudioDuration = (totalSeconds?: number) => {
  if (typeof totalSeconds !== 'number' || isNaN(totalSeconds)) return "0:00";
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
};

export const ChatWindow: React.FC<ChatWindowProps> = ({
  messages,
  myPeerId,
  connectedRemotePeerId,
  onSendMessage,
  onSendFile,
  onSendVoiceMessage,
  onStartVoiceCall,
  onStartVideoCall,
  isCallInProgress,
}) => {
  const t = useI18n();
  const [inputText, setInputText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [recordingDuration, setRecordingDuration] = useState(0); 
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const recordingStartTimeRef = useRef<number | null>(null);
  
  const audioRefs = useRef<Record<string, HTMLAudioElement | null>>({});
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);


  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollViewport = scrollAreaRef.current.querySelector('div[data-radix-scroll-area-viewport]');
      if(scrollViewport) {
        scrollViewport.scrollTop = scrollViewport.scrollHeight;
      }
    }
  }, [messages]);

  const handleSendMessage = () => {
    if (inputText.trim()) {
      onSendMessage(inputText.trim());
      setInputText('');
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      onSendFile(event.target.files[0]);
      event.target.value = ''; 
    }
  };

  const startRecording = async () => {
    if (isRecording) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = () => {
        const MimeType = mediaRecorderRef.current?.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: MimeType });
        
        onSendVoiceMessage(audioBlob, recordingDuration);
        
        audioChunksRef.current = [];
        stream.getTracks().forEach(track => track.stop()); 
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      setRecordingDuration(0);
      recordingStartTimeRef.current = Date.now();
      recordingTimerRef.current = setInterval(() => {
        if (recordingStartTimeRef.current) {
          setRecordingDuration(Math.floor((Date.now() - recordingStartTimeRef.current) / 1000));
        }
      }, 1000);
      toast({ title: t('chat_window.toast.recording_started'), description: t('chat_window.toast.recording_started.description') });
    } catch (err) {
      console.error("Error starting recording:", err);
      toast({ title: t('chat_window.toast.recording_error'), description: t('chat_window.toast.recording_error.description'), variant: "destructive" });
      setIsRecording(false);
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
      recordingStartTimeRef.current = null;
      toast({ title: t('chat_window.toast.recording_stopped'), description: t('chat_window.toast.recording_stopped.description') });
    }
  };

  const togglePlayPause = (msgId: string, audioUrl?: string) => {
    const audio = audioRefs.current[msgId];
    if (!audio || !audioUrl) return;

    if (playingAudioId === msgId && !audio.paused) {
      audio.pause();
      setPlayingAudioId(null);
    } else {
      if (playingAudioId && audioRefs.current[playingAudioId]) {
        audioRefs.current[playingAudioId]?.pause();
      }
      audio.src = audioUrl; 
      audio.play().then(() => setPlayingAudioId(msgId)).catch(e => console.error("Error playing audio:", e));
    }
  };

  useEffect(() => {
    return () => {
      Object.values(audioRefs.current).forEach(audio => {
        if (audio) {
          audio.pause();
          audio.onplay = null;
          audio.onpause = null;
          audio.onended = null;
        }
      });
    };
  }, []);


  const renderMessageContent = (msg: Message) => {
    switch (msg.type) {
      case 'text':
        return <p className="whitespace-pre-wrap">{msg.content}</p>;
      case 'file':
        return (
          <div className="flex items-center gap-2 p-2 border rounded-md bg-secondary/30">
            <Paperclip className="h-6 w-6 text-muted-foreground" />
            <div className="flex-grow">
              <p className="font-medium truncate">{msg.fileName}</p>
              <p className="text-xs text-muted-foreground">
                {msg.fileSize ? (msg.fileSize / 1024).toFixed(2) : 'N/A'} KB - {msg.fileType}
              </p>
            </div>
            {msg.fileUrl && (
              <Button asChild variant="outline" size="sm">
                <a href={msg.fileUrl} download={msg.fileName}>{t('chat_window.file.download')}</a>
              </Button>
            )}
          </div>
        );
      case 'voice':
        return (
          <div className="flex items-center gap-2 py-1">
             <audio 
              ref={el => audioRefs.current[msg.id] = el} 
              onEnded={() => setPlayingAudioId(null)}
              onPause={() => { if (audioRefs.current[msg.id]?.currentTime === audioRefs.current[msg.id]?.duration) setPlayingAudioId(null); }}
              className="hidden"
             />
            <Button variant="ghost" size="icon" onClick={() => togglePlayPause(msg.id, msg.fileUrl)} className="p-1 h-8 w-8">
              {playingAudioId === msg.id ? <PauseCircle className="h-5 w-5" /> : <PlayCircle className="h-5 w-5" />}
            </Button>
            <div className="text-sm">
              {t('chat_window.voice_message')}
              {msg.duration !== undefined && (
                <span className="text-xs text-muted-foreground ml-2">{t('chat_window.voice_message.duration', {duration: formatAudioDuration(msg.duration)})}</span>
              )}
            </div>
          </div>
        );
      case 'system':
         return <p className="text-xs italic text-muted-foreground">{msg.content}</p>; // System messages might be harder to translate directly
      case 'call-start':
        const callType = msg.isVoiceCall ? t('chat_window.system_message.call_type_voice') : t('chat_window.system_message.call_type_video');
        return <p className="text-xs italic text-muted-foreground">{msg.senderId === 'me' ? t('chat_window.system_message.call_start_by_you', {callType}) : t('chat_window.system_message.call_start_by_peer', {peerName: msg.peerName || 'Peer', callType})}</p>;
      case 'call-end':
        return <p className="text-xs italic text-muted-foreground">{t('chat_window.system_message.call_end')}</p>;
      default:
        return null;
    }
  };
  
  const getMessageStatusIcon = (status?: Message['status']) => {
    if (status === 'sending') return <AlertTriangle className="h-3 w-3 text-yellow-500" title={t('chat_window.message_status.sending')} />;
    if (status === 'failed') return <AlertTriangle className="h-3 w-3 text-destructive" title={t('chat_window.message_status.failed')} />;
    if (status === 'sent' || status === 'delivered') return <CheckCircle2 className="h-3 w-3 text-green-500" title={t('chat_window.message_status.sent')} />;
    return null;
  }

  if (!connectedRemotePeerId) {
    return (
      <Card className="h-full flex flex-col items-center justify-center text-center">
        <CardHeader>
          <UserCircle2 className="h-16 w-16 mx-auto text-muted-foreground" />
          <CardTitle>{t('chat_window.no_active_chat.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">{t('chat_window.no_active_chat.description')}</p>
        </CardContent>
      </Card>
    );
  }
  
  return (
    <Card className="h-full flex flex-col shadow-xl">
      <CardHeader className="border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Avatar>
              <AvatarImage src={`https://placehold.co/40x40.png?text=${getInitials(connectedRemotePeerId)}`} alt={t('chat_window.remote_peer')} data-ai-hint="abstract avatar" />
              <AvatarFallback>{getInitials(connectedRemotePeerId)}</AvatarFallback>
            </Avatar>
            <div>
                <CardTitle className="text-lg">{connectedRemotePeerId || t('chat_window.remote_peer')}</CardTitle>
                <p className="text-xs text-green-500">{t('chat_window.connected')}</p>
            </div>
          </div>
          {!isCallInProgress && (
            <div className="flex gap-2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="icon" onClick={onStartVoiceCall} disabled={isCallInProgress || isRecording}>
                      <Phone className="h-5 w-5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent><p>{t('chat_window.tooltip.start_voice_call')}</p></TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="icon" onClick={onStartVideoCall} disabled={isCallInProgress || isRecording}>
                      <Video className="h-5 w-5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent><p>{t('chat_window.tooltip.start_video_call')}</p></TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          )}
        </div>
      </CardHeader>
      <ScrollArea className="flex-grow p-4" ref={scrollAreaRef}>
        <div className="space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-2 ${msg.senderId === 'me' ? 'justify-end' : 'justify-start'} ${msg.type === 'system' || msg.type === 'call-start' || msg.type === 'call-end' ? 'justify-center' : ''}`}
            >
              {msg.senderId !== 'me' && msg.type !== 'system' && msg.type !== 'call-start' && msg.type !== 'call-end' && (
                <Avatar className="h-8 w-8">
                  <AvatarImage src={`https://placehold.co/32x32.png?text=${getInitials(msg.peerName)}`} alt="Sender" data-ai-hint="abstract avatar" />
                  <AvatarFallback>{getInitials(msg.peerName)}</AvatarFallback>
                </Avatar>
              )}
              <div
                className={cn(
                  "max-w-[70%] p-2 rounded-xl shadow",
                  msg.senderId === 'me' ? 'bg-primary text-primary-foreground rounded-br-none' : 
                  msg.type === 'system' || msg.type === 'call-start' || msg.type === 'call-end' ? 'bg-muted text-muted-foreground w-full text-center text-xs py-1' : 
                  'bg-card text-card-foreground rounded-bl-none',
                  msg.type === 'voice' && 'p-1' 
                )}
              >
                {renderMessageContent(msg)}
                {(msg.type === 'text' || msg.type === 'file' || msg.type === 'voice') && (
                  <div className={`text-xs mt-1 flex items-center gap-1 ${msg.senderId === 'me' ? 'text-primary-foreground/70 justify-end' : 'text-muted-foreground'}`}>
                    {msg.senderId === 'me' && getMessageStatusIcon(msg.status)}
                    <span>{formatDistanceToNowStrict(msg.timestamp, { addSuffix: true })}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
      <CardFooter className="p-4 border-t">
        {isRecording && (
          <div className="w-full flex items-center justify-between mb-2 p-2 rounded-md bg-muted">
            <div className="flex items-center text-destructive">
              <Mic className="h-4 w-4 mr-2 animate-pulse" />
              <span>{t('chat_window.recording', { duration: formatAudioDuration(recordingDuration) })}</span>
            </div>
            <Button variant="destructive" size="icon" onClick={stopRecording}>
              <Square className="h-5 w-5" />
            </Button>
          </div>
        )}
        {!isRecording && (
          <div className="flex w-full items-start gap-2">
            <Input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              className="hidden"
              aria-label={t('chat_window.tooltip.attach_file')}
            />
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={() => fileInputRef.current?.click()} disabled={isCallInProgress || isRecording}>
                    <Paperclip className="h-5 w-5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent><p>{t('chat_window.tooltip.attach_file')}</p></TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <Textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={t('chat_window.input_placeholder')}
              className="flex-grow resize-none min-h-[40px]"
              rows={1}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              disabled={isCallInProgress || isRecording}
            />
             <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" onClick={startRecording} disabled={isCallInProgress || isRecording}>
                      <Mic className="h-5 w-5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent><p>{t('chat_window.tooltip.record_voice_message')}</p></TooltipContent>
                </Tooltip>
              </TooltipProvider>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                   <Button onClick={handleSendMessage} size="icon" disabled={isCallInProgress || isRecording || !inputText.trim()}>
                      <SendHorizontal className="h-5 w-5" />
                    </Button>
                </TooltipTrigger>
                <TooltipContent><p>{t('chat_window.tooltip.send_message')}</p></TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        )}
      </CardFooter>
    </Card>
  );
};
