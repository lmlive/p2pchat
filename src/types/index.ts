
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'failed';

export interface Message {
  id: string;
  senderId: string; // 'me' or remotePeerId
  peerName?: string; // Display name of the peer
  type: 'text' | 'file' | 'system' | 'call-start' | 'call-end';
  content?: string; // for text messages, system messages
  fileName?: string;
  fileSize?: number;
  fileType?: string;
  fileUrl?: string; // for downloaded files, created with URL.createObjectURL
  fileData?: ArrayBuffer; // Used during transfer if needed directly
  timestamp: number;
  status?: MessageStatus;
  isVoiceCall?: boolean; // For call-start/call-end messages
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
