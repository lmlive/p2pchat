
"use client";

import { useEffect, useState, useRef, useCallback } from 'react';
import Peer, { DataConnection, MediaConnection } from 'peerjs';
import { ConnectionPanel } from '@/components/ConnectionPanel';
import { ChatWindow } from '@/components/ChatWindow';
import { CallModal } from '@/components/CallModal';
import type { Message, FileInfo, PeerJSConfig } from '@/types';
import { useToast } from "@/hooks/use-toast";
// Removed: import { useI18n } from '@/locales/client';
// Removed: import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { v4 as uuidv4 } from 'uuid'; // Assuming uuid is installed or install it: npm install uuid @types/uuid

// Helper function to generate a more human-readable-like ID (example)
const generateReadableId = () => {
  const adjectives = ["快", "蓝", "轻", "友善", "安静"];
  const nouns = ["猫", "狗", "鸟", "云", "星"];
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const num = Math.floor(Math.random() * 100);
  return `${adj}${noun}${num}`;
};


export default function BreezeChatPage() {
  // Removed: const t = useI18n();
  const { toast } = useToast();

  const [myPeer, setMyPeer] = useState<Peer | null>(null);
  const [myPeerId, setMyPeerId] = useState<string | null>(null);
  const [remotePeerIdInput, setRemotePeerIdInput] = useState('');
  const [connectedRemotePeerId, setConnectedRemotePeerId] = useState<string | null>(null);
  const [connection, setConnection] = useState<DataConnection | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [peerJSConfig, setPeerJSConfig] = useState<PeerJSConfig>({
    host: '0.peerjs.com', // Default public PeerJS server
    port: 443,
    path: '/peerjs',
    secure: true,
    // key: 'your-api-key' // only if your server requires it
  });
  const [isPeerDisconnected, setIsPeerDisconnected] = useState(false);

  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [isVoiceCall, setIsVoiceCall] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [currentCall, setCurrentCall] = useState<MediaConnection | null>(null);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isLocalVideoOff, setIsLocalVideoOff] = useState(false);
  const [isCallInProgress, setIsCallInProgress] = useState(false);
  
  const lastConnectedRemoteIdRef = useRef<string | null>(null);


  const initializePeer = useCallback((config: PeerJSConfig) => {
    if (myPeer) {
      myPeer.destroy();
      setMyPeer(null);
      setMyPeerId(null);
    }
    setIsPeerDisconnected(false);
    setConnectionError(null);
    
    // const newPeerId = generateReadableId(); // Generate a more friendly ID
    const newPeer = new Peer(undefined, { // Let PeerJS server assign ID
      host: config.host,
      port: config.port,
      path: config.path,
      secure: config.secure,
      key: config.key,
      debug: 2, // 0: none, 1: errors, 2: warnings/errors, 3: all logs
    });

    newPeer.on('open', (id) => {
      setMyPeerId(id);
      setMyPeer(newPeer);
      toast({ title: "连接成功", description: `您的 Peer ID 是: ${id}` });
      console.log('My peer ID is: ' + id);
      // Attempt to reconnect to last known peer if connection was dropped
      if (lastConnectedRemoteIdRef.current && lastConnectedRemoteIdRef.current !== id) {
          console.log("Attempting to reconnect to:", lastConnectedRemoteIdRef.current);
          handleConnect(lastConnectedRemoteIdRef.current, newPeer);
      }
    });

    newPeer.on('connection', (conn) => {
      console.log('Incoming connection from:', conn.peer);
      setupConnectionEventHandlers(conn);
      setConnection(conn);
      setConnectedRemotePeerId(conn.peer);
      lastConnectedRemoteIdRef.current = conn.peer; 
      addMessage({
        id: uuidv4(),
        type: 'system',
        content: `用户 ${conn.peer} 已连接。`,
        timestamp: Date.now(),
        senderId: 'system'
      });
    });

    newPeer.on('call', (call) => {
      console.log('Incoming call from:', call.peer);
      addMessage({
        id: uuidv4(),
        senderId: call.peer,
        peerName: call.peer,
        type: 'call-start',
        isVoiceCall: call.metadata?.isVoiceCall || false,
        timestamp: Date.now(),
      });
      setIsCallModalOpen(true);
      setIsVoiceCall(call.metadata?.isVoiceCall || false);
      setCurrentCall(call);
      setIsCallInProgress(true);

      navigator.mediaDevices.getUserMedia({ video: !call.metadata?.isVoiceCall, audio: true })
        .then(stream => {
          setLocalStream(stream);
          call.answer(stream);
          call.on('stream', (rStream) => {
            setRemoteStream(rStream);
          });
          call.on('close', handleEndCall);
          call.on('error', (err) => {
            console.error("Call error:", err);
            toast({ title: "通话错误", description: err.message, variant: "destructive" });
            handleEndCall();
          });
        })
        .catch(err => {
          console.error('Failed to get local stream for incoming call', err);
          toast({ title: "无法访问媒体设备", description: "请检查摄像头和麦克风权限。", variant: "destructive" });
          call.close(); // Decline call if media cannot be accessed
          setIsCallModalOpen(false);
          setIsCallInProgress(false);
        });
    });

    newPeer.on('disconnected', () => {
      console.warn('Peer disconnected from signaling server.');
      toast({ title: "与服务器断开连接", description: "尝试重新连接...", variant: "destructive" });
      setIsPeerDisconnected(true);
      // Optionally attempt to reconnect the Peer object to the server
      // newPeer.reconnect(); // This might not always work as expected depending on PeerJS version and server setup
    });

    newPeer.on('error', (err) => {
      console.error('PeerJS error:', err);
      setConnectionError(`PeerJS 错误: ${err.message} (类型: ${err.type})`);
      toast({ title: "PeerJS 错误", description: `${err.message} (类型: ${err.type})`, variant: "destructive" });
      if (err.type === 'network' || err.type === 'peer-unavailable' || err.type === 'server-error' || err.type === 'socket-error' || err.type === 'socket-closed') {
        setIsPeerDisconnected(true);
      }
       if (err.type === 'unavailable-id') {
        // If the ID is taken, try to re-initialize without a specific ID
        // This case is less likely if we let PeerJS server assign the ID
        console.log("ID unavailable, re-initializing Peer to get a new ID.");
        newPeer.destroy(); // ensure current peer is destroyed before creating a new one
        initializePeer(config); // Re-initialize to get a server-assigned ID
      }
    });
    return newPeer;
  }, [myPeer, toast]); // Added toast

  useEffect(() => {
    const newPeer = initializePeer(peerJSConfig);
    return () => {
      newPeer?.destroy();
      localStream?.getTracks().forEach(track => track.stop());
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peerJSConfig]); // Re-initialize if peerJSConfig changes


  const handlePeerJSConfigChange = (newConfig: Partial<PeerJSConfig>) => {
    setPeerJSConfig(prev => ({ ...prev, ...newConfig }));
    // Peer will re-initialize due to useEffect dependency on peerJSConfig
  };

  const handleReconnectPeer = () => {
    if (myPeer) {
      myPeer.destroy(); // Destroy the old peer instance
    }
    // Re-initialize peer. This will trigger the useEffect due to peerJSConfig reference not changing,
    // but it's better to call initializePeer directly or ensure a state change that triggers useEffect.
    // For simplicity, directly calling initializePeer to ensure it runs.
    setMyPeer(null); // Ensure old peer is cleared
    setMyPeerId(null); // Clear old ID
    initializePeer(peerJSConfig);
  };


  const addMessage = (newMessage: Omit<Message, 'id' | 'timestamp' | 'senderId' | 'status'> & { id?: string, timestamp?: number, senderId?: string, status?: MessageStatus, content?: string, isVoiceCall?: boolean }) => {
    const fullMessage: Message = {
      id: newMessage.id || uuidv4(),
      timestamp: newMessage.timestamp || Date.now(),
      senderId: newMessage.senderId || 'me', // default to 'me' if not specified
      status: newMessage.status || 'sent',
      ...newMessage,
    };
    setMessages(prev => [...prev, fullMessage]);
  };


  const setupConnectionEventHandlers = (conn: DataConnection) => {
    conn.on('open', () => {
      console.log('Connection established with:', conn.peer);
      setIsConnecting(false);
      setConnectionError(null);
      setConnection(conn);
      setConnectedRemotePeerId(conn.peer);
      lastConnectedRemoteIdRef.current = conn.peer;
      toast({ title: "聊天已连接", description: `已连接到 ${conn.peer}` });
      addMessage({
        type: 'system',
        content: `已连接到 ${conn.peer}。现在可以开始聊天了！`,
      });
    });

    conn.on('data', (data: any) => {
      console.log('Received data:', data);
      const receivedMsg = data as Message;
       if (receivedMsg.type === 'file') {
        const blob = new Blob([receivedMsg.fileData!], { type: receivedMsg.fileType });
        const fileUrl = URL.createObjectURL(blob);
        addMessage({ ...receivedMsg, senderId: conn.peer, fileUrl: fileUrl, status: 'delivered' });
      } else if (receivedMsg.type === 'voice') {
        const blob = new Blob([receivedMsg.fileData!], { type: receivedMsg.fileType });
        const fileUrl = URL.createObjectURL(blob);
        addMessage({ ...receivedMsg, senderId: conn.peer, fileUrl: fileUrl, status: 'delivered', duration: receivedMsg.duration });
      }
      else {
        addMessage({ ...receivedMsg, senderId: conn.peer, status: 'delivered' });
      }
    });

    conn.on('close', () => {
      console.log('Connection closed with:', conn.peer);
      toast({ title: "连接已断开", description: `${conn.peer} 已断开连接。`, variant: 'destructive'});
      addMessage({ type: 'system', content: `${conn.peer} 已断开连接。`});
      setConnectedRemotePeerId(null);
      setConnection(null);
      lastConnectedRemoteIdRef.current = null; 
      // Optionally, try to re-establish connection if the peer was dropped unexpectedly
      // This is complex due to not knowing if it was intentional.
      // For now, we let the user re-initiate.
    });

    conn.on('error', (err) => {
      console.error('Connection error with peer:', conn.peer, err);
      setConnectionError(`与 ${conn.peer} 连接错误: ${err.message}`);
      toast({ title: "连接错误", description: `与 ${conn.peer} 的连接发生错误: ${err.message}`, variant: "destructive"});
    });
  };

  const handleConnect = (remoteId: string, peerInstance?: Peer | null) => {
    const currentPeer = peerInstance || myPeer;
    if (!currentPeer || !remoteId) {
      setConnectionError("Peer 对象未初始化或远程 ID 为空。");
      return;
    }
    if (remoteId === myPeerId) {
      setConnectionError("不能连接到自己。");
      toast({ title: "操作无效", description: "不能连接到您自己的 Peer ID。", variant: "destructive"});
      return;
    }

    console.log(`Attempting to connect to: ${remoteId} with peer: ${currentPeer.id}`);
    setIsConnecting(true);
    setConnectionError(null);

    try {
      const conn = currentPeer.connect(remoteId, { reliable: true });
      if (!conn) {
          throw new Error("Failed to initiate connection. Peer.connect() returned undefined.");
      }
      setupConnectionEventHandlers(conn);
    } catch (error: any) {
        console.error("Error during connection attempt:", error);
        setIsConnecting(false);
        setConnectionError(`连接失败: ${error.message}`);
        toast({ title: "连接失败", description: error.message, variant: "destructive"});
    }
  };

  const handleDisconnect = () => {
    if (connection) {
      connection.close(); // This will trigger 'close' event on both sides
    }
    // Resetting state is handled by the 'close' event handler
  };

  const handleSendMessage = (text: string) => {
    if (connection && connection.open) {
      const message: Message = {
        id: uuidv4(),
        type: 'text',
        content: text,
        timestamp: Date.now(),
        senderId: 'me',
        status: 'sent'
      };
      connection.send(message);
      addMessage(message);
    } else {
      toast({ title: "无法发送消息", description: "没有活动的连接。", variant: "destructive"});
    }
  };

  const handleSendFile = (file: File) => {
    if (connection && connection.open) {
      const fileInfo: FileInfo = { name: file.name, size: file.size, type: file.type };
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          const arrayBuffer = event.target.result as ArrayBuffer;
          const message: Message = {
            id: uuidv4(),
            type: 'file',
            fileName: file.name,
            fileSize: file.size,
            fileType: file.type,
            fileData: arrayBuffer, // Sending ArrayBuffer
            timestamp: Date.now(),
            senderId: 'me',
            status: 'sending'
          };
          connection.send(message);
           // For display, create a URL for the sent file (optional, if you want to show preview/download for sender)
          const blob = new Blob([arrayBuffer], { type: file.type });
          const fileUrl = URL.createObjectURL(blob);
          addMessage({...message, fileUrl, status: 'sent'}); // Update UI
          toast({ title: "文件发送中", description: `正在发送文件: ${file.name}`});
        }
      };
      reader.onerror = () => {
         toast({ title: "文件读取错误", description: `无法读取文件: ${file.name}`, variant: "destructive"});
      };
      reader.readAsArrayBuffer(file);
    } else {
      toast({ title: "无法发送文件", description: "没有活动的连接。", variant: "destructive"});
    }
  };

  const handleSendVoiceMessage = (audioBlob: Blob, duration: number) => {
    if (connection && connection.open) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          const arrayBuffer = event.target.result as ArrayBuffer;
          const message: Message = {
            id: uuidv4(),
            type: 'voice',
            fileName: `voice-message-${Date.now()}.webm`, // Example filename
            fileSize: audioBlob.size,
            fileType: audioBlob.type,
            fileData: arrayBuffer,
            timestamp: Date.now(),
            senderId: 'me',
            status: 'sending',
            duration: duration,
          };
          connection.send(message);
          const fileUrl = URL.createObjectURL(audioBlob); // For local playback
          addMessage({...message, fileUrl, status: 'sent'});
          toast({ title: "语音消息已发送" });
        }
      };
      reader.onerror = () => {
         toast({ title: "语音消息读取错误", variant: "destructive"});
      };
      reader.readAsArrayBuffer(audioBlob);
    } else {
      toast({ title: "无法发送语音消息", description: "没有活动的连接。", variant: "destructive"});
    }
  };

  // Call Management
  const startCall = async (voiceOnly: boolean) => {
    if (!myPeer || !connectedRemotePeerId) {
      toast({ title: "无法开始通话", description: "未连接到 Peer 或 Peer ID 无效。", variant: "destructive" });
      return;
    }
    if (isCallInProgress) {
      toast({ title: "通话进行中", description: "已有通话正在进行中。", variant: "destructive" });
      return;
    }

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: !voiceOnly, audio: true });
      setLocalStream(mediaStream);
      
      const call = myPeer.call(connectedRemotePeerId, mediaStream, { metadata: { isVoiceCall: voiceOnly } });
      if (!call) {
        throw new Error("无法发起呼叫，myPeer.call 返回 undefined");
      }
      setCurrentCall(call);
      setIsCallModalOpen(true);
      setIsVoiceCall(voiceOnly);
      setIsCallInProgress(true);

      addMessage({
        type: 'call-start',
        isVoiceCall: voiceOnly,
        senderId: 'me',
        peerName: connectedRemotePeerId,
      });

      call.on('stream', (rStream) => {
        setRemoteStream(rStream);
      });
      call.on('close', handleEndCall);
      call.on('error', (err) => {
        console.error("Call error:", err);
        toast({ title: "通话错误", description: err.message, variant: "destructive" });
        handleEndCall();
      });
    } catch (err: any) {
      console.error('Failed to get local stream or start call', err);
      toast({ title: "无法开始通话", description: `请检查媒体权限或连接: ${err.message}`, variant: "destructive" });
      setIsCallModalOpen(false);
      setIsCallInProgress(false);
      localStream?.getTracks().forEach(track => track.stop());
      setLocalStream(null);
    }
  };

  const handleEndCall = () => {
    console.log("Call ended or close event received.");
    currentCall?.close();
    localStream?.getTracks().forEach(track => track.stop());
    
    addMessage({
        type: 'call-end',
        isVoiceCall: isVoiceCall, // Use the state of the call that just ended
    });

    setIsCallModalOpen(false);
    setLocalStream(null);
    setRemoteStream(null);
    setCurrentCall(null);
    setIsMicMuted(false);
    setIsLocalVideoOff(false);
    setIsCallInProgress(false);
    toast({ title: "通话已结束" });
  };
  
  const toggleMic = () => {
    if (localStream) {
      localStream.getAudioTracks().forEach(track => track.enabled = !track.enabled);
      setIsMicMuted(prev => !prev);
    }
  };

  const toggleVideo = () => {
    if (localStream) {
      localStream.getVideoTracks().forEach(track => track.enabled = !track.enabled);
      setIsLocalVideoOff(prev => !prev);
    }
  };


  return (
    <div className="flex h-screen bg-background text-foreground p-2 sm:p-4 gap-2 sm:gap-4">
      <div className="w-full sm:w-1/3 lg:w-1/4 xl:w-1/5 flex-shrink-0">
        <ConnectionPanel
          myPeerId={myPeerId}
          connectedRemotePeerId={connectedRemotePeerId}
          onConnect={(remoteId) => handleConnect(remoteId)}
          onDisconnect={handleDisconnect}
          isConnecting={isConnecting}
          connectionError={connectionError}
          peerJSConfig={peerJSConfig}
          onPeerJSConfigChange={handlePeerJSConfigChange}
          onReconnectPeer={handleReconnectPeer}
          isPeerDisconnected={isPeerDisconnected}
        />
      </div>
      <div className="flex-grow h-full min-w-0">
        <ChatWindow
          messages={messages}
          myPeerId={myPeerId}
          connectedRemotePeerId={connectedRemotePeerId}
          onSendMessage={handleSendMessage}
          onSendFile={handleSendFile}
          onSendVoiceMessage={handleSendVoiceMessage}
          onStartVoiceCall={() => startCall(true)}
          onStartVideoCall={() => startCall(false)}
          isCallInProgress={isCallInProgress}
        />
      </div>
      {isCallModalOpen && (
        <CallModal
          isOpen={isCallModalOpen}
          isVoiceCall={isVoiceCall}
          localStream={localStream}
          remoteStream={remoteStream}
          onClose={handleEndCall}
          onToggleMic={toggleMic}
          onToggleVideo={toggleVideo}
          isMicMuted={isMicMuted}
          isLocalVideoOff={isLocalVideoOff}
          peerName={connectedRemotePeerId || "对方"}
        />
      )}
    </div>
  );
}
