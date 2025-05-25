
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

const DEFAULT_PEERJS_CONFIG: PeerJSConfig = {
  host: '0.peerjs.com',
  port: 443,
  path: '/', 
  secure: true,
  key: 'peerjs', 
};

export default function BreezeChatPage() {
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
    
    if (callRef.current) { // Clear ref if it was set
        callRef.current = null;
    }
    setIsCallModalOpen(false);
    setIsCallInProgress(false); // Ensure this is reset

    const callEndMessage = reason || (isInitiator ? "You ended the call." : "Call ended.");
    addMessage({ type: 'call-end', senderId: 'system', content: callEndMessage});
    if(isOpen) { // Check if CallModal was open to avoid duplicate/unnecessary toasts
        toast({ title: "Call Ended", description: reason || "" });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addMessage, toast, isCallModalOpen]); // Added isCallModalOpen to deps for toast logic

  const initializePeer = useCallback(async (config: PeerJSConfig) => {
    // Comprehensive cleanup before initializing a new peer instance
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
    // Ensure any lingering local streams are stopped (should be handled by endCall if a call was active)
    if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => track.stop());
        localStreamRef.current = null;
    }

    setIsPeerConnectionAttempted(true);
    setIsPeerInitialized(false);
    setIsPeerDisconnected(false);
    setMyPeerId(null);
    setConnectionError(null);
    setConnectedRemotePeerId(null); // Ensure remote peer is also cleared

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
          peerOptions.key = 'peerjs';
       } else if (config.key) {
          peerOptions.key = config.key;
       }

      const newPeer = new PeerJs(peerOptions);
      peerRef.current = newPeer;

      newPeer.on('open', (id) => {
        setMyPeerId(id);
        setIsPeerInitialized(true);
        setIsPeerDisconnected(false);
        setConnectionError(null); 
        toast({ title: "PeerJS Online", description: `Your ID: ${id}` });
      });

      newPeer.on('connection', (dataConn) => {
        if (connRef.current && connRef.current.open && connRef.current.peer !== dataConn.peer) { 
            dataConn.close(); 
            addMessage({ type: 'system', content: `Blocked incoming connection from ${dataConn.peer} while already connected.`});
            return;
        }
        connRef.current = dataConn;
        setConnectedRemotePeerId(dataConn.peer);
        setIsConnecting(false);
        setActiveMobileView('chat');
        toast({ title: "Peer Connected", description: `User ${dataConn.peer} connected.` });
        addMessage({ senderId: dataConn.peer, peerName: dataConn.peer, type: 'system', content: `User ${dataConn.peer} connected.` });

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
        dataConn.on('close', () => handleDisconnect(false, `Connection with ${dataConn.peer} closed.`));
        dataConn.on('error', (err) => handleDisconnect(false, `Connection error with ${dataConn.peer}: ${err.message}`));
      });

      newPeer.on('call', async (mediaConn) => {
        callRef.current = mediaConn;
        const isIncomingVoice = mediaConn.metadata?.isVoiceCall;
        setIsVoiceCall(isIncomingVoice);
        
        const confirmation = confirm(`${mediaConn.peer} is ${isIncomingVoice ? 'voice' : 'video'} calling you. Answer?`);
        if (confirmation) {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: !isIncomingVoice, audio: true });
            localStreamRef.current = stream;
            mediaConn.answer(stream);
            setupCallListeners(mediaConn);
          } catch (err) {
            console.error("Failed to get local media stream:", err);
            toast({ title: "Call Error", description: "Failed to access camera/microphone.", variant: "destructive" });
            mediaConn.close();
            endCall(false, "Failed to access media for incoming call.");
          }
        } else {
          mediaConn.close(); 
          addMessage({ type: 'system', senderId: 'system', content: `You declined the call from ${mediaConn.peer}.`});
        }
      });

      newPeer.on('disconnected', () => {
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
        let displayError = `PeerJS Error: ${err.message || err.type}`;
        let shouldEndActiveCall = false;

         if (err.type === 'peer-unavailable') {
            displayError = `Peer ${connectedRemotePeerId || 'unknown'} is unavailable.`;
            setIsConnecting(false);
            if (connectedRemotePeerId && (connRef.current || callRef.current)) { // If was connected or in call
                handleDisconnect(false, displayError); // This will call endCall if needed
            }
        } else if (['network', 'server-error', 'socket-error', 'socket-closed', 'webrtc'].includes(err.type)) {
             const specificError = /* ... existing mapping ... */
                err.type === 'socket-closed' ? "Socket closed unexpectedly. Try reconnecting." :
                "Lost connection to PeerJS server or network issue.";
             displayError = specificError;
             setIsPeerDisconnected(true);
             setIsPeerInitialized(false);
             setMyPeerId(null);
             shouldEndActiveCall = true;
        } else if (err.type === 'unavailable-id') {
            displayError = "ID already taken or invalid.";
            setIsPeerDisconnected(true); // Assume server connection might be problematic
            setIsPeerInitialized(false);
            setMyPeerId(null);
        } else if (err.type === 'browser-incompatible') {
            displayError = "Browser not supported for WebRTC.";
        } else if (err.message?.includes("retrieve ID")) {
             displayError = "Error retrieving ID from PeerJS server. Check server config or network.";
             setIsPeerDisconnected(true);
             setIsPeerInitialized(false);
             setMyPeerId(null);
        }
        
        setConnectionError(displayError);
        toast({ title: "PeerJS System Error", description: displayError, variant: "destructive" });

        if (shouldEndActiveCall && (callRef.current || isCallInProgress)) {
            endCall(false, `Call ended due to PeerJS error: ${displayError}`);
        }
      });
      
    } catch (error: any) {
      console.error("Failed to initialize PeerJS:", error);
      const initErrorMsg = `Could not initialize PeerJS: ${error.message || String(error)}. Ensure PeerJS server is accessible.`;
      toast({ title: "Initialization Error", description: initErrorMsg, variant: "destructive" });
      setConnectionError(initErrorMsg);
      setIsPeerInitialized(false);
      setIsPeerDisconnected(true);
    }
  }, [addMessage, toast, endCall, isCallInProgress, connectedRemotePeerId]));

  useEffect(() => {
    if (!isPeerConnectionAttempted) {
        initializePeer(peerJSConfig);
    }
    return () => {
      endCall(true, "Closing BreezeChat page."); // Ensure call is ended on unmount
      // initializePeer already handles peerRef.current.destroy() and connRef.current.close()
      // and localStreamRef cleanup via endCall.
      // We can simplify the direct cleanup here if initializePeer handles it comprehensively at its start.
      // Or, let initializePeer's initial cleanup and endCall handle it.
       if (peerRef.current && !peerRef.current.destroyed) {
         peerRef.current.destroy();
       }
       if (connRef.current && connRef.current.open) {
         connRef.current.close();
       }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // initializePeer is memoized

  const handlePeerJSConfigChange = (newConfig: Partial<PeerJSConfig>) => {
    const updatedConfig = {...peerJSConfig, ...newConfig};
    setPeerJSConfig(updatedConfig);
    
    // endCall and other cleanup is now handled at the start of initializePeer
    initializePeer(updatedConfig); 
    toast({ title: "Configuration Updated", description: "Attempting to connect with new PeerJS settings." });
  };
  
  const handleReconnectPeer = () => {
    toast({title: "Re-initializing", description: "Creating new Peer connection..."});
    setConnectionError(null);
    // endCall and other cleanup is now handled at the start of initializePeer
    initializePeer(peerJSConfig);
  };

  const connectToPeer = (remoteId: string) => {
    if (!peerRef.current || !myPeerId || !isPeerInitialized) {
      setConnectionError("PeerJS not initialized or disconnected. Please wait or use Reconnect/Re-initialize.");
      toast({title: "Connection Failed", description: "PeerJS not ready.", variant: "destructive"});
      return;
    }
    if (remoteId === myPeerId) {
      setConnectionError("Cannot connect to yourself.");
      toast({title: "Connection Error", description: "Cannot connect to your own ID.", variant: "destructive"});
      return;
    }

    setIsConnecting(true);
    setConnectionError(null);

    if (connRef.current && connRef.current.open) { // Close existing before new
        handleDisconnect(true, "Switching to a new peer connection.");
    }


    const dataConn = peerRef.current.connect(remoteId, { reliable: true });
    if (!dataConn) {
        setConnectionError("Failed to create connection. Peer object might be invalid or server unavailable.");
        setIsConnecting(false);
        return;
    }
    connRef.current = dataConn;

    dataConn.on('open', () => {
      setConnectedRemotePeerId(remoteId);
      setIsConnecting(false);
      setActiveMobileView('chat');
      toast({ title: "Connection Established", description: `Connected to ${remoteId}.` });
      addMessage({ senderId: 'me', peerName: myPeerId || 'Me', type: 'system', content: `You connected to ${remoteId}.` });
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
    dataConn.on('close', () => handleDisconnect(false, `Connection with ${remoteId} closed.`));
    dataConn.on('error', (err) => {
        const errMsg = `Connection error with ${remoteId}: ${err.message || err.type}`;
        toast({title: "Connection Error", description: errMsg, variant: "destructive"});
        handleDisconnect(false, errMsg); // This will call endCall if needed
        setIsConnecting(false); 
    });
  };

  const handleDisconnect = useCallback((isInitiator: boolean = true, reason?: string) => {
    const remotePeer = connRef.current?.peer || callRef.current?.peer || connectedRemotePeerId;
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
    // Avoid duplicate toast if endCall already showed one for call ending due to this disconnect
    if (!( (callRef.current || isCallInProgress) && reason?.includes("Call ended"))) {
        toast({ title: "Disconnected", description: actualReason });
    }
    if (isMobile) setActiveMobileView('connect');
  }, [addMessage, toast, endCall, isCallInProgress, connectedRemotePeerId, isMobile]);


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
        toast({title: "Send Error", description: "Failed to send message.", variant: "destructive"});
      }
    } else {
        toast({title: "Not Connected", description: "Cannot send message, no active connection.", variant: "destructive"});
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
        toast({ title: "File Sent", description: `${file.name} sent.` });
      } catch (error) {
        updateMessageStatus(message.id, 'failed');
        console.error("Send file error:", error);
        toast({title: "File Error", description: `Failed to send ${file.name}.`, variant: "destructive"});
      }
    } else {
        toast({title: "Not Connected", description: "Cannot send file, no active connection.", variant: "destructive"});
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
        toast({ title: "Voice Message Sent" });
      } catch (error) {
        updateMessageStatus(message.id, 'failed');
        console.error("Send voice message error:", error);
        toast({title: "Voice Message Error", description: "Failed to send voice message.", variant: "destructive"});
      }
    } else {
      toast({title: "Not Connected", description: "Cannot send voice message, no active connection.", variant: "destructive"});
    }
  };


  const setupCallListeners = (mc: MediaConnection) => {
    mc.on('stream', (stream) => {
      setRemoteStream(stream);
      setIsCallModalOpen(true);
      setIsCallInProgress(true);
      addMessage({ type: 'call-start', senderId: mc.peer, peerName: mc.peer, isVoiceCall: mc.metadata?.isVoiceCall});
    });
    mc.on('close', () => endCall(false, "Call ended by peer."));
    mc.on('error', (err) => {
      console.error("MediaConnection Error: ", err);
      endCall(false, `Call error: ${err.message}`);
      toast({ title: "Call Error", description: err.message, variant: "destructive" });
    });
    callRef.current = mc; // Assign after listeners are set up
  };

  const startCall = async (video: boolean) => {
    if (!peerRef.current || !connectedRemotePeerId || !isPeerInitialized) {
      toast({ title: "Call Error", description: "Cannot start call. PeerJS not ready or not connected.", variant: "destructive" });
      return;
    }
    if (isCallInProgress){
      toast({ title: "Call Info", description: "A call is already in progress.", variant: "default" });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video, audio: true });
      localStreamRef.current = stream;
      setIsLocalVideoOff(!video); 
      setIsMicMuted(false);

      const mediaConn = peerRef.current.call(connectedRemotePeerId, stream, { metadata: { isVoiceCall: !video } });
      if (!mediaConn) {
        toast({ title: "Call Error", description: "Failed to initiate call with peer.", variant: "destructive" });
        localStreamRef.current?.getTracks().forEach(track => track.stop());
        localStreamRef.current = null;
        return;
      }
      setIsVoiceCall(!video);
      setupCallListeners(mediaConn); // This will set callRef.current
    } catch (err) {
      console.error("Failed to get local media stream for outgoing call:", err);
      toast({ title: "Media Access Error", description: "Failed to access camera/microphone. Check permissions.", variant: "destructive" });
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
          <h1 className="text-2xl font-bold text-primary">BreezeChat</h1>
        </div>
        {isMobile && connectedRemotePeerId && (
          <div className="flex gap-1">
            <Button variant={activeMobileView === 'connect' ? 'default': 'outline'} size="sm" onClick={() => setActiveMobileView('connect')}>
              <Users className="h-4 w-4 mr-1 md:mr-2" /> <span className="hidden md:inline">Connection</span>
            </Button>
            <Button variant={activeMobileView === 'chat' ? 'default': 'outline'}  size="sm" onClick={() => setActiveMobileView('chat')}>
              <MessageSquare className="h-4 w-4 mr-1 md:mr-2" />  <span className="hidden md:inline">Chat</span>
            </Button>
          </div>
        )}
         <div className="flex items-center text-sm">
          {isPeerInitialized && !isPeerDisconnected ? <Wifi className="h-5 w-5 text-green-500 mr-1"/> : <WifiOff className="h-5 w-5 text-red-500 mr-1"/>}
          {isPeerInitialized && !isPeerDisconnected ? "Online" : "Offline"}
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
                onDisconnect={() => handleDisconnect(true, "Disconnected by user.")}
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
                    <CardTitle>No Active Chat</CardTitle>
                    </CardHeader>
                    <CardContent>
                    <p className="text-muted-foreground">Connect to a peer to start chatting or switch to the Connection panel.</p>
                    <Button onClick={() => setActiveMobileView('connect')} className="mt-4">Go to Connection Panel</Button>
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
                onDisconnect={() => handleDisconnect(true, "Disconnected by user.")}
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
                    <CardTitle>No Active Chat</CardTitle>
                    </CardHeader>
                    <CardContent>
                    <p className="text-muted-foreground">Connect to a peer using the panel on the left to start chatting.</p>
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
          onClose={() => endCall(true, "Call ended by user.")}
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
