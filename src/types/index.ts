
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'failed';

export interface Message {
  id: string;
  senderId: string; // 'me' or remotePeerId
  peerName?: string; // Display name of the peer
  type: 'text' | 'file' | 'system' | 'call-start' | 'call-end' | 'voice';
  content?: string; // for text messages, system messages
  fileName?: string;
  fileSize?: number;
  fileType?: string; // MIME type for files and voice messages
  fileUrl?: string; // for downloaded files or playable voice messages, created with URL.createObjectURL
  fileData?: ArrayBuffer; // Used during transfer if needed directly
  timestamp: number;
  status?: MessageStatus;
  isVoiceCall?: boolean; // For call-start/call-end messages
  duration?: number; // For voice messages, in seconds
}

// Minimal FileData for PeerJS send, actual File object is preferred.
export interface FileInfo {
  name: string;
  size: number;
  type: string;
}

// For PeerJS server configuration
export interface PeerJSConfig {
  host: string;
  port: number;
  path: string;
  secure?: boolean;
  key?: string; // if using a specific API key for a PeerServer
}

// For Room-based connection
export interface RoomConnection {
  peerId: string;
  createdAt: number;
}

export type ConnectionMode = 'standby' | 'creating' | 'created' | 'joining' | 'polling' | 'connecting' | 'connected';
