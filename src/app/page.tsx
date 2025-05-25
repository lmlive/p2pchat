
"use client";

import type Peer from 'peerjs';
import type { DataConnection, MediaConnection } from 'peerjs';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ConnectionPanel } from '@/components/ConnectionPanel';
import { ChatWindow } from '@/components/ChatWindow';
import { CallModal } from '@/components/CallModal';
import { Button } from '@/components/ui/button';
import { useToast } from "@/hooks/use-toast";
import { MessageSquare, Users, Wind, Wifi, WifiOff } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import type { Message, PeerJSConfig } from '@/types';
import { Toaster } from '@/components/ui/toaster';

const DEFAULT_PEERJS_CONFIG: PeerJSConfig = {
  host: '0.peerjs.com', // Default public PeerJS server
  port: 443,
  path: '/peerjs',
  secure: true,
  key: 'peerjs', // Default key for public server, often not needed explicitly for connection.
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

    try {
      // Dynamically import PeerJS to ensure it's client-side
      const PeerJs = (await import('peerjs')).default;
      const newPeer = new PeerJs(undefined, { // Let PeerServer assign an ID or provide one
        host: config.host,
        port: config.port,
        path: config.path,
        secure: config.secure,
        key: config.key || 'peerjs', // Provide default key if undefined
        debug: 2 // 0: none, 1: errors, 2: warnings, 3: all
      });

      newPeer.on('open', (id) => {
        setMyPeerId(id);
        setIsPeerInitialized(true);
        setIsPeerDisconnected(false);
        toast({ title: "PeerJS Connected", description: `Your ID: ${id}` });
      });

      newPeer.on('connection', (dataConn) => {
        if (connRef.current && connRef.current.open) { // Already connected to someone
            dataConn.close(); // Reject new connection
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
          mediaConn.close(); // Reject call
        }
      });

      newPeer.on('disconnected', () => {
        toast({ title: "PeerJS Disconnected", description: "Disconnected from PeerJS server. Attempting to reconnect...", variant: "destructive" });
        setIsPeerDisconnected(true);
        // peerRef.current?.reconnect(); // PeerJS handles this internally based on its logic. Manual prompt can be added too.
      });
      newPeer.on('error', (err) => {
        console.error("PeerJS Error: ", err);
        if (err.type === 'peer-unavailable') {
            setConnectionError(`Peer ${connectedRemotePeerId || 'unknown'} is unavailable.`);
            setIsConnecting(false);
        } else if (err.type === 'network') {
             toast({ title: "Network Error", description: "Lost connection to PeerJS server.", variant: "destructive" });
             setIsPeerDisconnected(true);
        } else {
            toast({ title: "PeerJS Error", description: err.message, variant: "destructive" });
        }
        // Potentially call handleDisconnect here if it's a critical peer error
      });
      peerRef.current = newPeer;
    } catch (error) {
      console.error("Failed to initialize PeerJS:", error);
      toast({ title: "Initialization Error", description: "Could not initialize PeerJS.", variant: "destructive" });
    }
  }, [addMessage, toast]);

  useEffect(() => {
    initializePeer(peerJSConfig);
    return () => {
      localStreamRef.current?.getTracks().forEach(track => track.stop());
      peerRef.current?.destroy();
    };
  }, [initializePeer, peerJSConfig]); // Re-initialize if config changes. Initial call moved to this effect.

  const handlePeerJSConfigChange = (newConfig: Partial<PeerJSConfig>) => {
    setPeerJSConfig(prev => ({...prev, ...newConfig}));
    // Re-initialization will be handled by the useEffect watching peerJSConfig
  };
  
  const handleReconnectPeer = () => {
    if (peerRef.current && peerRef.current.disconnected) {
      peerRef.current.reconnect();
    } else {
      // If peer doesn't exist or not in a state to reconnect, re-initialize
      initializePeer(peerJSConfig);
    }
  };

  const connectToPeer = (remoteId: string) => {
    if (!peerRef.current || !myPeerId) {
      setConnectionError("PeerJS not initialized. Please wait.");
      return;
    }
    if (remoteId === myPeerId) {
      setConnectionError("Cannot connect to yourself.");
      return;
    }

    setIsConnecting(true);
    setConnectionError(null);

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
    dataConn.on('error', (err) => handleDisconnect(false, `Connection error: ${err.message}`));
  };

  const handleDisconnect = (isInitiator: boolean = true, reason?: string) => {
    if (isInitiator && connRef.current) connRef.current.close();
    if (isInitiator && callRef.current) callRef.current.close();
    
    setConnectedRemotePeerId(null);
    connRef.current = null;
    callRef.current = null;
    setRemoteStream(null);
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    setIsCallModalOpen(false);
    setIsCallInProgress(false);
    setMessages(prev => [...prev, {id: Date.now().toString(), senderId: 'system', type: 'system', content: reason || "Disconnected.", timestamp: Date.now()}]);
    toast({ title: "Disconnected", description: reason || "" });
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
        fileData: fileData, // Send ArrayBuffer
        timestamp: Date.now(),
        status: 'sending',
      };
      setMessages(prev => [...prev, {...message, fileUrl: URL.createObjectURL(file) }]); // Show local preview
      try {
        connRef.current.send(message); // Send the whole message object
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
      setIsLocalVideoOff(!video); // If starting voice call, video is "off"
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
      setIsLocalVideoOff(videoEnabled); // if it was enabled, it's now off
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
          {isPeerInitialized ? <Wifi className="h-5 w-5 text-green-500 mr-1"/> : <WifiOff className="h-5 w-5 text-red-500 mr-1"/>}
          {isPeerInitialized ? "Online" : "Offline"}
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
                isPeerDisconnected={isPeerDisconnected}
              />
            )}
            {activeMobileView === 'chat' && (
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
                isPeerDisconnected={isPeerDisconnected}
              />
            </div>
            <div className="w-full md:w-2/3 lg:w-3/4 p-0 md:p-4 flex flex-col">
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

