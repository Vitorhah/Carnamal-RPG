import { SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';

/**
 * Interface que representa o estado de reprodução sincronizado de uma sala.
 */
export interface PlaybackState {
  id?: string;
  room_id: string;
  track_url: string | null;
  started_at: string | null;
  is_playing: boolean;
  paused_position: number;
  volume: number;
  loop: boolean;
  updated_at?: string;
}

/**
 * Interface que representa uma faixa na biblioteca da mesa.
 */
export interface Track {
  id: string;
  room_id: string;
  name: string;
  url: string;
  source: 'upload' | 'link';
  created_at?: string;
}

export type PlaybackStateCallback = (state: PlaybackState | null) => void;
export type TracksCallback = (tracks: Track[]) => void;

/**
 * Sistema em TypeScript para sincronização de trilha sonora (OST) em mesas de RPG.
 * Utiliza exclusivamente Supabase (PostgreSQL + Realtime + Storage) e a API nativa
 * de áudio do navegador (HTMLAudioElement), sem bibliotecas externas.
 */
export class MusicSync {
  private supabase: SupabaseClient;
  private audio: HTMLAudioElement;
  private preloadAudio: HTMLAudioElement;
  private roomId: string | null = null;
  private isMaster: boolean = false;

  private playbackChannel: RealtimeChannel | null = null;
  private tracksChannel: RealtimeChannel | null = null;

  private clockOffset: number = 0; // Diferença em ms: serverTime - clientMidpoint
  private clockSyncInterval: number | null = null;
  private driftCheckInterval: number | null = null;

  private currentState: PlaybackState | null = null;
  private tracksList: Track[] = [];

  private stateSubscribers: Set<PlaybackStateCallback> = new Set();
  private tracksSubscribers: Set<TracksCallback> = new Set();

  private pendingPlayState: PlaybackState | null = null;
  private unlockListenersAttached: boolean = false;
  private interactionHandler: (() => void) | null = null;

  private isDestroyed: boolean = false;
  private useFallbackTable: boolean = false;
  private rpcUnavailable: boolean = false;
  private audioDataCache: Map<string, string> = new Map();
  private resolvingTrackUrls: Set<string> = new Set();
  private appliedTrackIdentifier: string | null = null;

  constructor(supabaseClient: SupabaseClient) {
    this.supabase = supabaseClient;

    // Inicialização do elemento de áudio principal
    this.audio = new Audio();
    this.audio.preload = 'auto';

    // Elemento auxiliar para pré-carregamento suave
    this.preloadAudio = new Audio();
    this.preloadAudio.preload = 'auto';
    this.preloadAudio.volume = 0;

    // Se a faixa chegar ao final e não for loop, atualiza o estado local
    this.audio.addEventListener('ended', () => {
      if (this.currentState && !this.currentState.loop) {
        if (this.isMaster) {
          this.stop().catch(console.warn);
        }
      }
    });

    // Tratamento de erro nativo do elemento de áudio
    this.audio.addEventListener('error', (e) => {
      console.warn('[MusicSync] Aviso no elemento de áudio:', e);
    });
  }

  private isMissingSchemaError(err: any): boolean {
    if (!err) return false;
    const code = String(err.code || '');
    const msg = String(err.message || err.details || '').toLowerCase();
    return (
      code === 'PGRST205' ||
      code === 'PGRST202' ||
      code === '42P01' ||
      code === '42883' ||
      msg.includes('schema cache') ||
      msg.includes('could not find the table') ||
      msg.includes('could not find the function') ||
      msg.includes('does not exist')
    );
  }

  private getFallbackStateId(): string {
    return `OST_STATE_${this.roomId || 'default-table'}`;
  }

  private getFallbackTracksId(): string {
    return `OST_TRACKS_${this.roomId || 'default-table'}`;
  }

  private getLocalStateKey(): string {
    return `demologia_ost_state_${this.roomId || 'default-table'}`;
  }

  private getLocalTracksKey(): string {
    return `demologia_ost_tracks_${this.roomId || 'default-table'}`;
  }

  private loadLocalState(): PlaybackState | null {
    try {
      const raw = localStorage.getItem(this.getLocalStateKey());
      if (raw) return JSON.parse(raw) as PlaybackState;
    } catch {}
    return null;
  }

  private saveLocalState(state: PlaybackState | null): void {
    try {
      if (state) {
        localStorage.setItem(this.getLocalStateKey(), JSON.stringify(state));
      } else {
        localStorage.removeItem(this.getLocalStateKey());
      }
    } catch {}
  }

  private loadLocalTracks(): Track[] {
    try {
      const raw = localStorage.getItem(this.getLocalTracksKey());
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  }

  private saveLocalTracks(tracks: Track[]): void {
    try {
      localStorage.setItem(this.getLocalTracksKey(), JSON.stringify(tracks));
    } catch {}
  }

  private broadcastState(state: PlaybackState): void {
    if (!this.playbackChannel) return;
    this.playbackChannel
      .send({
        type: 'broadcast',
        event: 'playback_state',
        payload: state,
      })
      .catch(() => {});
  }

  private broadcastTracks(tracks: Track[]): void {
    if (!this.playbackChannel) return;
    this.playbackChannel
      .send({
        type: 'broadcast',
        event: 'tracks_updated',
        payload: { tracks },
      })
      .catch(() => {});
  }

  // ============================================================================
  // GERENCIAMENTO DA SALA (LIFECYCLE)
  // ============================================================================

  /**
   * Conecta o cliente à sala informada, sincroniza o relógio com o servidor,
   * carrega o estado de reprodução atual e inscreve nos canais Realtime.
   */
  public async joinRoom(roomId: string, isMaster: boolean = false): Promise<void> {
    if (this.roomId === roomId && !this.isDestroyed) {
      this.isMaster = isMaster;
      return;
    }

    // Se já estiver em outra sala, encerra antes de entrar na nova
    if (this.roomId) {
      await this.leaveRoom();
    }

    this.roomId = roomId;
    this.isMaster = isMaster;
    this.isDestroyed = false;

    try {
      // 1. Sincronização inicial de relógio com o PostgreSQL
      await this.syncClock();

      // Inicia intervalo periódico de sincronia de relógio (a cada 60 segundos)
      if (this.clockSyncInterval) clearInterval(this.clockSyncInterval);
      this.clockSyncInterval = window.setInterval(() => {
        this.syncClock().catch(() => {});
      }, 60000);

      // Inicia verificação periódica de desvio (drift) a cada 800ms
      if (this.driftCheckInterval) clearInterval(this.driftCheckInterval);
      this.driftCheckInterval = window.setInterval(() => {
        this.checkAndCorrectDrift();
      }, 800);

      // 2. Busca estado de reprodução inicial da sala
      await this.fetchInitialPlaybackState();

      // 3. Busca lista inicial de faixas
      await this.fetchTracks();

      // 4. Inscreve nos canais Realtime do Supabase
      this.setupRealtimeSubscriptions();
    } catch (error) {
      console.warn(`[MusicSync] Aviso ao conectar na sala ${roomId}:`, error);
    }
  }

  /**
   * Sai da sala atual, silencia o áudio e encerra as assinaturas Realtime.
   */
  public async leaveRoom(): Promise<void> {
    this.roomId = null;

    if (this.clockSyncInterval) {
      clearInterval(this.clockSyncInterval);
      this.clockSyncInterval = null;
    }

    if (this.driftCheckInterval) {
      clearInterval(this.driftCheckInterval);
      this.driftCheckInterval = null;
    }

    this.removeAutoplayListeners();

    try {
      if (this.playbackChannel) {
        await this.supabase.removeChannel(this.playbackChannel);
        this.playbackChannel = null;
      }
      if (this.tracksChannel) {
        await this.supabase.removeChannel(this.tracksChannel);
        this.tracksChannel = null;
      }
    } catch (err) {
      console.warn('[MusicSync] Erro ao remover canais:', err);
    }

    this.audio.pause();
    this.audio.src = '';
    this.preloadAudio.src = '';
    this.appliedTrackIdentifier = null;
    this.currentState = null;
    this.tracksList = [];
    this.notifyStateSubscribers(null);
    this.notifyTracksSubscribers([]);
  }

  /**
   * Destrói a instância de MusicSync liberando todos os recursos de áudio e conexões.
   */
  public destroy(): void {
    this.isDestroyed = true;
    this.leaveRoom().catch(console.warn);
    this.stateSubscribers.clear();
    this.tracksSubscribers.clear();
  }

  // ============================================================================
  // SINCRONIZAÇÃO DE RELÓGIO (NTP-LITE VIA server_now)
  // ============================================================================

  /**
   * Calcula o deslocamento temporal entre o cliente e o servidor Supabase.
   * Utiliza a média do tempo de ida e volta (RTT) para máxima precisão.
   */
  public async syncClock(): Promise<void> {
    if (this.rpcUnavailable) return;

    try {
      const tRequest = Date.now();
      const { data, error } = await this.supabase.rpc('server_now');
      const tResponse = Date.now();

      if (error) {
        if (this.isMissingSchemaError(error)) {
          this.rpcUnavailable = true;
          return;
        }
        throw error;
      }

      if (data) {
        const serverTimestamp = new Date(data).getTime();
        const midpoint = (tRequest + tResponse) / 2;
        this.clockOffset = serverTimestamp - midpoint;
      }
    } catch {
      // Usa relógio local silenciosamente caso RPC server_now não esteja configurada
    }
  }

  /**
   * Retorna o timestamp estimado atual do servidor em milissegundos.
   */
  public getServerNowMs(): number {
    return Date.now() + this.clockOffset;
  }

  // ============================================================================
  // GERENCIAMENTO DE ÁUDIO E DRIFT
  // ============================================================================

  private async resolveOstFileUrl(ostUri: string): Promise<string | null> {
    if (this.audioDataCache.has(ostUri)) {
      return this.audioDataCache.get(ostUri) || null;
    }
    if (this.resolvingTrackUrls.has(ostUri)) {
      return null;
    }

    this.resolvingTrackUrls.add(ostUri);
    try {
      const recordId = ostUri.replace('ost-file://', '');
      const { data, error } = await this.supabase
        .from('players')
        .select('data')
        .eq('id', recordId)
        .maybeSingle();

      if (!error && data?.data?.url) {
        const resolvedUrl = String(data.data.url);
        this.audioDataCache.set(ostUri, resolvedUrl);
        return resolvedUrl;
      }
    } catch {
      // Ignora falha de rede
    } finally {
      this.resolvingTrackUrls.delete(ostUri);
    }
    return null;
  }

  /**
   * Aplica o estado de reprodução recebido no elemento de áudio nativo.
   */
  private applyPlaybackState(state: PlaybackState | null): void {
    if (this.isDestroyed) return;
    this.currentState = state;
    this.saveLocalState(state);
    this.notifyStateSubscribers(state);

    if (!state || !state.track_url) {
      if (!this.audio.paused) {
        this.audio.pause();
      }
      this.audio.currentTime = 0;
      this.appliedTrackIdentifier = null;
      return;
    }

    // Se a URL for um arquivo salvo na tabela players (ost-file://...), resolve antes de tocar
    let effectiveUrl = state.track_url;
    if (effectiveUrl.startsWith('ost-file://')) {
      const cached = this.audioDataCache.get(effectiveUrl);
      if (!cached) {
        this.resolveOstFileUrl(effectiveUrl).then((resolved) => {
          if (resolved && this.currentState?.track_url === state.track_url && !this.isDestroyed) {
            this.applyPlaybackState(this.currentState);
          }
        });
        return;
      }
      effectiveUrl = cached;
    }

    // Configura propriedades de repetição e volume
    this.audio.loop = Boolean(state.loop);
    this.audio.volume = Math.max(0, Math.min(1, state.volume ?? 1));

    // Se mudou de faixa, altera o src
    if (this.appliedTrackIdentifier !== state.track_url || this.audio.src !== effectiveUrl) {
      this.appliedTrackIdentifier = state.track_url;
      this.audio.src = effectiveUrl;
      this.audio.load();
    }

    if (!state.is_playing) {
      // Estado pausado
      this.pendingPlayState = null;
      if (!this.audio.paused) {
        this.audio.pause();
      }
      const pausedPos = state.paused_position || 0;
      if (Math.abs(this.audio.currentTime - pausedPos) > 0.1) {
        try {
          this.audio.currentTime = pausedPos;
        } catch {
          // Ignora caso os metadados ainda estejam carregando
        }
      }
      return;
    }

    // Estado reproduzindo: calcula a posição exata de acordo com o relógio
    const currentPosition = this.computeSynchronizedPosition(state);

    if (Math.abs(this.audio.currentTime - currentPosition) > 0.3) {
      try {
        this.audio.currentTime = Math.max(0, currentPosition);
      } catch {
        // Ajuste de currentTime aguardando metadados
      }
    }

    // Tenta reproduzir e lida com eventual bloqueio de autoplay sem exibir nenhuma UI
    const playPromise = this.audio.play();
    if (playPromise !== undefined) {
      playPromise.catch((err: any) => {
        if (err.name === 'NotAllowedError') {
          // Autoplay bloqueado pelo navegador do usuário
          this.pendingPlayState = state;
          this.registerAutoplayUnlock();
        } else {
          console.warn('[MusicSync] Aviso ao reproduzir áudio:', err);
        }
      });
    }
  }

  /**
   * Calcula a posição em segundos em que a faixa deveria estar neste exato instante.
   */
  private computeSynchronizedPosition(state: PlaybackState): number {
    if (!state.is_playing || !state.started_at) {
      return state.paused_position || 0;
    }

    const startedAtMs = new Date(state.started_at).getTime();
    const serverNowMs = this.getServerNowMs();
    let elapsedSeconds = (serverNowMs - startedAtMs) / 1000;

    if (elapsedSeconds < 0) {
      elapsedSeconds = 0;
    }

    // Se estiver em loop e a duração do áudio for conhecida, aplica o módulo
    if (state.loop && this.audio.duration && !isNaN(this.audio.duration) && this.audio.duration > 0) {
      elapsedSeconds = elapsedSeconds % this.audio.duration;
    }

    return elapsedSeconds;
  }

  /**
   * Monitora periodicamente a posição do áudio e corrige desvios superiores a 0.3 segundos.
   */
  private checkAndCorrectDrift(): void {
    if (!this.currentState || !this.currentState.is_playing || this.audio.paused) {
      return;
    }

    // Se ainda não carregou metadados, aguarda
    if (isNaN(this.audio.duration) || this.audio.duration === 0) {
      return;
    }

    const targetPos = this.computeSynchronizedPosition(this.currentState);
    const drift = Math.abs(this.audio.currentTime - targetPos);

    if (drift > 0.3) {
      try {
        this.audio.currentTime = targetPos;
      } catch {
        // Ignora erro transitório de seek
      }
    }
  }

  /**
   * Desbloqueio silencioso de autoplay em conformidade com as regras do navegador.
   * Não exibe pop-up, botão ou texto. Escuta o primeiro toque ou tecla na página.
   */
  private registerAutoplayUnlock(): void {
    if (this.unlockListenersAttached) return;
    this.unlockListenersAttached = true;

    const onUserInteraction = () => {
      this.removeAutoplayListeners();
      if (this.pendingPlayState && !this.isDestroyed) {
        const stateToPlay = this.pendingPlayState;
        this.pendingPlayState = null;
        this.applyPlaybackState(stateToPlay);
      }
    };

    this.interactionHandler = onUserInteraction;

    // Registra listeners de interação única com { once: true }
    document.addEventListener('pointerdown', onUserInteraction, { once: true });
    document.addEventListener('keydown', onUserInteraction, { once: true });
    document.addEventListener('touchstart', onUserInteraction, { once: true });
  }

  /**
   * Remove os listeners de desbloqueio de autoplay.
   */
  private removeAutoplayListeners(): void {
    if (this.interactionHandler) {
      document.removeEventListener('pointerdown', this.interactionHandler);
      document.removeEventListener('keydown', this.interactionHandler);
      document.removeEventListener('touchstart', this.interactionHandler);
      this.interactionHandler = null;
    }
    this.unlockListenersAttached = false;
  }

  /**
   * Desbloqueia proativamente o elemento HTMLAudioElement no primeiro toque/clique
   * do usuário na tela inicial, garantindo que futuras transmissões via Realtime
   * toquem imediatamente sem bloqueio de autoplay do navegador/WebView.
   */
  public unlockAudio(): void {
    if (this.isDestroyed) return;
    this.removeAutoplayListeners();

    const activeState = this.pendingPlayState || this.currentState;
    if (activeState && activeState.is_playing && activeState.track_url) {
      this.pendingPlayState = null;
      this.applyPlaybackState(activeState);
      return;
    }

    try {
      const prevVolume = this.audio.volume;
      const prevSrc = this.audio.src;
      const silentWav =
        'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

      this.audio.muted = true;
      if (!prevSrc) {
        this.audio.src = silentWav;
      }

      const playPromise = this.audio.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            if (!this.currentState?.is_playing) {
              this.audio.pause();
              if (!prevSrc && !this.currentState?.track_url) {
                this.audio.removeAttribute('src');
                this.audio.load();
              } else if (
                this.currentState?.track_url &&
                !this.currentState.track_url.startsWith('ost-file://') &&
                this.audio.src !== this.currentState.track_url
              ) {
                this.audio.src = this.currentState.track_url;
                this.audio.currentTime = this.currentState.paused_position || 0;
              }
            }
            this.audio.muted = false;
            this.audio.volume = this.currentState?.volume ?? prevVolume;
          })
          .catch(() => {
            this.audio.muted = false;
            this.audio.volume = this.currentState?.volume ?? prevVolume;
          });
      } else {
        this.audio.muted = false;
      }
    } catch {
      this.audio.muted = false;
    }
  }

  /**
   * Pré-carrega uma faixa de áudio em segundo plano para transição instantânea.
   */
  public preloadTrack(url: string): void {
    try {
      if (url && !url.startsWith('ost-file://') && this.preloadAudio.src !== url) {
        this.preloadAudio.src = url;
        this.preloadAudio.load();
      }
    } catch {
      // Ignora erro de preload
    }
  }

  // ============================================================================
  // BUSCAS INICIAIS E REALTIME (POSTGRES CHANGES + FALLBACK NA TABELA PLAYERS)
  // ============================================================================

  private getDefaultPlaybackState(): PlaybackState {
    return {
      room_id: this.roomId || 'default-table',
      track_url: null,
      started_at: null,
      is_playing: false,
      paused_position: 0,
      volume: 1.0,
      loop: false,
    };
  }

  private async fetchFallbackPlaybackState(): Promise<void> {
    if (!this.roomId) return;

    try {
      const { data, error } = await this.supabase
        .from('players')
        .select('data')
        .eq('id', this.getFallbackStateId())
        .maybeSingle();

      if (!error && data?.data && typeof data.data === 'object' && 'room_id' in data.data) {
        this.applyPlaybackState(data.data as PlaybackState);
        return;
      }
    } catch {
      // Ignora falha de rede e usa cache local
    }

    const cached = this.loadLocalState();
    if (cached) {
      this.applyPlaybackState(cached);
      return;
    }

    const defaultState = this.getDefaultPlaybackState();
    if (this.isMaster) {
      try {
        await this.supabase.from('players').upsert({
          id: this.getFallbackStateId(),
          data: defaultState,
        });
      } catch {}
    }
    this.applyPlaybackState(defaultState);
  }

  private async fetchInitialPlaybackState(): Promise<void> {
    if (!this.roomId) return;

    if (this.useFallbackTable) {
      await this.fetchFallbackPlaybackState();
      return;
    }

    try {
      const { data, error } = await this.supabase
        .from('playback_state')
        .select('*')
        .eq('room_id', this.roomId)
        .maybeSingle();

      if (error) {
        if (this.isMissingSchemaError(error)) {
          this.useFallbackTable = true;
          await this.fetchFallbackPlaybackState();
          return;
        }
        throw error;
      }

      if (data) {
        this.applyPlaybackState(data as PlaybackState);
      } else {
        const defaultState = this.getDefaultPlaybackState();

        if (this.isMaster) {
          const { data: created, error: createErr } = await this.supabase
            .from('playback_state')
            .upsert(defaultState, { onConflict: 'room_id' })
            .select()
            .single();

          if (!createErr && created) {
            this.applyPlaybackState(created as PlaybackState);
            return;
          }
        }
        this.applyPlaybackState(defaultState);
      }
    } catch {
      await this.fetchFallbackPlaybackState();
    }
  }

  private async fetchFallbackTracks(): Promise<Track[]> {
    if (!this.roomId) return [];

    try {
      const { data, error } = await this.supabase
        .from('players')
        .select('data')
        .eq('id', this.getFallbackTracksId())
        .maybeSingle();

      if (!error && Array.isArray(data?.data?.tracks)) {
        this.tracksList = data.data.tracks as Track[];
        this.saveLocalTracks(this.tracksList);
        this.notifyTracksSubscribers(this.tracksList);
        return this.tracksList;
      }
    } catch {
      // Usa cache local se offline
    }

    this.tracksList = this.loadLocalTracks();
    this.notifyTracksSubscribers(this.tracksList);
    return this.tracksList;
  }

  public async fetchTracks(): Promise<Track[]> {
    if (!this.roomId) return [];

    if (this.useFallbackTable) {
      return this.fetchFallbackTracks();
    }

    try {
      const { data, error } = await this.supabase
        .from('tracks')
        .select('*')
        .eq('room_id', this.roomId)
        .order('created_at', { ascending: false });

      if (error) {
        if (this.isMissingSchemaError(error)) {
          this.useFallbackTable = true;
          return this.fetchFallbackTracks();
        }
        throw error;
      }

      this.tracksList = (data || []) as Track[];
      this.saveLocalTracks(this.tracksList);
      this.notifyTracksSubscribers(this.tracksList);
      return this.tracksList;
    } catch {
      return this.fetchFallbackTracks();
    }
  }

  private setupRealtimeSubscriptions(): void {
    if (!this.roomId) return;

    const playbackChannelName = `music_playback_${this.roomId}`;
    const tracksChannelName = `music_tracks_${this.roomId}`;
    const fallbackStateId = this.getFallbackStateId();
    const fallbackTracksId = this.getFallbackTracksId();

    // 1. Canal principal de reprodução + Broadcast instantâneo + Fallback na tabela players
    let channelBuilder = this.supabase
      .channel(playbackChannelName, {
        config: { broadcast: { ack: false, self: false } },
      })
      .on('broadcast', { event: 'playback_state' }, ({ payload }) => {
        if (payload && typeof payload === 'object') {
          this.applyPlaybackState(payload as PlaybackState);
        }
      })
      .on('broadcast', { event: 'tracks_updated' }, ({ payload }) => {
        if (payload && Array.isArray(payload.tracks)) {
          this.tracksList = payload.tracks as Track[];
          this.saveLocalTracks(this.tracksList);
          this.notifyTracksSubscribers(this.tracksList);
        } else {
          this.fetchTracks().catch(() => {});
        }
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'players',
          filter: `id=eq.${fallbackStateId}`,
        },
        (payload) => {
          const newRec = payload.new as any;
          if (newRec?.data && typeof newRec.data === 'object') {
            this.applyPlaybackState(newRec.data as PlaybackState);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'players',
          filter: `id=eq.${fallbackTracksId}`,
        },
        (payload) => {
          const newRec = payload.new as any;
          if (Array.isArray(newRec?.data?.tracks)) {
            this.tracksList = newRec.data.tracks as Track[];
            this.saveLocalTracks(this.tracksList);
            this.notifyTracksSubscribers(this.tracksList);
          }
        }
      );

    if (!this.useFallbackTable) {
      channelBuilder = channelBuilder.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'playback_state',
          filter: `room_id=eq.${this.roomId}`,
        },
        (payload) => {
          if (payload.new && typeof payload.new === 'object') {
            this.applyPlaybackState(payload.new as PlaybackState);
          }
        }
      );
    }

    this.playbackChannel = channelBuilder.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        this.syncClock().catch(() => {});
      } else if (status === 'TIMED_OUT' || status === 'CLOSED' || status === 'CHANNEL_ERROR') {
        setTimeout(() => {
          if (!this.isDestroyed && this.roomId) {
            this.fetchInitialPlaybackState().catch(() => {});
          }
        }, 3000);
      }
    });

    // 2. Canal de faixas dedicado caso a tabela tracks exista
    if (!this.useFallbackTable) {
      this.tracksChannel = this.supabase
        .channel(tracksChannelName)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'tracks',
            filter: `room_id=eq.${this.roomId}`,
          },
          () => {
            this.fetchTracks().catch(() => {});
          }
        )
        .subscribe();
    }
  }

  // ============================================================================
  // PERSISTÊNCIA UNIFICADA DE ESTADO E FAIXAS
  // ============================================================================

  private async persistPlaybackState(nextState: PlaybackState): Promise<void> {
    if (!this.roomId) return;

    // Aplica localmente e transmite via Broadcast imediatamente
    this.applyPlaybackState(nextState);
    this.broadcastState(nextState);

    if (!this.useFallbackTable) {
      try {
        const { data, error } = await this.supabase
          .from('playback_state')
          .upsert(nextState, { onConflict: 'room_id' })
          .select()
          .single();

        if (error) {
          if (this.isMissingSchemaError(error)) {
            this.useFallbackTable = true;
          } else {
            throw error;
          }
        } else if (data) {
          this.applyPlaybackState(data as PlaybackState);
          return;
        }
      } catch (err) {
        if (!this.isMissingSchemaError(err)) {
          console.warn('[MusicSync] Aviso ao persistir playback_state, usando fallback:', err);
        }
        this.useFallbackTable = true;
      }
    }

    // Fallback: Persiste na tabela public.players
    try {
      await this.supabase.from('players').upsert({
        id: this.getFallbackStateId(),
        data: nextState,
      });
    } catch (err) {
      console.warn('[MusicSync] Aviso ao salvar estado na tabela players:', err);
    }
  }

  private async persistFallbackTracks(tracks: Track[]): Promise<void> {
    this.tracksList = tracks;
    this.saveLocalTracks(tracks);
    this.notifyTracksSubscribers(tracks);
    this.broadcastTracks(tracks);

    try {
      await this.supabase.from('players').upsert({
        id: this.getFallbackTracksId(),
        data: { tracks },
      });
    } catch (err) {
      console.warn('[MusicSync] Aviso ao salvar lista de faixas na tabela players:', err);
    }
  }

  private async getServerIsoNow(): Promise<string> {
    if (!this.rpcUnavailable) {
      try {
        const { data: serverTime, error } = await this.supabase.rpc('server_now');
        if (!error && serverTime) {
          return serverTime;
        }
        if (error && this.isMissingSchemaError(error)) {
          this.rpcUnavailable = true;
        }
      } catch {}
    }
    return new Date(this.getServerNowMs()).toISOString();
  }

  // ============================================================================
  // FUNÇÕES DO MESTRE (CONTROLES E BIBLIOTECA)
  // ============================================================================

  /**
   * Toca uma faixa selecionada na sala sincronizada.
   */
  public async playTrack(track: Track): Promise<void> {
    if (!this.roomId) throw new Error('Nenhuma sala conectada.');

    const startedAt = await this.getServerIsoNow();

    const nextState: PlaybackState = {
      room_id: this.roomId,
      track_url: track.url,
      started_at: startedAt,
      is_playing: true,
      paused_position: 0,
      volume: this.currentState?.volume ?? 1.0,
      loop: this.currentState?.loop ?? false,
      updated_at: new Date().toISOString(),
    };

    await this.persistPlaybackState(nextState);
  }

  /**
   * Pausa a reprodução sincronizada da sala mantendo a posição atual.
   */
  public async pause(): Promise<void> {
    if (!this.roomId || !this.currentState || !this.currentState.is_playing) return;

    const currentPos = this.computeSynchronizedPosition(this.currentState);

    const nextState: PlaybackState = {
      ...this.currentState,
      room_id: this.roomId,
      is_playing: false,
      paused_position: Math.max(0, currentPos),
      updated_at: new Date().toISOString(),
    };

    await this.persistPlaybackState(nextState);
  }

  /**
   * Retoma a reprodução sincronizada da sala a partir da posição pausada.
   */
  public async resume(): Promise<void> {
    if (!this.roomId || !this.currentState || this.currentState.is_playing || !this.currentState.track_url) {
      return;
    }

    const serverIso = await this.getServerIsoNow();
    const nowServerMs = new Date(serverIso).getTime();
    const pausedPosMs = (this.currentState.paused_position || 0) * 1000;
    const calculatedStartedAt = new Date(nowServerMs - pausedPosMs).toISOString();

    const nextState: PlaybackState = {
      ...this.currentState,
      room_id: this.roomId,
      is_playing: true,
      started_at: calculatedStartedAt,
      updated_at: new Date().toISOString(),
    };

    await this.persistPlaybackState(nextState);
  }

  /**
   * Para completamente a reprodução da sala e zera o tempo.
   */
  public async stop(): Promise<void> {
    if (!this.roomId) return;

    const base = this.currentState || this.getDefaultPlaybackState();
    const nextState: PlaybackState = {
      ...base,
      room_id: this.roomId,
      is_playing: false,
      paused_position: 0,
      started_at: null,
      updated_at: new Date().toISOString(),
    };

    await this.persistPlaybackState(nextState);
  }

  /**
   * Ajusta o volume global sincronizado da sala (valor entre 0 e 1).
   */
  public async setVolume(volume: number): Promise<void> {
    if (!this.roomId) return;
    const clampedVolume = Math.max(0, Math.min(1, volume));

    const base = this.currentState || this.getDefaultPlaybackState();
    const nextState: PlaybackState = {
      ...base,
      room_id: this.roomId,
      volume: clampedVolume,
      updated_at: new Date().toISOString(),
    };

    await this.persistPlaybackState(nextState);
  }

  /**
   * Ativa ou desativa a repetição contínua (loop) da faixa na sala.
   */
  public async setLoop(loop: boolean): Promise<void> {
    if (!this.roomId) return;

    const base = this.currentState || this.getDefaultPlaybackState();
    const nextState: PlaybackState = {
      ...base,
      room_id: this.roomId,
      loop,
      updated_at: new Date().toISOString(),
    };

    await this.persistPlaybackState(nextState);
  }

  private fileToDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Falha ao ler arquivo de áudio local.'));
      reader.readAsDataURL(file);
    });
  }

  /**
   * Realiza upload de arquivo de áudio (mp3, ogg, wav, m4a) para o Supabase Storage
   * no bucket público 'audio-tracks', com fallback automático para a tabela 'players'
   * caso o bucket ou a tabela 'tracks' ainda não tenham sido configurados.
   */
  public async uploadTrack(file: File, customName?: string): Promise<Track> {
    if (!this.roomId) throw new Error('Nenhuma sala conectada para envio de faixas.');

    const trackName = customName?.trim() || file.name.replace(/\.[^/.]+$/, '');
    const trackId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let trackUrl = '';

    // 1. Tenta enviar para o bucket 'audio-tracks' do Supabase Storage
    try {
      const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const uniquePath = `${this.roomId}/${Date.now()}_${cleanFileName}`;

      const { error: uploadError } = await this.supabase.storage
        .from('audio-tracks')
        .upload(uniquePath, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: file.type || 'audio/mpeg',
        });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = this.supabase.storage
        .from('audio-tracks')
        .getPublicUrl(uniquePath);

      trackUrl = publicUrlData.publicUrl;
    } catch {
      // Fallback: armazena o áudio em base64 na tabela 'players' (OST_FILE_<id>)
      const dataUrl = await this.fileToDataUrl(file);
      const fileRecordId = `OST_FILE_${trackId}`;
      const ostUri = `ost-file://${fileRecordId}`;
      this.audioDataCache.set(ostUri, dataUrl);

      try {
        const { error: fileDbErr } = await this.supabase.from('players').upsert({
          id: fileRecordId,
          data: {
            name: trackName,
            url: dataUrl,
            created_at: new Date().toISOString(),
          },
        });
        trackUrl = !fileDbErr ? ostUri : dataUrl;
      } catch {
        trackUrl = dataUrl;
      }
    }

    // 2. Registra a faixa na tabela 'tracks' ou no fallback 'OST_TRACKS_<room>'
    if (!this.useFallbackTable) {
      try {
        const { data: trackData, error: dbError } = await this.supabase
          .from('tracks')
          .insert({
            room_id: this.roomId,
            name: trackName,
            url: trackUrl,
            source: 'upload',
          })
          .select()
          .single();

        if (dbError) {
          if (this.isMissingSchemaError(dbError)) {
            this.useFallbackTable = true;
          } else {
            throw dbError;
          }
        } else if (trackData) {
          await this.fetchTracks();
          this.broadcastTracks(this.tracksList);
          return trackData as Track;
        }
      } catch (err) {
        if (!this.isMissingSchemaError(err)) {
          console.warn('[MusicSync] Aviso ao inserir em tracks, usando fallback:', err);
        }
        this.useFallbackTable = true;
      }
    }

    const newTrack: Track = {
      id: trackId,
      room_id: this.roomId,
      name: trackName,
      url: trackUrl,
      source: 'upload',
      created_at: new Date().toISOString(),
    };

    const updatedTracks = [newTrack, ...this.tracksList];
    await this.persistFallbackTracks(updatedTracks);
    return newTrack;
  }

  /**
   * Adiciona uma faixa externa por link direto (.mp3, .ogg, etc.) sem consumir armazenamento.
   */
  public async addLink(name: string, url: string): Promise<Track> {
    if (!this.roomId) throw new Error('Nenhuma sala conectada.');

    const cleanUrl = url.trim();
    const cleanName = name.trim() || 'Trilha Sem Nome';

    if (!this.useFallbackTable) {
      try {
        const { data, error } = await this.supabase
          .from('tracks')
          .insert({
            room_id: this.roomId,
            name: cleanName,
            url: cleanUrl,
            source: 'link',
          })
          .select()
          .single();

        if (error) {
          if (this.isMissingSchemaError(error)) {
            this.useFallbackTable = true;
          } else {
            throw error;
          }
        } else if (data) {
          await this.fetchTracks();
          this.broadcastTracks(this.tracksList);
          return data as Track;
        }
      } catch (err) {
        if (!this.isMissingSchemaError(err)) {
          console.warn('[MusicSync] Aviso ao adicionar link em tracks, usando fallback:', err);
        }
        this.useFallbackTable = true;
      }
    }

    const newTrack: Track = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      room_id: this.roomId,
      name: cleanName,
      url: cleanUrl,
      source: 'link',
      created_at: new Date().toISOString(),
    };

    const updatedTracks = [newTrack, ...this.tracksList];
    await this.persistFallbackTracks(updatedTracks);
    return newTrack;
  }

  /**
   * Renomeia uma faixa na biblioteca.
   */
  public async renameTrack(trackId: string, newName: string): Promise<void> {
    const cleanName = newName.trim();
    if (!cleanName) return;

    if (!this.useFallbackTable) {
      try {
        const { error } = await this.supabase
          .from('tracks')
          .update({ name: cleanName })
          .eq('id', trackId);

        if (error) {
          if (this.isMissingSchemaError(error)) {
            this.useFallbackTable = true;
          } else {
            throw error;
          }
        } else {
          await this.fetchTracks();
          this.broadcastTracks(this.tracksList);
          return;
        }
      } catch {
        this.useFallbackTable = true;
      }
    }

    const updatedTracks = this.tracksList.map((t) =>
      t.id === trackId ? { ...t, name: cleanName } : t
    );
    await this.persistFallbackTracks(updatedTracks);
  }

  /**
   * Remove uma faixa da biblioteca da mesa.
   * Se for upload do Storage ou tabela players, remove também o arquivo associado.
   */
  public async removeTrack(track: Track): Promise<void> {
    // 1. Se for upload do Supabase Storage, tenta extrair o path e excluir
    if (track.source === 'upload' && track.url.includes('/audio-tracks/')) {
      try {
        const parts = track.url.split('/audio-tracks/');
        if (parts[1]) {
          const storagePath = decodeURIComponent(parts[1]);
          await this.supabase.storage.from('audio-tracks').remove([storagePath]);
        }
      } catch {
        // Ignora falha ao excluir do Storage
      }
    } else if (track.url.startsWith('ost-file://')) {
      const recordId = track.url.replace('ost-file://', '');
      this.audioDataCache.delete(track.url);
      try {
        await this.supabase.from('players').delete().eq('id', recordId);
      } catch {}
    }

    // 2. Se a faixa excluída for a que está tocando, para o player
    if (this.currentState?.track_url === track.url) {
      await this.stop();
    }

    // 3. Remove da tabela tracks ou do fallback na tabela players
    if (!this.useFallbackTable) {
      try {
        const { error } = await this.supabase
          .from('tracks')
          .delete()
          .eq('id', track.id);

        if (error) {
          if (this.isMissingSchemaError(error)) {
            this.useFallbackTable = true;
          } else {
            throw error;
          }
        } else {
          await this.fetchTracks();
          this.broadcastTracks(this.tracksList);
          return;
        }
      } catch {
        this.useFallbackTable = true;
      }
    }

    const updatedTracks = this.tracksList.filter((t) => t.id !== track.id);
    await this.persistFallbackTracks(updatedTracks);
  }

  // ============================================================================
  // INSCRIÇÕES E SUBSCRIBERS
  // ============================================================================

  public onStateChange(callback: PlaybackStateCallback): () => void {
    this.stateSubscribers.add(callback);
    callback(this.currentState);
    return () => this.stateSubscribers.delete(callback);
  }

  public onTracksChange(callback: TracksCallback): () => void {
    this.tracksSubscribers.add(callback);
    callback(this.tracksList);
    return () => this.tracksSubscribers.delete(callback);
  }

  private notifyStateSubscribers(state: PlaybackState | null): void {
    this.stateSubscribers.forEach((cb) => {
      try {
        cb(state);
      } catch (err) {
        console.warn('[MusicSync] Erro no callback de estado:', err);
      }
    });
  }

  private notifyTracksSubscribers(tracks: Track[]): void {
    this.tracksSubscribers.forEach((cb) => {
      try {
        cb(tracks);
      } catch (err) {
        console.warn('[MusicSync] Erro no callback de faixas:', err);
      }
    });
  }

  public getCurrentState(): PlaybackState | null {
    return this.currentState;
  }

  public getTracks(): Track[] {
    return this.tracksList;
  }

  public getCurrentAudioTime(): number {
    return this.audio.currentTime;
  }

  public getAudioDuration(): number {
    return this.audio.duration || 0;
  }
}
