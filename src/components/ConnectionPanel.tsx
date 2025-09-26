
"use client";

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Copy, Settings2, Zap, WifiOff, RefreshCw, LogOut, Swords, PlusCircle, ArrowRight, Loader2, QrCode } from 'lucide-react';
import type { PeerJSConfig, ConnectionMode } from '@/types';
import { useToast } from "@/hooks/use-toast";
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import QRCode from "react-qr-code";


const generateRoomName = () => {
    const adjectives = ["微风", "晴空", "静湖", "远山", "晨曦"];
    const nouns = ["小屋", "信使", "回声", "光影", "密语"];
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    const num = Math.floor(Math.random() * 900) + 100;
    return `${adj}${noun}${num}`;
};

interface ConnectionPanelProps {
  myPeerId: string | null;
  connectedRemotePeerId: string | null;
  connectionMode: ConnectionMode;
  onRoomConnect: (mode: 'create' | 'join', roomName: string) => void;
  onDisconnect: () => void;
  isConnecting: boolean;
  connectionError: string | null;
  peerJSConfig: PeerJSConfig;
  onPeerJSConfigChange: (newConfig: Partial<PeerJSConfig>) => void;
  onReconnectPeer: () => void;
  isPeerDisconnected: boolean;
}

export const ConnectionPanel: React.FC<ConnectionPanelProps> = ({
  myPeerId,
  connectedRemotePeerId,
  connectionMode,
  onRoomConnect,
  onDisconnect,
  isConnecting,
  connectionError,
  peerJSConfig,
  onPeerJSConfigChange,
  onReconnectPeer,
  isPeerDisconnected,
}) => {
  const { toast } = useToast();
  const [roomNameInput, setRoomNameInput] = useState('');
  const [showConfig, setShowConfig] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');

  useEffect(() => {
    // If the room is created, generate the QR code URL.
    if (connectionMode === 'created' && myPeerId && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('room', myPeerId);
      setQrCodeUrl(url.toString());
    } else {
      setQrCodeUrl('');
    }
  }, [connectionMode, myPeerId]);
  
  // Effect to auto-fill input from URL on load
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const roomFromUrl = urlParams.get('room');
      if (roomFromUrl && connectionMode === 'standby') {
        setRoomNameInput(roomFromUrl);
      }
    }
  }, [connectionMode]);

  const handleCopyToClipboard = (textToCopy: string | null) => {
    if (textToCopy) {
      navigator.clipboard.writeText(textToCopy);
      toast({ title: "已复制到剪贴板" });
    }
  };

  const handleGenerateRoomName = () => {
      setRoomNameInput(generateRoomName());
  };

  const isInteractionDisabled = isConnecting || !myPeerId || isPeerDisconnected || connectionMode === 'creating' || connectionMode === 'connecting';

  const getConnectionStatus = () => {
    if (isPeerDisconnected) return <Badge variant="destructive"><WifiOff className="mr-2 h-3 w-3"/>服务已断开</Badge>;
    switch (connectionMode) {
      case 'standby': return <Badge variant="outline">待机中</Badge>;
      case 'creating': return <Badge variant="secondary"><Loader2 className="mr-2 h-3 w-3 animate-spin" />正在创建...</Badge>;
      case 'created': return <Badge color="teal" variant="secondary"><QrCode className="mr-2 h-3 w-3"/>等待加入...</Badge>;
      case 'joining': return <Badge variant="secondary"><Loader2 className="mr-2 h-3 w-3 animate-spin" />准备加入...</Badge>;
      case 'connecting': return <Badge variant="secondary"><Loader2 className="mr-2 h-3 w-3 animate-spin" />正在连接...</Badge>;
      case 'connected': return <Badge variant="success"><Zap className="mr-2 h-3 w-3"/>已连接</Badge>;
      default: return null;
    }
  };

  const renderConnectionView = () => {
    if (connectionMode === 'connected') {
      return (
        <div className="space-y-4 text-center">
            <p className="text-sm font-medium text-green-600 dark:text-green-400 flex items-center justify-center">
              <Zap className="h-4 w-4 mr-2"/> 已连接到:
            </p>
            <p className="font-semibold text-lg break-all">{connectedRemotePeerId}</p>
            <Button onClick={onDisconnect} variant="destructive" className="w-full">
                <LogOut className="mr-2 h-4 w-4" /> 断开连接
            </Button>
        </div>
      );
    }
    
    if (connectionMode === 'creating' || connectionMode === 'connecting') {
        return (
             <div className="space-y-4 text-center">
                <div className="flex justify-center items-center h-24">
                   <Loader2 className="h-8 w-8 animate-spin text-primary"/>
                </div>
                <p className="text-muted-foreground">{
                    {
                        'creating': '正在创建房间...',
                        'connecting': '正在连接到对方...',
                    }[connectionMode]
                }</p>
                <Button onClick={onDisconnect} variant="outline" className="w-full">取消</Button>
            </div>
        )
    }

    if (connectionMode === 'created') {
        return (
            <div className="space-y-4 text-center">
                <p className="text-sm text-muted-foreground">房间已创建！分享房间名或让朋友扫描二维码加入：</p>
                <div 
                    className="flex items-center justify-center gap-2 p-3 rounded-md bg-muted cursor-pointer hover:bg-muted/80"
                    onClick={() => handleCopyToClipboard(myPeerId)}
                >
                    <span className="font-mono text-lg font-semibold text-primary break-all">{myPeerId}</span>
                    <Copy className="h-4 w-4 text-muted-foreground"/>
                </div>
                
                {qrCodeUrl && (
                  <div className="bg-white p-4 rounded-lg flex justify-center">
                    <QRCode
                      value={qrCodeUrl}
                      size={160}
                      level="M"
                      viewBox={`0 0 160 160`}
                    />
                  </div>
                )}
                
                <Button onClick={onDisconnect} variant="outline" className="w-full">取消</Button>
            </div>
        )
    }

    return (
        <div className="space-y-4">
            <div>
              <Label htmlFor="roomNameInput">房间名</Label>
              <div className="flex items-center gap-2">
                <Input
                    id="roomNameInput"
                    value={roomNameInput}
                    onChange={(e) => setRoomNameInput(e.target.value)}
                    placeholder="输入或生成一个房间名"
                    disabled={isInteractionDisabled}
                />
                 <TooltipProvider>
                    <Tooltip>
                    <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" onClick={handleGenerateRoomName} disabled={isInteractionDisabled}>
                            <RefreshCw className="h-4 w-4" />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>随机生成</p>
                    </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
                <Button
                onClick={() => onRoomConnect('create', roomNameInput)}
                disabled={!roomNameInput || isInteractionDisabled}
                variant="secondary"
                >
                    <PlusCircle className="mr-2 h-4 w-4" />
                    创建房间
                </Button>
                <Button
                onClick={() => onRoomConnect('join', roomNameInput)}
                disabled={!roomNameInput || isInteractionDisabled}
                >
                    <ArrowRight className="mr-2 h-4 w-4" />
                    加入房间
                </Button>
            </div>
        </div>
    );
  };


  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
                <span>连接</span>
                {getConnectionStatus()}
            </CardTitle>
            <TooltipProvider>
                <Tooltip>
                <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" onClick={() => setShowConfig(!showConfig)}>
                    <Settings2 className="h-5 w-5" />
                    </Button>
                </TooltipTrigger>
                <TooltipContent>
                    <p>PeerJS 服务器配置</p>
                </TooltipContent>
                </Tooltip>
            </TooltipProvider>
        </div>
        <CardDescription>通过房间名快速与他人建立连接。</CardDescription>
      </CardHeader>
      <CardContent className="flex-grow flex flex-col justify-center gap-4">
        
        {renderConnectionView()}

        {connectionError && <p className="text-sm text-destructive text-center">{connectionError}</p>}

      </CardContent>

      <CardFooter className="flex-col gap-4 pt-6 border-t">
        {myPeerId && connectionMode === 'standby' && (
          <div className="w-full space-y-1">
            <Label htmlFor="myPeerId" className="text-xs text-muted-foreground">您的临时 Peer ID (用于调试)</Label>
            <div className="flex items-center gap-2">
              <Input id="myPeerId" value={myPeerId} readOnly className="bg-muted/50 flex-grow h-8 text-xs" />
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="icon" onClick={() => handleCopyToClipboard(myPeerId)} className="h-8 w-8">
                      <Copy className="h-3 w-3" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>复制 ID</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </div>
        )}

        {isPeerDisconnected && (
            <div className="w-full flex items-center text-destructive text-sm p-2 rounded-md border border-destructive bg-destructive/10">
            <WifiOff className="h-4 w-4 mr-2"/>
            <span>与信令服务器断开。</span>
            <Button variant="link" size="sm" onClick={onReconnectPeer} className="ml-auto p-0 h-auto">重新连接</Button>
            </div>
        )}


        {showConfig && (
          <Card className="w-full bg-background/50">
            <CardHeader className="p-4">
              <CardTitle className="text-base">PeerJS 服务器</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-4 pt-0">
              <div>
                <Label htmlFor="peerHost">主机</Label>
                <Input id="peerHost" value={peerJSConfig.host} onChange={(e) => onPeerJSConfigChange({ host: e.target.value })} placeholder="例如: 0.peerjs.com" />
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <Label htmlFor="peerPort">端口</Label>
                  <Input id="peerPort" type="number" value={peerJSConfig.port} onChange={(e) => onPeerJSConfigChange({ port: parseInt(e.target.value) || 0 })} />
                </div>
                <div className="flex-1">
                  <Label htmlFor="peerPath">路径</Label>
                  <Input id="peerPath" value={peerJSConfig.path} onChange={(e) => onPeerJSConfigChange({ path: e.target.value })} />
                </div>
              </div>
               <div>
                <Label htmlFor="peerKey">API 密钥 (可选)</Label>
                <Input id="peerKey" value={peerJSConfig.key || ''} onChange={(e) => onPeerJSConfigChange({ key: e.target.value })} />
              </div>
              <div className="flex items-center space-x-2">
                <Input type="checkbox" id="peerSecure" checked={peerJSConfig.secure} onChange={(e) => onPeerJSConfigChange({ secure: e.target.checked })} className="h-4 w-4"/>
                <Label htmlFor="peerSecure" className="text-sm font-normal">安全连接 (SSL)</Label>
              </div>
            </CardContent>
          </Card>
        )}
      </CardFooter>
    </Card>
  );
};
