import { Business } from '../../types';
import { CATEGORY_TAXONOMY, CategoryDefinition } from './taxonomy';

export interface MatchResult {
  query: string;
  matchedCategory: CategoryDefinition | null;
  detectedKeywords: string[];
  detectedLocation?: string | null;
  isExpandedArea?: boolean;
  results: Business[];
  isNoMatch: boolean;
  suggestEmptyArea: boolean;
}

export function extractLocationFromQuery(query: string): string | null {
  const q = query.toLowerCase();
  const knownLocations = [
    'egbeda', 'alimosho', 'akowonjo', 'iyana ipaja', 'shasha', 'gowon estate',
    'igboro elepe', 'elepe', 'benson', 'garage', 'sabo', 'agric',
    'ogolonto', 'ita elewa', 'ebute', 'gberigbe', 'ikorodu', 'ikeja', 'yaba', 'surulere',
    'festac', 'lekki'
  ];
  for (const loc of knownLocations) {
    if (q.includes(loc)) {
      return loc.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    }
  }
  return null;
}

function matchesKeyword(text: string, keyword: string): boolean {
  if (keyword.includes(' ')) {
    return text.includes(keyword);
  }
  const regex = new RegExp(`(^|[^a-z0-9])${keyword}([^a-z0-9]|$)`, 'i');
  return regex.test(text);
}

export function classifyIntent(query: string): {
  category: CategoryDefinition | null;
  detectedKeywords: string[];
} {
  const normalized = query.toLowerCase().trim();
  if (!normalized) {
    return { category: null, detectedKeywords: [] };
  }

  let bestCategory: CategoryDefinition | null = null;
  let maxScore = 0;
  let matchedKeywords: string[] = [];

  for (const catId of Object.keys(CATEGORY_TAXONOMY)) {
    const cat = CATEGORY_TAXONOMY[catId];
    let score = 0;
    const catMatches: string[] = [];

    // Check English keywords
    for (const kw of cat.keywords) {
      if (matchesKeyword(normalized, kw)) {
        const weight = kw.includes(' ') ? 3 : 2;
        score += weight;
        catMatches.push(kw);
      }
    }

    // Check Pidgin keywords
    for (const kw of cat.pidginKeywords) {
      if (matchesKeyword(normalized, kw)) {
        const weight = kw.includes(' ') ? 3 : 2;
        score += weight;
        catMatches.push(kw);
      }
    }

    if (score > maxScore) {
      maxScore = score;
      bestCategory = cat;
      matchedKeywords = catMatches;
    }
  }

  if (maxScore > 0 && bestCategory) {
    return { category: bestCategory, detectedKeywords: matchedKeywords };
  }

  return { category: null, detectedKeywords: [] };
}

/**
 * Deterministic matching engine.
 * STRICT CONTRACT:
 * - "bitter leaf" must return produce sellers or no-match, NEVER a barber.
 * - "plumber" NEVER returns a salon.
 * - Unrecognized queries return no-match with empty results, NEVER silent fallback.
 */
export function matchArtisans(
  query: string,
  businesses: Business[],
  options?: { area?: string; maxResults?: number }
): MatchResult {
  const normalized = query.toLowerCase().trim();
  const maxResults = options?.maxResults || 10;

  if (!normalized) {
    return {
      query,
      matchedCategory: null,
      detectedKeywords: [],
      results: [],
      isNoMatch: true,
      suggestEmptyArea: false,
    };
  }

  const { category: detectedCat, detectedKeywords } = classifyIntent(normalized);
  const detectedLocation = options?.area || extractLocationFromQuery(normalized);
  const isExpandedArea = detectedLocation ? (
    detectedLocation.toLowerCase().includes('egbeda') ||
    detectedLocation.toLowerCase().includes('alimosho') ||
    detectedLocation.toLowerCase().includes('ikeja') ||
    detectedLocation.toLowerCase().includes('yaba') ||
    detectedLocation.toLowerCase().includes('surulere')
  ) : false;

  // If a category was detected via taxonomy, HARD FILTER by that category
  if (detectedCat) {
    const candidates = businesses.filter((biz) => {
      // Must belong to category or building type
      const matchesCategory =
        biz.categories.includes(detectedCat.id) ||
        biz.buildingType === detectedCat.buildingType ||
        (detectedCat.id === 'produce' && (biz.categories.includes('produce') || biz.categories.includes('market_stall'))) ||
        (detectedCat.id === 'plumber' && (biz.categories.includes('plumber') || biz.buildingType === 'workshop'));

      if (!matchesCategory) {
        return false;
      }

      return true;
    });

    // Rank candidates:
    // 0. Location match if detected (e.g. Egbeda or Ikorodu area)
    // 1. Available > busy > offline
    // 2. Verified first
    // 3. Rating average descending
    const ranked = candidates.sort((a, b) => {
      if (detectedLocation) {
        const locLower = detectedLocation.toLowerCase();
        const aMatchesLoc = a.publicAreaName.toLowerCase().includes(locLower) || 
                            (a.nearestLandmark && a.nearestLandmark.toLowerCase().includes(locLower));
        const bMatchesLoc = b.publicAreaName.toLowerCase().includes(locLower) || 
                            (b.nearestLandmark && b.nearestLandmark.toLowerCase().includes(locLower));
        if (aMatchesLoc && !bMatchesLoc) return -1;
        if (!aMatchesLoc && bMatchesLoc) return 1;
      }

      if (a.status === 'available' && b.status !== 'available') return -1;
      if (b.status === 'available' && a.status !== 'available') return 1;

      if (a.verified && !b.verified) return -1;
      if (b.verified && !a.verified) return 1;

      return b.ratingAvg - a.ratingAvg;
    });

    const results = ranked.slice(0, maxResults);

    return {
      query,
      matchedCategory: detectedCat,
      detectedKeywords,
      detectedLocation,
      isExpandedArea,
      results,
      isNoMatch: results.length === 0,
      suggestEmptyArea: results.length === 0,
    };
  }

  // If no category was detected in taxonomy, check direct name/product/service text matches
  const directMatches = businesses.filter((biz) => {
    const brandMatch = biz.brandName.toLowerCase().includes(normalized);
    const prodMatch = biz.products.some((p) => p.name.toLowerCase().includes(normalized));
    const servMatch = biz.services.some((s) => s.name.toLowerCase().includes(normalized));
    return brandMatch || prodMatch || servMatch;
  });

  if (directMatches.length > 0) {
    return {
      query,
      matchedCategory: null,
      detectedKeywords: [normalized],
      results: directMatches.slice(0, maxResults),
      isNoMatch: false,
      suggestEmptyArea: false,
    };
  }

  // STRICT CONTRACT: If query is not recognized, return EMPTY results!
  // NEVER fall back to businesses[0] or random sellers!
  return {
    query,
    matchedCategory: null,
    detectedKeywords: [],
    results: [],
    isNoMatch: true,
    suggestEmptyArea: true,
  };
}
