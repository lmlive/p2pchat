
"use client";

import type React from 'react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Copy, Settings2, Zap, WifiOff } from 'lucide-react';
import type { PeerJSConfig } from '@/types';

interface ConnectionPanelProps {
  myPeerId: string | null;
  connectedRemotePeerId: string | null;
  onConnect: (remoteId: string) => void;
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
  onConnect,
  onDisconnect,
  isConnecting,
  connectionError,
  peerJSConfig,
  onPeerJSConfigChange,
  onReconnectPeer,
  isPeerDisconnected,
}) => {
  const [remoteIdInput, setRemoteIdInput] = useState('');
  const [showConfig, setShowConfig] = useState(false);

  const handleCopyToClipboard = () => {
    if (myPeerId) {
      navigator.clipboard.writeText(myPeerId);
      // Consider adding a toast notification here for "ID copied!"
    }
  };

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Connection</span>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={() => setShowConfig(!showConfig)}>
                  <Settings2 className="h-5 w-5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>PeerJS Server Configuration</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
        <CardDescription>Manage your PeerJS connection.</CardDescription>
      </CardHeader>
      <CardContent className="flex-grow flex flex-col gap-4">
        {myPeerId && (
          <div className="space-y-1">
            <Label htmlFor="myPeerId">Your Peer ID</Label>
            <div className="flex items-center gap-2">
              <Input id="myPeerId" value={myPeerId} readOnly className="bg-muted flex-grow" />
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="icon" onClick={handleCopyToClipboard}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Copy ID</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            {isPeerDisconnected && (
               <div className="flex items-center text-destructive text-sm p-2 rounded-md border border-destructive bg-destructive/10">
                <WifiOff className="h-4 w-4 mr-2"/>
                <span>Disconnected from PeerJS server.</span>
                <Button variant="link" size="sm" onClick={onReconnectPeer} className="ml-auto">Reconnect</Button>
              </div>
            )}
          </div>
        )}

        {showConfig && (
          <Card className="bg-background/50">
            <CardHeader>
              <CardTitle className="text-lg">PeerJS Server Config</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label htmlFor="peerHost">Host</Label>
                <Input id="peerHost" value={peerJSConfig.host} onChange={(e) => onPeerJSConfigChange({ host: e.target.value })} placeholder="Defaults to PeerJS public server" />
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <Label htmlFor="peerPort">Port</Label>
                  <Input id="peerPort" type="number" value={peerJSConfig.port} onChange={(e) => onPeerJSConfigChange({ port: parseInt(e.target.value) || 0 })} />
                </div>
                <div className="flex-1">
                  <Label htmlFor="peerPath">Path</Label>
                  <Input id="peerPath" value={peerJSConfig.path} onChange={(e) => onPeerJSConfigChange({ path: e.target.value })} />
                </div>
              </div>
               <div>
                <Label htmlFor="peerKey">API Key (Optional)</Label>
                <Input id="peerKey" value={peerJSConfig.key || ''} onChange={(e) => onPeerJSConfigChange({ key: e.target.value })} placeholder="If your server requires an API key"/>
              </div>
              <div className="flex items-center space-x-2">
                <Input type="checkbox" id="peerSecure" checked={peerJSConfig.secure} onChange={(e) => onPeerJSConfigChange({ secure: e.target.checked })} className="h-4 w-4"/>
                <Label htmlFor="peerSecure" className="text-sm font-normal">Use Secure Connection (SSL/TLS)</Label>
              </div>
              <p className="text-xs text-muted-foreground">Changes require re-initializing Peer connection (usually automatic).</p>
            </CardContent>
          </Card>
        )}

        {connectedRemotePeerId ? (
          <div className="space-y-2">
            <p className="text-sm font-medium text-green-600 dark:text-green-400 flex items-center">
              <Zap className="h-4 w-4 mr-2"/> Connected to: <span className="font-mono ml-1">{connectedRemotePeerId}</span>
            </p>
            <Button onClick={onDisconnect} variant="destructive" className="w-full">Disconnect</Button>
          </div>
        ) : (
          <div className="space-y-2">
            <div>
              <Label htmlFor="remotePeerId">Remote Peer ID</Label>
              <Input
                id="remotePeerId"
                value={remoteIdInput}
                onChange={(e) => setRemoteIdInput(e.target.value)}
                placeholder="Enter peer's ID to connect"
                disabled={isConnecting || !myPeerId || isPeerDisconnected}
              />
            </div>
            <Button
              onClick={() => onConnect(remoteIdInput)}
              disabled={!remoteIdInput || isConnecting || !myPeerId || isPeerDisconnected}
              className="w-full"
            >
              {isConnecting ? 'Connecting...' : 'Connect'}
            </Button>
          </div>
        )}
        {connectionError && <p className="text-sm text-destructive">{connectionError}</p>}
      </CardContent>
    </Card>
  );
};
