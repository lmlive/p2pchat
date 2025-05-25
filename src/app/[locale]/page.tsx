// This file is the original src/app/page.tsx, moved here.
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

    const callEndMessage = reason || (isInitiator ? t('chat_window.system_message.call_end_by_you') : t('chat_window.system_message.call_end_by_peer'));
    addMessage({ type: 'call-end', senderId: 'system', content: callEndMessage});
    if(isCallModalOpen) { 
        toast({ title: t('toast.call_ended_title'), description: reason || "" }); 
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addMessage, toast, isCallModalOpen, t]); 

  const initializePeer = useCallback(async (config: PeerJSConfig) => {
    if (callRef.current || isCallInProgress) {
        endCall(true, t('toast.reinitializing_peer_ending_call'));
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
          // Ensure default key for public server if key is 'peerjs' or empty
          if (config.key === 'peerjs' || !config.key) peerOptions.key = 'peerjs';
          else peerOptions.key = config.key; // Should not happen if host is 0.peerjs.com and key is not 'peerjs'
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
        toast({ title: t('toast.peerjs_online'), description: t('toast.peerjs_online.description', {id}) });
      });

      newPeer.on('connection', (dataConn) => {
        if (connRef.current && connRef.current.open && connRef.current.peer !== dataConn.peer) { 
            dataConn.close(); 
            addMessage({ type: 'system', content: t('toast.blocked_incoming_connection', {peerId: dataConn.peer}) });
            return;
        }
        connRef.current = dataConn;
        setConnectedRemotePeerId(dataConn.peer);
        setIsConnecting(false);
        setActiveMobileView('chat');
        toast({ title: t('toast.peer_connected'), description: t('toast.peer_connected.description', {peerId: dataConn.peer}) });
        addMessage({ senderId: dataConn.peer, peerName: dataConn.peer, type: 'system', content: t('toast.user_connected_message', {peerId: dataConn.peer}) }); 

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
        dataConn.on('close', () => handleDisconnect(false, t('toast.connection_closed_with_peer', {peerId: dataConn.peer})));
        dataConn.on('error', (err) => handleDisconnect(false, t('toast.connection_error_with_peer', {peerId: dataConn.peer, error: err.message})));
      });

      newPeer.on('call', async (mediaConn) => {
        callRef.current = mediaConn;
        const isIncomingVoice = mediaConn.metadata?.isVoiceCall;
        setIsVoiceCall(isIncomingVoice);
        
        const callType = isIncomingVoice ? t('call_modal.incoming_call_type.voice') : t('call_modal.incoming_call_type.video');
        const confirmation = confirm(t('call_modal.incoming_call_confirm', {peerId: mediaConn.peer, callType}));
        if (confirmation) {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: !isIncomingVoice, audio: true });
            localStreamRef.current = stream;
            mediaConn.answer(stream);
            setupCallListeners(mediaConn);
          } catch (err) {
            console.error("Failed to get local media stream:", err);
            toast({ title: t('toast.call_error_title'), description: t('toast.media_access_failed_description'), variant: "destructive" });
            mediaConn.close();
            endCall(false, t('toast.call_failed_media_access_incoming'));
          }
        } else {
          mediaConn.close(); 
          addMessage({ type: 'system', senderId: 'system', content: t('toast.call_declined_by_you', {peerId: mediaConn.peer})});
        }
      });

      newPeer.on('disconnected', () => {
        toast({ title: t('toast.peerjs_disconnected_title'), description: t('toast.peerjs_disconnected_description'), variant: "destructive" });
        setIsPeerDisconnected(true);
        setMyPeerId(null);
        setIsPeerInitialized(false);
        if (callRef.current || isCallInProgress) {
            endCall(false, t('toast.call_ended_peerjs_disconnected'));
        }
      });

      newPeer.on('error', (err) => {
        console.error("PeerJS Error: ", err);
        let displayError = t('toast.peerjs_error_generic', { type: err.type, message: err.message || ''});
        let shouldEndActiveCall = false;

         if (err.type === 'peer-unavailable') {
            displayError = t('toast.peer_unavailable_error', {peerId: connectedRemotePeerId || 'unknown'});
            setIsConnecting(false);
            if (connectedRemotePeerId && (connRef.current || callRef.current)) { 
                handleDisconnect(false, displayError); 
            }
        } else if (['network', 'server-error', 'socket-error', 'socket-closed', 'webrtc'].includes(err.type)) {
             displayError = err.type === 'socket-closed' ? t('toast.peerjs_socket_closed_error') : t('toast.peerjs_network_error');
             setIsPeerDisconnected(true);
             setIsPeerInitialized(false);
             setMyPeerId(null);
             shouldEndActiveCall = true;
        } else if (err.type === 'unavailable-id') {
            displayError = t('toast.peerjs_id_unavailable_error');
            setIsPeerDisconnected(true); 
            setIsPeerInitialized(false);
            setMyPeerId(null);
        } else if (err.type === 'browser-incompatible') {
            displayError = t('toast.peerjs_browser_incompatible_error');
        } else if (err.message?.includes("retrieve ID") || err.message?.includes("Could not get an ID from the server")) {
             displayError = t('toast.peerjs_id_retrieve_error');
             setIsPeerDisconnected(true);
             setIsPeerInitialized(false);
             setMyPeerId(null);
        }
        
        setConnectionError(displayError);
        toast({ title: t('toast.peerjs_system_error_title'), description: displayError, variant: "destructive" });

        if (shouldEndActiveCall && (callRef.current || isCallInProgress)) {
            endCall(false, t('toast.call_ended_due_to_peerjs_error', {error: displayError}));
        }
      });
      
    } catch (error: any) {
      console.error("Failed to initialize PeerJS:", error);
      const initErrorMsg = t('toast.peerjs_init_failed_error', { message: error.message || String(error) });
      toast({ title: t('toast.peerjs_init_failed_title'), description: initErrorMsg, variant: "destructive" });
      setConnectionError(initErrorMsg);
      setIsPeerInitialized(false);
      setIsPeerDisconnected(true);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addMessage, toast, endCall, isCallInProgress, connectedRemotePeerId, t]));

  useEffect(() => {
    if (!isPeerConnectionAttempted) {
        initializePeer(peerJSConfig);
    }
    return () => {
      endCall(true, t('toast.closing_breezechat_page')); 
       if (peerRef.current && !peerRef.current.destroyed) {
         peerRef.current.destroy();
       }
       if (connRef.current && connRef.current.open) {
         connRef.current.close();
       }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initializePeer]); 

  const handlePeerJSConfigChange = (newConfig: Partial<PeerJSConfig>) => {
    const updatedConfig = {...peerJSConfig, ...newConfig};
    setPeerJSConfig(updatedConfig);
    // End active call before re-initializing with new config
    if (callRef.current || isCallInProgress) {
        endCall(true, t('toast.peer_config_changed_ending_call'));
    }
    initializePeer(updatedConfig); 
    toast({ title: t('toast.config_updated'), description: t('toast.config_updated.description') });
  };
  
  const handleReconnectPeer = () => {
    toast({title: t('toast.reinitializing'), description: t('toast.reinitializing.description')});
    setConnectionError(null);
    // End active call before attempting reconnect
     if (callRef.current || isCallInProgress) {
        endCall(true, t('toast.reconnecting_peer_ending_call'));
    }
    initializePeer(peerJSConfig);
  };

  const connectToPeer = (remoteId: string) => {
    if (!peerRef.current || !myPeerId || !isPeerInitialized) {
      const errorMsg = t('connection_panel.error.peer_not_initialized');
      setConnectionError(errorMsg);
      toast({title: t('toast.connection_failed.title'), description: errorMsg, variant: "destructive"});
      return;
    }
    if (remoteId === myPeerId) {
      const errorMsg = t('connection_panel.error.cannot_connect_self');
      setConnectionError(errorMsg);
      toast({title: t('toast.connection_error.title'), description: errorMsg, variant: "destructive"});
      return;
    }

    setIsConnecting(true);
    setConnectionError(null);

    if (connRef.current && connRef.current.open) { 
        handleDisconnect(true, t('toast.switching_peer_connection')); 
    }

    const dataConn = peerRef.current.connect(remoteId, { reliable: true });
    if (!dataConn) {
        setConnectionError(t('toast.failed_to_create_connection_error')); 
        setIsConnecting(false);
        return;
    }
    connRef.current = dataConn;

    dataConn.on('open', () => {
      setConnectedRemotePeerId(remoteId);
      setIsConnecting(false);
      setActiveMobileView('chat');
      toast({ title: t('toast.connection_established'), description: t('toast.connection_established.description', {remoteId}) });
      addMessage({ senderId: 'me', peerName: myPeerId || t('chat_window.my_name_fallback'), type: 'system', content: t('toast.connected_to_peer_message', {remoteId})});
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
    dataConn.on('close', () => handleDisconnect(false, t('toast.connection_closed_with_peer', {peerId: remoteId})));
    dataConn.on('error', (err) => {
        const errMsg = t('toast.connection_error_with_peer', {peerId: remoteId, error: err.message || err.type});
        toast({title: t('toast.connection_error.title'), description: errMsg, variant: "destructive"});
        handleDisconnect(false, errMsg); 
        setIsConnecting(false); 
    });
  };

  const handleDisconnect = useCallback((isInitiator: boolean = true, reason?: string) => {
    const remotePeer = connRef.current?.peer || callRef.current?.peer || connectedRemotePeerId;
    const actualReason = reason || (isInitiator ? t('toast.disconnected_by_you') : t('toast.disconnected_from_peer', {peerId: remotePeer || t('chat_window.peer_fallback_name')}));
    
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
    if (!( (callRef.current || isCallInProgress) && reason?.includes(t('toast.call_ended_reason_fragment')))) { // Avoid double toast for call end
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
        toast({title: t('toast.send_error_title'), description: t('toast.send_message_failed_description'), variant: "destructive"});
      }
    } else {
        toast({title: t('toast.not_connected_title'), description: t('toast.cannot_send_message_not_connected'), variant: "destructive"});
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
        toast({ title: t('toast.file_sent_title'), description: t('toast.file_sent_description', {fileName: file.name}) });
      } catch (error) {
        updateMessageStatus(message.id, 'failed');
        console.error("Send file error:", error);
        toast({title: t('toast.file_error_title'), description: t('toast.file_send_failed_description', {fileName: file.name}), variant: "destructive"});
      }
    } else {
        toast({title: t('toast.not_connected_title'), description: t('toast.cannot_send_file_not_connected'), variant: "destructive"});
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
        toast({ title: t('toast.voice_message_sent_title') }); 
      } catch (error) {
        updateMessageStatus(message.id, 'failed');
        console.error("Send voice message error:", error);
        toast({title: t('toast.voice_message_error_title'), description: t('toast.voice_message_send_failed_description'), variant: "destructive"});
      }
    } else {
      toast({title: t('toast.not_connected_title'), description: t('toast.cannot_send_voice_not_connected'), variant: "destructive"});
    }
  };


  const setupCallListeners = (mc: MediaConnection) => {
    mc.on('stream', (stream) => {
      setRemoteStream(stream);
      setIsCallModalOpen(true);
      setIsCallInProgress(true);
      addMessage({ type: 'call-start', senderId: mc.peer, peerName: mc.peer, isVoiceCall: mc.metadata?.isVoiceCall});
    });
    mc.on('close', () => endCall(false, t('toast.call_ended_by_peer_message'))); 
    mc.on('error', (err) => {
      console.error("MediaConnection Error: ", err);
      endCall(false, t('toast.call_error_message', {error: err.message}));
      toast({ title: t('toast.call_error_title'), description: err.message, variant: "destructive" }); 
    });
    callRef.current = mc; 
  };

  const startCall = async (video: boolean) => {
    if (!peerRef.current || !connectedRemotePeerId || !isPeerInitialized) {
      toast({ title: t('toast.call_error_title'), description: t('toast.cannot_start_call_peer_not_ready'), variant: "destructive" }); 
      return;
    }
    if (isCallInProgress){
      toast({ title: t('toast.call_info_title'), description: t('toast.call_already_in_progress'), variant: "default" }); 
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video, audio: true });
      localStreamRef.current = stream;
      setIsLocalVideoOff(!video); 
      setIsMicMuted(false);

      const mediaConn = peerRef.current.call(connectedRemotePeerId, stream, { metadata: { isVoiceCall: !video } });
      if (!mediaConn) {
        toast({ title: t('toast.call_error_title'), description: t('toast.failed_to_initiate_call_with_peer'), variant: "destructive" }); 
        localStreamRef.current?.getTracks().forEach(track => track.stop());
        localStreamRef.current = null;
        return;
      }
      setIsVoiceCall(!video);
      setupCallListeners(mediaConn); 
    } catch (err) {
      console.error("Failed to get local media stream for outgoing call:", err);
      toast({ title: t('toast.media_access_error_title'), description: t('toast.failed_to_access_media_check_permissions'), variant: "destructive" });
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
                onDisconnect={() => handleDisconnect(true, t('toast.disconnected_by_user'))} 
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
                onDisconnect={() => handleDisconnect(true, t('toast.disconnected_by_user'))} 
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
          onClose={() => endCall(true, t('toast.call_ended_by_user'))} 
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
