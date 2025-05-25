
"use client";

import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Mic, MicOff, Video as VideoIcon, VideoOff as VideoOffIcon, PhoneOff, Minimize2, Maximize2, PictureInPicture, UserCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CallModalProps {
  isOpen: boolean;
  isVoiceCall: boolean;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  onClose: () => void; // This should trigger ending the call
  onToggleMic: () => void;
  onToggleVideo: () => void;
  isMicMuted: boolean;
  isLocalVideoOff: boolean;
  peerName?: string;
}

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
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const [isPiPActive, setIsPiPActive] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const modalContentRef = useRef<HTMLDivElement>(null);
  const [pipEnabledByBrowser, setPipEnabledByBrowser] = useState(false);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      setPipEnabledByBrowser(document.pictureInPictureEnabled);
    }
  }, []);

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
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        setIsPiPActive(false);
      } else if (remoteVideoRef.current.readyState >= HTMLMediaElement.HAVE_METADATA) {
        await remoteVideoRef.current.requestPictureInPicture();
        setIsPiPActive(true);
      }
    } catch (error) {
      console.error("PiP Error:", error);
      // Optionally, provide user feedback here
    }
  };

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const videoElement = remoteVideoRef.current;
    const pipListener = () => {
      setIsPiPActive(!!document.pictureInPictureElement);
    };

    if (videoElement && pipEnabledByBrowser) {
      videoElement.addEventListener('enterpictureinpicture', pipListener);
      videoElement.addEventListener('leavepictureinpicture', pipListener);
    }
    return () => {
      if (videoElement && pipEnabledByBrowser) {
        videoElement.removeEventListener('enterpictureinpicture', pipListener);
        videoElement.removeEventListener('leavepictureinpicture', pipListener);
      }
    };
  }, [remoteStream, pipEnabledByBrowser]);

  const handleToggleFullScreen = () => {
    if (typeof document === 'undefined' || !remoteVideoRef.current) return;

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(err => console.error("Exit fullscreen error:", err));
      setIsFullScreen(false);
    } else {
      remoteVideoRef.current.requestFullscreen().then(() => setIsFullScreen(true)).catch(err => console.error("Request fullscreen error:", err));
    }
  };
  
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const fsListener = () => setIsFullScreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fsListener);
    return () => document.removeEventListener('fullscreenchange', fsListener);
  }, []);


  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent 
        ref={modalContentRef}
        className={cn(
          "max-w-3xl p-0 data-[state=open]:animate-none data-[state=closed]:animate-none transition-all duration-300",
          isVoiceCall ? "sm:max-w-md" : "aspect-video",
          isFullScreen && !isVoiceCall ? "fixed inset-0 w-full h-full max-w-full rounded-none border-none" : ""
        )}
        onInteractOutside={(e) => e.preventDefault()} // Prevent closing on outside click
      >
        <div className="relative flex flex-col h-full bg-card text-card-foreground overflow-hidden rounded-lg">
          <DialogHeader className={cn("p-4 border-b", isFullScreen && !isVoiceCall ? "absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-black/50 to-transparent text-white" : "")}>
            <DialogTitle>{isVoiceCall ? 'Voice Call' : 'Video Call'} with {peerName || 'Peer'}</DialogTitle>
            {remoteStream ? <DialogDescription>In call</DialogDescription> : <DialogDescription>Connecting...</DialogDescription>}
          </DialogHeader>

          <div className={cn("flex-grow relative overflow-hidden", isVoiceCall ? "p-6 flex items-center justify-center" : "")}>
            {isVoiceCall ? (
              <div className="text-center">
                <UserCircle2 className="h-24 w-24 mx-auto text-muted-foreground mb-4" data-ai-hint="avatar user" />
                <p className="text-xl font-semibold">{peerName || 'Peer'}</p>
                {/* Placeholder for call duration timer */}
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
                        isFullScreen ? "bottom-4 right-4" : "top-4 right-4"
                    )}
                    data-ai-hint="self view video"
                  />
                )}
              </>
            )}
          </div>
          
          <DialogFooter className={cn(
            "p-4 border-t flex-wrap justify-center gap-2", 
            isFullScreen && !isVoiceCall ? "absolute bottom-0 left-0 right-0 z-10 bg-gradient-to-t from-black/50 to-transparent" : "bg-background/80 backdrop-blur-sm"
          )}>
            <Button variant="outline" onClick={onToggleMic} className={isMicMuted ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground" : ""}>
              {isMicMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              <span className="ml-2 hidden sm:inline">{isMicMuted ? 'Unmute' : 'Mute'}</span>
            </Button>
            {!isVoiceCall && (
              <Button variant="outline" onClick={onToggleVideo} className={isLocalVideoOff ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground" : ""}>
                {isLocalVideoOff ? <VideoOffIcon className="h-5 w-5" /> : <VideoIcon className="h-5 w-5" />}
                <span className="ml-2 hidden sm:inline">{isLocalVideoOff ? 'Show Video' : 'Hide Video'}</span>
              </Button>
            )}
            {!isVoiceCall && pipEnabledByBrowser && (
              <Button variant="outline" onClick={handleTogglePiP} disabled={!remoteStream}>
                <PictureInPicture className="h-5 w-5" />
                <span className="ml-2 hidden sm:inline">{isPiPActive ? 'Exit PiP' : 'PiP'}</span>
              </Button>
            )}
             {!isVoiceCall && (
              <Button variant="outline" onClick={handleToggleFullScreen} disabled={!remoteStream}>
                {isFullScreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
                <span className="ml-2 hidden sm:inline">{isFullScreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
              </Button>
            )}
            <Button variant="destructive" onClick={onClose}>
              <PhoneOff className="h-5 w-5" />
              <span className="ml-2 hidden sm:inline">End Call</span>
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
};

