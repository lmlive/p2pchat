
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
  host: '0.peerjs.com', // Default public PeerJS server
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
  const [isPeerDisconnected, setIsPeerDisconnected] = useState(false);

  const { toast } = useToast();
  const isMobile = useIsMobile();
  const [activeMobileView, setActiveMobileView] = useState<'connect' | 'chat'>('connect');

  const addMessage = useCallback((newMessage: Omit<Message, 'id' | 'timestamp'>) => {
    setMessages(prev => [...prev, { ...newMessage, id: Date.now().toString() + Math.random(), timestamp: Date.now() }]);
  }, []);
  
  const updateMessageStatus = useCallback((messageId: string, status: Message['status']) => {
    setMessages(prev => prev.map(msg => msg.id === messageId ? { ...msg, status } : msg));
  }, []);

  const initializePeer = useCallback(async (config: PeerJSConfig) => {
    if (peerRef.current) {
      peerRef.current.destroy();
    }
    setIsPeerInitialized(false);
    setIsPeerDisconnected(false);
    setMyPeerId(null);
    setConnectionError(null); // Clear error on new initialization attempt

    try {
      const PeerJs = (await import('peerjs')).default;
      const peerOptions: Peer.PeerJSOption = {
        host: config.host,
        port: config.port,
        path: config.path,
        secure: config.secure,
        debug: 2 
      };
      peerOptions.key = config.key || 'peerjs';

      const newPeer = new PeerJs(undefined, peerOptions);

      newPeer.on('open', (id) => {
        setMyPeerId(id);
        setIsPeerInitialized(true);
        setIsPeerDisconnected(false);
        setConnectionError(null); 
        toast({ title: "PeerJS Connected", description: `Your ID: ${id}` });
      });

      newPeer.on('connection', (dataConn) => {
        if (connRef.current && connRef.current.open) { 
            dataConn.close(); 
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
          if (receivedMessage.type === 'file') {
             const blob = new Blob([receivedMessage.fileData!], { type: receivedMessage.fileType });
             const url = URL.createObjectURL(blob);
             addMessage({ ...receivedMessage, senderId: dataConn.peer, peerName: dataConn.peer, fileUrl: url });
          } else {
            addMessage({ ...receivedMessage, senderId: dataConn.peer, peerName: dataConn.peer });
          }
        });
        dataConn.on('close', () => handleDisconnect(false, "Peer disconnected."));
        dataConn.on('error', (err) => handleDisconnect(false, `Connection error: ${err.message}`));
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
          }
        } else {
          mediaConn.close(); 
        }
      });

      newPeer.on('disconnected', () => {
        toast({ title: "PeerJS Disconnected", description: "Disconnected from PeerJS server. You can try reconnecting.", variant: "destructive" });
        setIsPeerDisconnected(true);
        // Don't automatically try to reconnect here; let user initiate or use onReconnectPeer
      });

      newPeer.on('error', (err) => {
        console.error("PeerJS Error: ", err);
        let displayError = err.message;
        if (err.type === 'peer-unavailable') {
            displayError = `Peer ${connectedRemotePeerId || 'unknown'} is unavailable.`;
            setIsConnecting(false); // Important if this happens during an attempt to connect
        } else if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error' || err.type === 'unavailable-id' || err.type === 'browser-incompatible') {
             const specificError = err.type === 'unavailable-id' ? "ID already taken or invalid." : 
                                   err.type === 'browser-incompatible' ? "Browser not supported for WebRTC." :
                                   "Lost connection to PeerJS server.";
             displayError = specificError;
             setIsPeerDisconnected(true); // Assume disconnected if server/network error
        }
        
        setConnectionError(displayError);
        toast({ title: "PeerJS Error", description: displayError, variant: "destructive" });

        // If it's a critical error that means PeerJS itself is not functional, mark as not initialized
        if (['server-error', 'socket-error', 'browser-incompatible', 'webrtc'].includes(err.type)) {
            setIsPeerInitialized(false); // Forces re-init if user tries to reconnect
        }
      });
      peerRef.current = newPeer;
    } catch (error: any) {
      console.error("Failed to initialize PeerJS:", error);
      const initErrorMsg = `Could not initialize PeerJS: ${error.message || String(error)}`;
      toast({ title: "Initialization Error", description: initErrorMsg, variant: "destructive" });
      setConnectionError(initErrorMsg);
      setIsPeerInitialized(false); // Ensure it's marked as not initialized
    }
  }, [addMessage, toast, connectedRemotePeerId]);

  useEffect(() => {
    initializePeer(peerJSConfig);
    return () => {
      localStreamRef.current?.getTracks().forEach(track => track.stop());
      peerRef.current?.destroy();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peerJSConfig]); 

  const handlePeerJSConfigChange = (newConfig: Partial<PeerJSConfig>) => {
    setPeerJSConfig(prev => ({...prev, ...newConfig}));
  };
  
  const handleReconnectPeer = () => {
    if (peerRef.current && peerRef.current.disconnected && !peerRef.current.destroyed) {
      toast({title: "Reconnecting", description: "Attempting to reconnect to PeerJS server..."});
      setConnectionError(null); // Clear old errors
      peerRef.current.reconnect();
    } else if (!peerRef.current || peerRef.current.destroyed) {
      toast({title: "Re-initializing", description: "Peer object not available, re-initializing..."});
      setConnectionError(null);
      initializePeer(peerJSConfig); // This will create a new Peer instance
    } else if (isPeerInitialized && !isPeerDisconnected) {
       toast({title: "Already Connected", description: "PeerJS seems to be connected."});
    } else {
      toast({title: "Reconnection Attempt", description: "Trying to establish connection..."});
      setConnectionError(null);
      initializePeer(peerJSConfig); // Fallback to re-initialize if state is unclear
    }
  };

  const connectToPeer = (remoteId: string) => {
    if (!peerRef.current || !myPeerId || !isPeerInitialized) {
      setConnectionError("PeerJS not initialized or disconnected. Please wait or reconnect to the PeerJS server.");
      return;
    }
    if (remoteId === myPeerId) {
      setConnectionError("Cannot connect to yourself.");
      return;
    }

    setIsConnecting(true);
    setConnectionError(null);

    if (connRef.current) {
        connRef.current.close();
    }

    const dataConn = peerRef.current.connect(remoteId, { reliable: true });
    if (!dataConn) {
        setConnectionError("Failed to create connection. Peer object might be invalid.");
        setIsConnecting(false);
        return;
    }
    connRef.current = dataConn;

    dataConn.on('open', () => {
      setConnectedRemotePeerId(remoteId);
      setIsConnecting(false);
      setActiveMobileView('chat');
      toast({ title: "Connection Established", description: `Connected to ${remoteId}.` });
      addMessage({ senderId: remoteId, peerName: remoteId, type: 'system', content: `You connected to ${remoteId}.` });
    });
    dataConn.on('data', (data: any) => {
        const receivedMessage = data as Message;
        if (receivedMessage.type === 'file') {
            const blob = new Blob([receivedMessage.fileData!], { type: receivedMessage.fileType });
            const url = URL.createObjectURL(blob);
            addMessage({ ...receivedMessage, senderId: remoteId, peerName: remoteId, fileUrl: url });
        } else {
          addMessage({ ...receivedMessage, senderId: remoteId, peerName: remoteId });
        }
    });
    dataConn.on('close', () => handleDisconnect(false, "Connection closed by peer."));
    dataConn.on('error', (err) => {
        const errMsg = `Connection error with ${remoteId}: ${err.message}`;
        setConnectionError(errMsg);
        handleDisconnect(false, `Connection error: ${err.message}`);
        setIsConnecting(false); 
    });
  };

  const handleDisconnect = (isInitiator: boolean = true, reason?: string) => {
    if (isInitiator && connRef.current) connRef.current.close();
    if (isInitiator && callRef.current) callRef.current.close(); 
    
    if (callRef.current || isCallInProgress) endCall(isInitiator, "Disconnected from peer"); 

    setConnectedRemotePeerId(null);
    connRef.current = null;
    
    const disconnectMessage = reason || "Disconnected.";
    addMessage({id: Date.now().toString(), senderId: 'system', type: 'system', content: disconnectMessage, timestamp: Date.now()});
    toast({ title: "Disconnected", description: reason || "" });
    if (isMobile) setActiveMobileView('connect');
  };

  const sendMessage = (text: string) => {
    if (connRef.current && connRef.current.open) {
      const message: Message = { id: Date.now().toString(), senderId: 'me', type: 'text', content: text, timestamp: Date.now(), status: 'sending' };
      setMessages(prev => [...prev, message]);
      try {
        connRef.current.send(message);
        updateMessageStatus(message.id, 'sent');
      } catch (error) {
        updateMessageStatus(message.id, 'failed');
        console.error("Send message error:", error);
        toast({title: "Send Error", description: "Failed to send message.", variant: "destructive"});
      }
    }
  };

  const sendFile = async (file: File) => {
    if (connRef.current && connRef.current.open) {
      const fileData = await file.arrayBuffer();
      const message: Message = {
        id: Date.now().toString(),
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
        connRef.current.send(message); 
        updateMessageStatus(message.id, 'sent');
        toast({ title: "File Sent", description: `${file.name} sent.` });
      } catch (error) {
        updateMessageStatus(message.id, 'failed');
        console.error("Send file error:", error);
        toast({title: "File Error", description: `Failed to send ${file.name}.`, variant: "destructive"});
      }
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
    callRef.current = mc;
  };

  const startCall = async (video: boolean) => {
    if (!peerRef.current || !connectedRemotePeerId) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video, audio: true });
      localStreamRef.current = stream;
      setIsLocalVideoOff(!video); 
      setIsMicMuted(false);

      const mediaConn = peerRef.current.call(connectedRemotePeerId, stream, { metadata: { isVoiceCall: !video } });
      setIsVoiceCall(!video);
      setupCallListeners(mediaConn);
    } catch (err) {
      console.error("Failed to get local media stream for outgoing call:", err);
      toast({ title: "Call Error", description: "Failed to access camera/microphone.", variant: "destructive" });
    }
  };

  const endCall = (isInitiator: boolean = true, reason?: string) => {
    if (isInitiator && callRef.current) callRef.current.close();
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    setRemoteStream(null);
    callRef.current = null;
    setIsCallModalOpen(false);
    setIsCallInProgress(false);
    addMessage({ type: 'call-end', senderId: 'system', content: reason || "Call ended."});
    toast({ title: "Call Ended", description: reason || "" });
  };

  const toggleMic = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(track => track.enabled = !track.enabled);
      setIsMicMuted(prev => !prev);
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoEnabled = localStreamRef.current.getVideoTracks().some(track => track.enabled);
      localStreamRef.current.getVideoTracks().forEach(track => track.enabled = !videoEnabled);
      setIsLocalVideoOff(videoEnabled); 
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
      <Toaster />
    </div>
  );
}

