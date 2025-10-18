import axios, { AxiosInstance } from 'axios';
import { AppError } from '../errors.js';

import { RpStatistics } from '../query/types.js';

export interface ReportPortalError {
  id: number;
  description: string;
  testCaseId: string;
  name: string;
  pathNames?: {
    itemPaths?: Array<{
      id: number;
      name: string;
    }>;
  };
  parent?: number;
  uniqueId?: string;
  issue?: {
    issueType: string;
    comment?: string;
    autoAnalyzed?: boolean;
  };
  statistics?: RpStatistics;
}

/**
 * Minimal interface for test execution history items.
 * Contains only fields required for flakiness assessment:
 * - status: for tracking pass/fail switches
 * - retries: for counting retry attempts
 */
export interface ReportPortalHistoryItem {
  status?:
    | 'PASSED'
    | 'FAILED'
    | 'SKIPPED'
    | 'INTERRUPTED'
    | 'CANCELLED'
    | 'INFO'
    | 'WARN';
  retries?: ReportPortalHistoryItem[];
}

export interface LaunchAttribute {
  key: string;
  value: string;
}

export interface ClusterDefinition {
  id: string;
  // Другие поля кластера если необходимы
}

export interface LaunchDetails {
  id: string;
  name: string;
  number: number;
  attributes?: LaunchAttribute[];
}

export class ReportPortalClientError extends AppError {
  constructor(message: string, context: Record<string, unknown> = {}) {
    super(message, 'RP_CLIENT_ERROR', context);
  }
}

export class ReportPortalClient {
  private readonly client: AxiosInstance;

  constructor(
    private readonly config: {
      token: string;
      projectName: string;
      baseURL: string;
    },
  ) {
    this.client = axios.create({
      baseURL: config.baseURL,
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json',
      },
    });
  }

  private async makeRequest<T>(
    endpoint: string,
    params?: Record<string, any>,
  ): Promise<T> {
    try {
      const response = await this.client.get<T>(
        `/${this.config.projectName}${endpoint}`,
        { params },
      );
      return response.data;
    } catch (error) {
      throw new ReportPortalClientError('Request failed', {
        operation: 'makeRequest',
        endpoint,
        params,
        cause: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }

  async getClusterErrors(
    launchId: string,
    clusterId: string,
  ): Promise<ReportPortalError[]> {
    const response = await this.makeRequest<{ content: ReportPortalError[] }>(
      '/item/v2',
      {
        'filter.eq.type': 'STEP',
        providerType: 'cluster',
        launchId,
        'filter.any.clusterId': clusterId,
      },
    );

    if (!response.content.length) {
      throw new ReportPortalClientError(
        'No failed tests found for the specified cluster',
        {
          operation: 'getClusterErrors',
          launchId,
          clusterId,
        },
      );
    }

    return response.content;
  }

  async getLaunchClusters(launchId: string): Promise<string[]> {
    const response = await this.makeRequest<{ content: Array<{ id: string }> }>(
      `/launch/cluster/${launchId}`,
    );

    if (!response.content.length) {
      throw new ReportPortalClientError(
        'No clusters found for the specified launch',
        {
          operation: 'getLaunchClusters',
          launchId,
        },
      );
    }

    return response.content.map(item => String(item.id));
  }

  async details(launchId: string): Promise<LaunchDetails> {
    return this.getLaunchDetails(launchId);
  }

  async getLaunchDetails(launchId: string): Promise<LaunchDetails> {
    const response = await this.makeRequest<{
      id: string;
      name: string;
      number: number;
      attributes?: LaunchAttribute[];
    }>(`/launch/${launchId}`);

    return {
      id: response.id || launchId,
      name: response.name,
      number: response.number,
      attributes: response.attributes || [],
    };
  }

  async getItemHistory(
    itemId: number,
    historyDepth: number,
  ): Promise<ReportPortalHistoryItem[]> {
    interface HistoryResponse {
      content: Array<{
        groupingField: string;
        resources: ReportPortalHistoryItem[];
      }>;
      page: {
        number: number;
        size: number;
        totalElements: number;
        totalPages: number;
      };
    }

    const response = await this.makeRequest<HistoryResponse>('/item/history', {
      historyDepth,
      type: 'line',
      'filter.eq.id': itemId,
    });

    if (response.content && response.content.length > 0) {
      return response.content[0].resources || [];
    }

    return [];
  }

  async clusters(launchId: string): Promise<ClusterDefinition[]> {
    const response = await this.makeRequest<{ content: Array<{ id: string }> }>(
      `/launch/cluster/${launchId}`,
    );

    if (!response.content.length) {
      throw new ReportPortalClientError(
        'No clusters found for the specified launch',
        {
          operation: 'clusters',
          launchId,
        },
      );
    }

    return response.content.map(item => ({
      id: String(item.id),
    }));
  }
}
