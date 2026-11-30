import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

export type DatabaseConnectionState =
  | 'disconnected'
  | 'connected'
  | 'connecting'
  | 'disconnecting'
  | 'unconfigured';

export interface DatabaseStatus {
  configured: boolean;
  connected: boolean;
  state: DatabaseConnectionState;
  host?: string;
  databaseName?: string;
  lastError?: string;
}

const MONGOOSE_STATE_MAP: Record<number, DatabaseConnectionState> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let lastConnectionError: string | undefined;
let lastConfiguredState = false;

export async function connectDatabase(mongoUri?: string): Promise<DatabaseStatus> {
  lastConfiguredState = Boolean(mongoUri);

  if (!mongoUri) {
    logger.warn('MONGODB_URI is not configured; running in Phase 1 foundation mode without DB');
    return getDatabaseStatus(false);
  }

  if (mongoose.connection.readyState === 1) {
    return getDatabaseStatus(true);
  }

  try {
    lastConnectionError = undefined;
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    logger.info('Connected to MongoDB', {
      host: mongoose.connection.host,
      databaseName: mongoose.connection.name,
    });
    return getDatabaseStatus(true);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown MongoDB connection error';
    lastConnectionError = message;
    logger.error('Failed to connect to MongoDB; continuing with degraded persistence', {
      error: message,
    });
    return getDatabaseStatus(true);
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB');
  }
}

export function getDatabaseStatus(configuredOverride?: boolean): DatabaseStatus {
  const configured = configuredOverride ?? lastConfiguredState;
  if (!configured) {
    return {
      configured: false,
      connected: false,
      state: 'unconfigured',
    };
  }

  const readyState = mongoose.connection.readyState;
  const state = MONGOOSE_STATE_MAP[readyState] ?? 'disconnected';
  return {
    configured: true,
    connected: readyState === 1,
    state,
    host: readyState === 1 ? mongoose.connection.host : undefined,
    databaseName: readyState === 1 ? mongoose.connection.name : undefined,
    lastError: lastConnectionError,
  };
}
