
"use client";

import type Peer from 'peerjs';
import type { DataConnection, MediaConnection } from 'peerjs';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ConnectionPanel } from '@/components/ConnectionPanel';
import { ChatWindow } from '@/components/ChatWindow';
import { CallModal } from '@/components/CallModal';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { useToast } from "@/hooks/use-toast";
import { MessageSquare, Users, Wind, Wifi, WifiOff } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import type { Message, PeerJSConfig } from '@/types';
import { Toaster } from '@/components/ui/toaster';
import { useI18n } from '@/locales/client';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

const DEFAULT_PEERJS_CONFIG: PeerJSConfig = {
  host: '0.peerjs.com',
  port: 443,
  path: '/', 
  secure: true,
  key: 'peerjs', 
};

export default function BreezeChatPage() {
  const t = useI18n();
  const [myPeerId, setMyPeerId] = useState<string | null>(null);
  const [connectedRemotePeerId, setConnectedRemotePeerId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  
  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  const callRef = useRef<MediaConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [isVoiceCall, setIsVoiceCall] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isLocalVideoOff, setIsLocalVideoOff] = useState(false);
  const [isCallInProgress, setIsCallInProgress] = useState(false);

  const [peerJSConfig, setPeerJSConfig] = useState<PeerJSConfig>(DEFAULT_PEERJS_CONFIG);
  const [isPeerInitialized, setIsPeerInitialized] = useState(false);
  const [isPeerConnectionAttempted, setIsPeerConnectionAttempted] = useState(false);
  const [isPeerDisconnected, setIsPeerDisconnected] = useState(false);


  const { toast } = useToast();
  const isMobile = useIsMobile();
  const [activeMobileView, setActiveMobileView] = useState<'connect' | 'chat'>('connect');

  const addMessage = useCallback((newMessageOmitId: Omit<Message, 'id'>) => {
    const fullMessage: Message = { 
        ...newMessageOmitId, 
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    };
    setMessages(prev => [...prev, fullMessage]);
  }, []);
  
  const updateMessageStatus = useCallback((messageId: string, status: Message['status']) => {
    setMessages(prev => prev.map(msg => msg.id === messageId ? { ...msg, status } : msg));
  }, []);

  const endCall = useCallback((isInitiator: boolean = true, reason?: string) => {
    if (isInitiator && callRef.current) {
      callRef.current.close();
    }
    
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    setRemoteStream(null);
    
    if (callRef.current) { 
        callRef.current = null;
    }
    setIsCallModalOpen(false);
    setIsCallInProgress(false); 

    const callEndMessage = reason || (isInitiator ? "You ended the call." : "Call ended."); // TODO: Localize these system messages later
    addMessage({ type: 'call-end', senderId: 'system', content: callEndMessage});
    if(isCallModalOpen) { 
        toast({ title: "Call Ended", description: reason || "" }); // TODO: Localize
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addMessage, toast, isCallModalOpen]); 

  const initializePeer = useCallback(async (config: PeerJSConfig) => {
    if (callRef.current || isCallInProgress) {
        endCall(true, "Re-initializing PeerJS connection, ending active call.");
    }
    if (connRef.current) {
        connRef.current.close();
        connRef.current = null;
    }
    if (peerRef.current) {
      peerRef.current.destroy();
      peerRef.current = null;
    }
    if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => track.stop());
        localStreamRef.current = null;
    }

    setIsPeerConnectionAttempted(true);
    setIsPeerInitialized(false);
    setIsPeerDisconnected(false);
    setMyPeerId(null);
    setConnectionError(null);
    setConnectedRemotePeerId(null); 

    try {
      const PeerJs = (await import('peerjs')).default;
      const peerOptions: Peer.PeerJSOption = {
        host: config.host,
        port: config.port,
        path: config.path,
        secure: config.secure,
        debug: 2 
      };
       if (config.key && config.key !== 'peerjs' && config.host !== '0.peerjs.com') {
          peerOptions.key = config.key;
       } else if (config.host === '0.peerjs.com' && (!config.key || config.key === 'peerjs')) {
          peerOptions.key = 'peerjs'; // Default key for public server
       } else if (config.key) { // Custom server with a key
          peerOptions.key = config.key;
       }
       // If no key is provided for a custom server, it's omitted, which is fine.

      const newPeer = new PeerJs(peerOptions);
      peerRef.current = newPeer;

      newPeer.on('open', (id) => {
        setMyPeerId(id);
        setIsPeerInitialized(true);
        setIsPeerDisconnected(false);
        setConnectionError(null); 
        toast({ title: t('toast.peerjs_online'), description: t('toast.peerjs_online.description', {id}) });
      });

      newPeer.on('connection', (dataConn) => {
        if (connRef.current && connRef.current.open && connRef.current.peer !== dataConn.peer) { 
            dataConn.close(); 
            addMessage({ type: 'system', content: `Blocked incoming connection from ${dataConn.peer} while already connected.`}); // TODO: Localize
            return;
        }
        connRef.current = dataConn;
        setConnectedRemotePeerId(dataConn.peer);
        setIsConnecting(false);
        setActiveMobileView('chat');
        toast({ title: t('toast.peer_connected'), description: t('toast.peer_connected.description', {peerId: dataConn.peer}) });
        addMessage({ senderId: dataConn.peer, peerName: dataConn.peer, type: 'system', content: `User ${dataConn.peer} connected.` }); // TODO: Localize

        dataConn.on('data', (data: any) => {
          const receivedMessage = data as Message;
          if (receivedMessage.type === 'file' || receivedMessage.type === 'voice') {
             const blob = new Blob([receivedMessage.fileData!], { type: receivedMessage.fileType });
             const url = URL.createObjectURL(blob);
             addMessage({ ...receivedMessage, senderId: dataConn.peer, peerName: dataConn.peer, fileUrl: url });
          } else {
            addMessage({ ...receivedMessage, senderId: dataConn.peer, peerName: dataConn.peer });
          }
        });
        dataConn.on('close', () => handleDisconnect(false, `Connection with ${dataConn.peer} closed.`)); // TODO: Localize
        dataConn.on('error', (err) => handleDisconnect(false, `Connection error with ${dataConn.peer}: ${err.message}`)); // TODO: Localize
      });

      newPeer.on('call', async (mediaConn) => {
        callRef.current = mediaConn;
        const isIncomingVoice = mediaConn.metadata?.isVoiceCall;
        setIsVoiceCall(isIncomingVoice);
        
        // TODO: Localize confirm message
        const confirmation = confirm(`${mediaConn.peer} is ${isIncomingVoice ? 'voice' : 'video'} calling you. Answer?`);
        if (confirmation) {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: !isIncomingVoice, audio: true });
            localStreamRef.current = stream;
            mediaConn.answer(stream);
            setupCallListeners(mediaConn);
          } catch (err) {
            console.error("Failed to get local media stream:", err);
            // TODO: Localize toast
            toast({ title: "Call Error", description: "Failed to access camera/microphone.", variant: "destructive" });
            mediaConn.close();
            endCall(false, "Failed to access media for incoming call.");
          }
        } else {
          mediaConn.close(); 
          addMessage({ type: 'system', senderId: 'system', content: `You declined the call from ${mediaConn.peer}.`}); // TODO: Localize
        }
      });

      newPeer.on('disconnected', () => {
        // TODO: Localize toast
        toast({ title: "PeerJS Disconnected", description: "Disconnected from PeerJS server. You can try reconnecting.", variant: "destructive" });
        setIsPeerDisconnected(true);
        setMyPeerId(null);
        setIsPeerInitialized(false);
        if (callRef.current || isCallInProgress) {
            endCall(false, "Disconnected from PeerJS server during call.");
        }
      });

      newPeer.on('error', (err) => {
        console.error("PeerJS Error: ", err);
        let displayError = `PeerJS Error: ${err.message || err.type}`; // Default, TODO: Localize parts
        let shouldEndActiveCall = false;

         if (err.type === 'peer-unavailable') {
            displayError = `Peer ${connectedRemotePeerId || 'unknown'} is unavailable.`;
            setIsConnecting(false);
            if (connectedRemotePeerId && (connRef.current || callRef.current)) { 
                handleDisconnect(false, displayError); 
            }
        } else if (['network', 'server-error', 'socket-error', 'socket-closed', 'webrtc'].includes(err.type)) {
             const specificError = 
                err.type === 'socket-closed' ? "Socket closed unexpectedly. Try reconnecting." :
                "Lost connection to PeerJS server or network issue.";
             displayError = specificError;
             setIsPeerDisconnected(true);
             setIsPeerInitialized(false);
             setMyPeerId(null);
             shouldEndActiveCall = true;
        } else if (err.type === 'unavailable-id') {
            displayError = "ID already taken or invalid.";
            setIsPeerDisconnected(true); 
            setIsPeerInitialized(false);
            setMyPeerId(null);
        } else if (err.type === 'browser-incompatible') {
            displayError = "Browser not supported for WebRTC.";
        } else if (err.message?.includes("retrieve ID") || err.message?.includes("Could not get an ID from the server")) {
             displayError = "Error retrieving ID from PeerJS server. Check server config or network.";
             setIsPeerDisconnected(true);
             setIsPeerInitialized(false);
             setMyPeerId(null);
        }
        
        setConnectionError(displayError);
        // TODO: Localize toast title
        toast({ title: "PeerJS System Error", description: displayError, variant: "destructive" });

        if (shouldEndActiveCall && (callRef.current || isCallInProgress)) {
            endCall(false, `Call ended due to PeerJS error: ${displayError}`);
        }
      });
      
    } catch (error: any) {
      console.error("Failed to initialize PeerJS:", error);
      const initErrorMsg = `Could not initialize PeerJS: ${error.message || String(error)}. Ensure PeerJS server is accessible.`; // TODO: Localize
      toast({ title: "Initialization Error", description: initErrorMsg, variant: "destructive" });
      setConnectionError(initErrorMsg);
      setIsPeerInitialized(false);
      setIsPeerDisconnected(true);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addMessage, toast, endCall, isCallInProgress, connectedRemotePeerId, t])); // Added t

  useEffect(() => {
    if (!isPeerConnectionAttempted) {
        initializePeer(peerJSConfig);
    }
    return () => {
      endCall(true, "Closing BreezeChat page."); 
       if (peerRef.current && !peerRef.current.destroyed) {
         peerRef.current.destroy();
       }
       if (connRef.current && connRef.current.open) {
         connRef.current.close();
       }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initializePeer]); // initializePeer is memoized

  const handlePeerJSConfigChange = (newConfig: Partial<PeerJSConfig>) => {
    const updatedConfig = {...peerJSConfig, ...newConfig};
    setPeerJSConfig(updatedConfig);
    initializePeer(updatedConfig); 
    toast({ title: t('toast.config_updated'), description: t('toast.config_updated.description') });
  };
  
  const handleReconnectPeer = () => {
    toast({title: t('toast.reinitializing'), description: t('toast.reinitializing.description')});
    setConnectionError(null);
    initializePeer(peerJSConfig);
  };

  const connectToPeer = (remoteId: string) => {
    if (!peerRef.current || !myPeerId || !isPeerInitialized) {
      const errorMsg = t('connection_panel.error.peer_not_initialized');
      setConnectionError(errorMsg);
      toast({title: t('toast.connection_failed.peer_not_ready'), description: errorMsg, variant: "destructive"});
      return;
    }
    if (remoteId === myPeerId) {
      const errorMsg = t('connection_panel.error.cannot_connect_self');
      setConnectionError(errorMsg);
      toast({title: "Connection Error", description: errorMsg, variant: "destructive"}); // TODO: Localize title
      return;
    }

    setIsConnecting(true);
    setConnectionError(null);

    if (connRef.current && connRef.current.open) { 
        handleDisconnect(true, "Switching to a new peer connection."); // TODO: Localize
    }

    const dataConn = peerRef.current.connect(remoteId, { reliable: true });
    if (!dataConn) {
        setConnectionError("Failed to create connection. Peer object might be invalid or server unavailable."); // TODO: Localize
        setIsConnecting(false);
        return;
    }
    connRef.current = dataConn;

    dataConn.on('open', () => {
      setConnectedRemotePeerId(remoteId);
      setIsConnecting(false);
      setActiveMobileView('chat');
      toast({ title: t('toast.connection_established'), description: t('toast.connection_established.description', {remoteId}) });
      addMessage({ senderId: 'me', peerName: myPeerId || 'Me', type: 'system', content: `You connected to ${remoteId}.` }); // TODO: Localize
    });
    dataConn.on('data', (data: any) => {
        const receivedMessage = data as Message;
         if (receivedMessage.type === 'file' || receivedMessage.type === 'voice') {
            const blob = new Blob([receivedMessage.fileData!], { type: receivedMessage.fileType });
            const url = URL.createObjectURL(blob);
            addMessage({ ...receivedMessage, senderId: remoteId, peerName: remoteId, fileUrl: url });
        } else {
          addMessage({ ...receivedMessage, senderId: remoteId, peerName: remoteId });
        }
    });
    dataConn.on('close', () => handleDisconnect(false, `Connection with ${remoteId} closed.`)); // TODO: Localize
    dataConn.on('error', (err) => {
        const errMsg = `Connection error with ${remoteId}: ${err.message || err.type}`; // TODO: Localize
        toast({title: "Connection Error", description: errMsg, variant: "destructive"}); // TODO: Localize title
        handleDisconnect(false, errMsg); 
        setIsConnecting(false); 
    });
  };

  const handleDisconnect = useCallback((isInitiator: boolean = true, reason?: string) => {
    const remotePeer = connRef.current?.peer || callRef.current?.peer || connectedRemotePeerId;
    // TODO: Localize actualReason
    const actualReason = reason || (isInitiator ? "You disconnected." : `Disconnected from ${remotePeer || 'peer'}.`);
    
    if (callRef.current || isCallInProgress) {
        endCall(isInitiator, actualReason);
    }

    if (isInitiator && connRef.current && connRef.current.open) {
        connRef.current.close();
    }
    
    setConnectedRemotePeerId(null);
    if (connRef.current) { 
        connRef.current = null;
    }
    
    addMessage({senderId: 'system', type: 'system', content: actualReason});
    if (!( (callRef.current || isCallInProgress) && reason?.includes("Call ended"))) {
        toast({ title: t('toast.disconnected'), description: actualReason });
    }
    if (isMobile) setActiveMobileView('connect');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addMessage, toast, endCall, isCallInProgress, connectedRemotePeerId, isMobile, t]);


  const sendMessage = (text: string) => {
    if (connRef.current && connRef.current.open) {
      const messageId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const message: Message = { id: messageId, senderId: 'me', type: 'text', content: text, timestamp: Date.now(), status: 'sending' };
      setMessages(prev => [...prev, message]);
      try {
        connRef.current.send(message);
        updateMessageStatus(message.id, 'sent');
      } catch (error) {
        updateMessageStatus(message.id, 'failed');
        console.error("Send message error:", error);
        toast({title: "Send Error", description: "Failed to send message.", variant: "destructive"}); // TODO: Localize
      }
    } else {
        toast({title: "Not Connected", description: "Cannot send message, no active connection.", variant: "destructive"}); // TODO: Localize
    }
  };

  const sendFile = async (file: File) => {
    if (connRef.current && connRef.current.open) {
      const messageId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const fileData = await file.arrayBuffer();
      const message: Message = {
        id: messageId,
        senderId: 'me',
        type: 'file',
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        fileData: fileData, 
        timestamp: Date.now(),
        status: 'sending',
      };
      setMessages(prev => [...prev, {...message, fileUrl: URL.createObjectURL(file) }]); 
      try {
        const { fileUrl, ...messageToSend } = message; 
        connRef.current.send(messageToSend); 
        updateMessageStatus(message.id, 'sent');
        toast({ title: "File Sent", description: `${file.name} sent.` }); // TODO: Localize
      } catch (error) {
        updateMessageStatus(message.id, 'failed');
        console.error("Send file error:", error);
        toast({title: "File Error", description: `Failed to send ${file.name}.`, variant: "destructive"}); // TODO: Localize
      }
    } else {
        toast({title: "Not Connected", description: "Cannot send file, no active connection.", variant: "destructive"}); // TODO: Localize
    }
  };

  const sendVoiceMessage = async (audioBlob: Blob, duration: number) => {
    if (connRef.current && connRef.current.open) {
      const messageId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const audioBuffer = await audioBlob.arrayBuffer();
      const message: Message = {
        id: messageId,
        senderId: 'me',
        type: 'voice',
        fileName: `voice-message-${Date.now()}.${audioBlob.type.split('/')[1] || 'webm'}`,
        fileSize: audioBlob.size,
        fileType: audioBlob.type,
        fileData: audioBuffer,
        duration: duration,
        timestamp: Date.now(),
        status: 'sending',
      };
      setMessages(prev => [...prev, {...message, fileUrl: URL.createObjectURL(audioBlob) }]);
      try {
        const { fileUrl, ...messageToSend } = message;
        connRef.current.send(messageToSend);
        updateMessageStatus(message.id, 'sent');
        toast({ title: "Voice Message Sent" }); // TODO: Localize
      } catch (error) {
        updateMessageStatus(message.id, 'failed');
        console.error("Send voice message error:", error);
        toast({title: "Voice Message Error", description: "Failed to send voice message.", variant: "destructive"}); // TODO: Localize
      }
    } else {
      toast({title: "Not Connected", description: "Cannot send voice message, no active connection.", variant: "destructive"}); // TODO: Localize
    }
  };


  const setupCallListeners = (mc: MediaConnection) => {
    mc.on('stream', (stream) => {
      setRemoteStream(stream);
      setIsCallModalOpen(true);
      setIsCallInProgress(true);
      addMessage({ type: 'call-start', senderId: mc.peer, peerName: mc.peer, isVoiceCall: mc.metadata?.isVoiceCall});
    });
    mc.on('close', () => endCall(false, "Call ended by peer.")); // TODO: Localize
    mc.on('error', (err) => {
      console.error("MediaConnection Error: ", err);
      endCall(false, `Call error: ${err.message}`); // TODO: Localize
      toast({ title: "Call Error", description: err.message, variant: "destructive" }); // TODO: Localize
    });
    callRef.current = mc; 
  };

  const startCall = async (video: boolean) => {
    if (!peerRef.current || !connectedRemotePeerId || !isPeerInitialized) {
      toast({ title: "Call Error", description: "Cannot start call. PeerJS not ready or not connected.", variant: "destructive" }); // TODO: Localize
      return;
    }
    if (isCallInProgress){
      toast({ title: "Call Info", description: "A call is already in progress.", variant: "default" }); // TODO: Localize
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video, audio: true });
      localStreamRef.current = stream;
      setIsLocalVideoOff(!video); 
      setIsMicMuted(false);

      const mediaConn = peerRef.current.call(connectedRemotePeerId, stream, { metadata: { isVoiceCall: !video } });
      if (!mediaConn) {
        toast({ title: "Call Error", description: "Failed to initiate call with peer.", variant: "destructive" }); // TODO: Localize
        localStreamRef.current?.getTracks().forEach(track => track.stop());
        localStreamRef.current = null;
        return;
      }
      setIsVoiceCall(!video);
      setupCallListeners(mediaConn); 
    } catch (err) {
      console.error("Failed to get local media stream for outgoing call:", err);
      toast({ title: "Media Access Error", description: "Failed to access camera/microphone. Check permissions.", variant: "destructive" }); // TODO: Localize
    }
  };

  const toggleMic = () => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks();
      if (audioTracks.length > 0) {
        audioTracks.forEach(track => track.enabled = !track.enabled);
        setIsMicMuted(prev => !prev);
      }
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
       if (videoTracks.length > 0) {
        const currentVideoState = videoTracks[0].enabled;
        videoTracks.forEach(track => track.enabled = !currentVideoState);
        setIsLocalVideoOff(currentVideoState); 
      }
    }
  };

  const Header = () => (
    <header className="p-4 border-b bg-card shadow-sm sticky top-0 z-10">
      <div className="container mx-auto flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Wind className="h-8 w-8 text-primary" />
          <h1 className="text-2xl font-bold text-primary">{t('app.title')}</h1>
        </div>
        <div className="flex items-center gap-2">
            {isMobile && connectedRemotePeerId && (
            <div className="flex gap-1">
                <Button variant={activeMobileView === 'connect' ? 'default': 'outline'} size="sm" onClick={() => setActiveMobileView('connect')}>
                <Users className="h-4 w-4 mr-1 md:mr-2" /> <span className="hidden md:inline">{t('app.mobile.connection')}</span>
                </Button>
                <Button variant={activeMobileView === 'chat' ? 'default': 'outline'}  size="sm" onClick={() => setActiveMobileView('chat')}>
                <MessageSquare className="h-4 w-4 mr-1 md:mr-2" />  <span className="hidden md:inline">{t('app.mobile.chat')}</span>
                </Button>
            </div>
            )}
            <LanguageSwitcher />
            <div className="flex items-center text-sm ml-2">
            {isPeerInitialized && !isPeerDisconnected ? <Wifi className="h-5 w-5 text-green-500 mr-1"/> : <WifiOff className="h-5 w-5 text-red-500 mr-1"/>}
            {isPeerInitialized && !isPeerDisconnected ? t('app.header.online') : t('app.header.offline')}
            </div>
        </div>
      </div>
    </header>
  );
  
  return (
    <div className="flex flex-col h-screen bg-background">
      <Header />
      <main className="flex-grow flex flex-col md:flex-row overflow-hidden">
        {isMobile ? (
          <div className="flex-grow p-2 sm:p-4 overflow-y-auto">
            {activeMobileView === 'connect' && (
              <ConnectionPanel
                myPeerId={myPeerId}
                connectedRemotePeerId={connectedRemotePeerId}
                onConnect={connectToPeer}
                onDisconnect={() => handleDisconnect(true, "Disconnected by user.")} // TODO: Localize
                isConnecting={isConnecting}
                connectionError={connectionError}
                peerJSConfig={peerJSConfig}
                onPeerJSConfigChange={handlePeerJSConfigChange}
                onReconnectPeer={handleReconnectPeer}
                isPeerDisconnected={isPeerDisconnected || !isPeerInitialized}
              />
            )}
            {activeMobileView === 'chat' && connectedRemotePeerId && (
              <ChatWindow
                messages={messages}
                myPeerId={myPeerId}
                connectedRemotePeerId={connectedRemotePeerId}
                onSendMessage={sendMessage}
                onSendFile={sendFile}
                onSendVoiceMessage={sendVoiceMessage}
                onStartVoiceCall={() => startCall(false)}
                onStartVideoCall={() => startCall(true)}
                isCallInProgress={isCallInProgress}
              />
            )}
             {activeMobileView === 'chat' && !connectedRemotePeerId && (
                 <Card className="h-full flex flex-col items-center justify-center text-center m-4">
                    <CardHeader>
                    <Users className="h-16 w-16 mx-auto text-muted-foreground" />
                    <CardTitle>{t('app.chat_area.no_active_chat.title')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                    <p className="text-muted-foreground">{t('app.chat_area.no_active_chat.description_mobile')}</p>
                    <Button onClick={() => setActiveMobileView('connect')} className="mt-4">{t('app.chat_area.no_active_chat.button')}</Button>
                    </CardContent>
                </Card>
            )}
          </div>
        ) : (
          <>
            <div className="w-full md:w-1/3 lg:w-1/4 p-4 border-r overflow-y-auto">
              <ConnectionPanel
                myPeerId={myPeerId}
                connectedRemotePeerId={connectedRemotePeerId}
                onConnect={connectToPeer}
                onDisconnect={() => handleDisconnect(true, "Disconnected by user.")} // TODO: Localize
                isConnecting={isConnecting}
                connectionError={connectionError}
                peerJSConfig={peerJSConfig}
                onPeerJSConfigChange={handlePeerJSConfigChange}
                onReconnectPeer={handleReconnectPeer}
                isPeerDisconnected={isPeerDisconnected || !isPeerInitialized}
              />
            </div>
            <div className="w-full md:w-2/3 lg:w-3/4 p-0 md:p-4 flex flex-col">
              {connectedRemotePeerId ? (
                <ChatWindow
                  messages={messages}
                  myPeerId={myPeerId}
                  connectedRemotePeerId={connectedRemotePeerId}
                  onSendMessage={sendMessage}
                  onSendFile={sendFile}
                  onSendVoiceMessage={sendVoiceMessage}
                  onStartVoiceCall={() => startCall(false)}
                  onStartVideoCall={() => startCall(true)}
                  isCallInProgress={isCallInProgress}
                />
              ) : (
                 <Card className="h-full flex flex-col items-center justify-center text-center m-4">
                    <CardHeader>
                    <Users className="h-16 w-16 mx-auto text-muted-foreground" />
                    <CardTitle>{t('app.chat_area.no_active_chat.title')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                    <p className="text-muted-foreground">{t('app.chat_area.no_active_chat.description_desktop')}</p>
                    </CardContent>
                </Card>
              )}
            </div>
          </>
        )}
      </main>
      {isCallModalOpen && (
        <CallModal
          isOpen={isCallModalOpen}
          isVoiceCall={isVoiceCall}
          localStream={localStreamRef.current}
          remoteStream={remoteStream}
          onClose={() => endCall(true, "Call ended by user.")} // TODO: Localize
          onToggleMic={toggleMic}
          onToggleVideo={toggleVideo}
          isMicMuted={isMicMuted}
          isLocalVideoOff={isLocalVideoOff}
          peerName={connectedRemotePeerId || undefined}
        />
      )}
      <Toaster />
    </div>
  );
}
