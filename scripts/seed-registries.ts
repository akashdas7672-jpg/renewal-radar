/**
 * One-off seed of shared registry entries (governing bodies, competitions,
 * league members) so parallel research doesn't create duplicates.
 * Existing files are never overwritten.
 */
import { existsSync, writeFileSync } from 'node:fs';
import type { z } from 'zod';
import { Org, Property } from '../src/schema.ts';

type O = z.input<typeof Org>;
type P = z.input<typeof Property>;

const orgs: O[] = [
  { id: 'bcci', name: 'Board of Control for Cricket in India', aliases: ['BCCI'], kind: 'governing-body', country: 'IN', category: 'sports-organisation' },
  { id: 'ecb', name: 'England and Wales Cricket Board', aliases: ['ECB'], kind: 'governing-body', country: 'UK', category: 'sports-organisation' },
  { id: 'premier-league', name: 'The Football Association Premier League Ltd', aliases: ['Premier League', 'EPL'], kind: 'league-operator', country: 'UK', category: 'sports-organisation' },
  { id: 'efl', name: 'English Football League', aliases: ['EFL', 'The Football League'], kind: 'league-operator', country: 'UK', category: 'sports-organisation' },
  { id: 'national-league-ltd', name: 'The National League', aliases: ['National League'], kind: 'league-operator', country: 'UK', category: 'sports-organisation' },
  { id: 'wsl-football', name: 'WSL Football', aliases: ['Women’s Professional Leagues Ltd', 'WPLL', 'WSL Football Ltd'], kind: 'league-operator', country: 'UK', category: 'sports-organisation' },
  { id: 'the-fa', name: 'The Football Association', aliases: ['The FA', 'FA'], kind: 'governing-body', country: 'UK', category: 'sports-organisation' },
  { id: 'spfl', name: 'Scottish Professional Football League', aliases: ['SPFL'], kind: 'league-operator', country: 'UK', category: 'sports-organisation' },
  { id: 'aiff', name: 'All India Football Federation', aliases: ['AIFF'], kind: 'governing-body', country: 'IN', category: 'sports-organisation' },
  { id: 'fsdl', name: 'Football Sports Development Ltd', aliases: ['FSDL'], kind: 'league-operator', country: 'IN', parent: 'reliance-industries', category: 'sports-organisation' },
  { id: 'reliance-industries', name: 'Reliance Industries', aliases: ['Reliance', 'RIL'], kind: 'company', country: 'IN', category: 'conglomerate' },
];

const t = (id: string, name: string, competition: P['competition'], country: 'IN' | 'UK', sport: 'cricket' | 'football', gender: 'men' | 'women' | 'both', extra: Partial<P> = {}): P => ({
  id, name, kind: 'team', competition, country, sport, gender, ...extra,
});
const comp = (id: string, name: string, competition: P['competition'], country: 'IN' | 'UK', sport: 'cricket' | 'football', gender: 'men' | 'women' | 'both', aliases: string[] = []): P => ({
  id, name, aliases, kind: 'competition', competition, country, sport, gender,
});

