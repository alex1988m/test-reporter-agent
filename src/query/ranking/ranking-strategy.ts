import { Config } from '../../config/config.js';
import { ScoredChunk } from '../../types/global.js';

export interface RankingStrategy {
  rank(results: ScoredChunk[], chunkIndex?: number): ScoredChunk[];
}

export class HybridRankingStrategy implements RankingStrategy {
  private scoreRange!: { min: number; max: number };
  private distanceRange!: { min: number; max: number };

  constructor(private readonly config: Config) {}

  rank(results: ScoredChunk[], chunkIndex = 0): ScoredChunk[] {
    const { weights, percentiles, maxItems } = this.config.get('ranking');

    // Calculate score and distance ranges
    this.scoreRange = {
      min: Math.min(...results.map(r => r.score)),
      max: Math.max(...results.map(r => r.score)),
    };

    this.distanceRange = {
      min: Math.min(...results.map(r => r.distance)),
      max: Math.max(...results.map(r => r.distance)),
    };

    // Calculate combined scores
    const scoredResults = results.map(result => ({
      ...result,
      combinedScore: +this.calculateScore(result, weights).toFixed(2),
    }));

    // Sort by combinedScore in descending order
    scoredResults.sort((a, b) => b.combinedScore! - a.combinedScore!);

    // Determine the percentile threshold
    const percentileScore =
      scoredResults[0].combinedScore! *
      (1 - (percentiles[chunkIndex] ?? percentiles[0]));

    // Filter results above percentile threshold and limit to maxItems
    return scoredResults
      .filter(r => r.combinedScore! > percentileScore)
      .slice(0, maxItems);
  }

  private calculateScore(
    result: ScoredChunk,
    weights: { score: number; distance: number },
  ): number {
    const normScore =
      (result.score - this.scoreRange.min) /
      (this.scoreRange.max - this.scoreRange.min);
    const normDistance =
      (this.distanceRange.max - result.distance) /
      (this.distanceRange.max - this.distanceRange.min);

    // Calculate weighted base score
    return weights.score * normScore + weights.distance * normDistance;
  }
}
