
"use client";

import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Mic, MicOff, Video as VideoIcon, VideoOff as VideoOffIcon, PhoneOff, Minimize2, Maximize2, PictureInPicture, UserCircle2, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useI18n } from '@/locales/client';

interface CallModalProps {
  isOpen: boolean;
  isVoiceCall: boolean;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  onClose: () => void; 
  onToggleMic: () => void;
  onToggleVideo: () => void;
  isMicMuted: boolean;
  isLocalVideoOff: boolean;
  peerName?: string;
}

const formatDuration = (totalSeconds: number): string => {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);

  const parts: string[] = [];
  if (hours > 0) {
    parts.push(String(hours).padStart(2, '0'));
  }
  parts.push(String(minutes).padStart(2, '0'));
  parts.push(String(seconds).padStart(2, '0'));
  return parts.join(':');
};

export const CallModal: React.FC<CallModalProps> = ({
  isOpen,
  isVoiceCall,
  localStream,
  remoteStream,
  onClose,
  onToggleMic,
  onToggleVideo,
  isMicMuted,
  isLocalVideoOff,
  peerName,
}) => {
  const t = useI18n();
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const [isPiPActive, setIsPiPActive] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const modalContentRef = useRef<HTMLDivElement>(null);
  const [pipEnabledByBrowser, setPipEnabledByBrowser] = useState(false);

  const [callStartTime, setCallStartTime] = useState<number | null>(null);
  const [callDuration, setCallDuration] = useState<string>("00:00");

  useEffect(() => {
    if (typeof document !== 'undefined') {
      setPipEnabledByBrowser(document.pictureInPictureEnabled);
    }
  }, []);

  useEffect(() => {
    if (isOpen && remoteStream && !callStartTime) {
      setCallStartTime(Date.now());
    } else if (!isOpen || !remoteStream) {
      setCallStartTime(null);
      setCallDuration("00:00");
    }
  }, [isOpen, remoteStream, callStartTime]);

  useEffect(() => {
    let timerInterval: NodeJS.Timeout | null = null;
    if (callStartTime && isOpen) {
      timerInterval = setInterval(() => {
        const now = Date.now();
        const elapsedSeconds = Math.floor((now - callStartTime) / 1000);
        setCallDuration(formatDuration(elapsedSeconds));
      }, 1000);
    }
    return () => {
      if (timerInterval) clearInterval(timerInterval);
    };
  }, [callStartTime, isOpen]);


  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const handleTogglePiP = async () => {
    if (typeof document === 'undefined' || !remoteVideoRef.current || !pipEnabledByBrowser) return;
    
    try {
      if (document.pictureInPictureElement === remoteVideoRef.current) { 
        await document.exitPictureInPicture();
        setIsPiPActive(false);
      } else if (remoteVideoRef.current.readyState >= HTMLMediaElement.HAVE_METADATA) {
        await remoteVideoRef.current.requestPictureInPicture();
        setIsPiPActive(true);
      }
    } catch (error) {
      console.error("PiP Error:", error);
    }
  };
  
  useEffect(() => {
    if (typeof document === 'undefined' || !pipEnabledByBrowser) return;

    const videoElement = remoteVideoRef.current;
    const onEnterPiP = () => setIsPiPActive(true);
    const onLeavePiP = () => setIsPiPActive(false);

    if (videoElement) {
      videoElement.addEventListener('enterpictureinpicture', onEnterPiP);
      videoElement.addEventListener('leavepictureinpicture', onLeavePiP);
    }
    return () => {
      if (videoElement) {
        videoElement.removeEventListener('enterpictureinpicture', onEnterPiP);
        videoElement.removeEventListener('leavepictureinpicture', onLeavePiP);
      }
      if (document.pictureInPictureElement === videoElement && isOpen === false) {
        document.exitPictureInPicture().catch(console.error);
      }
    };
  }, [remoteStream, pipEnabledByBrowser, isOpen]);


  const handleToggleFullScreen = () => {
    if (typeof document === 'undefined' || !modalContentRef.current) return; 

    const elem = modalContentRef.current;

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(err => console.error("Exit fullscreen error:", err));
      setIsFullScreen(false);
    } else {
      elem.requestFullscreen().then(() => setIsFullScreen(true)).catch(err => console.error("Request fullscreen error:", err));
    }
  };
  
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const fsListener = () => setIsFullScreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fsListener);
    return () => document.removeEventListener('fullscreenchange', fsListener);
  }, []);

  const displayName = peerName || t('call_modal.peer_display_name_fallback');

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent 
        ref={modalContentRef}
        className={cn(
          "max-w-3xl p-0 data-[state=open]:animate-none data-[state=closed]:animate-none transition-all duration-300 outline-none", 
          isVoiceCall ? "sm:max-w-md" : "aspect-video",
          isFullScreen && !isVoiceCall ? "fixed inset-0 w-full h-full max-w-full rounded-none border-none" : ""
        )}
        onInteractOutside={(e) => e.preventDefault()} 
      >
        <div className="relative flex flex-col h-full bg-card text-card-foreground overflow-hidden rounded-lg">
          <DialogHeader className={cn("p-4 border-b flex-row justify-between items-center", isFullScreen && !isVoiceCall ? "absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-black/50 to-transparent text-white" : "")}>
            <div>
              <DialogTitle>{isVoiceCall ? t('call_modal.voice_call_with', {peerName: displayName}) : t('call_modal.video_call_with', {peerName: displayName})}</DialogTitle>
              {remoteStream ? <DialogDescription>{t('call_modal.status.in_call')}</DialogDescription> : <DialogDescription>{t('call_modal.status.connecting')}</DialogDescription>}
            </div>
            {remoteStream && (
              <div className={cn("flex items-center text-sm", isFullScreen && !isVoiceCall ? "text-white/80" : "text-muted-foreground")}>
                <Clock className="h-4 w-4 mr-1" />
                <span>{callDuration}</span>
              </div>
            )}
          </DialogHeader>

          <div className={cn("flex-grow relative overflow-hidden", isVoiceCall ? "p-6 flex items-center justify-center" : "")}>
            {isVoiceCall ? (
              <div className="text-center">
                <UserCircle2 className="h-24 w-24 mx-auto text-muted-foreground mb-4" data-ai-hint="avatar user" />
                <p className="text-xl font-semibold">{displayName}</p>
              </div>
            ) : (
              <>
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className={cn("h-full w-full object-contain bg-black transition-all", isFullScreen ? "" : "rounded-b-md md:rounded-none")}
                  data-ai-hint="video call screen"
                />
                {localStream && !isLocalVideoOff && (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className={cn(
                        "absolute w-1/4 max-w-[160px] aspect-video bg-black border-2 border-background rounded-md shadow-lg transition-all",
                        isFullScreen ? "bottom-20 right-4" : "top-4 right-4" 
                    )}
                    data-ai-hint="self view video"
                  />
                )}
              </>
            )}
          </div>
          
          <DialogFooter className={cn(
            "p-4 border-t flex-wrap justify-center gap-2", 
            isFullScreen && !isVoiceCall ? "absolute bottom-0 left-0 right-0 z-10 bg-gradient-to-t from-black/70 to-transparent" : "bg-background/80 backdrop-blur-sm"
          )}>
            <Button variant="outline" onClick={onToggleMic} className={cn(isMicMuted ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground" : "", isFullScreen && !isVoiceCall ? "bg-white/20 hover:bg-white/30 border-white/30 text-white" : "")}>
              {isMicMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              <span className="ml-2 hidden sm:inline">{isMicMuted ? t('call_modal.button.unmute') : t('call_modal.button.mute')}</span>
            </Button>
            {!isVoiceCall && (
              <Button variant="outline" onClick={onToggleVideo} className={cn(isLocalVideoOff ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground" : "", isFullScreen ? "bg-white/20 hover:bg-white/30 border-white/30 text-white" : "")}>
                {isLocalVideoOff ? <VideoOffIcon className="h-5 w-5" /> : <VideoIcon className="h-5 w-5" />}
                <span className="ml-2 hidden sm:inline">{isLocalVideoOff ? t('call_modal.button.show_video') : t('call_modal.button.hide_video')}</span>
              </Button>
            )}
            {!isVoiceCall && pipEnabledByBrowser && (
              <Button variant="outline" onClick={handleTogglePiP} disabled={!remoteStream} className={cn(isFullScreen ? "bg-white/20 hover:bg-white/30 border-white/30 text-white" : "")}>
                <PictureInPicture className="h-5 w-5" />
                <span className="ml-2 hidden sm:inline">{isPiPActive ? t('call_modal.button.exit_pip') : t('call_modal.button.pip')}</span>
              </Button>
            )}
             {!isVoiceCall && (
              <Button variant="outline" onClick={handleToggleFullScreen} disabled={!remoteStream} className={cn(isFullScreen ? "bg-white/20 hover:bg-white/30 border-white/30 text-white" : "")}>
                {isFullScreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
                <span className="ml-2 hidden sm:inline">{isFullScreen ? t('call_modal.button.exit_fullscreen') : t('call_modal.button.fullscreen')}</span>
              </Button>
            )}
            <Button variant="destructive" onClick={onClose} className={cn(isFullScreen && !isVoiceCall ? "bg-red-600/80 hover:bg-red-500/90 border-red-500/50 text-white" : "")}>
              <PhoneOff className="h-5 w-5" />
              <span className="ml-2 hidden sm:inline">{t('call_modal.button.end_call')}</span>
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
};
