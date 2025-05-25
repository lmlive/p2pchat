
"use client";

import type React from 'react';
import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Paperclip, SendHorizontal, Phone, Video, Mic, VideoOff as VideoOffIcon, MicOff, UserCircle2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { Message, FileInfo } from '@/types';
import { formatDistanceToNowStrict } from 'date-fns';

interface ChatWindowProps {
  messages: Message[];
  myPeerId: string | null;
  connectedRemotePeerId: string | null;
  onSendMessage: (text: string) => void;
  onSendFile: (file: File) => void;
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

export const ChatWindow: React.FC<ChatWindowProps> = ({
  messages,
  myPeerId,
  connectedRemotePeerId,
  onSendMessage,
  onSendFile,
  onStartVoiceCall,
  onStartVideoCall,
  isCallInProgress,
}) => {
  const [inputText, setInputText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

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
    }
  };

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
                <a href={msg.fileUrl} download={msg.fileName}>Download</a>
              </Button>
            )}
          </div>
        );
      case 'system':
         return <p className="text-xs italic text-muted-foreground">{msg.content}</p>;
      case 'call-start':
        return <p className="text-xs italic text-muted-foreground">{msg.senderId === 'me' ? 'You started' : `${msg.peerName || 'Peer'} started`} a {msg.isVoiceCall ? 'voice' : 'video'} call.</p>;
      case 'call-end':
        return <p className="text-xs italic text-muted-foreground">Call ended.</p>;
      default:
        return null;
    }
  };
  
  const getMessageStatusIcon = (status?: Message['status']) => {
    if (status === 'sending') return <AlertTriangle className="h-3 w-3 text-yellow-500" />;
    if (status === 'failed') return <AlertTriangle className="h-3 w-3 text-destructive" />;
    if (status === 'sent' || status === 'delivered') return <CheckCircle2 className="h-3 w-3 text-green-500" />;
    return null;
  }

  if (!connectedRemotePeerId) {
    return (
      <Card className="h-full flex flex-col items-center justify-center text-center">
        <CardHeader>
          <UserCircle2 className="h-16 w-16 mx-auto text-muted-foreground" />
          <CardTitle>No Active Chat</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Connect to a peer to start chatting.</p>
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
              <AvatarImage src={`https://placehold.co/40x40.png?text=${getInitials(connectedRemotePeerId)}`} alt="Remote Peer" data-ai-hint="abstract avatar" />
              <AvatarFallback>{getInitials(connectedRemotePeerId)}</AvatarFallback>
            </Avatar>
            <div>
                <CardTitle className="text-lg">{connectedRemotePeerId || 'Remote Peer'}</CardTitle>
                <p className="text-xs text-green-500">Connected</p>
            </div>
          </div>
          {!isCallInProgress && (
            <div className="flex gap-2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="icon" onClick={onStartVoiceCall} disabled={isCallInProgress}>
                      <Phone className="h-5 w-5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent><p>Start Voice Call</p></TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="icon" onClick={onStartVideoCall} disabled={isCallInProgress}>
                      <Video className="h-5 w-5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent><p>Start Video Call</p></TooltipContent>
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
                className={`max-w-[70%] p-3 rounded-xl shadow ${
                  msg.senderId === 'me' ? 'bg-primary text-primary-foreground rounded-br-none' : 
                  msg.type === 'system' || msg.type === 'call-start' || msg.type === 'call-end' ? 'bg-muted text-muted-foreground w-full text-center' : 
                  'bg-card text-card-foreground rounded-bl-none'
                }`}
              >
                {renderMessageContent(msg)}
                {(msg.type === 'text' || msg.type === 'file') && (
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
        <div className="flex w-full items-start gap-2">
          <Input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            className="hidden"
            aria-label="Attach file"
          />
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={() => fileInputRef.current?.click()} disabled={isCallInProgress}>
                  <Paperclip className="h-5 w-5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent><p>Attach File</p></TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <Textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type a message..."
            className="flex-grow resize-none min-h-[40px]"
            rows={1}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            disabled={isCallInProgress}
          />
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                 <Button onClick={handleSendMessage} size="icon" disabled={isCallInProgress || !inputText.trim()}>
                    <SendHorizontal className="h-5 w-5" />
                  </Button>
              </TooltipTrigger>
              <TooltipContent><p>Send Message</p></TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardFooter>
    </Card>
  );
};
