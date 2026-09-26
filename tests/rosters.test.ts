import { describe, expect, it } from 'vitest';
import { multiTeamBrands, rosterHasData, rosterTable, seasonSpan } from '../src/lib/rosters.ts';
import { dataset, deal, org, team } from './helpers.ts';

const teams = [team('club-a', 'premier-league'), team('club-b', 'premier-league'), team('club-c', 'premier-league'), team('club-d', 'efl-championship', { })];
const leagueProp = { ...team('premier-league', 'premier-league'), kind: 'competition' as const };

describe('multi-team sponsor detection', () => {
  const ds = dataset(
    [
      deal('kit-a', { counterparty: 'nike', properties: ['club-a'], dealType: 'kit' }),
      deal('kit-b', { counterparty: 'nike', properties: ['club-b'], dealType: 'kit' }),
      deal('sleeve-a', { counterparty: 'nike', properties: ['club-a'], dealType: 'sleeve' }), // same team twice counts once
      deal('front-c', { counterparty: 'solo', properties: ['club-c'] }),
      deal('league', { counterparty: 'bank', properties: ['premier-league'], dealType: 'official-partner' }), // league-level: ignored
      deal('bank-a', { counterparty: 'bank', properties: ['club-a'] }),
      deal('multi', { counterparty: 'airline', properties: ['club-b', 'club-c'] }), // one deal, two teams
      deal('other-league', { counterparty: 'solo', properties: ['club-d'], competition: 'efl-championship' }),
      deal('old', { counterparty: 'bet', properties: ['club-a'], rosterSeasons: ['2025/26'], status: 'expired' }),
      deal('old-b', { counterparty: 'bet', properties: ['club-b'], rosterSeasons: ['2025/26'], status: 'expired' }),
    ],
    [org('nike'), org('solo'), org('bank'), org('airline'), org('bet')],
    [...teams, leagueProp],
  );

  it('finds brands on more than one team, counting distinct teams', () => {
    const r = multiTeamBrands(ds, 'premier-league', '2026/27');
    expect(r.map((x) => [x.org, x.teams.length])).toEqual([
      ['airline', 2],
      ['nike', 2],
    ]);
  });
  it('ignores league-level deals and other competitions', () => {
    const orgs = multiTeamBrands(ds, 'premier-league', '2026/27').map((x) => x.org);
    expect(orgs).not.toContain('bank');
    expect(orgs).not.toContain('solo');
  });
  it('is season-aware', () => {
    expect(multiTeamBrands(ds, 'premier-league', '2025/26').map((x) => x.org)).toEqual(['bet']);
  });
  it('without a season, uses active deals', () => {
    expect(multiTeamBrands(ds, 'premier-league').map((x) => x.org)).toEqual(['airline', 'nike']);
  });
  it('a roster is only published once a team in it has a sponsor for that season', () => {
    expect(rosterHasData(ds, 'premier-league', '2026/27')).toBe(true);
    expect(rosterHasData(ds, 'premier-league', '2019/20')).toBe(false);
    expect(rosterHasData(ds, 'national-league', '2026/27')).toBe(false);
  });

  it('roster table lists every team in the league with sponsors in roster order', () => {
    const rows = rosterTable(ds, 'premier-league', '2026/27');
    expect(rows.map((r) => r.property.id)).toEqual(['club-a', 'club-b', 'club-c']);
    expect(rows[0]!.byType.map((g) => g.dealType)).toEqual(['front-of-shirt', 'kit', 'sleeve']);
  });
});

describe('season span', () => {
  it('reports first and last season on a sponsor list', () => {
    expect(seasonSpan({ rosterSeasons: ['2026/27', '2024/25', '2025/26'] })).toEqual({ first: '2024/25', last: '2026/27' });
    expect(seasonSpan({ rosterSeasons: ['2026', '2024'] })).toEqual({ first: '2024', last: '2026' });
    expect(seasonSpan({ rosterSeasons: [] })).toBeNull();
  });
});