const properties: P[] = [
  // Competitions as properties (for league-level deals)
  comp('premier-league', 'Premier League', 'premier-league', 'UK', 'football', 'men', ['EPL']),
  comp('efl', 'English Football League', 'efl', 'UK', 'football', 'men', ['EFL', 'Sky Bet EFL']),
  comp('efl-championship', 'EFL Championship', 'efl-championship', 'UK', 'football', 'men', ['Sky Bet Championship']),
  comp('efl-cup', 'EFL Cup', 'efl', 'UK', 'football', 'men', ['Carabao Cup', 'League Cup']),
  comp('national-league', 'National League', 'national-league', 'UK', 'football', 'men', ['Enterprise National League', 'Vanarama National League']),
  comp('wsl', "Women's Super League", 'wsl', 'UK', 'football', 'women', ['Barclays WSL', 'WSL', "Barclays Women's Super League"]),
  comp('wsl2', "Women's Super League 2", 'wsl2', 'UK', 'football', 'women', ['WSL 2', "Barclays Women's Super League 2", "Women's Championship"]),
  comp('spfl', 'Scottish Professional Football League', 'spfl', 'UK', 'football', 'men', ['SPFL', 'William Hill SPFL']),
  comp('spfl-premiership', 'Scottish Premiership', 'spfl-premiership', 'UK', 'football', 'men', ['William Hill Premiership']),
  comp('the-hundred', 'The Hundred', 'the-hundred', 'UK', 'cricket', 'both'),
  comp('county-championship', 'County Championship', 'county-championship', 'UK', 'cricket', 'men', ['Rothesay County Championship']),
  comp('t20-blast', 'T20 Blast', 't20-blast', 'UK', 'cricket', 'both', ['Vitality Blast']),
  comp('one-day-cup', 'One-Day Cup', 'one-day-cup', 'UK', 'cricket', 'both', ['Metro Bank One Day Cup']),
  comp('ipl', 'Indian Premier League', 'ipl', 'IN', 'cricket', 'men', ['IPL', 'Tata IPL']),
  comp('wpl', "Women's Premier League", 'wpl', 'IN', 'cricket', 'women', ['WPL', 'Tata WPL']),
  comp('isl', 'Indian Super League', 'isl', 'IN', 'football', 'men', ['ISL']),
  comp('i-league', 'I-League', 'i-league', 'IN', 'football', 'men'),
  comp('iwl', "Indian Women's League", 'iwl', 'IN', 'football', 'women', ['IWL']),
  // National teams
  { id: 'india-cricket-men', name: 'India (men’s cricket)', aliases: ['Team India', 'India men'], kind: 'national-team', competition: 'bcci-india', country: 'IN', sport: 'cricket', gender: 'men' },
  { id: 'india-cricket-women', name: 'India (women’s cricket)', aliases: ['India women'], kind: 'national-team', competition: 'bcci-india', country: 'IN', sport: 'cricket', gender: 'women' },
  { id: 'england-cricket-men', name: 'England (men’s cricket)', aliases: ['England men'], kind: 'national-team', competition: 'ecb-england', country: 'UK', sport: 'cricket', gender: 'men' },
  { id: 'england-cricket-women', name: 'England (women’s cricket)', aliases: ['England women'], kind: 'national-team', competition: 'ecb-england', country: 'UK', sport: 'cricket', gender: 'women' },
  { id: 'india-football-men', name: 'India (men’s football)', aliases: ['Blue Tigers'], kind: 'national-team', competition: 'aiff-india', country: 'IN', sport: 'football', gender: 'men' },
  { id: 'india-football-women', name: 'India (women’s football)', aliases: ['Blue Tigresses'], kind: 'national-team', competition: 'aiff-india', country: 'IN', sport: 'football', gender: 'women' },
  // Premier League 2026/27
  ...([
    ['arsenal', 'Arsenal'], ['aston-villa', 'Aston Villa'], ['bournemouth', 'AFC Bournemouth'], ['brentford', 'Brentford'],
    ['brighton', 'Brighton & Hove Albion'], ['chelsea', 'Chelsea'], ['coventry-city', 'Coventry City'], ['crystal-palace', 'Crystal Palace'],
    ['everton', 'Everton'], ['fulham', 'Fulham'], ['hull-city', 'Hull City'], ['ipswich-town', 'Ipswich Town'], ['leeds-united', 'Leeds United'],
    ['liverpool', 'Liverpool'], ['manchester-city', 'Manchester City'], ['manchester-united', 'Manchester United'],
    ['newcastle-united', 'Newcastle United'], ['nottingham-forest', 'Nottingham Forest'], ['sunderland', 'Sunderland'],
    ['tottenham-hotspur', 'Tottenham Hotspur'],
  ] as const).map(([id, name]) => t(id, name, 'premier-league', 'UK', 'football', 'men')),
  // Relegated from the PL in 2025/26 (relevant to the gambling-sponsor exit)
  t('west-ham-united', 'West Ham United', 'efl-championship', 'UK', 'football', 'men'),
  t('burnley', 'Burnley', 'efl-championship', 'UK', 'football', 'men'),
  t('wolverhampton-wanderers', 'Wolverhampton Wanderers', 'efl-championship', 'UK', 'football', 'men', { aliases: ['Wolves'] }),
  // IPL
  ...([
    ['chennai-super-kings', 'Chennai Super Kings', ['CSK']], ['mumbai-indians', 'Mumbai Indians', ['MI']],
    ['royal-challengers-bengaluru', 'Royal Challengers Bengaluru', ['RCB', 'Royal Challengers Bangalore']],
    ['kolkata-knight-riders', 'Kolkata Knight Riders', ['KKR']], ['sunrisers-hyderabad', 'Sunrisers Hyderabad', ['SRH']],
    ['delhi-capitals', 'Delhi Capitals', ['DC']], ['punjab-kings', 'Punjab Kings', ['PBKS', 'Kings XI Punjab']],
    ['rajasthan-royals', 'Rajasthan Royals', ['RR']], ['gujarat-titans', 'Gujarat Titans', ['GT']],
    ['lucknow-super-giants', 'Lucknow Super Giants', ['LSG']],
  ] as const).map(([id, name, aliases]) => t(id, name, 'ipl', 'IN', 'cricket', 'men', { aliases: [...aliases] })),
  // WPL
  t('mumbai-indians-women', 'Mumbai Indians (WPL)', 'wpl', 'IN', 'cricket', 'women', { parentProperty: 'mumbai-indians' }),
  t('royal-challengers-bengaluru-women', 'Royal Challengers Bengaluru (WPL)', 'wpl', 'IN', 'cricket', 'women', { parentProperty: 'royal-challengers-bengaluru' }),
  t('delhi-capitals-women', 'Delhi Capitals (WPL)', 'wpl', 'IN', 'cricket', 'women', { parentProperty: 'delhi-capitals' }),
  t('up-warriorz', 'UP Warriorz', 'wpl', 'IN', 'cricket', 'women'),
  t('gujarat-giants', 'Gujarat Giants', 'wpl', 'IN', 'cricket', 'women'),
  // The Hundred (men's and women's sides share the team)
  t('mi-london', 'MI London', 'the-hundred', 'UK', 'cricket', 'both', { formerNames: [{ name: 'Oval Invincibles', until: '2025' }] }),
  t('sunrisers-leeds', 'Sunrisers Leeds', 'the-hundred', 'UK', 'cricket', 'both', { formerNames: [{ name: 'Northern Superchargers', until: '2025' }] }),
  t('manchester-super-giants', 'Manchester Super Giants', 'the-hundred', 'UK', 'cricket', 'both', { formerNames: [{ name: 'Manchester Originals', until: '2025' }] }),
  t('southern-brave', 'Southern Brave', 'the-hundred', 'UK', 'cricket', 'both'),
  t('london-spirit', 'London Spirit', 'the-hundred', 'UK', 'cricket', 'both'),
  t('trent-rockets', 'Trent Rockets', 'the-hundred', 'UK', 'cricket', 'both'),
  t('welsh-fire', 'Welsh Fire', 'the-hundred', 'UK', 'cricket', 'both'),
  t('birmingham-phoenix', 'Birmingham Phoenix', 'the-hundred', 'UK', 'cricket', 'both'),
];

let n = 0;
for (const o of orgs) {
  const file = `data/orgs/${o.id}.json`;
  if (existsSync(file)) continue;
  writeFileSync(file, JSON.stringify(Org.parse(o), null, 2) + '\n');
  n++;
}
for (const p of properties) {
  const file = `data/properties/${p.id}.json`;
  if (existsSync(file)) continue;
  writeFileSync(file, JSON.stringify(Property.parse(p), null, 2) + '\n');
  n++;
}
console.log(`Seeded ${n} registry files.`);
