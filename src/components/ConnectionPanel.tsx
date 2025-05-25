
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
import { useI18n } from '@/locales/client';
import { useToast } from "@/hooks/use-toast";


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
  const t = useI18n();
  const { toast } = useToast();
  const [remoteIdInput, setRemoteIdInput] = useState('');
  const [showConfig, setShowConfig] = useState(false);

  const handleCopyToClipboard = () => {
    if (myPeerId) {
      navigator.clipboard.writeText(myPeerId);
      toast({ title: t('connection_panel.id_copied') });
    }
  };

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>{t('connection_panel.title')}</span>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={() => setShowConfig(!showConfig)}>
                  <Settings2 className="h-5 w-5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t('connection_panel.peerjs_server_config')}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
        <CardDescription>{t('connection_panel.description')}</CardDescription>
      </CardHeader>
      <CardContent className="flex-grow flex flex-col gap-4">
        {myPeerId && (
          <div className="space-y-1">
            <Label htmlFor="myPeerId">{t('connection_panel.your_peer_id')}</Label>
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
                    <p>{t('connection_panel.copy_id')}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            {isPeerDisconnected && (
               <div className="flex items-center text-destructive text-sm p-2 rounded-md border border-destructive bg-destructive/10">
                <WifiOff className="h-4 w-4 mr-2"/>
                <span>{t('connection_panel.disconnected_message')}</span>
                <Button variant="link" size="sm" onClick={onReconnectPeer} className="ml-auto">{t('connection_panel.reconnect')}</Button>
              </div>
            )}
          </div>
        )}

        {showConfig && (
          <Card className="bg-background/50">
            <CardHeader>
              <CardTitle className="text-lg">{t('connection_panel.peerjs_server_config')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label htmlFor="peerHost">{t('connection_panel.host')}</Label>
                <Input id="peerHost" value={peerJSConfig.host} onChange={(e) => onPeerJSConfigChange({ host: e.target.value })} placeholder={t('connection_panel.host.placeholder')} />
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <Label htmlFor="peerPort">{t('connection_panel.port')}</Label>
                  <Input id="peerPort" type="number" value={peerJSConfig.port} onChange={(e) => onPeerJSConfigChange({ port: parseInt(e.target.value) || 0 })} />
                </div>
                <div className="flex-1">
                  <Label htmlFor="peerPath">{t('connection_panel.path')}</Label>
                  <Input id="peerPath" value={peerJSConfig.path} onChange={(e) => onPeerJSConfigChange({ path: e.target.value })} />
                </div>
              </div>
               <div>
                <Label htmlFor="peerKey">{t('connection_panel.api_key')}</Label>
                <Input id="peerKey" value={peerJSConfig.key || ''} onChange={(e) => onPeerJSConfigChange({ key: e.target.value })} placeholder={t('connection_panel.api_key.placeholder')}/>
              </div>
              <div className="flex items-center space-x-2">
                <Input type="checkbox" id="peerSecure" checked={peerJSConfig.secure} onChange={(e) => onPeerJSConfigChange({ secure: e.target.checked })} className="h-4 w-4"/>
                <Label htmlFor="peerSecure" className="text-sm font-normal">{t('connection_panel.use_secure')}</Label>
              </div>
              <p className="text-xs text-muted-foreground">{t('connection_panel.config_note')}</p>
            </CardContent>
          </Card>
        )}

        {connectedRemotePeerId ? (
          <div className="space-y-2">
            <p className="text-sm font-medium text-green-600 dark:text-green-400 flex items-center">
              <Zap className="h-4 w-4 mr-2"/> {t('connection_panel.connected_to', { peerId: connectedRemotePeerId })}
            </p>
            <Button onClick={onDisconnect} variant="destructive" className="w-full">{t('connection_panel.disconnect')}</Button>
          </div>
        ) : (
          <div className="space-y-2">
            <div>
              <Label htmlFor="remotePeerId">{t('connection_panel.remote_peer_id')}</Label>
              <Input
                id="remotePeerId"
                value={remoteIdInput}
                onChange={(e) => setRemoteIdInput(e.target.value)}
                placeholder={t('connection_panel.remote_peer_id.placeholder')}
                disabled={isConnecting || !myPeerId || isPeerDisconnected}
              />
            </div>
            <Button
              onClick={() => onConnect(remoteIdInput)}
              disabled={!remoteIdInput || isConnecting || !myPeerId || isPeerDisconnected}
              className="w-full"
            >
              {isConnecting ? t('connection_panel.connecting') : t('connection_panel.connect')}
            </Button>
          </div>
        )}
        {connectionError && <p className="text-sm text-destructive">{connectionError}</p>}
      </CardContent>
    </Card>
  );
};
