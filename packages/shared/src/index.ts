// Shared contracts and utilities for HRM apps.
// Keep this package free of framework-specific code.

export interface HealthResponse {
  status: 'ok' | 'error';
  service: string;
  timestamp: string;
  version: string;
}

export const APP_NAME = 'HRM Software';
export const API_VERSION = 'v1';
