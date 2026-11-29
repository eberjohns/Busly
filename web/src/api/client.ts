import { MockApi } from './mockApi';
import type { ApiClient } from './types';

export const apiClient: ApiClient = new MockApi();
